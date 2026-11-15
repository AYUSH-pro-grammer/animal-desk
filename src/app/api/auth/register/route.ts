import { registerSchema, fieldErrors } from "@/lib/validation";
import { registerUser } from "@/lib/services/auth";
import { setSessionCookie } from "@/lib/session";
import { HttpError, jsonError } from "@/lib/guard";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) throw new HttpError(422, "Please check the form.", fieldErrors(parsed.error));
    const session = await registerUser(parsed.data);
    await setSessionCookie(session);
    return Response.json({ user: session }, { status: 201 });
  } catch (e) {
    return jsonError(e);
  }
}
