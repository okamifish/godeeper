import { describe, expect, it, vi } from "vitest";
import { Hono } from "hono";

vi.mock("@godeeper/extensions-backend", () => ({
  edition: "extension",
  register(app: any, deps: any) {
    const router = deps.createRouter();
    router.get("/ping", async (c: any) => c.json({ ok: true }));
    app.route("/ext", router);
  },
  createServices() {
    return {
      resolveCanvasLimit: async () => 7,
    };
  },
}));

import { registerExtensions } from "../../src/extensions/register";
import { getExtensionServices } from "../../src/extensions/runtime";
import type { ExtensionDeps } from "@godeeper/extensions-contract";

function createDeps(): ExtensionDeps {
  return {
    createRouter: () => new Hono() as never,
    authMiddleware: async (_c, next) => { await next(); },
    db: { execute: async () => [] },
    sql: () => [],
    isUuid: () => true,
    backlinkSnippet: (body) => body.slice(0, 120),
    purgeExpiredCanvases: async () => {},
    runSystemPrompt: async () => "",
    getPromptOverride: async () => null,
    resolvePrompt: async () => "",
  };
}

describe("extension registration", () => {
  it("mounts extension routes and exposes services", async () => {
    const app = new Hono();
    const runtime = registerExtensions(app as never, createDeps());

    expect(runtime.edition).toBe("extension");
    expect(runtime.services).not.toBeNull();

    const res = await app.request("/ext/ping");
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ ok: true });

    const services = getExtensionServices();
    await expect(services?.resolveCanvasLimit?.("user-1")).resolves.toBe(7);
  });

  it("wires the extension into the real app factory", async () => {
    const { app } = await import("../../src/app");
    const routes = app.routes.map((route) => `${route.method} ${route.path}`);
    expect(routes).toContain("GET /ext/ping");

    const res = await app.request("/ext/ping");
    expect(res.status).toBe(200);
  });
});
