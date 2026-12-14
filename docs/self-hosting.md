# Self-hosting GoDeeper

The community edition can run independently. You need Node.js 20+, npm and a Postgres database with Supabase Auth.

## 1. Database and Auth

### Option A: local Supabase

```bash
npx supabase start
```

Use the printed API URL, publishable key and service-role key. This repository's `supabase/config.toml` uses the Supabase default ports (`54321` for the API and `54322` for the database). Start Supabase before filling in the env files and running migrations below.

### Option B: hosted Supabase

Create a project, then use the project's Postgres connection string, API URL, publishable key and service-role key.

In Supabase, open Authentication → URL Configuration and set **Site URL** to your public frontend address, then add that address (for example `https://your-domain/**`) to the allowed redirect URLs. Otherwise confirmation and password-reset emails will point to `localhost`.

## 2. Backend

```bash
cd backend
npm install
cp .env.example .env
```

Fill in:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Postgres connection string |
| `SUPABASE_URL` | Supabase API URL |
| `SUPABASE_SECRET_KEY` | Service-role key, server-only |
| `SUPABASE_STORAGE_BUCKET` | Optional, default `godeeper-images`; created as a private bucket on first image upload |
| `ENCRYPTION_KEY` | 32-byte hex key for encrypting user API keys |
| `ADMIN_EMAILS` | Comma-separated admin emails |
| `CORS_ORIGINS` | Frontend origin(s), comma-separated |

Optional: `JEV_*` for question-depth evaluation, `OXR_*` for note OCR.

Run migrations and seed the plan rows:

```bash
npm run db:migrate
npm run db:seed
npm run dev
```

`GET /health` returns JSON with `status`, `version`, `uptimeSeconds`, `dbOk`, and `timestamp`; `dbOk` is `true` when the database connection works.

## 3. Frontend

```bash
cd ../frontend
npm install
cp .env.example .env.local
```

Fill in:

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_API_URL` | Backend base URL |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase API URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable (anon) key |
| `NEXT_PUBLIC_ADMIN_EMAILS` | Optional admin email list |
| `NEXT_PUBLIC_EXTENSIONS_URL` | Optional; base URL for the optional extension client. Leave empty when no extension is installed. |
| `NEXT_PUBLIC_EARLY_ACCESS_URL` | Optional; when set, the top bar shows an early-access link. |

```bash
npm run dev
```

Open `http://localhost:3000`.

The extension layer is disabled by default: the backend mounts no extra routes and every frontend slot returns `null`. See [Optional extension layer](./extensions.md) if you want to install an implementation.

## 4. Production build

```bash
cd backend
npm run build
npm start

cd ../frontend
npm run build
npm start
```

`npm run build` in `backend/` type-checks the project and bundles the server into `dist/index.js`; `npm start` runs that bundle. Keep the repository layout when deploying: the backend depends on `packages/extensions-stub` through a `file:` dependency, so copying only `backend/` is not enough.

Put both services behind HTTPS. Set `CORS_ORIGINS` to the public frontend origin. Do not expose the backend service-role key or `ENCRYPTION_KEY` to the browser.

The public landing page is `frontend/public/landing.html` and is served at `/landing.html` by the same Next.js deployment. Its product links use `/`, so deploy it together with the app (or adjust the links if you host it as a separate static site).

## 5. Security checklist

- `.env` and `.env.local` are never committed.
- `SUPABASE_SECRET_KEY` only exists on the server.
- `ENCRYPTION_KEY` is backed up; losing it makes stored user API keys unreadable.
- Database backups are enabled and tested.
- Admin emails are explicitly listed; there is no default admin password.
- You are the operator of your deployment: accounts, canvases, images, and AI keys stay in your database. The project maintainers do not receive them.
- Replace the legal placeholders (`operator`, `email`, `jurisdiction`) in `frontend/src/lib/legal-content.ts` before a public deployment.
- Run a secret scan before every deployment.

## 6. Go-live checklist

- Build both apps from a clean install: `npm ci && npm run build`.
- Backend: set `CORS_ORIGINS` to the exact public frontend origin, not `*`.
- Frontend: set `NEXT_PUBLIC_API_URL` to the public backend URL and `NEXT_PUBLIC_SUPABASE_URL` / publishable key to the production project.
- Set `ADMIN_EMAILS` to real operators; there is no default admin password.
- Back up `ENCRYPTION_KEY` and the database before the first production start.
- Open `/health` and confirm `dbOk: true`.
- Open `/`, `/landing.html`, `/privacy`, `/terms`; register a test account; create a canvas; save, reload, publish, and open the public link.
- Confirm `/auth/me` has no membership or capability fields.
- Configure the early-access link only if you have a real form URL.

## 7. Known limitations

- AI runs in BYOK mode: each user configures their own model provider.
- Hosted AI, payments, and team collaboration are not included.
- The admin surface is intentionally minimal; some operational settings are read-only.
- There is no canvas recycle bin; deleted canvases are purged after the retention window.
- OCR and question-depth evaluation work only when the operator configures the corresponding third-party service.

## Updating

Pull the latest `main`, run `npm install` in both apps, apply new migrations with `npm run db:migrate`, then rebuild. Review `CHANGELOG.md` for user-visible changes.
