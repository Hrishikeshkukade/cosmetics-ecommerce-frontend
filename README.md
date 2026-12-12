# Shree Samarth Distributors — Frontend

The web app for Shree Samarth Distributors, a B2B cosmetics and salon-supplies
distributor. Built with React 19, Vite, Tailwind CSS and React Router.

The backend is in the `cosmetics-ecommerce-backend` repository. Its README
shows how to run the whole platform with `docker compose up --build`.

## Develop

```bash
cp .env.example .env.local   # point VITE_API_BASE_URL at your backend
npm install
npm run dev                  # http://localhost:5173
```

| Variable | Purpose | Default |
|---|---|---|
| `VITE_API_BASE_URL` | Backend REST API | `http://localhost:8083/api` |
| `VITE_WS_URL` | WebSocket (SockJS) endpoint for live chat | API URL with `/api` replaced by `/ws` |
| `VITE_SUPPORT_EMAIL` | Address shown by the help assistant | `support@shreesamarthdistributors.com` |

These values are baked in when the app is **built**. Set them in Vercel, or
pass them as Docker build arguments.

## Check

```bash
npm run lint
npm run build
```

## Docker

```bash
docker build -t shree-samarth-frontend \
  --build-arg VITE_API_BASE_URL=https://api.example.com/api .
docker run -p 8080:80 shree-samarth-frontend
```

nginx serves the build. It falls back to `index.html` so that client-side
routes work, and it caches the hashed assets for a long time.
