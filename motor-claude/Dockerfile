# Motor de agentes en PRODUCCIÓN (MODO_CLAUDE=produccion, ANTHROPIC_API_KEY obligatoria).
# npm ci SIN --omit=optional: el binario nativo de Claude Code llega como dependencia opcional.
FROM node:22-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json ./
COPY src ./src
ENV NODE_ENV=production MOTOR_CLAUDE_HOST=0.0.0.0 MOTOR_CLAUDE_PUERTO=3200
EXPOSE 3200
USER node
CMD ["npx", "tsx", "src/servidor.ts"]
