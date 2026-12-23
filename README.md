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
1. Create a D1 database: `npx wrangler d1 create maldives-finance-db` and update `database_id` in `apps/api/wrangler.toml`.
2. Apply remote migrations: `npx wrangler d1 migrations apply maldives-finance-db --remote` (inside `apps/api`).
3. Deploy Worker API: `npm run deploy --workspace=apps/api`.
4. Deploy `apps/web/dist` to Cloudflare Pages.
