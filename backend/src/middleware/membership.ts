import type { Context, Next } from "hono";
import { db } from "../db";
import { canvases, nodes, aiUsage, plans, users } from "../db/schema";
import { eq, and, sql, inArray, isNull } from "drizzle-orm";
import { randomUUID } from "crypto";
import { normalizePlanLimits, type PlanLimits } from "../lib/plan-limits";
import { getExtensionServices } from "../extensions/runtime";

async function getFreeLimits(): Promise<PlanLimits> {
  const [row] = await db.select().from(plans).where(eq(plans.name, "free")).limit(1);
  if (row) {
    return normalizePlanLimits(row);
  }
  return { canvases: Infinity, nodesPerCanvas: Infinity, aiTasksPerDay: 10 };
}

export interface PlanSnapshot {
  limits: {
    canvases: number | null;
    nodesPerCanvas: number | null;
  };
  usage: {
    canvases: number;
    aiTasksToday: number;
  };
  byok: {
    configured: boolean;
    dailyAiUnlimited: boolean;
  };
}

function serializeLimit(value: number): number | null {
  return Number.isFinite(value) ? value : null;
}

/** 用户侧只读方案/额度快照；不扣任何额度 */
export async function getPlanSnapshot(userId: string): Promise<PlanSnapshot> {
  const limits = await getFreeLimits();
  // 画布数量不再受套餐行影响；下面只读取扩展覆盖值。
  const date = today();

  const [canvasRow] = await db
    .select({ count: sql<number>`count(*)` })
    .from(canvases)
    .where(and(eq(canvases.userId, userId), isNull(canvases.deletedAt)));
  const [aiRow] = await db
    .select({ count: sql<number>`count(*)` })
    .from(aiUsage)
    .where(and(
      eq(aiUsage.userId, userId),
      eq(aiUsage.date, date),
      sql`${aiUsage.status} <> 'failed'`,
    ));
  const [userRow] = await db
    .select({ hasApiKey: sql<boolean>`(${users.apiKeyEnc} is not null)` })
    .from(users)
    .where(eq(users.id, userId));

  const byok = Boolean(userRow?.hasApiKey);
  // 社区版不再限制画布数量；只有可选扩展显式返回数字时才展示该上限。
  const extensionLimit = await getExtensionServices()?.resolveCanvasLimit?.(userId);

  return {
    limits: {
      canvases: typeof extensionLimit === "number" && Number.isFinite(extensionLimit)
        ? extensionLimit
        : null,
      nodesPerCanvas: serializeLimit(limits.nodesPerCanvas),
    },
    usage: {
      canvases: Number(canvasRow?.count ?? 0),
      aiTasksToday: Number(aiRow?.count ?? 0),
    },
    byok: {
      configured: byok,
      dailyAiUnlimited: byok,
    },
  };
}

export interface AiUsageRecord {
  feature?: string;
  model?: string;
  inputTokens?: number;
  outputTokens?: number;
}

export interface AiUsageReservation {
  allowed: boolean;
  current: number;
  limit: number;
  reservationId?: string;
}

/** 记录一次 AI 调用占位；社区版只做用量统计。 */
export async function checkAndIncrementAiUsage(
  userId: string,
  record?: AiUsageRecord,
): Promise<AiUsageReservation> {
  const reservationId = randomUUID();
  const [row] = await db
    .select({ total: sql<number>`count(*)` })
    .from(aiUsage)
    .where(and(
      eq(aiUsage.userId, userId),
      eq(aiUsage.date, today()),
      sql`${aiUsage.status} <> 'failed'`,
    ));

  await db.insert(aiUsage).values({
    id: reservationId,
    userId,
    date: today(),
    feature: record?.feature ?? "task",
    model: record?.model,
    status: "reserved",
    inputTokens: record?.inputTokens,
    outputTokens: record?.outputTokens,
    costUsd: "0",
  });

  return {
    allowed: true,
    current: Number(row?.total ?? 0) + 1,
    limit: Infinity,
    reservationId,
  };
}

export function aiUsageFailure(_usage: AiUsageReservation): {
  status: 402 | 429;
  body: { error: string; message: string };
} {
  return {
    status: 429,
    body: {
      error: "AI_USAGE_LIMIT",
      message: "AI usage limit reached. Please try again later.",
    },
  };
}

export async function markAiUsageSuccess(reservationId: string, usage?: {
  inputTokens?: number;
  outputTokens?: number;
}) {
  await db.update(aiUsage)
    .set({
      status: "success",
      ...(usage?.inputTokens !== undefined ? { inputTokens: usage.inputTokens } : {}),
      ...(usage?.outputTokens !== undefined ? { outputTokens: usage.outputTokens } : {}),
    })
    .where(eq(aiUsage.id, reservationId));
}

/** 失败时删除占位。 */
export async function releaseAiUsage(reservationId: string) {
  await db.delete(aiUsage).where(eq(aiUsage.id, reservationId));
}

/**
 * 执行 AI 调用并结算占位：
 * - 成功：标记 success
 * - 抛错：删除占位，再把错误抛给调用方
 */
export async function completeAiUsage<T>(
  reservationId: string | undefined,
  run: () => Promise<T>,
  usage?: () => { inputTokens?: number; outputTokens?: number } | undefined,
): Promise<T> {
  try {
    const value = await run();
    if (reservationId) await markAiUsageSuccess(reservationId, usage?.());
    return value;
  } catch (err) {
    if (reservationId) await releaseAiUsage(reservationId);
    throw err;
  }
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export async function checkCanvasLimit(c: Context, next: Next) {
  const user = c.get("user");
  const [result] = await db.select({ count: sql<number>`count(*)` })
    .from(canvases)
    .where(and(eq(canvases.userId, user.id), isNull(canvases.deletedAt)));
  const existing = Number(result.count);

  // 社区版默认不限制画布数量；只有可选扩展显式返回数字时才执行上限。
  const limit = await getExtensionServices()?.resolveCanvasLimit?.(user.id);
  if (typeof limit === "number" && Number.isFinite(limit) && existing >= limit) {
    return c.json({
      error: "CANVAS_LIMIT_REACHED",
      message: `Canvas limit reached (${limit})`,
    }, 403);
  }
  await next();
}

/**
 * 节点限额按「保存后最终数量」判断：
 * - 普通保存：已有数量 + 本次新增 id 数
 * - replace=true：以本次提交的 id 集合为准（旧节点会被删除）
 */
export async function checkNodeLimit(
  canvasId: string,
  userId: string,
  incoming?: { upsertIds: string[]; replace: boolean; existingIds?: ReadonlySet<string> },
) {
  const limit = await getFreeLimits();
  if (limit.nodesPerCanvas === Infinity) return;

  const [result] = await db
    .select({ count: sql<number>`count(*)` })
    .from(nodes)
    .where(and(eq(nodes.canvasId, canvasId), eq(nodes.userId, userId)));
  const current = Number(result?.count ?? 0);

  let projected = current;
  if (incoming) {
    const ids = Array.from(new Set(incoming.upsertIds));
    if (incoming.replace) {
      projected = ids.length;
    } else if (ids.length > 0) {
      const existingIds = incoming.existingIds ?? new Set(
        (await db.select({ id: nodes.id })
          .from(nodes)
          .where(and(
            eq(nodes.canvasId, canvasId),
            eq(nodes.userId, userId),
            inArray(nodes.id, ids),
          ))).map((row) => row.id),
      );
      projected = current + ids.filter((id) => !existingIds.has(id)).length;
    }
  }

  return {
    allowed: projected <= limit.nodesPerCanvas,
    current,
    projected,
    limit: limit.nodesPerCanvas,
  };
}
