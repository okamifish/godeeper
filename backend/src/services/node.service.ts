import { db } from "../db";
import { canvases, nodes } from "../db/schema";
import { eq, and, inArray, not, isNull, like, sql } from "drizzle-orm";
import { backlinkSnippet } from "../lib/backlink";

const NODE_UPSERT_CHUNK = 500;

export async function syncNodes(
  canvasId: string,
  userId: string,
  upserts: Array<{ id: string; kind: string; title: string; body: string }>,
  deletes: string[],
  replace = false,
) {
  if (deletes.length > 0) {
    await db.delete(nodes).where(
      and(eq(nodes.canvasId, canvasId), eq(nodes.userId, userId), inArray(nodes.id, deletes))
    );
  }

  if (replace) {
    const ids = upserts.map((node) => node.id);
    await db.delete(nodes).where(
      ids.length > 0
        ? and(eq(nodes.canvasId, canvasId), eq(nodes.userId, userId), not(inArray(nodes.id, ids)))
        : and(eq(nodes.canvasId, canvasId), eq(nodes.userId, userId))
    );
  }

  // 一条多行 upsert 取代逐节点 insert：100 节点从 100 条语句降到 1 条。
  for (let offset = 0; offset < upserts.length; offset += NODE_UPSERT_CHUNK) {
    const chunk = upserts.slice(offset, offset + NODE_UPSERT_CHUNK);
    await db.insert(nodes).values(
      chunk.map((node) => ({
        id: node.id,
        canvasId,
        userId,
        kind: node.kind,
        title: node.title,
        body: node.body,
      })),
    ).onConflictDoUpdate({
      target: nodes.id,
      set: {
        kind: sql`excluded.kind`,
        title: sql`excluded.title`,
        body: sql`excluded.body`,
        updatedAt: new Date(),
      },
    });
  }
}

export interface BacklinkHit {
  canvasId: string;
  canvasTitle: string;
  nodeId: string;
  title: string;
  snippet: string;
  updatedAt: Date;
}

/**
 * 同画布反向链接。
 */
export async function findSameCanvasBacklinks(
  userId: string,
  targetCanvasId: string,
  targetNodeId: string,
): Promise<BacklinkHit[]> {
  const token = `gd://c/${targetCanvasId}/n/${targetNodeId})`;
  const rows = await db.select({
    canvasId: nodes.canvasId,
    canvasTitle: canvases.title,
    nodeId: nodes.id,
    title: nodes.title,
    body: nodes.body,
    updatedAt: nodes.updatedAt,
  }).from(nodes)
    .innerJoin(canvases, eq(nodes.canvasId, canvases.id))
    .where(and(
      eq(nodes.userId, userId),
      isNull(canvases.deletedAt),
      like(nodes.body, `%${token}%`),
      eq(nodes.canvasId, targetCanvasId),
      not(and(eq(nodes.id, targetNodeId), eq(nodes.canvasId, targetCanvasId))!),
    ))
    .limit(50);

  return rows.map((row) => ({
    canvasId: row.canvasId,
    canvasTitle: row.canvasTitle,
    nodeId: row.nodeId,
    title: row.title,
    snippet: backlinkSnippet(row.body ?? ""),
    updatedAt: row.updatedAt,
  }));
}

/**
 * 同一个节点 id 已存在于别的画布时，拒绝本次保存。
 * 否则 upsert 的冲突目标是全局 `nodes.id`，会把节点静默写到旧画布上。
 */
export async function inspectNodeIds(canvasId: string, ids: string[]) {
  if (ids.length === 0) return { conflicts: [] as string[], existing: new Set<string>() };
  const rows = await db.select({ id: nodes.id, canvasId: nodes.canvasId })
    .from(nodes)
    .where(inArray(nodes.id, ids));
  return {
    conflicts: rows.filter((row) => row.canvasId !== canvasId).map((row) => row.id),
    existing: new Set(rows.filter((row) => row.canvasId === canvasId).map((row) => row.id)),
  };
}

export async function findCrossCanvasConflicts(canvasId: string, ids: string[]) {
  return (await inspectNodeIds(canvasId, ids)).conflicts;
}
