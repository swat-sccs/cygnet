import { Suspense } from "react";
import CardBody from "./cardbody";
import prisma from "@/lib/prisma";
import { StudentOverlay } from "@prisma/client";
import { MOCK_ENABLED, mockFilter } from "@/lib/mock";
import {
  ITS_STUDENT_COLUMNS,
  ItsStudentRow,
  likeContains,
  queryIts,
} from "@/lib/its";
import { resolvePhotoPath } from "@/lib/photos";

const MAX_TERMS = 8;
const MAX_TERM_LENGTH = 64;

async function filterData(searchParams: { query?: string; filters?: string }) {
  if (MOCK_ENABLED) return mockFilter(searchParams);

  const clean = (terms: string[]) =>
    terms
      .map((t) => t.trim().slice(0, MAX_TERM_LENGTH))
      .filter(Boolean)
      .slice(0, MAX_TERMS);

  const searchQuery = clean((searchParams?.query || "").split(/\s+/));
  const filters = clean((searchParams?.filters || "").split(","));

  // account for no terms
  if (!searchQuery.length) {
    return [];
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

  // Every search term must match one of the columns; every filter must match
  // class year or dorm. Values are always bound as parameters.
  const clauses: string[] = [];
  const params: string[] = [];
  for (const term of searchQuery) {
    clauses.push(
      "(FIRST_NAME LIKE ? OR LAST_NAME LIKE ? OR GRAD_YEAR LIKE ? OR DORM LIKE ? OR DORM_ROOM LIKE ? OR USER_ID LIKE ?)"
    );
    params.push(...Array(6).fill(likeContains(term)));
  }
  for (const filter of filters) {
    clauses.push("(GRAD_YEAR LIKE ? OR DORM LIKE ? OR DORM_ROOM LIKE ?)");
    params.push(...Array(3).fill(likeContains(filter)));
  }

  const prismaQuery = [...searchQuery, ...filters].map(overlayMatch);

  const raw = await queryIts<ItsStudentRow>(
    `SELECT ${ITS_STUDENT_COLUMNS} FROM student_data WHERE ${clauses.join(" AND ")}`,
    params
  );

  const data: StudentOverlay[] = [];

  // execute query
  const overlay: StudentOverlay[] = await prisma.studentOverlay.findMany({
    where: {
      AND: prismaQuery,
    },
  });

  //Pulls from overlay first
  overlay.map((student) => {
    let newStudent: StudentOverlay = {
      firstName: student.firstName,
      lastName: student.lastName,
      gradYear: student.gradYear,
      dorm: student.dorm,
      dormRoom: student.dormRoom,
      uid: student.uid,
      photoPath: student.photoPath,
      pronouns: student.pronouns,
      showDorm: student.showDorm,
      showPhoto: student.showPhoto,
      showProfile: student.showProfile,
    };

    data.push(newStudent);
  });

  Promise.resolve(
    raw.map(async (student) => {
      // check if in overlay with find => function
      const idx = data.findIndex((record) => {
        return (
          record.uid.trim().toLowerCase() ===
          student["USER_ID"].trim().toLowerCase()
        );
      });
      if (idx >= 0) {
        // check if properties ITS should control have changed
        if (
          data[idx].dorm !== student["DORM"] ||
          data[idx].dormRoom !== student["DORM_ROOM"] ||
          data[idx].gradYear !== student["GRAD_YEAR"]
        ) {
          data[idx].dorm = student["DORM"];
          data[idx].dormRoom = student["DORM_ROOM"];
          data[idx].gradYear = student["GRAD_YEAR"];

          prisma.studentOverlay.update({
            where: {
              uid: data[idx].uid,
            },
            data: data[idx],
          });
        }
        //Remove before render if profile is hidden
        if (
          !data[idx].showProfile ||
          !data[idx].showDorm ||
          !data[idx].showProfile
        ) {
          data.splice(idx, 1);
        }

        return; // use overlay listing
      }

      //implicit else if not then just pull the its record

      // construct StudentInfo dict from ITS db props
      let newStudent: StudentOverlay = {
        firstName: student["FIRST_NAME"],
        lastName: student["LAST_NAME"],
        gradYear: student["GRAD_YEAR"],
        dorm: student["DORM"],
        dormRoom: student["DORM_ROOM"],
        uid: student["USER_ID"],
        photoPath: await resolvePhotoPath(student["USER_ID"]),
        pronouns: "",
        showDorm: true,
        showPhoto: true,
        showProfile: true,
      };

      data.push(newStudent);
    })
  );

  // sort merged records
  return data.sort((a: StudentOverlay, b: StudentOverlay) => {
    if (a.firstName == b.firstName)
      if (a.lastName < b.lastName) return -1;
      else return 1;
    if (a.firstName < b.firstName) return -1;
    return 1;
  });
}

export default async function PageBody({
  searchParams,
}: {
  searchParams?: {
    query?: string;
    filters?: string;
  };
}) {
  if (searchParams?.query || searchParams?.filters) {
    const filteredData = filterData(searchParams);

    return (
      <Suspense fallback={<CardBody filteredData={undefined} />}>
        <CardBody filteredData={filteredData} />
      </Suspense>
    );
  } else {
    return (
      <div className="flex-1 flex flex-col items-center justify-center text-center px-4 py-16 animate-rise">
        <div className="h-12 w-12 rounded-2xl bg-accent/10 text-accent flex items-center justify-center">
          <svg
            className="h-5 w-5"
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            xmlns="http://www.w3.org/2000/svg"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
        </div>
        <h2 className="mt-5 mb-0 text-xl font-semibold tracking-tight text-fg">
          Search the directory
        </h2>
        <p className="mt-2 mb-0 text-fg-2 max-w-sm">
          Start typing a name, dorm, or class year above, or open filters.
        </p>
      </div>
    );
  }
}
