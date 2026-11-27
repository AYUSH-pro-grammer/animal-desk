import { requireUser, HttpError, jsonError } from "@/lib/guard";
import {
  listConversations,
  messageableMentors,
  openConversation,
  unreadTotal,
} from "@/lib/services/chat";

/** The inbox: every thread, the mentors you can start one with, and the badge. */
export async function GET() {
  try {
    const session = await requireUser();
    const [conversations, mentors, unread] = await Promise.all([
      listConversations(session.uid),
      messageableMentors(session.uid),
      unreadTotal(session.uid),
    ]);
    return Response.json({ conversations, mentors, unread, me: session.uid });
  } catch (e) {
    return jsonError(e);
  }
}

/** Open the thread with someone, creating it the first time. */
export async function POST(req: Request) {
  try {
    const session = await requireUser();
    const { toUserId } = (await req.json()) as { toUserId?: string };
    if (!toUserId) throw new HttpError(422, "Pick someone to message.");
    return Response.json(await openConversation(session.uid, toUserId), { status: 201 });
  } catch (e) {
    return jsonError(e);
  }
}

export const runtime = "nodejs";
