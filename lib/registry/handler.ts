import { RegistryAuthError, requireRegistryClient } from "./auth";

/** Thrown by a route when the caller's input is unusable. */
export class BadRequest extends Error {}

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/**
 * Authenticate a service, run the route, and turn failures into JSON.
 *
 * Any error, including losing the overlay database that holds students'
 * privacy settings, fails the whole request. Partial data is never returned.
 */
export function registryRoute(name: string, run: (request: Request) => Promise<unknown>) {
  return async (request: Request): Promise<Response> => {
    try {
      const client = await requireRegistryClient(request);
      const body = await run(request);
      console.log(`registry: ${client} ${name}`);
      return json(body);
    } catch (error) {
      if (error instanceof RegistryAuthError) return json({ error: error.message }, error.status);
      if (error instanceof BadRequest) return json({ error: error.message }, 400);
      console.error(`registry: ${name} failed:`, (error as Error).message);
      return json({ error: "Registry unavailable" }, 503);
    }
  };
}
