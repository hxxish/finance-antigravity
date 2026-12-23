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

The web app and API are separate deployments. Do not point the finance app at another project's D1 database.

1. Create a dedicated D1 database named `maldives-finance-db` and put its UUID in `apps/api/wrangler.toml`.
2. Apply remote migrations: `npm run db:migrate:remote --workspace=apps/api` (or `npx wrangler d1 migrations apply maldives-finance-db --remote` from `apps/api`).
3. Set the API Worker's `APP_ORIGIN` to the exact deployed web origin (for example, your Cloudflare Pages URL). In production, credentialed CORS requests from other origins are rejected.
4. Deploy the Worker API: `npm run deploy --workspace=apps/api`.
5. Build the web app with `VITE_API_BASE_URL=https://<your-api-worker-domain>` and deploy `apps/web/dist` to Cloudflare Pages. Leave the variable empty only when the API is served from the same origin.
6. Configure the Pages build command as `npm ci && npm run build:web`, with output directory `apps/web/dist`.

Set `APP_ENV=production` for the deployed API. Keep credentials and tokens in Cloudflare secrets, never in Git. Apply migrations to a separate staging database before production.
