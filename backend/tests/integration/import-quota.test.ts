import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";

vi.mock("../../src/middleware/auth", () => ({
  authMiddleware: async (c: any, next: any) => {
    c.set("user", {
      id: "40000000-0000-4000-8000-000000000004",
      email: "import-usage@godeeper.local",
      display_name: null,
      api_key_enc: null,
      api_provider: null,
    });
    await next();
  },
}));

// 本测试只验证导入用量记录；AI 配置中间件由其他测试覆盖，这里直接放行。
vi.mock("../../src/middleware/ai-config", () => ({
  requireAiConfig: async (c: any, next: any) => {
    c.set("aiModel", "test-model");
    await next();
  },
}));

// 不调用真实模型、不抓真实 URL；保留其余导出，避免 app 初始化缺依赖。
vi.mock("../../src/services/ai.service", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../src/services/ai.service")>();
  return {
    ...actual,
    analyzeSource: vi.fn(),
    fetchUrlText: vi.fn(),
    analyzePdfSource: vi.fn(),
  };
});

import { app } from "../../src/app";
import { db } from "../../src/db";
import { aiUsage } from "../../src/db/schema";
import * as aiService from "../../src/services/ai.service";
import { removeUser, resetUser } from "../helpers/db";

const USER_ID = "40000000-0000-4000-8000-000000000004";

function jsonPost(body: unknown) {
  return {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "content-type": "application/json" },
  };
}

async function usageRows() {
  return db.select().from(aiUsage).where(eq(aiUsage.userId, USER_ID));
}

function analyzeSourceSuccess() {
  return async (
    _userId: string,
    _prompt: string,
    _model: string | undefined,
    onUsage?: (usage: { inputTokens: number; outputTokens: number }) => void,
  ) => {
    onUsage?.({ inputTokens: 12, outputTokens: 34 });
    return {
      title: "Imported note",
      summary: "A short summary",
      keyPoints: [
        { text: "Point 1", body: "Body 1" },
        { text: "Point 2", body: "Body 2" },
        { text: "Point 3", body: "Body 3" },
      ],
    };
  };
}

describe("import usage records", () => {
  beforeAll(async () => {
    await resetUser(USER_ID, "import-usage@godeeper.local");
  });

  afterAll(async () => {
    await removeUser(USER_ID);
  });

  beforeEach(async () => {
    await db.delete(aiUsage).where(eq(aiUsage.userId, USER_ID));
    vi.mocked(aiService.analyzeSource).mockReset().mockImplementation(analyzeSourceSuccess());
    vi.mocked(aiService.fetchUrlText).mockReset().mockResolvedValue("Fetched page text");
    vi.mocked(aiService.analyzePdfSource).mockReset().mockResolvedValue({
      title: "PDF",
      summary: "PDF summary",
      keyPoints: [],
    });
  });

  it("records one successful usage row for a text import", async () => {
    const res = await app.request("/import/text", jsonPost({
      text: "A short note about context windows and follow-up questions.",
      fragmentCount: 3,
    }));
    expect(res.status).toBe(200);

    const rows = await usageRows();
    expect(rows).toHaveLength(1);
    expect(rows[0].status).toBe("success");
    expect(rows[0].inputTokens).toBe(12);
    expect(rows[0].outputTokens).toBe(34);
    expect(Number(rows[0].costUsd)).toBe(0);
    expect(vi.mocked(aiService.analyzeSource)).toHaveBeenCalledTimes(1);
  });

  it("records one successful usage row for a file import", async () => {
    const form = new FormData();
    form.append("file", new Blob(["A short text file used for import tests."], { type: "text/plain" }), "note.txt");
    form.append("fragmentCount", "3");

    const res = await app.request("/import/file", { method: "POST", body: form });
    expect(res.status).toBe(200);

    const rows = await usageRows();
    expect(rows).toHaveLength(1);
    expect(rows[0].status).toBe("success");
  });

  it("removes the placeholder when the model call fails", async () => {
    vi.mocked(aiService.analyzeSource).mockRejectedValueOnce(new Error("mock model failure"));

    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const res = await app.request("/import/text", jsonPost({
        text: "This request should fail.",
        fragmentCount: 3,
      }));
      expect(res.status).toBe(500);
    } finally {
      errorSpy.mockRestore();
    }

    expect(await usageRows()).toHaveLength(0);
  });
});
