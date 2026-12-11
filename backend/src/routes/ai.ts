import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import { authMiddleware } from "../middleware/auth";
import { requireAiConfig } from "../middleware/ai-config";
import { checkAndIncrementAiUsage, completeAiUsage, aiUsageFailure } from "../middleware/membership";
import { checkBurstAbuse, checkDailyAbuse, checkFailureRate } from "../middleware/risk-control";
import { SafeFetchError } from "../lib/safe-fetch";
import type { Variables } from "../types";
import * as aiService from "../services/ai.service";
import { resolvePrompt } from "../prompts/resolver";

const ai = new Hono<{ Variables: Variables }>();
ai.use("/*", authMiddleware);
ai.use("/*", requireAiConfig);

ai.post("/analyze-url", zValidator("json", z.object({ url: z.string().url(), model: z.string().optional() })), async (c) => {
  const user = c.get("user");
  const { url, model } = c.req.valid("json");
  const resolvedModel = model || c.get("aiModel") || undefined;

  const burst = await checkBurstAbuse(user.id);
  if (!burst.allowed) return c.json({ error: burst.reason }, 429);

  const usage = await checkAndIncrementAiUsage(user.id, { feature: "source", model: resolvedModel });
  if (!usage.allowed) {
    const failure = aiUsageFailure(usage);
    return c.json(failure.body, failure.status);
  }

  checkDailyAbuse(user.id).catch(() => {});

  try {
    const usageRef: { inputTokens?: number; outputTokens?: number } = {};
    const result = await completeAiUsage(usage.reservationId, async () => {
      const pageText = await aiService.fetchUrlText(url);
      return aiService.analyzeSource(user.id, await resolvePrompt("source:url-analyze", { url, pageText }), resolvedModel, (u) => {
        usageRef.inputTokens = u.inputTokens;
        usageRef.outputTokens = u.outputTokens;
      });
    }, () => usageRef);
    return c.json(result);
  } catch (err) {
    if (err instanceof SafeFetchError) {
      return c.json({ error: err.message }, err.status);
    }
    throw err;
  }
});

ai.post("/expand", zValidator("json", z.object({ pointText: z.string(), summary: z.string(), model: z.string().optional() })), async (c) => {
  const user = c.get("user");
  const { pointText, summary, model } = c.req.valid("json");
  const resolvedModel = model || c.get("aiModel") || undefined;

  const burst = await checkBurstAbuse(user.id);
  if (!burst.allowed) return c.json({ error: burst.reason }, 429);

  const usage = await checkAndIncrementAiUsage(user.id, { feature: "expand", model: resolvedModel });
  if (!usage.allowed) {
    const failure = aiUsageFailure(usage);
    return c.json(failure.body, failure.status);
  }

  const usageRef: { inputTokens?: number; outputTokens?: number } = {};
  const result = await completeAiUsage(usage.reservationId, () =>
    aiService.expandPoint(user.id, pointText, summary, resolvedModel, (u) => {
      usageRef.inputTokens = u.inputTokens;
      usageRef.outputTokens = u.outputTokens;
    }), () => usageRef);
  return c.json({ text: result });
});

ai.post("/inspire", zValidator("json", z.object({ context: z.string(), model: z.string().optional() })), async (c) => {
  const user = c.get("user");
  const { context, model } = c.req.valid("json");
  const resolvedModel = model || c.get("aiModel") || undefined;

  const burst = await checkBurstAbuse(user.id);
  if (!burst.allowed) return c.json({ error: burst.reason }, 429);

  const usage = await checkAndIncrementAiUsage(user.id, { feature: "inspire", model: resolvedModel });
  if (!usage.allowed) {
    const failure = aiUsageFailure(usage);
    return c.json(failure.body, failure.status);
  }

  const usageRef: { inputTokens?: number; outputTokens?: number } = {};
  const result = await completeAiUsage(usage.reservationId, () =>
    aiService.generateInspiration(user.id, context, resolvedModel, (u) => {
      usageRef.inputTokens = u.inputTokens;
      usageRef.outputTokens = u.outputTokens;
    }), () => usageRef);
  return c.json(result);
});

const critiqueSchema = z.object({
  claim: z.object({
    title: z.string().min(1).max(300),
    body: z.string().max(3000).optional(),
    taskType: z.string().max(40).optional(),
  }),
  evidence: z.array(z.object({
    title: z.string().max(200),
    text: z.string().max(1200),
  })).max(10).default([]),
  locale: z.enum(["zh", "en"]).optional(),
  model: z.string().min(1).max(120).optional(),
});

ai.post("/critique", zValidator("json", critiqueSchema), async (c) => {
  const user = c.get("user");
  const input = c.req.valid("json");
  const resolvedModel = input.model || c.get("aiModel") || undefined;

  const burst = await checkBurstAbuse(user.id);
  if (!burst.allowed) return c.json({ error: burst.reason }, 429);
  const failCheck = await checkFailureRate(user.id);
  if (!failCheck.allowed) return c.json({ error: failCheck.reason }, 429);

  const usage = await checkAndIncrementAiUsage(user.id, {
    feature: "critique",
    model: resolvedModel,
  });
  if (!usage.allowed) {
    const failure = aiUsageFailure(usage);
    return c.json(failure.body, failure.status);
  }

  const usageRef: { inputTokens?: number; outputTokens?: number } = {};
  try {
    const result = await completeAiUsage(usage.reservationId, () =>
      aiService.critiqueClaim(user.id, {
        claim: input.claim,
        evidence: input.evidence,
        locale: input.locale,
      }, resolvedModel, (u) => {
        usageRef.inputTokens = u.inputTokens;
        usageRef.outputTokens = u.outputTokens;
      }), () => usageRef);
    return c.json(result);
  } catch (err) {
    if (err instanceof aiService.CritiqueInvalidError) {
      return c.json({ error: "AI_CRITIQUE_INVALID" }, 422);
    }
    throw err;
  }
});

export default ai;
