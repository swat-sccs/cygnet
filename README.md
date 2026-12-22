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

## Health check

`GET /api/health` returns 200 when both the ITS student data and Cygnet's own
database answer, and 503 otherwise. The container log says which one failed.
Point an uptime monitor at it.

## Registry API

Cygnet is where SCCS keeps track of who is a current student, so other services
ask it instead of keeping their own copies. All routes are under
`/api/registry` and return JSON.

| Route | Returns |
| --- | --- |
| `POST students/search` `{"query", "limit"?}` | Students whose shown name or uid matches |
| `POST students/lookup` `{"uids": [...]}` | The given uids, split into `students`, `withheld` and `notFound` |
| `GET summary` | Head counts by class year |

A student is only ever `uid`, `name` and `classYear`. Housing, photos and
pronouns are not exposed and cannot be searched. Students who turned off "Show
profile" are left out of search; a lookup lists their uid under `withheld`, so
that a service does not take them for someone who has left. If the overlay
database is down, every request fails rather than ignoring those settings.

Callers are services, not people. Each one signs in to Keycloak with its own
client (the client credentials grant) and needs the `registry-reader` role of
Cygnet's client. To set up a service, in the Keycloak admin console:

1. Clients > Cygnet's client > Roles: create `registry-reader` (once).
2. Clients > the service's client > Settings: turn on "Service accounts roles".
3. Same client > Service accounts roles > Assign role > filter by clients:
   assign Cygnet's `registry-reader`.

Removing the role cuts the service off as soon as its current token expires.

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
