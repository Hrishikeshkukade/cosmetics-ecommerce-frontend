# Browser walkthroughs

Plain Playwright scripts (not part of `npm test`). Run against a local stack:
backend on :8083 (local profile, `docker compose up postgres mailpit -d`), frontend built with
`VITE_API_BASE_URL=http://localhost:8083/api` and served by `npx vite preview --port 5173`.

    node e2e/phase4/e2e.cjs     # inventory, FEFO, adjustments, import, alerts, mail
    node e2e/security/e2e.cjs   # sign-in cookie, lockout, email verification, audit page
    node e2e/phase5/e2e.cjs     # credit order, online test payment, lifecycle, invoice PDF, return + refund

Needs `playwright` and Python 3 with `openpyxl`. Screenshots land beside the script (git-ignored).
