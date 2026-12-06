import { headers } from "next/headers";
import { auth } from "./auth";
import { MOCK_ENABLED } from "./mock";

/**
 * Client IP as reported by the reverse proxy (Traefik). Traefik discards
 * forwarded headers from untrusted clients and appends the peer address, so
 * the first X-Forwarded-For entry is the connecting client.
 */
export async function clientIp(): Promise<string | null> {
  const h = await headers();
  const forwardedFor = h.get("x-forwarded-for");
  const ip = forwardedFor ? forwardedFor.split(",")[0] : h.get("x-real-ip");
  return ip?.trim() || null;
}

function parseIPv4(ip: string): number[] | null {
  const v4 = ip.replace(/^::ffff:/i, "");
  const parts = v4.split(".");
  if (parts.length !== 4) return null;
  const octets = parts.map((p) => (/^\d{1,3}$/.test(p) ? Number(p) : NaN));
  return octets.every((o) => o >= 0 && o <= 255) ? octets : null;
}

/**
 * Swarthmore's network (130.58.0.0/16) and private Docker networks
 * (172.16.0.0/12) may browse without signing in.
 */
export function isTrustedNetwork(ip: string | null): boolean {
  const o = ip ? parseIPv4(ip) : null;
  if (!o) return false;
  if (o[0] === 130 && o[1] === 58) return true;
  if (o[0] === 172 && o[1] >= 16 && o[1] <= 31) return true;
  return false;
}

/** May the current request view directory data? */
export async function canViewDirectory(): Promise<boolean> {
  if (MOCK_ENABLED) return true;
  if (isTrustedNetwork(await clientIp())) return true;
  return Boolean((await auth())?.user);
}
