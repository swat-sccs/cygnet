import { auth } from "@/lib/auth";
import SignIn from "@/components/signin";
import prisma from "@/lib/prisma";

import { getUser } from "@/lib/students";
import { photoUrl } from "@/lib/photos";
import { studentUid } from "@/lib/uid";
import SnackbarWrapper from "@/components/snackwrapper";
import { MOCK_ENABLED, MOCK_USER } from "@/lib/mock";

export default async function Settings() {
  if (MOCK_ENABLED) {
    return <SnackbarWrapper user_data={MOCK_USER} />;
  }

  const session = await auth();
  if (!session?.user) return <SignIn />;

  const uid = studentUid(session.user.email);
  const user_data = uid
    ? (await prisma.studentOverlay.findUnique({ where: { uid } })) ??
      (await getUser(uid))
    : null;

  if (!user_data) {
    return (
      <div className="flex-1 flex items-center justify-center px-4 py-16">
        <div className="max-w-sm text-center">
          <h1 className="text-xl font-semibold tracking-tight text-fg">No directory entry</h1>
          <p className="mt-2 text-sm text-fg-2">
            We couldn&apos;t find a student record for {session.user.email ?? "your account"}.
            Cygnet only lists current Swarthmore students.
          </p>
        </div>
      </div>
    );
  }

  // The owner always gets their real photo URL so the preview can show it
  // when they switch "Show picture" back on.
  return (
    <SnackbarWrapper user_data={{ ...user_data, photoPath: await photoUrl(user_data.uid) }} />
  );
}
