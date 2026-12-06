"use server";

import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { getItsStudent } from "@/lib/its";
import { isValidUid, modPhotoPath, photoFile } from "@/lib/photos";
import { getUser } from "@/lib/students";

import sharp from "sharp";

import BadWordsNext from "bad-words-next";
import en from "bad-words-next/lib/en";

export async function submitData(
  prevState: {
    message: string;
  },
  formData: FormData
) {
  const badwords = new BadWordsNext({ data: en });
  const session = await auth();

  if (session && session.user) {
    if (
      badwords.check(formData.get("fName")?.toString() || "") ||
      badwords.check(formData.get("lName")?.toString() || "")
    ) {
      return { message: "Inappropriate language detected!" };
    }

    const id = session.user.email?.split("@")[0];
    if (!isValidUid(id)) return { message: "ID not found!" };

    const itsRecord = await getItsStudent(id);
    if (!itsRecord) return { message: "No student record found for your account." };

    let photo_path = (await getUser(id))?.photoPath ?? "/placeholder.jpg";

    const picData = formData.get("picFile");
    if (picData instanceof File && picData.size > 0) {
      const modPath = modPhotoPath(id);

      try {
        const imageBinary = Buffer.from(await picData.arrayBuffer());
        await sharp(imageBinary).toFormat("jpg").toFile(photoFile(modPath));

        photo_path = modPath;
      } catch (e) {
        console.error("Failed to save uploaded photo:", (e as Error).message);
      }
    }

    const rawFormData = {
      firstName: formData.get("fName")?.toString() || "",
      lastName: formData.get("lName")?.toString() || "",
      showDorm: formData.get("showDorm"),
      showPhoto: formData.get("showPhoto"),
      showProfile: formData.get("showProfile"),
    };

    await prisma.studentOverlay.upsert({
      where: {
        uid: id,
      },
      update: {
        firstName: rawFormData.firstName,
        lastName: rawFormData.lastName,
        photoPath: photo_path,
        showProfile: rawFormData.showProfile === "on",
        showDorm: rawFormData.showDorm === "on",
        showPhoto: rawFormData.showPhoto === "on",
      },
      create: {
        uid: id,
        firstName: rawFormData.firstName,
        lastName: rawFormData.lastName,
        pronouns: "",
        photoPath: photo_path,
        dorm: itsRecord.DORM || "Swarthmore",
        dormRoom: itsRecord.DORM_ROOM || "404",
        gradYear: itsRecord.GRAD_YEAR || "404",
        showProfile: rawFormData.showProfile === "on",
        showDorm: rawFormData.showDorm === "on",
        showPhoto: rawFormData.showPhoto === "on",
      },
    });

    return { message: "Done!" };
  }

  return { message: "Not authenticated!" };
}
