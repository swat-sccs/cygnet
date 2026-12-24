export interface RegistrySummary {
  total: number;
  classYears: { year: string; count: number }[];
  /** Students in class years too small to list without singling people out. */
  other: number;
}

const MIN_GROUP = 5;

export function summarize(rows: { year: string | number | null; count: number }[]): RegistrySummary {
  const counts = new Map<string, number>();
  let total = 0;
  for (const { year, count } of rows) {
    const label = String(year ?? "").trim();
    counts.set(label, (counts.get(label) ?? 0) + count);
    total += count;
  }
  const classYears = Array.from(counts, ([year, count]) => ({ year, count }))
    .filter(({ year, count }) => /^\d{4}$/.test(year) && count >= MIN_GROUP)
    .sort((a, b) => a.year.localeCompare(b.year));
  const listed = classYears.reduce((sum, { count }) => sum + count, 0);
  return { total, classYears, other: total - listed };
}
