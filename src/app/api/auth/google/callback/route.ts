import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { exchangeCode, googleConfigured, readState } from "@/lib/oauth/google";
import { setSessionCookie } from "@/lib/session";
import type { SessionPayload } from "@/lib/session";

function fail(message: string): never {
  redirect(`/login?error=${encodeURIComponent(message)}`);
}

export async function GET(req: Request) {
  const url = new URL(req.url);

  if (url.searchParams.get("error")) fail("Google sign-in was cancelled.");
  if (!googleConfigured()) fail("Google sign-in is not configured on this server.");

  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  if (!code || !state) fail("That sign-in link was incomplete. Try again.");

  const parsed = readState(state);
  if (!parsed) fail("That sign-in could not be verified. Try again.");

  let profile;
  try {
    profile = await exchangeCode(code, url.origin);
  } catch (e) {
    fail(e instanceof Error ? e.message : "Google sign-in failed.");
  }

  if (!profile.emailVerified) fail("That Google account's email is not verified.");

  // link to an existing account by email, otherwise create a student
  let user = await db.user.findFirst({
    where: { OR: [{ googleId: profile.sub }, { email: profile.email }] },
  });

  if (!user) {
    user = await db.user.create({
      data: {
        email: profile.email,
        name: profile.name,
        role: "STUDENT",
        googleId: profile.sub,
        avatarUrl: profile.picture,
      },
    });
    await db.auditLog.create({
      data: { actorId: user.id, action: "SIGNUP_GOOGLE", entity: "User", entityId: user.id, detail: user.name },
    });
  } else {
    if (!user.active) fail("This account has been deactivated.");
    if (!user.googleId) {
      user = await db.user.update({
        where: { id: user.id },
        data: { googleId: profile.sub, avatarUrl: user.avatarUrl ?? profile.picture },
      });
    }
  }

  const session: SessionPayload = {
    uid: user.id,
    email: user.email,
    name: user.name,
    role: user.role as SessionPayload["role"],
    schoolId: user.schoolId,
  };
  await setSessionCookie(session);
  redirect(parsed.next);
}

export const runtime = "nodejs";
