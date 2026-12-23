# Rufiyaa Ledger — Personal Finance Manager (Maldives)

A personal financial management PWA built for irregular, trip-based income in the Maldives (`MVR`, `UTC+5`).

## Architecture
- `packages/engine/` — Pure, deterministic TypeScript financial engine (integer **laari** arithmetic, zero DOM/DB dependencies) + Vitest suite.
- `apps/api/` — Cloudflare Worker (Hono) + Cloudflare D1 (SQLite) + WebCrypto PBKDF2 single-user authentication.
- `apps/web/` — Mobile-first React + Vite + Tailwind CSS v4 PWA.
- `docs/` — Living specification, financial rules, schema, checklist, testing checklist, and progress log.

## Local Development

1. Apply local D1 migrations:
   ```bash
   npm run db:migrate:local --workspace=apps/api
   ```
2. Start the local Worker API (`http://127.0.0.1:8787`):
   ```bash
   npm run dev:api
   ```
3. Start the Vite frontend (`http://localhost:5173`):
   ```bash
   npm run dev:web
   ```

## Tests & Verification
```bash
npm run typecheck
npm test
npm run build:web
```

## Deploying to Cloudflare

The React PWA and API are served from the **same Worker origin**. This keeps the session cookie first-party and avoids cross-site cookie restrictions.

### One-time setup

1. Create a dedicated D1 database named `maldives-finance-db`; do not reuse another project's database.
2. Put its UUID in `apps/api/wrangler.toml` under `database_id`.
3. Create a Cloudflare API token scoped to this account with **D1 Read + Write**, **Workers Scripts Write**, and **Account Settings Read**.
4. In GitHub, open **Settings → Secrets and variables → Actions → New repository secret**. Name it `CLOUDFLARE_API_TOKEN` and paste the token there (never commit it or paste it into chat).
5. The production deploy workflow runs on pushes to `main`. It typechecks, tests, applies any pending remote D1 migrations, builds the web app, and deploys the Worker with `APP_ENV=production`.

### Manual deployment

From the repository root, with the same Cloudflare token available in your shell:

```bash
npm ci
npm run typecheck
npm test
npm run db:migrate:remote --workspace=apps/api
npm run deploy:cloudflare
```

The app is served from the Worker URL (for example, `https://maldives-finance-api.<your-subdomain>.workers.dev`). A custom domain can be attached later.

For local development, keep `APP_ENV=local`. Never commit secrets or reuse a production database for local tests. Apply migrations to a separate staging database before production.
