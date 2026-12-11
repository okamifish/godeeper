import { describe, it, expect } from "vitest";
import { aiErrorMessage } from "@/lib/ai-errors";

describe("aiErrorMessage", () => {
  it("maps known backend codes to user-facing text", () => {
    expect(aiErrorMessage("AI_NOT_CONFIGURED", "zh")).toBe("请先在设置中配置模型");
  });

  it("maps stream timeouts before the generic stream matcher", () => {
    expect(aiErrorMessage("AI_STREAM_TIMEOUT", "zh")).toContain("2 分钟");
    expect(aiErrorMessage("AI_STREAM_IDLE_TIMEOUT", "zh")).toContain("长时间没有返回");
  });

  it("keeps unknown messages unchanged", () => {
    expect(aiErrorMessage("HTTP 500", "en")).toBe("HTTP 500");
  });
});
