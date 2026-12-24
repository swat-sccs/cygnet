import { queryIts } from "@/lib/its";
import prisma from "@/lib/prisma";

// For uptime monitoring. Cygnet needs both databases: the ITS student data and
// its own, which holds students' privacy settings.
export const dynamic = "force-dynamic";

const TIMEOUT_MS = 5_000;

async function check(name: string, query: Promise<unknown>): Promise<boolean> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error("timed out")), TIMEOUT_MS);
  });
  try {
    await Promise.race([query, timeout]);
    return true;
  } catch (error) {
    console.error(`health: ${name} database:`, (error as Error).message);
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export async function GET() {
  const results = await Promise.all([
    check("ITS", queryIts("SELECT 1 FROM student_data LIMIT 1")),
    check("Cygnet", prisma.studentOverlay.findFirst({ select: { uid: true } })),
  ]);
  const ok = results.every(Boolean);
  return Response.json(
    { status: ok ? "ok" : "unavailable" },
    { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } }
  );
}
