import { getCurrentUser } from "@/lib/current-user";

export async function GET() {
  const session = await getCurrentUser();
  return Response.json({ user: session });
}
