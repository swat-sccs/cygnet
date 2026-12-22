import fs from "fs";
import sharp from "sharp";
import { auth } from "@/lib/auth";
import { canViewDirectory } from "@/lib/access";
import { existingPhotoFile } from "@/lib/photos";
import prisma from "@/lib/prisma";
import { isValidUid, studentUid } from "@/lib/uid";

export const dynamic = "force-dynamic";

// Avatars render at 96-112 CSS px; these cover 1x-3x displays and keep the
// number of distinct renditions small.
const WIDTHS = [64, 128, 256, 384];

function pickWidth(raw: string | null) {
  const w = Number(raw) || 128;
  return WIDTHS.find((x) => x >= w) ?? WIDTHS[WIDTHS.length - 1];
}

const notFound = () => new Response("Not found", { status: 404 });

export async function GET(
  request: Request,
  { params }: { params: Promise<{ uid: string }> }
) {
  if (!(await canViewDirectory())) {
    return new Response("Unauthorized", { status: 401 });
  }

  const { uid } = await params;
  if (!isValidUid(uid)) return notFound();

  // Respect the student's settings; they can always see their own photo.
  const overlay = await prisma.studentOverlay.findUnique({
    where: { uid },
    select: { showPhoto: true, showProfile: true },
  });
  if (overlay && !(overlay.showPhoto && overlay.showProfile)) {
    const self = studentUid((await auth())?.user?.email);
    if (self !== uid) return notFound();
  }

  const found = existingPhotoFile(uid);
  if (!found) return notFound();

  const width = pickWidth(new URL(request.url).searchParams.get("w"));

  try {
    const input = await fs.promises.readFile(found.file);
    const opts = { limitInputPixels: 50_000_000 };
    const { width: w = width, height: h = width } = await sharp(input, opts).metadata();
    // Square crop, never upscaled past the source.
    const side = Math.max(1, Math.min(width, w, h));

    const body = await sharp(input, opts)
      .rotate()
      .resize(side, side, { fit: "cover" })
      .jpeg({ quality: 80, progressive: true })
      .toBuffer();

    return new Response(new Uint8Array(body), {
      headers: {
        "Content-Type": "image/jpeg",
        "Cache-Control": "private, max-age=3600",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (e) {
    console.error("Failed to render photo:", (e as Error).message);
    return notFound();
  }
}
