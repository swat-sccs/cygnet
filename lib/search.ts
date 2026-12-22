import type { Prisma, StudentOverlay } from "@prisma/client";
import prisma from "./prisma";
import {
  ITS_STUDENT_COLUMNS,
  type ItsStudentRow,
  likeContains,
  queryIts,
} from "./its";
import { PLACEHOLDER_PHOTO, photoUrl } from "./photos";

const MAX_TERMS = 8;
const MAX_TERM_LENGTH = 64;

export interface SearchParams {
  query?: string;
  filters?: string;
}

export function clean(terms: string[]) {
  return terms
    .map((t) => t.trim().slice(0, MAX_TERM_LENGTH))
    .filter(Boolean)
    .slice(0, MAX_TERMS);
}

export const key = (uid: string) => uid.trim().toLowerCase();

/** Case- and accent-insensitive, roughly matching MySQL's *_ci collations. */
const fold = (s: string | null | undefined) =>
  (s ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

export const contains = (field: string | null | undefined, term: string) =>
  fold(field).includes(fold(term));

/**
 * The SQL/Prisma queries cast a wide net (legal names, dorms, ...). Before a
 * student is returned, re-check every term against only what that student
 * actually shows, so a search can't reveal a hidden dorm or a name they
 * replaced with a preferred one.
 */
function matchesVisible(s: StudentOverlay, terms: string[], filters: string[]) {
  const dorm = (t: string) => s.showDorm && (contains(s.dorm, t) || contains(s.dormRoom, t));
  return (
    terms.every(
      (t) =>
        contains(s.firstName, t) ||
        contains(s.lastName, t) ||
        contains(s.gradYear, t) ||
        contains(s.uid, t) ||
        dorm(t)
    ) && filters.every((f) => contains(s.gradYear, f) || dorm(f))
  );
}

/** Strip everything a student chose not to show before it leaves the server. */
function redact(s: StudentOverlay): StudentOverlay {
  return {
    ...s,
    dorm: s.showDorm ? s.dorm : "",
    dormRoom: s.showDorm ? s.dormRoom : "",
    photoPath: s.showPhoto ? s.photoPath : PLACEHOLDER_PHOTO,
  };
}

async function itsRowsFor(uids: string[]) {
  if (!uids.length) return [];
  return queryIts<ItsStudentRow>(
    `SELECT ${ITS_STUDENT_COLUMNS} FROM student_data WHERE USER_ID IN (?)`,
    [uids]
  );
}

/**
 * Current students matching either source, with each student's own settings
 * applied over their ITS record.
 *
 * The result still contains hidden profiles and hidden fields: every caller
 * has to drop those before anything leaves the server.
 */
export async function findStudents(
  itsWhere: string,
  itsParams: unknown[],
  overlayWhere: Prisma.StudentOverlayWhereInput
): Promise<StudentOverlay[]> {
  const [itsMatches, overlayMatches] = await Promise.all([
    queryIts<ItsStudentRow>(
      `SELECT ${ITS_STUDENT_COLUMNS} FROM student_data WHERE ${itsWhere}`,
      itsParams
    ),
    prisma.studentOverlay.findMany({ where: overlayWhere }),
  ]);

  const its = new Map(itsMatches.map((r) => [key(r.USER_ID), r]));

  // Overlay matches that ITS didn't return (e.g. found by preferred name):
  // confirm they are still current students and get their ITS-owned fields.
  const missing = overlayMatches.map((o) => o.uid).filter((uid) => !its.has(key(uid)));
  for (const r of await itsRowsFor(missing)) its.set(key(r.USER_ID), r);

  // Privacy settings must apply to every ITS hit, not only overlay matches.
  const overlays = new Map(overlayMatches.map((o) => [key(o.uid), o]));
  const needOverlay = Array.from(its.keys()).filter((k) => !overlays.has(k));
  if (needOverlay.length) {
    const extra = await prisma.studentOverlay.findMany({
      where: { uid: { in: needOverlay } },
    });
    for (const o of extra) overlays.set(key(o.uid), o);
  }

  const syncs: Promise<unknown>[] = [];
  const results: StudentOverlay[] = [];

  for (const [k, row] of Array.from(its)) {
    const overlay = overlays.get(k);
    if (overlay) {
      // ITS owns class year and housing; keep the overlay copy in sync.
      if (
        overlay.dorm !== row.DORM ||
        overlay.dormRoom !== row.DORM_ROOM ||
        overlay.gradYear !== row.GRAD_YEAR
      ) {
        overlay.dorm = row.DORM;
        overlay.dormRoom = row.DORM_ROOM;
        overlay.gradYear = row.GRAD_YEAR;
        syncs.push(
          prisma.studentOverlay
            .update({
              where: { uid: overlay.uid },
              data: { dorm: row.DORM, dormRoom: row.DORM_ROOM, gradYear: row.GRAD_YEAR },
            })
            .catch((e) => console.error("Failed to sync overlay:", (e as Error).message))
        );
      }
      results.push(overlay);
    } else {
      results.push({
        firstName: row.FIRST_NAME,
        lastName: row.LAST_NAME,
        gradYear: row.GRAD_YEAR,
        dorm: row.DORM,
        dormRoom: row.DORM_ROOM,
        uid: row.USER_ID.trim(),
        photoPath: "",
        pronouns: "",
        showDorm: true,
        showPhoto: true,
        showProfile: true,
      });
    }
  }

  await Promise.all(syncs);
  return results;
}

export const byName = (a: StudentOverlay, b: StudentOverlay) =>
  a.firstName.localeCompare(b.firstName) || a.lastName.localeCompare(b.lastName);

export async function searchStudents(params: SearchParams): Promise<StudentOverlay[]> {
  const terms = clean((params.query || "").split(/\s+/));
  const filters = clean((params.filters || "").split(","));
  if (!terms.length && !filters.length) return [];

  // ITS: every term must match some column, every filter class year or dorm.
  const clauses: string[] = [];
  const sqlParams: string[] = [];
  for (const term of terms) {
    clauses.push(
      "(FIRST_NAME LIKE ? OR LAST_NAME LIKE ? OR GRAD_YEAR LIKE ? OR DORM LIKE ? OR DORM_ROOM LIKE ? OR USER_ID LIKE ?)"
    );
    sqlParams.push(...Array(6).fill(likeContains(term)));
  }
  for (const filter of filters) {
    clauses.push("(GRAD_YEAR LIKE ? OR DORM LIKE ? OR DORM_ROOM LIKE ?)");
    sqlParams.push(...Array(3).fill(likeContains(filter)));
  }

  const overlayMatch = (term: string) => ({
    OR: [
      { firstName: { contains: term } },
      { lastName: { contains: term } },
      { gradYear: { contains: term } },
      { dorm: { contains: term } },
      { dormRoom: { contains: term } },
      { uid: { contains: term } },
    ],
  });

  const students = await findStudents(clauses.join(" AND "), sqlParams, {
    AND: [...terms, ...filters].map(overlayMatch),
  });
  const visible = students.filter(
    (s) => s.showProfile && matchesVisible(s, terms, filters)
  );

  // Only look up / cache photos for students we will actually show.
  await Promise.all(
    visible.map(async (s) => {
      if (s.showPhoto) s.photoPath = await photoUrl(s.uid);
    })
  );

  return visible.map(redact).sort(byName);
}
