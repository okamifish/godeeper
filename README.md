# GoDeeper

[![CI](https://github.com/okamifish/godeeper/actions/workflows/ci.yml/badge.svg)](https://github.com/okamifish/godeeper/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)

GoDeeper is an AI-assisted spatial thinking canvas. You build a graph of notes, questions, sources and results, and use AI to deepen one branch at a time instead of generating a wall of text.

This repository is the **community edition**: a self-hosted, MIT-licensed build that runs on your own infrastructure, your own Supabase project, and your own AI provider key.

The project maintainers do not operate a hosted community service. When you self-host, accounts, canvases, uploaded images, and AI keys stay in your own deployment and database; the maintainers do not receive them.

## What's included

- Canvas engine: nodes, links, groups, notes, and multiple canvases per account.
- BYOK AI: OpenAI, Anthropic, OpenRouter, SiliconFlow, or a custom OpenAI-compatible endpoint.
- Source import: links and text, with optional image OCR when the operator configures an OCR service.
- Reports: Markdown and HTML output.
- Publishing and comments: read-only public links; commenting requires sign-in.
- Admin surface: users, canvases, AI usage, task logs, model and prompt settings, and risk settings.

## Not included

- Hosted or managed AI, subscriptions, and payments.
- Team collaboration and other commercial capabilities distributed as separate builds.
- Third-party analytics or advertising scripts.

## Documentation

- [Architecture](./docs/architecture.md)
- [Optional extension layer](./docs/extensions.md)
- [Self-hosting](./docs/self-hosting.md)
- [Release notes 0.3.0](./docs/releases/v0.3.0.md)
- [Release notes 0.2.1](./docs/releases/v0.2.1.md)
- [Release notes 0.2.0](./docs/releases/v0.2.0.md)

## Stack

- Frontend: Next.js 16, React 19, React Flow, Zustand, TanStack Query
- Backend: Hono, Zod, Drizzle ORM, Postgres (Supabase)
- AI: Vercel AI SDK with BYOK providers

## Quick start

### 1. Prerequisites

- Node.js 20+
- npm
- A Supabase project, or Docker if you want to run Supabase locally

### 2. Local Supabase (optional)

```bash
npx supabase start
```

Use the printed local URL and keys in the two env files. This repository's `supabase/config.toml` uses the Supabase default ports, so `DATABASE_URL` should use `127.0.0.1:54322` and `SUPABASE_URL` should use `http://127.0.0.1:54321`. Start Supabase before filling in the env files and running migrations.

### 3. Backend

```bash
cd backend
npm install
cp .env.example .env
# fill DATABASE_URL, SUPABASE_URL, SUPABASE_SECRET_KEY, ENCRYPTION_KEY
# also set CORS_ORIGINS and ADMIN_EMAILS
npm run db:migrate
npm run db:seed
npm run dev
```

Generate `ENCRYPTION_KEY` with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Keep this key stable and backed up: losing it makes stored user API keys unreadable.

The API runs on `http://localhost:3001`. `GET /health` returns JSON with `status`, `version`, `uptimeSeconds`, `dbOk`, and `timestamp`; `dbOk` is `true` when the database connection works.

On Windows you can also run `start-godeeper.cmd`; it creates the env files from the examples and opens both dev servers. If you use a local Supabase, start it first (step 2).

### 4. Frontend

```bash
cd frontend
npm install
cp .env.example .env.local
# fill NEXT_PUBLIC_API_URL, NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
npm run dev
```

Open `http://localhost:3000`. The public landing page is available at `http://localhost:3000/landing.html`.

### 5. Admin access

Set `ADMIN_EMAILS` in the backend env to the exact email addresses that should access `/admin` (comma-separated), then restart the backend. There is no default administrator account or password.

## Tests

```bash
cd backend
npx tsc --noEmit
npm test

cd ../frontend
npx tsc --noEmit
npm run test:run
npx next build
```

## Deployment

See [Self-hosting](./docs/self-hosting.md). In short: put both services behind HTTPS, set `CORS_ORIGINS` to the public frontend origin, and set `NEXT_PUBLIC_*` variables **before** building the frontend, because they are embedded at build time.

## Security

- Never commit `.env`, `.env.local`, API keys, database passwords, or service-role keys.
- API keys are encrypted at rest on the server with AES-256-GCM. The browser also keeps a local copy for autofill; clear site data on shared devices.
- Uploaded images stay in a private Supabase Storage bucket and are served through short-lived signed URLs.
- If you find a security issue, follow [SECURITY.md](./SECURITY.md) instead of opening a public issue.

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md). The community edition must stay independently buildable and self-contained.

## License

MIT. See [LICENSE](./LICENSE).
