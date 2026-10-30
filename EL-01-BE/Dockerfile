# syntax=docker/dockerfile:1

FROM oven/bun:1.2.19-slim AS base
WORKDIR /usr/src/app

FROM base AS deps
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --no-cache

FROM deps AS build
COPY . .
RUN bun run build

FROM base AS production
RUN addgroup --system --gid 1001 bunjs && adduser --system --uid 1001 bunjs
WORKDIR /usr/src/app

COPY --from=build --chown=bunjs:bunjs /usr/src/app/dist ./dist
COPY --from=build /usr/src/app/package.json ./
COPY --from=build /usr/src/app/bun.lock ./

RUN bun install --frozen-lockfile --production --no-cache && \
        rm -rf /usr/src/app/node_modules /usr/src/app/.bun

RUN mkdir -p logs && chown -R bunjs:bunjs logs

USER bunjs
EXPOSE 3000

ENV NODE_ENV=production \
        PORT=3000 \
        BUN_ENV=production

CMD ["bun", "run", "dist/index.js"]
