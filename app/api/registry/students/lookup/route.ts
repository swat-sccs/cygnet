import { BadRequest, registryRoute } from "@/lib/registry/handler";
import { lookupRegistry } from "@/lib/registry/students";
import { isValidUid } from "@/lib/uid";

export const dynamic = "force-dynamic";

const MAX_UIDS = 200;

/** POST, so that lists of students stay out of access logs. */
export const POST = registryRoute("lookup", async (request) => {
  const body = (await request.json().catch(() => null)) as { uids?: unknown } | null;
  const uids = body?.uids;
  if (!Array.isArray(uids) || uids.length > MAX_UIDS || !uids.every(isValidUid)) {
    throw new BadRequest(`uids must be a list of up to ${MAX_UIDS} student uids`);
  }
  return lookupRegistry(uids);
});
