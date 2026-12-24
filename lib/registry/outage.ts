import { errors } from "jose";

/**
 * Whether checking a token failed because of Keycloak and not because of the
 * token. jose reports an error page instead of signing keys as a plain
 * JOSEError, and connection failures as other error types.
 */
export function isKeycloakOutage(error: unknown): boolean {
  return (
    !(error instanceof errors.JOSEError) ||
    error instanceof errors.JWKSTimeout ||
    error instanceof errors.JWKSInvalid ||
    error.code === "ERR_JOSE_GENERIC"
  );
}
