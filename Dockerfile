# syntax=docker/dockerfile:1
FROM node:26-alpine@sha256:1901ffc4729c63a7d7da13cd16ed929906263dae22d7f6dad02bdbb0dd4ecad8 AS build
WORKDIR /app
COPY package.json bun.lock* package-lock.json* ./
RUN if [ -f bun.lock ]; then npm install -g bun@1.4.4 && bun install --frozen-lockfile; \
    else npm ci; fi
COPY tsconfig.json ./
COPY src ./src
RUN if [ -f bun.lock ]; then bun run build; else npx tsc -p tsconfig.json; fi

FROM node:26-alpine@sha256:1901ffc4729c63a7d7da13cd16ed929906263dae22d7f6dad02bdbb0dd4ecad8 AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY package.json ./
RUN if [ -f bun.lock ]; then npm install -g bun@1.4.4 && bun install --frozen-lockfile --production; \
    else npm ci --omit=dev; fi
COPY --from=build /app/dist ./dist
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD wget -q -O- http://127.0.0.1:8080/health || exit 1
CMD ["node", "dist/index.js"]
