# Slim has the glibc that sharp needs; Prisma's engines also need OpenSSL.
FROM node:22-bookworm-slim AS base
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*
ENV NEXT_TELEMETRY_DISABLED=1
WORKDIR /usr/src/app

# Install dependencies first so this layer is cached when only source changes.
FROM base AS deps
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
# The standalone build leaves out the Prisma command that runs the migrations.
RUN npm install --prefix /opt/prisma "prisma@$(node -p "require('./node_modules/prisma/package.json').version")"

FROM base AS build
COPY --from=deps /usr/src/app/node_modules ./node_modules
COPY . .
RUN npx prisma generate && npm run build

# The final image has only the files the server uses.
FROM base
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000
COPY --from=deps /opt/prisma /opt/prisma
COPY --from=build --chown=node:node /usr/src/app/.next/standalone ./
COPY --from=build --chown=node:node /usr/src/app/.next/static ./.next/static
COPY public ./public
COPY prisma ./prisma
# Compose mounts the photo volume here.
COPY --chown=node:node photos ./photos
USER node

# Leave ports for compose (Traefik talks to 3000).
CMD ["sh", "-c", "/opt/prisma/node_modules/.bin/prisma migrate deploy && exec node server.js"]
