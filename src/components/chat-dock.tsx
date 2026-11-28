"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ROLE_LABEL, type Role } from "@/lib/constants";

/**
 * Messages, docked bottom-right.
 *
 * A student can ask a mentor a question, attach the photo they took, and tag
 * the animal they think it is — the three things a field guide conversation
 * actually needs. It polls rather than holding a socket open: a classroom has
 * a handful of threads, and a websocket server is a deployment problem this
 * project does not need to take on.
 */

type Peer = { id: string; name: string; role: string; headline: string | null };

type Thread = {
  id: string;
  peer: Peer;
  lastMessageAt: string;
  unread: number;
  preview: string;
};

type Msg = {
  id: string;
  body: string | null;
  imageUrl: string | null;
  createdAt: string;
  mine: boolean;
  sender: { id: string; name: string };
  species: { slug: string; commonName: string; accentColor: string | null } | null;
};

type SpeciesHit = { id: string; slug: string; commonName: string };

const INBOX_POLL_MS = 20_000;
const THREAD_POLL_MS = 8_000;

function initials(name: string) {
  return name.split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? "").join("");
}

function when(iso: string) {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return "now";
  if (mins < 60) return `${mins}m`;
  if (mins < 1440) return `${Math.round(mins / 60)}h`;
  return `${Math.round(mins / 1440)}d`;
}

export function ChatDock() {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<"inbox" | "new" | "thread">("inbox");
  const [threads, setThreads] = useState<Thread[]>([]);
  const [mentors, setMentors] = useState<Peer[]>([]);
  const [unread, setUnread] = useState(0);

  const [active, setActive] = useState<{ id: string; peer: Peer } | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [draft, setDraft] = useState("");
  const [image, setImage] = useState<{ url: string; name: string } | null>(null);
  const [tag, setTag] = useState<SpeciesHit | null>(null);
  const [tagQuery, setTagQuery] = useState("");
  const [tagHits, setTagHits] = useState<SpeciesHit[]>([]);
  const [tagging, setTagging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // derived, so a short query needs no state reset inside an effect
  const shownHits = tagQuery.trim().length < 2 ? [] : tagHits;

  const bottomRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const loadInbox = useCallback(async () => {
    const res = await fetch("/api/chat");
    if (!res.ok) return;
    const b = (await res.json()) as {
      conversations: Thread[];
      mentors: Peer[];
      unread: number;
    };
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

  /* the badge should be right even while the dock is shut */
  useEffect(() => {
    // deferred by a tick: the first load is a subscription to the server, not
    // state this render depends on
    const first = setTimeout(loadInbox, 0);
    const poll = setInterval(loadInbox, INBOX_POLL_MS);
    return () => {
      clearTimeout(first);
      clearInterval(poll);
    };
  }, [loadInbox]);

  useEffect(() => {
    if (!open || view !== "thread" || !active) return;
    const t = setInterval(() => loadThread(active.id), THREAD_POLL_MS);
    return () => clearInterval(t);
  }, [open, view, active, loadThread]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages]);

  /* animal tagging searches the catalogue as you type */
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

  async function startWith(peer: Peer) {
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
    setActive({ id, peer });
    setView("thread");
    setMessages([]);
    await loadThread(id);
    loadInbox();
  }

  async function openThread(t: Thread) {
    setActive({ id: t.id, peer: t.peer });
    setView("thread");
    setMessages([]);
    await loadThread(t.id);
    loadInbox();
  }

  async function attach(file: File) {
    setError(null);
    setBusy(true);
    const form = new FormData();
    form.set("file", file);
    form.set("kind", "image");
    const res = await fetch("/api/upload", { method: "POST", body: form });
    setBusy(false);
    if (!res.ok) {
      const b = await res.json().catch(() => ({ error: "Upload failed." }));
      setError(b.error ?? "Upload failed.");
      return;
    }
    const b = (await res.json()) as { url: string };
    setImage({ url: b.url, name: file.name });
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!active || busy) return;
    if (!draft.trim() && !image) return;

    setBusy(true);
    setError(null);
    const res = await fetch(`/api/chat/${active.id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        body: draft,
        imageUrl: image?.url ?? null,
        speciesId: tag?.id ?? null,
      }),
    });
    setBusy(false);

    if (!res.ok) {
      const b = await res.json().catch(() => ({ error: "Could not send that." }));
      setError(b.error ?? "Could not send that.");
      return;
    }
    const sent = (await res.json()) as Msg;
    setMessages((m) => [...m, sent]);
    setDraft("");
    setImage(null);
    setTag(null);
    setTagQuery("");
    setTagging(false);
    loadInbox();
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          loadInbox();
        }}
        className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-full bg-brand px-5 py-3 text-sm font-bold text-white shadow-hover transition-colors hover:bg-brand-dark"
      >
        <ChatIcon />
        Messages
        {unread > 0 && (
          <span className="grid h-5 min-w-5 place-items-center rounded-full bg-white px-1 text-xs font-bold text-brand-dark">
            {unread}
          </span>
        )}
      </button>
    );
  }

  return (
    <section
      aria-label="Messages"
      className="fixed bottom-5 right-5 z-50 flex h-[32rem] w-[22rem] flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-hover"
    >
      <header className="flex items-center gap-2 border-b border-line px-3 py-2.5">
        {view !== "inbox" && (
          <button
            type="button"
            onClick={() => {
              setView("inbox");
              setActive(null);
            }}
            aria-label="Back to messages"
            className="text-muted hover:text-ink"
          >
            ←
          </button>
        )}
        <p className="min-w-0 flex-1 truncate text-sm font-bold text-ink">
          {view === "thread" && active
            ? active.peer.name
            : view === "new"
              ? "Message a mentor"
              : "Messages"}
        </p>
        {view === "inbox" && (
          <button
            type="button"
            onClick={() => setView("new")}
            className="text-xs font-semibold text-brand-dark hover:underline"
          >
            New
          </button>
        )}
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Close messages"
          className="text-muted hover:text-ink"
        >
          ✕
        </button>
      </header>

      {error && <p className="border-b border-line px-3 py-2 text-xs text-error">{error}</p>}

      {/* inbox */}
      {view === "inbox" && (
        <div className="flex-1 overflow-y-auto">
          {threads.length === 0 ? (
            <div className="p-5 text-center">
              <p className="text-sm text-muted">No conversations yet.</p>
              <button
                type="button"
                onClick={() => setView("new")}
                className="btn btn-primary btn-sm mt-3"
              >
                Message a mentor
              </button>
            </div>
          ) : (
            <ul>
              {threads.map((t) => (
                <li key={t.id}>
                  <button
                    type="button"
                    onClick={() => openThread(t)}
                    className="flex w-full items-center gap-2.5 border-b border-line px-3 py-2.5 text-left hover:bg-subtle"
                  >
                    <Avatar name={t.peer.name} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="truncate text-sm font-semibold text-ink">
                          {t.peer.name}
                        </span>
                        <span className="shrink-0 text-xs text-muted">
                          {when(t.lastMessageAt)}
                        </span>
                      </span>
                      <span className="block truncate text-xs text-muted">
                        {t.preview || "No messages yet"}
                      </span>
                    </span>
                    {t.unread > 0 && (
                      <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-brand px-1 text-xs font-bold text-white">
                        {t.unread}
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* mentor picker */}
      {view === "new" && (
        <div className="flex-1 overflow-y-auto">
          {mentors.length === 0 ? (
            <p className="p-5 text-center text-sm text-muted">
              No mentors are available to message yet.
            </p>
          ) : (
            <ul>
              {mentors.map((m) => (
                <li key={m.id}>
                  <button
                    type="button"
                    onClick={() => startWith(m)}
                    className="flex w-full items-center gap-2.5 border-b border-line px-3 py-2.5 text-left hover:bg-subtle"
                  >
                    <Avatar name={m.name} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-ink">
                        {m.name}
                      </span>
                      <span className="block truncate text-xs text-muted">
                        {m.headline ?? ROLE_LABEL[m.role as Role] ?? m.role}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* thread */}
      {view === "thread" && active && (
        <>
          <div className="flex-1 space-y-2.5 overflow-y-auto p-3">
            {messages.length === 0 && (
              <p className="py-6 text-center text-xs text-muted">
                Say hello to {active.peer.name}.
              </p>
            )}
            {messages.map((m) => (
              <div key={m.id} className={m.mine ? "flex justify-end" : "flex justify-start"}>
                <div
                  className={`max-w-[85%] overflow-hidden rounded-xl text-sm ${
                    m.mine
                      ? "bg-brand text-white"
                      : "border border-line bg-subtle text-ink"
                  }`}
                >
                  {m.imageUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={m.imageUrl} alt="" className="max-h-52 w-full object-cover" />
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
            ))}
            <div ref={bottomRef} />
          </div>

          <form onSubmit={send} className="border-t border-line p-2.5">
            {/* what is attached to the next message */}
            {(image || tag) && (
              <div className="mb-2 flex flex-wrap gap-1.5">
                {image && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-line px-2 py-0.5 text-xs text-body">
                    📎 {image.name.slice(0, 18)}
                    <button type="button" onClick={() => setImage(null)} aria-label="Remove photo">
                      ✕
                    </button>
                  </span>
                )}
                {tag && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-light px-2 py-0.5 text-xs font-semibold text-brand-dark">
                    {tag.commonName}
                    <button type="button" onClick={() => setTag(null)} aria-label="Remove animal tag">
                      ✕
                    </button>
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
                  <ul className="mt-1 max-h-32 overflow-y-auto rounded-lg border border-line">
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
                    send(e);
                  }
                }}
                rows={1}
                placeholder="Ask a question…"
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
        </>
      )}
    </section>
  );
}

function Avatar({ name }: { name: string }) {
  return (
    <span
      className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-light text-xs font-bold text-brand-dark"
      aria-hidden
    >
      {initials(name)}
    </span>
  );
}

function ChatIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
      <path
        d="M2.5 3.5h11v7h-6l-3 2.5v-2.5h-2z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}
