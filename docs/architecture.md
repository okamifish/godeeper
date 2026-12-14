# Architecture

GoDeeper is a spatial thinking canvas: users create notes, questions, sources and results on a graph, then run AI on a selected branch.

## Stack

- Frontend: Next.js 16, React 19, React Flow, Zustand, TanStack Query
- Backend: Hono, Zod, Drizzle ORM, Postgres (Supabase)
- AI: Vercel AI SDK with BYOK providers

## Repository layout

| Path | Purpose |
| --- | --- |
| `frontend/` | Next.js app: canvas, panels, search, export, admin |
| `backend/` | Hono API: auth, canvas, nodes, tasks, AI, import, public sharing, comments, admin |
| `packages/extensions-contract/` | Neutral types for the optional backend extension layer |
| `packages/extensions-stub/` | Empty extension implementation used by this build |
| `supabase/` | Local Supabase config (API `54321`, DB `54322`) and seed data |
| `backend/src/db/migrations/` | Drizzle SQL migrations applied by `npm run db:migrate` |
| `docs/` | Public architecture and self-hosting docs |

## Request flow

1. The frontend authenticates with Supabase and sends the access token to the API.
2. `authMiddleware` resolves the user.
3. AI routes check limit and abuse rules, call the model layer, then record usage.
4. Canvas and node writes are scoped by user and canvas ownership checks.

## Extension layer

The backend exposes a small, feature-agnostic extension boundary in `backend/src/extensions/`. `packages/extensions-contract` defines the shared types; `packages/extensions-stub` is an empty implementation. The core calls `register(app, deps)` and optional services such as `resolveCanvasLimit(userId)`.

The frontend exposes neutral UI slots in `frontend/src/extensions/`: top bar, sidebar, workspace root, task node actions, task node body, right panel, export dialog, search results and mention picker. Every slot returns `null` in this build.

Nodes and canvases carry an optional `ext` object. The core saves, loads and exports it without interpreting it, so an extension can keep its own data without changing core types.

Rules:

- The core must not import any private implementation.
- Any additional implementation depends on the public contract, not the other way around.
- Shared behavior (ownership checks, mention truncation) lives in the core.
- If an extension needs new shared behavior, add a neutral hook here first; do not patch a deployment copy.

See [Optional extension layer](./extensions.md) for the module shape, slots and build swap steps.

## Data model

The core tables are `users`, `canvases`, `nodes`, `task_runs`, `plans`, `comments` and `prompt_templates`. Canvases use soft deletion (`deleted_at`); the community edition does not limit how many cloud canvases a user can create.

Existing databases may still contain legacy tables or columns from earlier versions. The current code does not read or write them; schema cleanup is a separate migration task.

## AI and keys

Users bring their own provider key. Keys are encrypted before storage and are never returned to the browser. AI calls run against the user's provider and are billed by that provider.
