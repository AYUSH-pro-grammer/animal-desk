"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ROLE_LABEL, type Role } from "@/lib/constants";

/**
 * The pieces both messaging views are built from.
 *
 * There are two: a dock that follows you around the site, and a full page at
 * /messages that survives navigation. They share this file so a fix to the
 * composer cannot land in one and miss the other.
 */

export type Peer = { id: string; name: string; role: string; headline: string | null };

export type Thread = {
  id: string;
  peer: Peer;
  lastMessageAt: string;
  unread: number;
  preview: string;
};

export type Msg = {
  id: string;
  body: string | null;
  imageUrl: string | null;
  createdAt: string;
  mine: boolean;
  sender: { id: string; name: string };
  species: { slug: string; commonName: string; accentColor: string | null } | null;
};

export type SpeciesHit = { id: string; slug: string; commonName: string };

const INBOX_POLL_MS = 20_000;
const THREAD_POLL_MS = 8_000;

export function initials(name: string) {
  return name.split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? "").join("");
}

export function when(iso: string) {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return "now";
  if (mins < 60) return `${mins}m`;
  if (mins < 1440) return `${Math.round(mins / 60)}h`;
  return `${Math.round(mins / 1440)}d`;
}

/**
 * All of the messaging state and actions, so the dock and the page behave
 * identically. Polling rather than a socket: a classroom has a handful of
 * threads, and a websocket server is a deployment problem this project does
 * not need to take on.
 */
export function useChat({ poll = true }: { poll?: boolean } = {}) {
  const [threads, setThreads] = useState<Thread[]>([]);
  const [mentors, setMentors] = useState<Peer[]>([]);
  const [unread, setUnread] = useState(0);
  const [active, setActive] = useState<{ id: string; peer: Peer } | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [error, setError] = useState<string | null>(null);

  const loadInbox = useCallback(async () => {
    const res = await fetch("/api/chat");
    if (!res.ok) return;
    const b = (await res.json()) as { conversations: Thread[]; mentors: Peer[]; unread: number };
    setThreads(b.conversations);
    setMentors(b.mentors);
    setUnread(b.unread);
  }, []);

  const loadThread = useCallback(async (id: string) => {
    const res = await fetch(`/api/chat/${id}`);
    if (!res.ok) return;
    const b = (await res.json()) as { messages: Msg[] };
    setMessages(b.messages);
  }, []);

  useEffect(() => {
    if (!poll) return;
    // deferred a tick: the first load subscribes to the server, it is not
    // state this render depends on
    const first = setTimeout(loadInbox, 0);
    const timer = setInterval(loadInbox, INBOX_POLL_MS);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [poll, loadInbox]);

  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => loadThread(active.id), THREAD_POLL_MS);
    return () => clearInterval(timer);
  }, [active, loadThread]);

  const openThread = useCallback(
    async (thread: { id: string; peer: Peer }) => {
      setActive({ id: thread.id, peer: thread.peer });
      setMessages([]);
      setError(null);
      await loadThread(thread.id);
      loadInbox();
    },
    [loadThread, loadInbox],
  );

  const startWith = useCallback(
    async (peer: Peer) => {
      setError(null);
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ toUserId: peer.id }),
      });
      if (!res.ok) {
        setError("Could not open that conversation.");
        return;
      }
      const { id } = (await res.json()) as { id: string };
      await openThread({ id, peer });
    },
    [openThread],
  );

  const send = useCallback(
    async (input: { body: string; imageUrl: string | null; speciesId: string | null }) => {
      if (!active) return false;
      setError(null);
      const res = await fetch(`/api/chat/${active.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      if (!res.ok) {
        const b = await res.json().catch(() => ({ error: "Could not send that." }));
        setError(b.error ?? "Could not send that.");
        return false;
      }
      const sent = (await res.json()) as Msg;
      setMessages((m) => [...m, sent]);
      loadInbox();
      return true;
    },
    [active, loadInbox],
  );

  const close = useCallback(() => {
    setActive(null);
    setMessages([]);
  }, []);

  return {
    threads, mentors, unread, active, messages, error,
    setError, loadInbox, openThread, startWith, send, close,
  };
}

export function Avatar({ name, size = 8 }: { name: string; size?: 8 | 10 }) {
  return (
    <span
      className={`grid ${size === 10 ? "h-10 w-10 text-sm" : "h-8 w-8 text-xs"} shrink-0 place-items-center rounded-full bg-brand-light font-bold text-brand-dark`}
      aria-hidden
    >
      {initials(name)}
    </span>
  );
}

export function ThreadRow({ thread, active, onOpen }: { thread: Thread; active: boolean; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className={`flex w-full items-center gap-2.5 border-b border-line px-3 py-2.5 text-left transition-colors ${
        active ? "bg-brand-light" : "hover:bg-subtle"
      }`}
    >
      <Avatar name={thread.peer.name} />
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-2">
          <span className="truncate text-sm font-semibold text-ink">{thread.peer.name}</span>
          <span className="shrink-0 text-xs text-muted">{when(thread.lastMessageAt)}</span>
        </span>
        <span className="block truncate text-xs text-muted">
          {thread.preview || "No messages yet"}
        </span>
      </span>
      {thread.unread > 0 && (
        <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-brand px-1 text-xs font-bold text-white">
          {thread.unread}
        </span>
      )}
    </button>
  );
}

export function MentorRow({ peer, onPick }: { peer: Peer; onPick: () => void }) {
  return (
    <button
      type="button"
      onClick={onPick}
      className="flex w-full items-center gap-2.5 border-b border-line px-3 py-2.5 text-left hover:bg-subtle"
    >
      <Avatar name={peer.name} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-ink">{peer.name}</span>
        <span className="block truncate text-xs text-muted">
          {peer.headline ?? ROLE_LABEL[peer.role as Role] ?? peer.role}
        </span>
      </span>
    </button>
  );
}

export function Bubble({ m, wide = false }: { m: Msg; wide?: boolean }) {
  return (
    <div className={m.mine ? "flex justify-end" : "flex justify-start"}>
      <div
        className={`overflow-hidden rounded-xl text-sm ${wide ? "max-w-[32rem]" : "max-w-[85%]"} ${
          m.mine ? "bg-brand text-white" : "border border-line bg-subtle text-ink"
        }`}
      >
        {m.imageUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={m.imageUrl} alt="" className={`w-full object-cover ${wide ? "max-h-80" : "max-h-52"}`} />
        )}
        <div className="px-2.5 py-1.5">
          {m.species && (
            <Link
              href={`/dex/${m.species.slug}`}
              className={`mb-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${
                m.mine ? "bg-white/20 text-white" : "bg-surface text-brand-dark"
              }`}
            >
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: m.species.accentColor ?? "currentColor" }}
                aria-hidden
              />
              {m.species.commonName}
            </Link>
          )}
          {m.body && <p className="whitespace-pre-wrap leading-[1.5]">{m.body}</p>}
          <p className={`mt-0.5 text-[10px] ${m.mine ? "text-white/70" : "text-muted"}`}>
            {when(m.createdAt)}
          </p>
        </div>
      </div>
    </div>
  );
}

/** Text, an optional photo and an optional tagged animal. */
export function Composer({
  onSend,
  onError,
  placeholder = "Ask a question…",
}: {
  onSend: (input: { body: string; imageUrl: string | null; speciesId: string | null }) => Promise<boolean>;
  onError: (msg: string | null) => void;
  placeholder?: string;
}) {
  const [draft, setDraft] = useState("");
  const [image, setImage] = useState<{ url: string; name: string } | null>(null);
  const [tag, setTag] = useState<SpeciesHit | null>(null);
  const [tagQuery, setTagQuery] = useState("");
  const [tagHits, setTagHits] = useState<SpeciesHit[]>([]);
  const [tagging, setTagging] = useState(false);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  // derived, so a short query needs no state reset inside an effect
  const shownHits = tagQuery.trim().length < 2 ? [] : tagHits;

  useEffect(() => {
    const q = tagQuery.trim();
    if (q.length < 2) return;
    const t = setTimeout(async () => {
      const res = await fetch(`/api/species?q=${encodeURIComponent(q)}&perPage=6`);
      if (!res.ok) return;
      const b = (await res.json()) as { items: SpeciesHit[] };
      setTagHits(b.items ?? []);
    }, 220);
    return () => clearTimeout(t);
  }, [tagQuery]);

  async function attach(file: File) {
    onError(null);
    setBusy(true);
    const form = new FormData();
    form.set("file", file);
    form.set("kind", "image");
    const res = await fetch("/api/upload", { method: "POST", body: form });
    setBusy(false);
    if (!res.ok) {
      const b = await res.json().catch(() => ({ error: "Upload failed." }));
      onError(b.error ?? "Upload failed.");
      return;
    }
    const b = (await res.json()) as { url: string };
    setImage({ url: b.url, name: file.name });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy || (!draft.trim() && !image)) return;
    setBusy(true);
    const ok = await onSend({
      body: draft,
      imageUrl: image?.url ?? null,
      speciesId: tag?.id ?? null,
    });
    setBusy(false);
    if (!ok) return;
    setDraft("");
    setImage(null);
    setTag(null);
    setTagQuery("");
    setTagging(false);
  }

  return (
    <form onSubmit={submit} className="border-t border-line p-2.5">
      {(image || tag) && (
        <div className="mb-2 flex flex-wrap gap-1.5">
          {image && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-line px-2 py-0.5 text-xs text-body">
              📎 {image.name.slice(0, 18)}
              <button type="button" onClick={() => setImage(null)} aria-label="Remove photo">✕</button>
            </span>
          )}
          {tag && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-light px-2 py-0.5 text-xs font-semibold text-brand-dark">
              {tag.commonName}
              <button type="button" onClick={() => setTag(null)} aria-label="Remove animal tag">✕</button>
            </span>
          )}
        </div>
      )}

      {tagging && (
        <div className="mb-2">
          <input
            value={tagQuery}
            onChange={(e) => setTagQuery(e.target.value)}
            placeholder="Which animal?"
            aria-label="Search for an animal to tag"
            className="w-full rounded-lg border border-line px-2.5 py-1.5 text-sm focus:border-brand focus:outline-none"
          />
          {shownHits.length > 0 && (
            <ul className="mt-1 max-h-40 overflow-y-auto rounded-lg border border-line">
              {shownHits.map((h) => (
                <li key={h.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setTag(h);
                      setTagging(false);
                      setTagQuery("");
                    }}
                    className="w-full px-2.5 py-1.5 text-left text-sm text-body hover:bg-subtle"
                  >
                    {h.commonName}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="flex items-end gap-1.5">
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) attach(f);
            e.target.value = "";
          }}
        />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          title="Attach a photo"
          aria-label="Attach a photo"
          className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-line text-muted hover:text-ink"
        >
          📷
        </button>
        <button
          type="button"
          onClick={() => setTagging((v) => !v)}
          title="Tag an animal"
          aria-label="Tag an animal"
          aria-pressed={tagging}
          className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg border text-sm ${
            tagging || tag
              ? "border-transparent bg-brand-light text-brand-dark"
              : "border-line text-muted hover:text-ink"
          }`}
        >
          #
        </button>
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              submit(e);
            }
          }}
          rows={1}
          placeholder={placeholder}
          aria-label="Message"
          className="max-h-24 min-h-8 flex-1 resize-none rounded-lg border border-line px-2.5 py-1.5 text-sm focus:border-brand focus:outline-none"
        />
        <button
          type="submit"
          disabled={busy || (!draft.trim() && !image)}
          className="btn btn-primary btn-sm shrink-0 disabled:opacity-50"
        >
          {busy ? "…" : "Send"}
        </button>
      </div>
    </form>
  );
}
