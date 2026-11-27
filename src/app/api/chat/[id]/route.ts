import { requireUser, jsonError } from "@/lib/guard";
import { conversationMessages, sendMessage } from "@/lib/services/chat";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireUser();
    const { id } = await params;
    return Response.json({ messages: await conversationMessages(id, session.uid) });
  } catch (e) {
    return jsonError(e);
  }
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireUser();
    const { id } = await params;
    const input = (await req.json()) as {
      body?: string;
      imageUrl?: string;
      speciesId?: string;
    };
    return Response.json(await sendMessage(id, session.uid, input), { status: 201 });
  } catch (e) {
    return jsonError(e);
  }
}

export const runtime = "nodejs";
