FROM public.ecr.aws/docker/library/node:26.14.0-bookworm-slim AS base
ENV NEXT_TELEMETRY_DISABLED=1
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
WORKDIR /workspace
COPY package.json ./
RUN --mount=type=cache,id=npm,target=/root/.npm \
    manager="$(node -p 'require("./package.json").packageManager')" \
    && npm install --global --no-audit --no-fund --ignore-scripts "$manager" \
    && test "pnpm@$(pnpm --version)" = "$manager"

FROM base AS dependencies
ENV CI=true pnpm_config_store_dir=/pnpm/store
COPY .npmrc pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/ui/package.json apps/ui/package.json
COPY packages/types/package.json packages/types/package.json
COPY packages/screenshots/package.json packages/screenshots/package.json
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile --fetch-timeout=300000 --network-concurrency=8

FROM dependencies AS development
CMD ["pnpm", "--filter", "@org-tools/ui", "dev"]

FROM development AS toolbox
RUN apt-get update \
    && apt-get install -y --no-install-recommends git \
    && rm -rf /var/lib/apt/lists/*

FROM toolbox AS browser
ENV PLAYWRIGHT_BROWSERS_PATH=/ms-playwright
RUN pnpm --filter @org-tools/screenshots exec playwright install --with-deps chromium

FROM dependencies AS build
ARG TARGETARCH
COPY tsconfig.json ./
COPY packages/types/ packages/types/
COPY apps/ui/ apps/ui/
# The standalone migration script imports pg by name, outside Turbopack's hashed module aliases.
RUN --mount=type=cache,id=org-tools-next-${TARGETARCH},target=/workspace/apps/ui/.next/cache,sharing=locked \
    pnpm --filter @org-tools/ui build \
    && cp -P -n apps/ui/node_modules/pg apps/ui/.next/standalone/apps/ui/node_modules/

FROM public.ecr.aws/docker/library/node:26.14.0-bookworm-slim AS runtime
ENV HOSTNAME=0.0.0.0
ENV NODE_ENV=production
ENV PORT=3000
WORKDIR /app
RUN groupadd --gid 10001 orgtools && useradd --uid 10001 --gid 10001 --no-create-home --shell /usr/sbin/nologin orgtools
COPY --from=build --chown=orgtools:orgtools /workspace/apps/ui/.next/standalone ./
COPY --from=build --chown=orgtools:orgtools /workspace/apps/ui/.next/static ./apps/ui/.next/static
COPY --from=build --chown=orgtools:orgtools /workspace/apps/ui/public ./apps/ui/public
COPY --from=build --chown=orgtools:orgtools /workspace/apps/ui/scripts/credential-seal.mjs ./apps/ui/scripts/credential-seal.mjs
COPY --from=build --chown=orgtools:orgtools /workspace/apps/ui/scripts/migrate-postgres.mjs ./apps/ui/scripts/migrate-postgres.mjs
COPY --from=build --chown=orgtools:orgtools /workspace/apps/ui/migrations ./apps/ui/migrations
USER 10001:10001
RUN node -e "require('node:module').createRequire('/app/apps/ui/scripts/migrate-postgres.mjs')('pg')"
EXPOSE 3000
CMD ["node", "apps/ui/server.js"]
