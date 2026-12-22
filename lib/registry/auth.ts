import { createRemoteJWKSet, errors, jwtVerify } from "jose";
import { registryClient } from "./claims";

export class RegistryAuthError extends Error {
  constructor(public readonly status: 401 | 403) {
    super(status === 401 ? "Unauthorized" : "Forbidden");
  }
}

let keys: ReturnType<typeof createRemoteJWKSet> | undefined;

function realm() {
  const issuer = process.env.KEYCLOAK_ISSUER?.replace(/\/$/, "");
  const audience = process.env.KEYCLOAK_ID;
  if (!issuer || !audience) throw new Error("Keycloak is not configured");
  keys ??= createRemoteJWKSet(new URL(`${issuer}/protocol/openid-connect/certs`), {
    timeoutDuration: 5_000,
  });
  return { issuer, audience, keys };
}

/** Verify the caller's Keycloak access token and return its client id. */
export async function requireRegistryClient(request: Request): Promise<string> {
  const token = /^Bearer (\S+)$/i.exec(request.headers.get("authorization") ?? "")?.[1];
  if (!token) throw new RegistryAuthError(401);

  const { issuer, audience, keys } = realm();
  let client: string | null;
  try {
    const { payload } = await jwtVerify(token, keys, {
      issuer,
      algorithms: ["RS256"],
    });
    // Keycloak lists Cygnet as an audience only for tokens that hold one of
    // its roles, so a valid token without the audience lacks the role.
    const audiences = [payload.aud ?? []].flat();
    client = audiences.includes(audience) ? registryClient(payload, audience) : null;
  } catch (error) {
    // Keycloak being unreachable is an outage, not a bad token.
    if (error instanceof errors.JWKSTimeout || !(error instanceof errors.JOSEError)) throw error;
    throw new RegistryAuthError(401);
  }
  if (!client) throw new RegistryAuthError(403);
  return client;
}
