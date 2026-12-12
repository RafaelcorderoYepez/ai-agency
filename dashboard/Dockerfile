# Dashboard (Malla AI) en PRODUCCIÓN: next build + next start dentro del contenedor; solo lo alcanza Caddy
# por la red interna de docker compose (sin puerto publicado). Las variables salen de dashboard/.env.produccion.
FROM node:22-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:22-slim AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build && npm prune --omit=dev

FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1
COPY --from=build /app/package.json /app/package-lock.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/.next ./.next
COPY --from=build /app/public ./public
COPY --from=build /app/next.config.ts ./
EXPOSE 3100
USER node
CMD ["npx", "next", "start", "--hostname", "0.0.0.0", "--port", "3100"]
