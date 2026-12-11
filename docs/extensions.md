# Optional extension layer

The community edition is independently buildable and runnable. It also exposes a small, feature-agnostic extension surface so a deployment can add its own backend routes and frontend UI without editing core behavior or forking shared logic.

This document describes that surface only. It does not describe any particular extension's features, routes or data shapes.

## What is in this repository

| Path | Purpose |
| --- | --- |
| `packages/extensions-contract/index.d.ts` | Neutral types for extension modules, dependencies and services |
| `packages/extensions-stub/index.js` | Empty implementation; `register()` does nothing |
| `backend/src/extensions/register.ts` | Loads the installed extension package and mounts its routes |
| `backend/src/extensions/runtime.ts` | Holds optional services supplied by the extension |
| `frontend/src/extensions/index.tsx` | UI slots; every slot returns `null` in this build |
| `frontend/src/extensions/client.ts` | Optional request helper for an extension endpoint |

The backend dependency is `@godeeper/extensions-backend`, which resolves to `packages/extensions-stub` by default.

## Backend contract

An extension package exports a module shaped like this:

```ts
export const edition = "extension";

export function register(app, deps) {
  const router = deps.createRouter();
  router.get("/ping", async (c) => c.json({ ok: true }));
  app.route("/ext", router);
}

export function createServices(deps) {
  return {
    async resolveCanvasLimit(userId) {
      return null; // null/undefined means "no canvas limit"
    },
  };
}
```

### Routes

- Register routes under a namespace you own. `/ext/*` is recommended so core paths stay unambiguous.
- Extension routes are mounted before core routes, so an extension can claim a path if necessary.
- Use `deps.authMiddleware` on routes that need a signed-in user. It sets `c.get("user")` to `{ id, email }`.
- Use `deps.isUuid` and `deps.backlinkSnippet` instead of reimplementing shared helpers.
- Validate request bodies in the extension package. The core does not apply its Zod schemas to extension routes.

### Dependencies

`ExtensionDeps` provides:

- `createRouter()` — a Hono router instance.
- `authMiddleware` — the core auth middleware.
- `db` — the core Drizzle instance. Only `execute()` is typed; cast to your own schema type when querying your tables.
- `sql` — the core `sql` template tag.
- `isUuid`, `backlinkSnippet`, `purgeExpiredCanvases`.
- `runSystemPrompt` — runs a system prompt with the user's BYOK credential and reports token usage.
- `getPromptOverride` / `resolvePrompt` — read admin prompt overrides or render a template.

`runSystemPrompt` throws `AI_NOT_CONFIGURED` when the user has no key. Map it to a 400 response in your route.

### Services

`createServices()` may return `resolveCanvasLimit(userId)`. Return a number to impose a canvas limit for that user, or `null` / `undefined` to keep the default unlimited behavior.

## Frontend slots

Replace `frontend/src/extensions/index.tsx` with your own implementation. The core imports these names at fixed positions:

| Slot | Props | Mounted at |
| --- | --- | --- |
| `TopBarExtra` | none | Top bar action area |
| `SidebarExtra` | none | Left sidebar header |
| `CanvasExtra` | none | Workspace root, above the canvas |
| `NodeActionsExtra` | `{ nodeId }` | Task node footer actions |
| `TaskNodeExtra` | `{ nodeId }` | Task node body, above the footer |
| `RightPanelExtra` | none | Reasoning panel, above the resize handle |
| `ExportExtra` | none | Export dialog, above export sections |
| `SearchExtra` | `{ query, onPick }` | Unified search results, after local matches |
| `MentionExtra` | `{ query, sourceNodeId, activeCanvasId, onSelect }` | Mention picker, after local items |

`onPick` and `onSelect` accept a neutral mention target:

```ts
{ canvasId: string; nodeId: string; label: string }
```

The core uses it to focus a node, switching canvases when needed. An extension can query its own endpoint and call `onPick` / `onSelect` with a target; the core owns navigation.

`client.ts` reads `NEXT_PUBLIC_EXTENSIONS_URL`. When it is empty, `requestExtension()` throws `EXTENSIONS_DISABLED`. The helper does not add authentication headers; if your extension needs the Supabase token, read it through the existing auth helpers in your replacement module.

## Extension data passthrough

Nodes and canvases carry an optional `ext` object:

- Node data: `GoDeeperNodeData.ext?: Record<string, unknown>`
- Canvas state: `CanvasState.ext?: unknown`
- Canvas export/import: `ext` is preserved.
- Canvas snapshot: node `ext` and canvas `ext` are saved and loaded without interpretation.

The core stores `ext` inside the canvas snapshot. It does not write node `ext` into the `nodes` table, which keeps the core schema unchanged. An extension that needs indexed or relational data should create and own its own tables in its package or deployment migration.

## Build swap

1. Start from this repository at a known commit.
2. Point `@godeeper/extensions-backend` at your implementation (for example a `file:` dependency or a workspace package with the same name).
3. Replace `frontend/src/extensions/index.tsx` (and optionally `client.ts`) with your implementation.
4. Run the normal checks in both apps.

The core must stay independently buildable. Do not copy core files into the extension package; if shared behavior needs a new hook, add a neutral hook here first, then implement it in the extension.

## Verification

The repository includes two checks for this surface:

```bash
cd backend && npx vitest run tests/unit/extensions.test.ts
cd frontend && npx vitest run test/unit/extensions-slots.test.tsx
```

The backend test mounts a fake extension module, verifies its route is registered through the real app factory, and verifies `resolveCanvasLimit` is exposed as a service. The frontend test verifies every slot is a neutral placeholder in this build.

## Known limitations

- There is no generic "take over the core task endpoint" hook. An extension can add its own actions and render extra content inside task nodes, and can call `runSystemPrompt` with its own prompts.
- Cross-canvas search and mention results are added through `SearchExtra` / `MentionExtra`; the extension owns the query and the result list.
- The database type in the contract only guarantees `execute()`. Query your tables with your own Drizzle schema type.
- Extension routes are not covered by the core route snapshot. Add your own contract test if the extension is deployed independently.
