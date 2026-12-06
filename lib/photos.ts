import fs from "fs";
import path from "path";
import { getItsPhoto } from "./its";

/** Root of the shared photos volume (also mounted into Cantaloupe). */
export const PHOTOS_DIR =
  process.env.PHOTOS_DIR || path.join(process.cwd(), "photos");

export const PLACEHOLDER_PHOTO = "/placeholder.jpg";

/**
 * Swarthmore usernames are short alphanumeric strings. Anything else is
 * rejected before it can reach a file path or a query.
 */
const UID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;

export function isValidUid(uid: unknown): uid is string {
  return typeof uid === "string" && UID_RE.test(uid) && !uid.includes("..");
}

export function modPhotoPath(uid: string) {
  return `/mod/${uid}_m.jpg`;
}

export function itsPhotoPath(uid: string) {
  return `/${uid}.jpg`;
}

/** Absolute path on disk for a photo path like "/mod/x_m.jpg". */
export function photoFile(photoPath: string) {
  return path.join(PHOTOS_DIR, photoPath);
}

/**
 * Return the best photo path for a student: their uploaded photo, else the
 * ITS photo (cached to disk on first use), else the placeholder.
 */
export async function resolvePhotoPath(uid: string): Promise<string> {
  if (!isValidUid(uid)) return PLACEHOLDER_PHOTO;

  const mod = modPhotoPath(uid);
  if (fs.existsSync(photoFile(mod))) return mod;

  const its = itsPhotoPath(uid);
  if (fs.existsSync(photoFile(its))) return its;

  try {
    const photo = await getItsPhoto(uid);
    if (!photo) return PLACEHOLDER_PHOTO;
    await fs.promises.writeFile(photoFile(its), photo);
    return its;
  } catch (e) {
    console.error("Failed to cache ITS photo:", (e as Error).message);
    return PLACEHOLDER_PHOTO;
  }
}
