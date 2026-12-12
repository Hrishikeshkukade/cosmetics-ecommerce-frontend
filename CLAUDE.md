# Frontend guide for Claude

React 19 + TypeScript + Vite + Tailwind 4 + TanStack Query, for Shree Samarth Distributors (B2B cosmetics).
Project rules, status and roadmap live in the **backend repo**: `cosmetics-ecommerce-backend/CLAUDE.md`
and `docs/PROJECT_STATUS.md`. Read them first.

Checks before committing: `npm run lint && npx tsc -b --noEmit && npm test && npm run build`.
Browser walkthroughs: `e2e/README.md`. Server roles are authoritative; never rely on frontend role checks.
Server timestamps are UTC without a zone (see `src/lib/format.ts`); date-only values use `formatDay`.
