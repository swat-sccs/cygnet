import type { StudentOverlay } from "@prisma/client";
import type { RowDataPacket } from "mysql2/promise";
import { likeContains, queryIts } from "../its";
import { byName, clean, contains, findStudents, key } from "../search";
import { summarize, type RegistrySummary } from "./summary";

/** All that other SCCS services get to see: never housing, photo or pronouns. */
export interface RegistryStudent {
  uid: string;
  name: string;
  classYear: string;
}

const SUMMARY_TTL_MS = 5 * 60 * 1000;

const present = (s: StudentOverlay): RegistryStudent => ({
  uid: s.uid,
  name: `${s.firstName} ${s.lastName}`.trim() || s.uid,
  classYear: s.gradYear,
});

/**
 * Students whose shown name or uid contains every term. Dorms are deliberately
 * not searchable here: matching on one would reveal where someone lives.
 */
export async function searchRegistry(query: string, limit: number): Promise<RegistryStudent[]> {
  const terms = clean(query.split(/\s+/));
  if (!terms.length) return [];

  const students = await findStudents(
    terms.map(() => "(FIRST_NAME LIKE ? OR LAST_NAME LIKE ? OR USER_ID LIKE ?)").join(" AND "),
    terms.flatMap((term) => Array(3).fill(likeContains(term))),
    {
      AND: terms.map((term) => ({
        OR: [
          { firstName: { contains: term } },
          { lastName: { contains: term } },
          { uid: { contains: term } },
        ],
      })),
    }
  );

  return students
    .filter(
      (s) =>
        s.showProfile &&
        // A legal name that the student replaced must not find them.
        terms.every((t) => [s.firstName, s.lastName, s.uid].some((field) => contains(field, t)))
    )
    .sort(byName)
    .slice(0, limit)
    .map(present);
}

/**
 * Resolve uids the caller already holds. `withheld` lists current students who
 * hid their profile, so that a service does not mistake them for having left.
 */
export async function lookupRegistry(uids: string[]) {
  const wanted = Array.from(new Map(uids.map((uid) => [key(uid), uid])).values());
  if (!wanted.length) return { students: [], withheld: [], notFound: [] };

  const found = await findStudents("USER_ID IN (?)", [wanted], { uid: { in: wanted } });
  const known = new Set(found.map((s) => key(s.uid)));
  return {
    students: found.filter((s) => s.showProfile).sort(byName).map(present),
    withheld: found.filter((s) => !s.showProfile).map((s) => s.uid),
    notFound: wanted.filter((uid) => !known.has(key(uid))),
  };
}

let cached: { at: number; value: RegistrySummary } | undefined;

/** Head counts by class year. Counts only, so opt-outs do not apply. */
export async function registrySummary(now = Date.now()): Promise<RegistrySummary> {
  if (cached && now - cached.at < SUMMARY_TTL_MS) return cached.value;
  const rows = await queryIts<RowDataPacket & { year: string | null; count: number }>(
    "SELECT GRAD_YEAR AS year, COUNT(DISTINCT USER_ID) AS count FROM student_data GROUP BY GRAD_YEAR"
  );
  cached = { at: now, value: summarize(rows) };
  return cached.value;
}
