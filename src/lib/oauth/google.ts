/**
 * Google sign-in (OAuth 2.0 authorization code flow).
 *
 * Needs two values from a Google Cloud project — see the README:
 *   GOOGLE_CLIENT_ID
 *   GOOGLE_CLIENT_SECRET
 *
 * Without them the button is shown disabled with an explanation rather than
 * failing at the redirect, so the rest of sign-in is unaffected.
 */
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const USERINFO_URL = "https://openidconnect.googleapis.com/v1/userinfo";

export function googleConfigured() {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

export function redirectUri(origin: string) {
  return process.env.GOOGLE_REDIRECT_URI ?? `${origin}/api/auth/google/callback`;
}

/** Signed state, so the callback can prove the request started here. */
export function createState(next: string) {
  const secret = process.env.AUTH_SECRET ?? "";
  const nonce = randomBytes(12).toString("hex");
  const payload = `${nonce}|${next}`;
  const sig = createHmac("sha256", secret).update(payload).digest("hex").slice(0, 32);
  return Buffer.from(`${payload}|${sig}`).toString("base64url");
}

export function readState(state: string): { next: string } | null {
  try {
    const decoded = Buffer.from(state, "base64url").toString();
    const parts = decoded.split("|");
    if (parts.length !== 3) return null;
    const [nonce, next, sig] = parts;
    const secret = process.env.AUTH_SECRET ?? "";
    const expected = createHmac("sha256", secret).update(`${nonce}|${next}`).digest("hex").slice(0, 32);
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
    // only ever send people back inside this app
    return { next: next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard" };
  } catch {
    return null;
  }
}

export function authorizeUrl(origin: string, next: string) {
  const url = new URL(AUTH_URL);
  url.searchParams.set("client_id", process.env.GOOGLE_CLIENT_ID!);
  url.searchParams.set("redirect_uri", redirectUri(origin));
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("state", createState(next));
  url.searchParams.set("prompt", "select_account");
  return url.toString();
}

export type GoogleProfile = {
  sub: string;
  email: string;
  emailVerified: boolean;
  name: string;
  picture: string | null;
};

export async function exchangeCode(code: string, origin: string): Promise<GoogleProfile> {
  const body = new URLSearchParams({
    code,
    client_id: process.env.GOOGLE_CLIENT_ID!,
    client_secret: process.env.GOOGLE_CLIENT_SECRET!,
    redirect_uri: redirectUri(origin),
    grant_type: "authorization_code",
  });

  const tokenRes = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  });
  if (!tokenRes.ok) throw new Error(`Google rejected the sign-in (${tokenRes.status}).`);
  const token = (await tokenRes.json()) as { access_token?: string };
  if (!token.access_token) throw new Error("Google did not return an access token.");

  const infoRes = await fetch(USERINFO_URL, {
    headers: { Authorization: `Bearer ${token.access_token}` },
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  });
  if (!infoRes.ok) throw new Error(`Could not read the Google profile (${infoRes.status}).`);
  const info = (await infoRes.json()) as {
    sub: string; email?: string; email_verified?: boolean; name?: string; picture?: string;
  };
  if (!info.email) throw new Error("That Google account has no email address.");

  return {
    sub: info.sub,
    email: info.email.toLowerCase(),
    emailVerified: Boolean(info.email_verified),
    name: info.name?.trim() || info.email.split("@")[0],
    picture: info.picture ?? null,
  };
}
