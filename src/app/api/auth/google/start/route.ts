import { redirect } from "next/navigation";
import { authorizeUrl, googleConfigured } from "@/lib/oauth/google";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const next = url.searchParams.get("next") ?? "/dashboard";
  if (!googleConfigured()) {
    redirect(`/login?error=${encodeURIComponent("Google sign-in is not configured on this server.")}`);
  }
  redirect(authorizeUrl(url.origin, next));
}

export const runtime = "nodejs";
