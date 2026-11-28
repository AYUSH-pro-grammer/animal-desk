import { db } from "@/lib/db";
import { HttpError } from "@/lib/guard";

/**
 * Direct messages.
 *
 * A student asks a mentor a question, attaches the photo they took, and tags
 * the animal they think it is. That is the whole feature — no group threads,
 * no presence, no typing indicators, because none of those help a class.
 *
 * Threads are keyed on the pair of user ids, sorted, so opening a
 * conversation from either side finds the same row rather than making a
 * second one.
 */

export type ChatPeer = {
  id: string;
  name: string;
  role: string;
  headline: string | null;
};

export type ChatMessage = {
  id: string;
  body: string | null;
  imageUrl: string | null;
  createdAt: Date;
  mine: boolean;
  sender: { id: string; name: string };
  species: { slug: string; commonName: string; accentColor: string | null } | null;
};

const MESSAGE_SELECT = {
  id: true,
  body: true,
  imageUrl: true,
  createdAt: true,
  senderId: true,
  sender: { select: { id: true, name: true } },
  species: { select: { slug: true, commonName: true, accentColor: true } },
} as const;

/** The pair, in a fixed order, so one thread exists per pair of people. */
function pair(a: string, b: string) {
  return a < b ? { lowId: a, highId: b } : { lowId: b, highId: a };
}

/** Mentors a reader can start a conversation with. */
export async function messageableMentors(exceptUserId: string): Promise<ChatPeer[]> {
  const rows = await db.mentorProfile.findMany({
    where: { visible: true, user: { active: true, id: { not: exceptUserId } } },
    orderBy: { createdAt: "asc" },
    select: {
      headline: true,
      user: { select: { id: true, name: true, role: true } },
    },
  });
  return rows.map((r) => ({
    id: r.user.id,
    name: r.user.name,
    role: r.user.role,
    headline: r.headline,
  }));
}

export async function listConversations(userId: string) {
  const rows = await db.conversation.findMany({
    where: { OR: [{ lowId: userId }, { highId: userId }] },
    orderBy: { lastMessageAt: "desc" },
    select: {
      id: true,
      lastMessageAt: true,
      low: { select: { id: true, name: true, role: true, mentorProfile: { select: { headline: true } } } },
      high: { select: { id: true, name: true, role: true, mentorProfile: { select: { headline: true } } } },
      messages: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { body: true, imageUrl: true, senderId: true, createdAt: true },
      },
      _count: {
        select: { messages: { where: { readAt: null, NOT: { senderId: userId } } } },
      },
    },
  });

  return rows.map((c) => {
    const other = c.low.id === userId ? c.high : c.low;
    const last = c.messages[0] ?? null;
    return {
      id: c.id,
      peer: {
        id: other.id,
        name: other.name,
        role: other.role,
        headline: other.mentorProfile?.headline ?? null,
      } satisfies ChatPeer,
      lastMessageAt: c.lastMessageAt,
      unread: c._count.messages,
      preview: last
        ? last.body?.trim() || (last.imageUrl ? "Sent a photo" : "")
        : "",
    };
  });
}

export async function unreadTotal(userId: string) {
  return db.message.count({
    where: {
      readAt: null,
      NOT: { senderId: userId },
      conversation: { OR: [{ lowId: userId }, { highId: userId }] },
    },
  });
}

/** Find the thread with this person, or start one. */
export async function openConversation(userId: string, otherId: string) {
  if (userId === otherId) throw new HttpError(422, "You cannot message yourself.");
  const other = await db.user.findUnique({
    where: { id: otherId },
    select: { id: true, active: true },
  });
  if (!other?.active) throw new HttpError(404, "That person is not available.");

  const key = pair(userId, otherId);
  const existing = await db.conversation.findUnique({
    where: { lowId_highId: key },
    select: { id: true },
  });
  if (existing) return existing;
  return db.conversation.create({ data: key, select: { id: true } });
}

/** Membership check — every read and write goes through this. */
async function requireMember(conversationId: string, userId: string) {
  const c = await db.conversation.findUnique({
    where: { id: conversationId },
    select: { id: true, lowId: true, highId: true },
  });
  if (!c) throw new HttpError(404, "That conversation no longer exists.");
  if (c.lowId !== userId && c.highId !== userId) {
    throw new HttpError(403, "That conversation is not yours.");
  }
  return c;
}

export async function conversationMessages(conversationId: string, userId: string) {
  await requireMember(conversationId, userId);

  const rows = await db.message.findMany({
    where: { conversationId },
    orderBy: { createdAt: "asc" },
    take: 200,
    select: MESSAGE_SELECT,
  });

  // opening a thread marks the other side's messages read
  await db.message.updateMany({
    where: { conversationId, readAt: null, NOT: { senderId: userId } },
    data: { readAt: new Date() },
  });

  return rows.map((m) => ({
    id: m.id,
    body: m.body,
    imageUrl: m.imageUrl,
    createdAt: m.createdAt,
    mine: m.senderId === userId,
    sender: m.sender,
    species: m.species,
  })) satisfies ChatMessage[];
}

export async function sendMessage(
  conversationId: string,
  userId: string,
  input: { body?: string | null; imageUrl?: string | null; speciesId?: string | null },
) {
  await requireMember(conversationId, userId);

  const body = input.body?.trim() || null;
  const imageUrl = input.imageUrl || null;
  if (!body && !imageUrl) throw new HttpError(422, "Write something, or attach a photo.");
  if (body && body.length > 2000) throw new HttpError(422, "That message is too long.");

  // a tagged animal must actually exist, or the chip would 404
  let speciesId: string | null = null;
  if (input.speciesId) {
    const found = await db.species.findUnique({
      where: { id: input.speciesId },
      select: { id: true },
    });
    speciesId = found?.id ?? null;
  }

  const [message] = await db.$transaction([
    db.message.create({
      data: { conversationId, senderId: userId, body, imageUrl, speciesId },
      select: MESSAGE_SELECT,
    }),
    db.conversation.update({
      where: { id: conversationId },
      data: { lastMessageAt: new Date() },
    }),
  ]);

  return {
    id: message.id,
    body: message.body,
    imageUrl: message.imageUrl,
    createdAt: message.createdAt,
    mine: true,
    sender: message.sender,
    species: message.species,
  } satisfies ChatMessage;
}
