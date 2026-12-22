import type { JWTPayload } from "jose";

/** Client role on Cygnet's own Keycloak client that opens the registry API. */
export const READER_ROLE = "registry-reader";

/**
 * The calling Keycloak client, if a verified token carries the reader role for
 * Cygnet's client. Signature, issuer, audience and expiry are checked before
 * this runs (see ./auth).
 */
export function registryClient(payload: JWTPayload, cygnetClientId: string): string | null {
  const access = payload.resource_access as
    | Record<string, { roles?: unknown } | undefined>
    | undefined;
  const roles = access?.[cygnetClientId]?.roles;
  if (!Array.isArray(roles) || !roles.includes(READER_ROLE)) return null;
  return typeof payload.azp === "string" && payload.azp ? payload.azp : null;
}
