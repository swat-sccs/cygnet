# Cygnet

The Swarthmore student directory, by SCCS. Next.js (App Router) reading the
ITS `student_data` table (read-only) plus a MariaDB "overlay" (Prisma) where
students set a preferred name, photo and visibility.

Access: the directory is visible from the campus network (130.58.0.0/16) or
after signing in with Keycloak. Visibility settings are enforced on the server
(`lib/search.ts`), and photos are served only through the access-checked
`/photo/<uid>` route.

## Environment

| Variable | Purpose |
| --- | --- |
| `DB_HOST`, `DB_PORT` (default 3306), `DB_USER`, `DB_PASS`, `DB_NAME` | ITS database |
| `DATABASE_URL` | Overlay database (Prisma, MySQL/MariaDB) |
| `KEYCLOAK_ID`, `KEYCLOAK_SECRET`, `KEYCLOAK_ISSUER` | Keycloak client |
| `NEXTAUTH_URL`, `NEXTAUTH_SECRET` | next-auth |
| `PHOTOS_DIR` | Photo cache/upload directory (default `./photos`) |

## Development

UI only, no databases or Keycloak:

```sh
npm ci
CYGNET_MOCK=1 npm run dev
```

Full stack: `docker compose -f docker-compose.debug.yml up --build`, with a
`.env` providing the ITS database credentials (the ITS database only accepts
whitelisted hosts, e.g. through `ssh -L 3306:<its-db-host>:3306 gull`).

Checks: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` (also run
by CI).

## Deployment

Pushes to `v2` are mirrored to the SCCS GitLab, whose CI builds the image and
runs `docker stack deploy` with `docker-compose.yml` (Traefik in front).
