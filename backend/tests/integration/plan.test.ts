import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";

vi.mock("../../src/middleware/auth", () => ({
  authMiddleware: async (c: any, next: any) => {
    c.set("user", {
      id: "30000000-0000-4000-8000-000000000003",
      email: "plan-unit@godeeper.local",
      display_name: null,
      api_key_enc: null,
      api_provider: null,
    });
    await next();
  },
}));

import { app } from "../../src/app";
import { db } from "../../src/db";
import { aiUsage, canvases, nodes, plans, users } from "../../src/db/schema";
import { checkAndIncrementAiUsage, checkNodeLimit, releaseAiUsage } from "../../src/middleware/membership";
import { createCanvasFor, removeUser, resetUser } from "../helpers/db";

const USER_ID = "30000000-0000-4000-8000-000000000003";

function post(body: unknown) {
  return {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "content-type": "application/json" },
  };
}

describe("free plan limits and plan snapshot", () => {
  beforeAll(async () => {
    await resetUser(USER_ID, "plan-unit@godeeper.local");
  });

  afterAll(async () => {
    await removeUser(USER_ID);
  });

  it("returns a read-only plan snapshot", async () => {
    await createCanvasFor(USER_ID, "free-canvas");
    const res = await app.request("/auth/me/plan");
    expect(res.status).toBe(200);

    const body = await res.json() as any;
    expect(body.limits.canvases).toBeNull();
    expect(body.limits.nodesPerCanvas).toBeNull();
    expect(body.usage.canvases).toBe(1);
    expect(body.byok.configured).toBe(false);
    expect(body.byok.dailyAiUnlimited).toBe(false);
  });

  it("allows multiple cloud canvases", async () => {
    const second = await app.request("/canvas", post({ title: "second-canvas" }));
    expect(second.status).toBe(201);
    const third = await app.request("/canvas", post({ title: "third-canvas" }));
    expect(third.status).toBe(201);
  });

  it("does not enforce a node count limit when the plan row is unlimited", async () => {
    const canvas = await createCanvasFor(USER_ID, "many-nodes");
    const rows = Array.from({ length: 60 }, (_, index) => ({
      id: `limit-node-${index}-${randomUUID()}`,
      canvasId: canvas.id,
      userId: USER_ID,
      kind: "text" as const,
      title: `node ${index}`,
      body: "",
    }));
    await db.insert(nodes).values(rows);

    const result = await checkNodeLimit(canvas.id, USER_ID, {
      upsertIds: ["extra-node"],
      replace: false,
    });
    expect(result).toBeUndefined();
  });

  it("records AI usage without requiring a credit balance", async () => {
    await db.delete(aiUsage).where(eq(aiUsage.userId, USER_ID));
    await db.update(users).set({ apiKeyEnc: null }).where(eq(users.id, USER_ID));

    const first = await checkAndIncrementAiUsage(USER_ID, { feature: "task" });
    const second = await checkAndIncrementAiUsage(USER_ID, { feature: "task" });
    expect(first.allowed).toBe(true);
    expect(second.allowed).toBe(true);
    expect(first.reservationId).toBeTruthy();

    const rows = await db.select().from(aiUsage).where(eq(aiUsage.userId, USER_ID));
    expect(rows).toHaveLength(2);

    await releaseAiUsage(first.reservationId as string);
    const afterRelease = await db.select().from(aiUsage).where(eq(aiUsage.userId, USER_ID));
    expect(afterRelease).toHaveLength(1);

    await db.delete(aiUsage).where(eq(aiUsage.userId, USER_ID));
  });

  it("keeps the daily count in the snapshot", async () => {
    await db.delete(aiUsage).where(eq(aiUsage.userId, USER_ID));
    await db.insert(aiUsage).values({
      userId: USER_ID,
      date: new Date().toISOString().slice(0, 10),
      feature: "task",
      status: "success",
      costUsd: "0",
    });

    const res = await app.request("/auth/me/plan");
    expect(res.status).toBe(200);
    const body = await res.json() as any;
    expect(body.usage.aiTasksToday).toBe(1);

    await db.delete(aiUsage).where(eq(aiUsage.userId, USER_ID));
  });

  it("ignores the legacy plan row canvas limit", async () => {
    const [freePlan] = await db.select().from(plans).where(eq(plans.name, "free"));
    if (!freePlan) throw new Error("free plan missing; run backend/scripts/seed-plans.mjs first");

    const original = {
      canvasesLimit: freePlan.canvasesLimit,
      nodesPerCanvas: freePlan.nodesPerCanvas,
      aiTasksPerDay: freePlan.aiTasksPerDay,
      isUnlimited: freePlan.isUnlimited,
    };

    try {
      await db.update(plans)
        .set({ canvasesLimit: 1, nodesPerCanvas: -1, aiTasksPerDay: 10, isUnlimited: false })
        .where(eq(plans.id, freePlan.id));
      await db.delete(canvases).where(eq(canvases.userId, USER_ID));

      for (let index = 1; index <= 3; index += 1) {
        const res = await app.request("/canvas", post({ title: `configured-canvas-${index}` }));
        expect(res.status).toBe(201);
      }

      const snapshotRes = await app.request("/auth/me/plan");
      expect(snapshotRes.status).toBe(200);
      const snapshot = await snapshotRes.json() as any;
      expect(snapshot.limits.canvases).toBeNull();
      expect(snapshot.limits.nodesPerCanvas).toBeNull();
      expect(snapshot.usage.canvases).toBe(3);
    } finally {
      await db.update(plans).set(original).where(eq(plans.id, freePlan.id));
      await db.delete(canvases).where(eq(canvases.userId, USER_ID));
    }
  });
});
