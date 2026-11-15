import type { SessionPayload } from "./session";
import { getCurrentUser } from "./current-user";
import type { Role } from "./constants";

export class HttpError extends Error {
  status: number;
  details?: unknown;
  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

/** Stage 2 of the deck's pipeline: route -> AUTH GUARD -> validation -> service. */
export async function requireUser(): Promise<SessionPayload> {
  const s = await getCurrentUser();
  if (!s) throw new HttpError(401, "You need to sign in to do that.");
  return s;
}

export async function requireRole(...roles: Role[]): Promise<SessionPayload> {
  const s = await requireUser();
  if (!roles.includes(s.role)) {
    throw new HttpError(403, `This action is limited to: ${roles.join(", ")}.`);
  }
  return s;
}

export function jsonError(e: unknown) {
  if (e instanceof HttpError) {
    return Response.json(
      { error: e.message, details: e.details ?? null },
      { status: e.status },
    );
  }
  console.error("[api]", e);
  return Response.json({ error: "Something went wrong on our end." }, { status: 500 });
}
