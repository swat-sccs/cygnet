import type { StudentOverlay } from "@prisma/client";
import { getItsStudent } from "./its";
import { resolvePhotoPath } from "./photos";
import { isValidUid } from "./uid";

/**
 * Build a default profile for a student from their ITS record.
 * Server-only: this is deliberately NOT a server action.
 */
export async function getUser(uid: string | undefined): Promise<StudentOverlay | null> {
  if (!isValidUid(uid)) return null;

  const student = await getItsStudent(uid);
  if (!student) return null;

  return {
    firstName: student.FIRST_NAME,
    lastName: student.LAST_NAME,
    gradYear: student.GRAD_YEAR,
    dorm: student.DORM,
    dormRoom: student.DORM_ROOM,
    uid,
    photoPath: await resolvePhotoPath(uid),
    pronouns: "",
    showDorm: true,
    showPhoto: true,
    showProfile: true,
  };
}
