"use client";

import { useEffect, useRef, useState } from "react";
import {
  Avatar,
  Bubble,
  Composer,
  MentorRow,
  ThreadRow,
  useChat,
  type Peer,
  type Thread,
} from "./chat-parts";
import { ROLE_LABEL, type Role } from "@/lib/constants";

/**
 * The same conversations as the dock, full width and persistent.
 *
 * The dock is for asking a question without losing your place; this is for
 * actually having the conversation.
 */
export function MessagesBoard({ openConversationId }: { openConversationId: string | null }) {
  const chat = useChat();
  const [picking, setPicking] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const deepLinked = useRef(false);

  /* a ?c= link from the dock opens that thread once the inbox has loaded */
  useEffect(() => {
    if (deepLinked.current || !openConversationId || chat.threads.length === 0) return;
    const found = chat.threads.find((t) => t.id === openConversationId);
    if (!found) return;
    deepLinked.current = true;
    const t = setTimeout(() => chat.openThread(found), 0);
    return () => clearTimeout(t);
  }, [openConversationId, chat]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [chat.messages]);

  const openThread = async (t: Thread) => {
    setPicking(false);
    await chat.openThread(t);
  };
  const startWith = async (p: Peer) => {
    setPicking(false);
    await chat.startWith(p);
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[20rem_1fr]">
      {/* list */}
      <aside className="card flex h-[34rem] flex-col overflow-hidden">
        <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-2.5">
          <p className="text-sm font-bold text-ink">
            {picking ? "Message a mentor" : "Conversations"}
          </p>
          <button
            type="button"
            onClick={() => setPicking((v) => !v)}
            className="text-xs font-semibold text-brand-dark hover:underline"
          >
            {picking ? "Back" : "New"}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          {picking ? (
            chat.mentors.length === 0 ? (
              <p className="p-5 text-center text-sm text-muted">
                No mentors are available to message yet.
              </p>
            ) : (
              <ul>
                {chat.mentors.map((m) => (
                  <li key={m.id}>
                    <MentorRow peer={m} onPick={() => startWith(m)} />
                  </li>
                ))}
              </ul>
            )
          ) : chat.threads.length === 0 ? (
            <div className="p-5 text-center">
              <p className="text-sm text-muted">No conversations yet.</p>
              <button
                type="button"
                onClick={() => setPicking(true)}
                className="btn btn-primary btn-sm mt-3"
              >
                Message a mentor
              </button>
            </div>
          ) : (
            <ul>
              {chat.threads.map((t) => (
                <li key={t.id}>
                  <ThreadRow
                    thread={t}
                    active={chat.active?.id === t.id}
                    onOpen={() => openThread(t)}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>

      {/* thread */}
      <section className="card flex h-[34rem] flex-col overflow-hidden">
        {chat.active ? (
          <>
            <header className="flex items-center gap-3 border-b border-line px-4 py-3">
              <Avatar name={chat.active.peer.name} size={10} />
              <div className="min-w-0">
                <p className="truncate text-base font-semibold text-ink">
                  {chat.active.peer.name}
                </p>
                <p className="truncate text-xs text-muted">
                  {chat.active.peer.headline ??
                    ROLE_LABEL[chat.active.peer.role as Role] ??
                    chat.active.peer.role}
                </p>
              </div>
            </header>

            {chat.error && (
              <p className="border-b border-line px-4 py-2 text-xs text-error">{chat.error}</p>
            )}

            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {chat.messages.length === 0 && (
                <p className="py-10 text-center text-sm text-muted">
                  Say hello to {chat.active.peer.name}.
                </p>
              )}
              {chat.messages.map((m) => (
                <Bubble key={m.id} m={m} wide />
              ))}
              <div ref={bottomRef} />
            </div>

            <Composer onSend={chat.send} onError={chat.setError} />
          </>
        ) : (
          <div className="grid flex-1 place-items-center p-10 text-center">
            <div>
              <p className="text-base font-semibold text-ink">Pick a conversation</p>
              <p className="mt-1.5 max-w-sm text-sm leading-[1.6] text-muted">
                Or start a new one with a mentor. You can attach a photo and tag the animal
                you are asking about, and they will see both.
              </p>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
