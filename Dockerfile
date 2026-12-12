# syntax=docker/dockerfile:1@sha256:572cebbc2b15e6f84c077742952674889cb63cd5e9b80abdffcbe587b6f19183

FROM oven/bun:1@sha256:7c8e62d7fb0b0b5178cc4396ed24f026591ddbff6ce654ff1022acf195bb581b AS base

WORKDIR /app

COPY package.json bun.lock ./

FROM base AS build

RUN bun install --frozen-lockfile

COPY tsconfig.json ./
COPY src ./src

RUN bun check

FROM base AS runtime

ENV NODE_ENV=production

RUN bun install --frozen-lockfile --production

COPY --from=build /app/src ./src

USER bun
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD bun -e "fetch('http://127.0.0.1:' + process.env.PORT + '/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["bun", "run", "src/index.ts"]
