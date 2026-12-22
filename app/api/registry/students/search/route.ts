import { BadRequest, registryRoute } from "@/lib/registry/handler";
import { searchRegistry } from "@/lib/registry/students";

export const dynamic = "force-dynamic";

const MIN_QUERY = 2;
const MAX_QUERY = 100;
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 25;

/** POST, so that students' names stay out of access logs. */
export const POST = registryRoute("search", async (request) => {
  const body = (await request.json().catch(() => null)) as {
    query?: unknown;
    limit?: unknown;
  } | null;
  const query = typeof body?.query === "string" ? body.query.trim() : "";
  if (query.length < MIN_QUERY || query.length > MAX_QUERY) {
    throw new BadRequest(`query must be ${MIN_QUERY} to ${MAX_QUERY} characters`);
  }
  const limit = body?.limit ?? DEFAULT_LIMIT;
  if (!Number.isInteger(limit) || (limit as number) < 1 || (limit as number) > MAX_LIMIT) {
    throw new BadRequest(`limit must be 1 to ${MAX_LIMIT}`);
  }
  return { students: await searchRegistry(query, limit as number) };
});
