# Browser walkthroughs

Plain Playwright scripts (not part of `npm test`). Run against a local stack:
backend on :8083 (local profile, `docker compose up postgres mailpit -d`), frontend built with
`VITE_API_BASE_URL=http://localhost:8083/api` and served by `npx vite preview --port 5173`.

    node e2e/phase4/e2e.cjs     # inventory, FEFO, adjustments, import, alerts, mail

Needs `playwright` and Python 3 with `openpyxl`. Screenshots land beside the script (git-ignored).
