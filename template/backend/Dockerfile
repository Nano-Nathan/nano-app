# Dependencies: pnpm runs on Node.js
FROM node:24-bookworm-slim AS deps
WORKDIR /app
RUN corepack enable

# Production dependencies of the backend only
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY backend/package.json ./backend/
COPY frontend/package.json ./frontend/
RUN pnpm install --frozen-lockfile --prod --filter backend

# Runner: Bun runs the TypeScript as is
FROM oven/bun:1.5.0-slim
WORKDIR /app
COPY --from=deps /app ./
COPY backend ./backend
WORKDIR /app/backend
ENV NODE_ENV=production

# The bun user of the image, by its uid: Kubernetes checks runAsNonRoot only with a number
USER 1000
EXPOSE 3000
CMD ["bun", "src/app.ts"]
