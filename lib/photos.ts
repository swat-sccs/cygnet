import fs from "fs";
import path from "path";
import { getItsPhoto } from "./its";
import { isValidUid } from "./uid";

/** Root of the shared photos volume (also mounted into Cantaloupe). */
export const PHOTOS_DIR =
  process.env.PHOTOS_DIR || path.join(/* turbopackIgnore: true */ process.cwd(), "photos");

export const PLACEHOLDER_PHOTO = "/placeholder.jpg";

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

/** On-disk photo for a student (uploaded first, then ITS), if any. */
export function existingPhotoFile(uid: string): { file: string; mtimeMs: number } | null {
  if (!isValidUid(uid)) return null;
  for (const p of [modPhotoPath(uid), itsPhotoPath(uid)]) {
    const file = photoFile(p);
    try {
      return { file, mtimeMs: fs.statSync(file).mtimeMs };
    } catch {
      // not there, try the next one
    }
  }
  return null;
}

/**
 * URL the browser should load for a student's photo. Photos are served by the
 * access-checked /photo route; `v` changes when the file does, so it can be
 * cached safely.
 */
export async function photoUrl(uid: string): Promise<string> {
  if ((await resolvePhotoPath(uid)) === PLACEHOLDER_PHOTO) return PLACEHOLDER_PHOTO;
  const found = existingPhotoFile(uid);
  if (!found) return PLACEHOLDER_PHOTO;
  return `/photo/${uid}?v=${Math.floor(found.mtimeMs / 1000).toString(36)}`;
}
