/**
 * Swarthmore usernames are short alphanumeric strings. Anything else is
 * rejected before it can reach a file path or a query.
 */
const UID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;

const STUDENT_EMAIL_DOMAIN = "swarthmore.edu";

export function isValidUid(uid: unknown): uid is string {
  return typeof uid === "string" && UID_RE.test(uid) && !uid.includes("..");
}

/**
 * The ITS uid of the person behind a signed-in account, or null.
 *
 * SCCS usernames are chosen by students and differ from their ITS uid, so the
 * link is the account's Swarthmore address. Only that domain counts: the same
 * local part at any other provider belongs to someone else.
 */
export function studentUid(email: string | null | undefined): string | null {
  const parts = email?.trim().split("@") ?? [];
  if (parts.length !== 2) return null;
  const [uid, domain] = parts;
  if (domain.toLowerCase() !== STUDENT_EMAIL_DOMAIN) return null;
  return isValidUid(uid) ? uid : null;
}
