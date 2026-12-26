# Example Site — same two-stage layout as another project's Dockerfile.
# The build needs NO database, secrets or runtime settings (manifest/sitemap/robots/OG image render per request);
# everything is read at runtime from the env file the container is started with (template: .env.production.example;
#   docker run --env-file .env.production … / compose env_file: .env).
#   docker build -t registry.example.com/nook-next:latest .

# Stage 1: builder — installs deps (site + CMS panel) and builds the standalone server
FROM node:24-alpine AS builder
WORKDIR /app

# optional: default public-site design until one is picked in the CMS (Website settings → Design)
ARG SITE_TEMPLATE=minimal
ENV SITE_TEMPLATE=$SITE_TEMPLATE
ENV NEXT_TELEMETRY_DISABLED=1

# Copy dependency manifests and install (lockfiles → reproducible builds). Install scripts are skipped here
# because `postinstall` needs the full source; `npm run build` below runs prisma generate + the client build.
COPY package.json package-lock.json ./
COPY panel/package.json panel/package-lock.json ./panel/
RUN npm ci --ignore-scripts && npm ci --prefix panel

# Copy source code and build:
# prisma generate → site script + design CSS → CMS panel (public/admin) → next build → standalone folder
COPY . .
RUN npm run build

# Stage 2: minimal production runner — only the standalone output (server.js + traced node_modules,
# public/ incl. the CMS panel, and .next/static, already copied in by scripts/standalone.mjs)
FROM node:24-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
# resized-image cache (mount a volume here to keep it across restarts)
RUN mkdir -p .next/cache && chown -R nextjs:nodejs .next/cache

USER nextjs

EXPOSE 3012
ENV PORT=3012
ENV HOSTNAME="0.0.0.0"

CMD ["node", "server.js"]
