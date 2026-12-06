import { Suspense } from "react";
import CardBody from "./cardbody";
import { MOCK_ENABLED, mockFilter } from "@/lib/mock";
import { searchStudents, type SearchParams } from "@/lib/search";

async function filterData(searchParams: SearchParams) {
  if (MOCK_ENABLED) return mockFilter(searchParams);
  return searchStudents(searchParams);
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
