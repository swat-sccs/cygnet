"use server";

import fs from "fs";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { getItsStudent } from "@/lib/its";
import { MAX_PHOTO_BYTES, PHOTO_TOO_BIG } from "@/lib/limits";
import { modPhotoPath, photoFile } from "@/lib/photos";
import { getUser } from "@/lib/students";
import { studentUid } from "@/lib/uid";

import sharp from "sharp";

import BadWordsNext from "bad-words-next";
import en from "bad-words-next/lib/en";

const MAX_NAME_LENGTH = 64;
const PHOTO_FORMATS = new Set(["jpeg", "png", "webp"]);
const PHOTO_MAX_SIDE = 1024;

const badwords = new BadWordsNext({ data: en });

/** Trim, drop control characters and collapse runs of whitespace. */
function cleanName(value: FormDataEntryValue | null) {
  return (typeof value === "string" ? value : "")
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

class PhotoError extends Error {}

/**
 * Re-encode an uploaded photo as a JPEG: validates the real format (not the
 * client-supplied type), applies EXIF rotation, strips metadata (GPS etc.),
 * caps the size, and writes it atomically.
 */
async function saveUploadedPhoto(uid: string, file: File) {
  if (file.size > MAX_PHOTO_BYTES) throw new PhotoError(PHOTO_TOO_BIG);

  const input = Buffer.from(await file.arrayBuffer());
  const opts = { limitInputPixels: 50_000_000 };

  let format: string | undefined;
  try {
    format = (await sharp(input, opts).metadata()).format;
  } catch {
    format = undefined;
  }
  if (!format || !PHOTO_FORMATS.has(format)) {
    throw new PhotoError("Photo must be a JPEG, PNG or WebP image.");
  }

  const modPath = modPhotoPath(uid);
  const target = photoFile(modPath);
  const tmp = `${target}.${process.pid}.tmp`;

  await sharp(input, opts)
    .rotate()
    .resize(PHOTO_MAX_SIDE, PHOTO_MAX_SIDE, { fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 85 })
    .toFile(tmp);
  await fs.promises.rename(tmp, target);

  return modPath;
}

export async function submitData(
  prevState: {
    message: string;
  },
  formData: FormData
) {
  const session = await auth();
  if (!session?.user) return { message: "You have been signed out. Sign in again in another tab, then save again." };

  // The uid always comes from the session, never from the form.
  const id = studentUid(session.user.email);
  if (!id) return { message: "ID not found!" };

  const firstName = cleanName(formData.get("fName"));
  const lastName = cleanName(formData.get("lName"));
  if (!firstName || !lastName) {
    return { message: "First and last name can't be empty." };
  }
  if (firstName.length > MAX_NAME_LENGTH || lastName.length > MAX_NAME_LENGTH) {
    return { message: `Names must be at most ${MAX_NAME_LENGTH} characters.` };
  }
  if (badwords.check(firstName) || badwords.check(lastName)) {
    return { message: "Inappropriate language detected!" };
  }

  const itsRecord = await getItsStudent(id);
  if (!itsRecord) return { message: "No student record found for your account." };

  let photo_path = (await getUser(id))?.photoPath ?? "/placeholder.jpg";

  const picData = formData.get("picFile");
  if (picData instanceof File && picData.size > 0) {
    try {
      photo_path = await saveUploadedPhoto(id, picData);
    } catch (e) {
      if (e instanceof PhotoError) return { message: e.message };
      console.error("Failed to save uploaded photo:", (e as Error).message);
      return { message: "Couldn't process that photo. Try a different image." };
    }
  }

  const visibility = {
    showProfile: formData.get("showProfile") === "on",
    showDorm: formData.get("showDorm") === "on",
    showPhoto: formData.get("showPhoto") === "on",
  };

  await prisma.studentOverlay.upsert({
    where: {
      uid: id,
    },
    update: {
      firstName,
      lastName,
      photoPath: photo_path,
      ...visibility,
    },
    create: {
      uid: id,
      firstName,
      lastName,
      pronouns: "",
      photoPath: photo_path,
      dorm: itsRecord.DORM || "Swarthmore",
      dormRoom: itsRecord.DORM_ROOM || "404",
      gradYear: itsRecord.GRAD_YEAR || "404",
      ...visibility,
    },
  });

  return { message: "Changes saved.", saved: true };
}
