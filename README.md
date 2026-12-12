# Shree Samarth Distributors — website

The customer storefront and admin panel for Shree Samarth Distributors, a B2B
cosmetics and salon-supplies distributor. Parlours, salons and retailers register,
get verified by the team, then order at wholesale prices. Staff manage the
catalogue, stock and expiry dates, business verification, B2B pricing, orders and
support chat from `/admin`.

It talks to the Spring Boot API in
[`cosmetics-ecommerce-backend`](https://github.com/Hrishikeshkukade/cosmetics-ecommerce-backend).

## Quick start (whole app, with Docker)

The easiest way to see everything working is from the **backend** repository,
which starts the database, API, mail catcher and this website together:

```bash
cd cosmetics-ecommerce-backend
cp .env.example .env          # set the values it asks for
docker compose up --build
```

Then open http://localhost:5173 (website) and http://localhost:8025 (emails sent
by the app).

## Developing this website alone

Requirements: Node.js 22+, and the backend API running (by default on
`http://localhost:8083`).

```bash
npm ci
cp .env.example .env.local    # optional: point at another API, add business details
npm run dev                   # http://localhost:5173
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server with hot reload |
| `npm run build` | Type-check, then build the production files into `dist/` |
| `npm run preview` | Serve the built `dist/` locally |
| `npm test` | Unit and component tests (Vitest) |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript only |

## Settings (environment variables)

All settings are read **at build time** (see `.env.example`). Nothing secret
belongs here, because everything in a front-end build is public.

| Variable | Purpose |
| --- | --- |
| `VITE_API_BASE_URL` | Backend REST API, e.g. `https://api.example.com/api` |
| `VITE_WS_URL` | Live chat endpoint; defaults to the API URL with `/api` → `/ws` |
| `VITE_BUSINESS_EMAIL`, `VITE_BUSINESS_PHONE`, `VITE_BUSINESS_WHATSAPP`, `VITE_BUSINESS_ADDRESS`, `VITE_BUSINESS_GSTIN`, `VITE_BUSINESS_HOURS` | Contact details shown in the header, footer and contact page. Empty ones are simply hidden. |

## Pages

**Storefront:** home, catalogue (search, category/brand/price/stock filters,
sorting), product page (minimum order, "buy more, pay less" quantity prices),
brands, contact, cart, checkout (pay on delivery). Prices shown are the
signed-in business's own (tier discount, quantity slab, promotions), quoted by
the API; the API prices the order again when it is placed.

**Accounts:** register business (name, type, optional GSTIN, shop address), sign
in, my business (verification status, messages from the team, edit and
resubmit, history), my orders and order tracking (cancel while still pending),
saved items, live support chat, profile and password. Businesses can sign in
and fill a cart before approval, but only approved businesses can order.

**Admin (`/admin`, admins only):** dashboard, analytics, orders (status changes
follow the same rules as the server), businesses (review queue: start review,
ask for more details, approve, reject, suspend, reinstate, assign price tier,
full history), pricing (price tiers and their discounts, category/brand/store-wide
promotions), products (SKU, minimum order, quantity prices, low-stock alert level),
**inventory** (stock by batch and expiry date, receive stock, adjustments with a
reason, full stock history, reorder and expiry alerts), **product import** (Excel
template, preview of every change and problem before anything is saved, progress,
problems download), categories, brands, support chat inbox, admin team.

Role checks in the website only decide what is *shown*; every permission is
enforced again by the API.

## Technology, and why

| Choice | Why |
| --- | --- |
| React 19 + TypeScript | Widely known, typed API contracts catch mistakes before users do |
| Vite | Fast builds, simple config |
| Tailwind CSS 4 | One consistent design system without a large component library |
| React Router (lazy routes) | Each page loads only its own code; admin code never loads for shoppers |
| TanStack Query | Caching, retries and refetching of server data without hand-written state |
| Chart.js | Small, proven charts for the admin dashboard (loaded only on admin pages) |
| STOMP over SockJS | Matches the backend's live chat endpoint |
| Vitest + Testing Library | Fast tests that exercise components the way a user does |

## Project structure

```
src/
  api/          typed API types, endpoints and shared query hooks
  app/          router, providers, route error page
  components/   ui/ (buttons, forms, modals…), layout/ (header, footer, guards), product/
  features/     catalog, cart, checkout, auth, account, support, admin
  lib/          http client, auth session, formatting, toasts, form helpers
  test/         test setup and helpers
```

The cart is kept in the browser (`localStorage`) and re-checked against live
prices and stock before checkout; the server always re-validates the order.

## Deployment

- **Vercel:** import the repository, set the variables above, deploy.
  `vercel.json` already sends every route to the app.
- **Docker / any host:** `docker build --build-arg VITE_API_BASE_URL=https://api.example.com/api -t shree-samarth-web .`
  produces an nginx image with security headers and long-term caching of assets
  (`nginx.conf`).
