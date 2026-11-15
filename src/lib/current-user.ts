import { db } from "@/lib/db";
import { getSession, type SessionPayload } from "@/lib/session";

/**
 * A signed cookie proves the token was issued by us, not that the account still
 * exists or is still active. Anything that grants access re-checks the row.
 */
export async function getCurrentUser(): Promise<SessionPayload | null> {
  const session = await getSession();
  if (!session) return null;
  const user = await db.user.findUnique({
    where: { id: session.uid },
    select: { id: true, email: true, name: true, role: true, schoolId: true, active: true },
  });
  if (!user || !user.active) return null;
  return {
    uid: user.id,
    email: user.email,
    name: user.name,
    role: user.role as SessionPayload["role"],
    schoolId: user.schoolId,
  };
}
