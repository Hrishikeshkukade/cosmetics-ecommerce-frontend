# Browser walkthroughs

Plain Playwright scripts (not part of `npm test`). Run against a local stack:
backend on :8083 (local profile, `docker compose up postgres mailpit -d`), frontend built with
`VITE_API_BASE_URL=http://localhost:8083/api` and served by `npx vite preview --port 5173`.

    node e2e/phase4/e2e.cjs     # inventory, FEFO, adjustments, import, alerts, mail
    node e2e/security/e2e.cjs   # sign-in cookie, lockout, email verification, audit page
    node e2e/phase5/e2e.cjs     # credit order, online test payment, lifecycle, invoice PDF, return + refund
    node e2e/phase6/e2e.cjs     # bell, unread count, plain-word order updates, admin bell, email log
    node e2e/phase10/e2e.cjs    # dashboards, search suggestions, axe-core accessibility + 360px overflow audit (needs: mkdir /tmp/axe && cd /tmp/axe && npm i axe-core)
    node e2e/phase9/e2e.cjs     # assistant (cards, confirm before cart, refusals), admin assistant, Medivision export/CSV import

Needs `playwright` and Python 3 with `openpyxl`. Screenshots land beside the script (git-ignored).
