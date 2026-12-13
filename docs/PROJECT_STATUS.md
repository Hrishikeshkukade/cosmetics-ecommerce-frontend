# Frontend status

The full project status, roadmap and owner to-do list live in the **backend repo**:
`cosmetics-ecommerce-backend/docs/PROJECT_STATUS.md`. This file only lists what the frontend contains.
**Update it (and the backend one) after every piece of work.**

Last updated: after Phase 12: frontend CI added (`.github/workflows/ci.yml`); deploy steps are in backend `docs/DEPLOY_GUIDE.md` (click-by-click) and `docs/RUNBOOK.md` (Vercel: set `VITE_API_BASE_URL` and `VITE_WS_URL`, redeploy).

## Areas
| Area | Where | State |
|---|---|---|
| Storefront, cart, checkout | `src/features/catalog`, `cart`, `checkout` | Done. Checkout offers pay on delivery, credit account (when enabled) and the test gateway; sends an `Idempotency-Key`. |
| Account | `src/features/account` | Orders (history, payment info, pay now/retry in test mode, GST invoice download, return request), business, saved, support, profile. |
| Returns (customer) | `src/features/returns` | `/account/returns`, `/account/returns/:id` (cancel, reply to evidence request). |
| Credit (customer) | `src/features/credit` | `/account/credit` (limit, outstanding, available, overdue, ledger). |
| Admin | `src/features/admin` | Orders (new Packed / Out for delivery steps, history, invoice), returns (`ReturnsAdminPages.tsx`), credit (`CreditAdminPages.tsx`), products (GST % + HSN), businesses, pricing, inventory, imports, audit, team. |
| Notifications | `src/components/layout/NotificationBell.tsx`, `features/admin/EmailLogPage.tsx` | Bell in the shop and admin headers (polls every 30 s), admin `/admin/email-log`. |
| Assistant | `features/assistant/AssistantPage.tsx` (routes `/account/assistant`, `/admin/assistant`), `ProductPage` "Customers also buy" | Done. Cards/tables come from the server; Add to cart and "Add all to cart…" (with confirmation) are the only ways anything reaches the cart. e2e `e2e/phase9`. |
| Medivision exchange | `OrdersPage` (Export for billing software, Excel/CSV), `ImportPage` (accepts .xlsx/.xls/.csv) | Done. |
| Free scheme | `ProductFormPage` (Scheme: buy / get free, both or neither), `cartReducer.freeUnits`, cart, checkout, product page, order detail pages | Done. Server decides and enforces stock (409); the UI does not clamp quantity to stock minus free units. |
| Dashboards | `features/account/DashboardPage.tsx` (`/account/dashboard`), `features/admin/DashboardPage.tsx`, `CountBars` in `charts.tsx` | Done. Customer: spend, open orders, credit, reorder, suggestions. Admin: orders/day, sign-ups/month, top products/brands, pending returns, overdue credit. |
| Search suggestions | `SearchBox` in `components/layout/StoreLayout.tsx` | Done. Debounced, 2+ letters, ARIA combobox, keyboard. |
| Accessibility | all | axe-core (WCAG A/AA serious+critical) clean and no sideways scroll at 360 px and 1280 px on 14 pages (`e2e/phase10`). Rules: grey text no lighter than stone-500, white text on orange uses accent-700+, charts need `role=img` + label, scrollable regions need `tabIndex=0`. |
| Auth/session | `src/lib/session.ts`, `auth.tsx`, `http.ts` | Memory-only access token, silent refresh from the HttpOnly cookie. |

## Commands
```
npm ci
npm run lint && npx tsc -b --noEmit && npm test && npm run build     # 77 tests
VITE_API_BASE_URL=http://localhost:8083/api npm run build && npx vite preview --port 5173
NODE_PATH=$(npm root -g) node e2e/phase5/e2e.cjs     # also e2e/phase10 (needs `npm i axe-core` in /tmp/axe), e2e/phase9, e2e/phase6, e2e/phase4, e2e/security (needs the backend stack, see e2e/README.md)
```

## Conventions
- Never rely on frontend role checks; the server decides.
- Server timestamps are UTC without zone: use `formatDateTime`; date-only values use `formatDay`/`formatDate`.
- Order/payment/return labels live in `src/lib/format.ts` (must list every backend enum value; a unit test checks the order statuses).
- Extra request headers go through `request(..., { headers })` (used for `Idempotency-Key`); the backend CORS list must allow any new header.
- The cart is kept in `localStorage` and is cleared on sign-out only after the sign-in restore has finished (`ready`).

## Open items
- Real online payments (Razorpay) are not built; the "Pay online" option appears only when the backend test gateway is on.
- Live push (WebSocket) for the bell: not built; it polls.
- Product import has no GST/HSN columns yet.
