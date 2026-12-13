# Frontend guide for Claude

React 19 + TypeScript + Vite + Tailwind 4 + TanStack Query, for Shree Samarth Distributors (B2B cosmetics).
Project rules, status and roadmap live in the **backend repo**: `cosmetics-ecommerce-backend/CLAUDE.md`
and `docs/PROJECT_STATUS.md`. Read them first.

Checks before committing: `npm run lint && npx tsc -b --noEmit && npm test && npm run build`.
Browser walkthroughs: `e2e/README.md`. Server roles are authoritative; never rely on frontend role checks.
Server timestamps are UTC without a zone (see `src/lib/format.ts`); date-only values use `formatDay`.

**Keep `CLAUDE.md` and `docs/PROJECT_STATUS.md` current in BOTH repos, every time.** After every
piece of work (not only at the end of a phase): update the status table, open items, known facts and
commands, in the backend repo AND the frontend repo (frontend `CLAUDE.md` points to the backend docs
but must still reflect new commands, folders and conventions). Commit and push both repos together.

Frontend status file: `docs/PROJECT_STATUS.md` (this repo). Overall status: backend `docs/PROJECT_STATUS.md`.

Status of this repo's areas (Phase 5 added: checkout payment choice, order history/invoice/returns, credit and returns pages for customer and admin, GST/HSN on the product form; e2e in `e2e/phase5`; Phase 6: notification bell in both headers, admin email log, e2e in `e2e/phase6`; free-scheme fields on the product form, "+N free" in cart/checkout/orders via `freeUnits` in `cartReducer.ts`; Phase 7 is backend-only; Phase 9: assistant page + "Customers also buy", orders export and .csv/.xls import for Medivision, e2e in `e2e/phase9`; Phase 10: customer dashboard `/account/dashboard`, richer admin dashboard (`CountBars` in `charts.tsx`), header search suggestions, a11y fixes: charts have `role=img` labels, `Table` scroll regions are focusable, text greys >= stone-500, white-on-orange uses accent-700; grids use `minmax(0,..)`; audit with `e2e/phase10`); load test lives in the backend repo (`loadtest/`), no frontend change; Phase 12: `.github/workflows/ci.yml` runs lint, tsc, tests, build on every push; deploy steps in backend `docs/DEPLOY_GUIDE.md` (Vercel: `VITE_API_BASE_URL`, `VITE_WS_URL`, production branch, redeploy after env changes) and `docs/RUNBOOK.md`: auth/session (Phase 2, memory token + silent refresh), admin audit page, e2e walkthroughs in `e2e/phase4`, `e2e/security`, `e2e/phase5`.
