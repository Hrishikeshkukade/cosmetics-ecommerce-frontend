# ---- build ---------------------------------------------------------
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
# Vite bakes these into the bundle at build time
ARG VITE_API_BASE_URL=http://localhost:8083/api
ARG VITE_WS_URL=
ARG VITE_BUSINESS_EMAIL=
ARG VITE_BUSINESS_PHONE=
ARG VITE_BUSINESS_WHATSAPP=
ARG VITE_BUSINESS_ADDRESS=
ARG VITE_BUSINESS_GSTIN=
ARG VITE_BUSINESS_HOURS=
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL \
    VITE_WS_URL=$VITE_WS_URL \
    VITE_BUSINESS_EMAIL=$VITE_BUSINESS_EMAIL \
    VITE_BUSINESS_PHONE=$VITE_BUSINESS_PHONE \
    VITE_BUSINESS_WHATSAPP=$VITE_BUSINESS_WHATSAPP \
    VITE_BUSINESS_ADDRESS=$VITE_BUSINESS_ADDRESS \
    VITE_BUSINESS_GSTIN=$VITE_BUSINESS_GSTIN \
    VITE_BUSINESS_HOURS=$VITE_BUSINESS_HOURS
RUN npm run build

# ---- serve ---------------------------------------------------------
FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1/ >/dev/null || exit 1
