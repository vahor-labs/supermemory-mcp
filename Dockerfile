# syntax=docker/dockerfile:1@sha256:572cebbc2b15e6f84c077742952674889cb63cd5e9b80abdffcbe587b6f19183
FROM node:22-alpine@sha256:ffa7e4953a77541cb9a9fc153ef4a55087b4d2c6af82fe8395b95beff5465f91 AS build
WORKDIR /app
COPY package.json bun.lock* package-lock.json* ./
RUN if [ -f bun.lock ]; then npm install -g bun@1.4.4 && bun install --frozen-lockfile; \
    else npm ci; fi
COPY tsconfig.json ./
COPY src ./src
RUN if [ -f bun.lock ]; then bun run build; else npx tsc -p tsconfig.json; fi

FROM node:22-alpine@sha256:ffa7e4953a77541cb9a9fc153ef4a55087b4d2c6af82fe8395b95beff5465f91 AS runtime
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
