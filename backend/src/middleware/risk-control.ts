import { db } from "../db";
import { aiUsage, riskEvents } from "../db/schema";
import { eq, sql, and, gte } from "drizzle-orm";
import { getRiskConfig } from "../lib/settings";

async function recordRiskEvent(userId: string, eventType: string, detail: string) {
  await db.insert(riskEvents).values({ userId, eventType, detail, status: "open" });
}

/**
 * 突发限流：调用成本由用户自己承担，只保留一个很高的硬上限，
 * 避免误伤正常使用。
 */
export async function checkBurstAbuse(
  userId: string,
): Promise<{ allowed: boolean; reason?: string }> {
  const config = await getRiskConfig();
  const limit = Math.max(config.burstPerMinute * 10, 120);
  const oneMinuteAgo = new Date(Date.now() - 60_000);
  const [row] = await db.select({ count: sql<number>`count(*)` })
    .from(aiUsage)
    .where(and(eq(aiUsage.userId, userId), gte(aiUsage.createdAt, oneMinuteAgo)));

  if (Number(row.count) >= limit) {
    await recordRiskEvent(
      userId,
      "burst",
      `${row.count} AI calls in 1 minute (limit: ${limit})`,
    );
    return {
      allowed: false,
      reason: "Rate limited: unusually high request volume",
    };
  }
  return { allowed: true };
}

/** 每日用量观察：超过阈值记录风险事件，不拦截调用。 */
export async function checkDailyAbuse(userId: string): Promise<void> {
  const config = await getRiskConfig();
  const today = new Date().toISOString().slice(0, 10);
  const [row] = await db.select({ count: sql<number>`count(*)` })
    .from(aiUsage)
    .where(and(eq(aiUsage.userId, userId), eq(aiUsage.date, today)));

  if (Number(row.count) >= config.dailyWatchLimitFree) {
    await recordRiskEvent(
      userId,
      "daily_exceed",
      `${row.count} calls today (watch: ${config.dailyWatchLimitFree})`,
    );
  }
}

/**
 * 失败率拦截：只在极端失败率时拦截，
 * 避免把“用户配置错误”误报成平台限流。
 */
export async function checkFailureRate(
  userId: string,
): Promise<{ allowed: boolean; reason?: string }> {
  const config = await getRiskConfig();
  const minSamples = Math.max(config.failureMinSamples * 4, 20);
  const threshold = Math.max(config.failureRateThreshold, 0.9);
  const [stats] = await db.execute(sql`
    SELECT
      count(*) AS total,
      count(*) FILTER (WHERE status = 'failed') AS failed
    FROM task_runs
    WHERE user_id = ${userId} AND created_at >= now() - interval '1 hour'
  `);
  // postgres-js 的 db.execute() 直接返回行对象数组；解构出的 stats 已经是第一行，
  // 字段名沿用 SQL 别名（total / failed），不要再次按 [0] 索引。
  const row = stats as unknown as Record<string, unknown>;
  const total = Number(row.total ?? 0);
  const failed = Number(row.failed ?? 0);

  if (total >= minSamples && failed / total >= threshold) {
    await recordRiskEvent(
      userId,
      "high_fail_rate",
      `${failed}/${total} tasks failed in last hour (${Math.round(failed / total * 100)}%)`,
    );
    return { allowed: false, reason: "Too many failed tasks — check your configuration" };
  }
  return { allowed: true };
}
