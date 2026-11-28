import { loginSchema, fieldErrors } from "@/lib/validation";
import { loginUser } from "@/lib/services/auth";
import { setSessionCookie } from "@/lib/session";
import { HttpError, jsonError } from "@/lib/guard";

export async function POST(req: Request) {
  try {
    const parsed = loginSchema.safeParse(await req.json());
    if (!parsed.success) throw new HttpError(422, "Please check the form.", fieldErrors(parsed.error));
    const session = await loginUser(parsed.data.email, parsed.data.password);
    await setSessionCookie(session);
    return Response.json({ user: session });
  } catch (e) {
    return jsonError(e);
  }
}
