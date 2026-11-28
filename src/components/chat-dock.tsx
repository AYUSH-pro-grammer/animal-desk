"use client";

import Link from "next/link";
import { useState } from "react";
import {
  Bubble,
  Composer,
  MentorRow,
  ThreadRow,
  useChat,
  type Peer,
  type Thread,
} from "./chat-parts";

/**
 * Messages, docked bottom-right, so a question can be asked without leaving
 * the animal you are looking at. The panel closes when you navigate — for a
 * conversation you want to stay in, /messages is the same threads full width.
 */
export function ChatDock() {
  const [open, setOpen] = useState(false);
  const [picking, setPicking] = useState(false);
  const chat = useChat();

  const openThread = async (t: Thread) => {
    setPicking(false);
    await chat.openThread(t);
  };

  const startWith = async (p: Peer) => {
    setPicking(false);
    await chat.startWith(p);
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          chat.loadInbox();
        }}
        className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-full bg-brand px-5 py-3 text-sm font-bold text-white shadow-hover transition-colors hover:bg-brand-dark"
      >
        <ChatIcon />
        Messages
        {chat.unread > 0 && (
          <span className="grid h-5 min-w-5 place-items-center rounded-full bg-white px-1 text-xs font-bold text-brand-dark">
            {chat.unread}
          </span>
        )}
      </button>
    );
  }

  const inThread = Boolean(chat.active);

  return (
    <section
      aria-label="Messages"
      className="fixed bottom-5 right-5 z-50 flex h-[32rem] w-[22rem] flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-hover"
    >
      <header className="flex items-center gap-2 border-b border-line px-3 py-2.5">
        {(inThread || picking) && (
          <button
            type="button"
            onClick={() => {
              setPicking(false);
              chat.close();
            }}
            aria-label="Back to messages"
            className="text-muted hover:text-ink"
          >
            ←
          </button>
        )}
        <p className="min-w-0 flex-1 truncate text-sm font-bold text-ink">
          {inThread ? chat.active!.peer.name : picking ? "Message a mentor" : "Messages"}
        </p>
        {!inThread && !picking && (
          <button
            type="button"
            onClick={() => setPicking(true)}
            className="text-xs font-semibold text-brand-dark hover:underline"
          >
            New
          </button>
        )}
        <Link
          href={chat.active ? `/messages?c=${chat.active.id}` : "/messages"}
          title="Open the full page"
          aria-label="Open messages full page"
          className="text-muted hover:text-ink"
        >
          ⤢
        </Link>
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Close messages"
          className="text-muted hover:text-ink"
        >
          ✕
        </button>
      </header>

      {chat.error && (
        <p className="border-b border-line px-3 py-2 text-xs text-error">{chat.error}</p>
      )}

      {!inThread && !picking && (
        <div className="flex-1 overflow-y-auto">
          {chat.threads.length === 0 ? (
            <div className="p-5 text-center">
              <p className="text-sm text-muted">No conversations yet.</p>
              <button type="button" onClick={() => setPicking(true)} className="btn btn-primary btn-sm mt-3">
                Message a mentor
              </button>
            </div>
          ) : (
            <ul>
              {chat.threads.map((t) => (
                <li key={t.id}>
                  <ThreadRow thread={t} active={false} onOpen={() => openThread(t)} />
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {picking && (
        <div className="flex-1 overflow-y-auto">
          {chat.mentors.length === 0 ? (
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
          )}
        </div>
      )}

      {inThread && (
        <>
          <div className="flex-1 space-y-2.5 overflow-y-auto p-3">
            {chat.messages.length === 0 && (
              <p className="py-6 text-center text-xs text-muted">
                Say hello to {chat.active!.peer.name}.
              </p>
            )}
            {chat.messages.map((m) => (
              <Bubble key={m.id} m={m} />
            ))}
          </div>
          <Composer onSend={chat.send} onError={chat.setError} />
        </>
      )}
    </section>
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
