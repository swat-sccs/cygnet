import mysql, { type Pool, type RowDataPacket } from "mysql2/promise";

/**
 * Read-only access to the ITS student_data table.
 *
 * Every query MUST go through queryIts with `?` placeholders; never build SQL
 * from user input.
 */

let pool: Pool | undefined;

function getPool(): Pool {
  if (!pool) {
    pool = mysql.createPool({
      host: process.env.DB_HOST,
      user: process.env.DB_USER,
      password: process.env.DB_PASS,
      database: process.env.DB_NAME,
      port: Number(process.env.DB_PORT) || 3306,
      connectionLimit: 10,
    });
  }
  return pool;
}

export async function queryIts<T extends RowDataPacket>(
  sql: string,
  params: unknown[] = []
): Promise<T[]> {
  const [rows] = await getPool().query<T[]>(sql, params);
  return rows;
}

export interface ItsStudentRow extends RowDataPacket {
  FIRST_NAME: string;
  LAST_NAME: string;
  GRAD_YEAR: string;
  DORM: string;
  DORM_ROOM: string;
  USER_ID: string;
}

/** ITS leaves some fields empty (no dorm yet, for example); read those as "". */
export const ITS_STUDENT_COLUMNS = [
  ...["FIRST_NAME", "LAST_NAME", "GRAD_YEAR", "DORM", "DORM_ROOM"].map(
    (column) => `COALESCE(${column}, '') AS ${column}`
  ),
  "USER_ID",
].join(", ");

export async function getItsStudent(uid: string): Promise<ItsStudentRow | null> {
  const rows = await queryIts<ItsStudentRow>(
    `SELECT ${ITS_STUDENT_COLUMNS} FROM student_data WHERE USER_ID = ? LIMIT 1`,
    [uid]
  );
  return rows[0] ?? null;
}

export async function getItsPhoto(uid: string): Promise<Buffer | null> {
  const rows = await queryIts<RowDataPacket & { PHOTO: Buffer | null }>(
    "SELECT PHOTO FROM student_data WHERE USER_ID = ? LIMIT 1",
    [uid]
  );
  const photo = rows[0]?.PHOTO;
  return photo && photo.length > 0 ? photo : null;
}

/** Escape LIKE wildcards so user input only ever matches literally. */
export function likeContains(term: string): string {
  return `%${term.replace(/[\\%_]/g, "\\$&")}%`;
}
