# Master Project Specification — Maldives Personal Finance Manager

## Overview
- **Target user:** Single primary user in the Maldives (UTC+5, Indian Ocean/Maldives, currency `MVR`).
- **Core problem:** Irregular, trip-based daily income (typically MVR 1,500–2,000/day, ~26 working days/month) across 4 accounts (BML, MIB 1, MIB 2, Cash), recurring work & personal obligations, MVR 19,800 informal debt, and MVR 0 starting savings.
- **Stack:** Cloudflare Pages (React + Vite + Tailwind PWA) + Cloudflare Workers (Hono API) + Cloudflare D1 (SQLite) + Cloudflare R2 (backups). Pure TypeScript financial engine in `packages/engine`.

## Architecture Principles
1. Integer **laari** (`1 MVR = 100 laari`) for all calculations and storage.
2. Strict separation: `packages/engine` has zero UI, DOM, or DB dependencies.
3. Strict workspace isolation: `workspace_mode` (`'real' | 'demo'`) on every domain record.
4. No silent mutations: Income allocations use Recommendation-and-Approval.
5. Full audit trail: Every create/edit/delete/restore writes to `audit_logs`.
6. Data confidence: Every figure is tagged `confirmed`, `estimated`, `unknown`, or `outdated`.
