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

1. Create a dedicated D1 database named `maldives-finance-db`; do not reuse another project's database.
2. Put its UUID in `apps/api/wrangler.toml` under `database_id`.
3. Apply remote migrations: `npm run db:migrate:remote --workspace=apps/api`.
4. Set the production Worker variable `APP_ENV=production` (for example, in Worker Settings → Variables and Secrets). If you later host the web app on a different origin, also set `APP_ORIGIN` to that exact origin.
5. Build and deploy both parts together from the repository root: `npm run deploy:cloudflare`.
6. The app is then available at the Worker URL. A custom domain can be attached later.

For local development, keep `APP_ENV=local`. Never commit secrets or reuse a production database for local tests. Apply migrations to a separate staging database before production.
