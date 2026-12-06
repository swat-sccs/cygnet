# Bookworm (not slim): Prisma's engines need OpenSSL and sharp needs glibc.
FROM node:22-bookworm
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1
WORKDIR /usr/src/app
RUN chown node:node /usr/src/app
USER node

# Install dependencies first so this layer is cached when only source changes.
COPY --chown=node:node package.json package-lock.json ./
RUN npm ci && npm cache clean --force

COPY --chown=node:node . .
RUN npx prisma generate && npm run build

# Leave ports for compose (Traefik talks to 3000).
CMD ["npm", "start"]
