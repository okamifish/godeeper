import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import { authMiddleware } from "../middleware/auth";
import { checkNodeLimit } from "../middleware/membership";
import { userOwnsCanvas, getOwnedNode } from "../lib/ownership";
import type { Variables } from "../types";
import * as nodeService from "../services/node.service";

const node = new Hono<{ Variables: Variables }>();

node.use("/*", authMiddleware);

const syncSchema = z.object({
  canvasId: z.string().uuid(),
  upserts: z.array(z.object({
    id: z.string(),
    kind: z.string(),
    title: z.string(),
    body: z.string(),
  })).optional().default([]),
  deletes: z.array(z.string()).optional().default([]),
  replace: z.boolean().optional().default(false),
});

node.post("/sync", zValidator("json", syncSchema), async (c) => {
  const user = c.get("user");
  const { canvasId, upserts, deletes, replace } = c.req.valid("json");

  if (!(await userOwnsCanvas(canvasId, user.id))) {
    return c.json({ error: "Canvas not found" }, 404);
  }

  const upsertIds = upserts.map((node) => node.id);
  const inspected = await nodeService.inspectNodeIds(canvasId, upsertIds);
  if (inspected.conflicts.length > 0) {
    return c.json({ error: "Node id already used in another canvas", nodeIds: inspected.conflicts }, 409);
  }

  const limitCheck = await checkNodeLimit(canvasId, user.id, {
    upsertIds,
    replace,
    existingIds: inspected.existing,
  });
  if (limitCheck && !limitCheck.allowed) {
    return c.json({
      error: `Node limit reached (${limitCheck.limit})`,
      current: limitCheck.current,
      projected: limitCheck.projected,
    }, 403);
  }

  await nodeService.syncNodes(canvasId, user.id, upserts, deletes, replace);
  return c.json({ ok: true });
});

const backlinksQuerySchema = z.object({
  canvasId: z.string().uuid(),
  nodeId: z.string().min(1).max(200),
});

node.get("/backlinks", zValidator("query", backlinksQuerySchema), async (c) => {
  const user = c.get("user");
  const { canvasId, nodeId } = c.req.valid("query");

  if (!(await userOwnsCanvas(canvasId, user.id))) {
    return c.json({ error: "Not found" }, 404);
  }
  const owned = await getOwnedNode(nodeId, user.id);
  if (!owned || owned.canvasId !== canvasId) {
    return c.json({ error: "Not found" }, 404);
  }

  const backlinks = await nodeService.findSameCanvasBacklinks(user.id, canvasId, nodeId);
  return c.json({
    total: backlinks.length,
    backlinks,
  });
});

export default node;
