# Build: pnpm and Next run on Node.js, on Debian as the runner: the output carries the binaries of sharp
FROM node:24-bookworm-slim AS build
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY backend/package.json ./backend/
COPY frontend/package.json ./frontend/
RUN pnpm install --frozen-lockfile --filter frontend
COPY frontend ./frontend
ENV NEXT_TELEMETRY_DISABLED=1
RUN pnpm --filter frontend build

# Runner: Bun runs the standalone server of Next
FROM oven/bun:1.5.0-slim
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=build --chown=1000:1000 /app/frontend/.next/standalone ./
COPY --from=build --chown=1000:1000 /app/frontend/.next/static ./frontend/.next/static

# The bun user of the image, by its uid: Kubernetes checks runAsNonRoot only with a number
USER 1000
EXPOSE 80
ENV PORT=80
ENV HOSTNAME="0.0.0.0"
CMD ["bun", "frontend/server.js"]
