'use client';

import { useEffect, useRef, useState } from 'react';
import { useChat } from '@/lib/useChat';
import type { Citation } from '@/lib/types';
import { Message } from './Message';
import { Composer } from './Composer';
import { EmptyState } from './EmptyState';
import { SourceDrawer } from './SourceDrawer';
import { TypingDots } from './TypingDots';

export function ChatApp() {
  const { messages, isStreaming, send, stop, reset } = useChat();
  const [activeCitation, setActiveCitation] = useState<Citation | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Keep the latest message in view as tokens stream in.
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages]);

  const last = messages[messages.length - 1];
  const showTyping =
    isStreaming && last?.role === 'assistant' && last.content === '' && !last.sources;

  return (
    <div className="flex h-screen flex-col">
      {/* Header */}
      <header className="flex items-center justify-between border-b border-line bg-bg/70 px-5 py-3 backdrop-blur">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-soft text-accent">
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 3v4M9 5h6M6 21V9a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v12M9 13h6M12 10v6" />
            </svg>
          </span>
          <div className="leading-tight">
            <p className="text-sm font-semibold text-slate-100">MedAssist</p>
            <p className="text-[0.7rem] text-slate-500">RAG over curated health sources</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="hidden items-center gap-1.5 rounded-full border border-line px-2.5 py-1 text-[0.7rem] text-slate-400 sm:flex">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" />
            Llama 3.3 · Groq
          </span>
          {messages.length > 0 && (
            <button
              onClick={reset}
              className="rounded-lg border border-line px-3 py-1.5 text-xs text-slate-300 transition-colors hover:border-accent-muted hover:text-accent"
            >
              New chat
            </button>
          )}
        </div>
      </header>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto">
        {messages.length === 0 ? (
          <EmptyState onPick={send} />
        ) : (
          <div className="mx-auto flex max-w-3xl flex-col gap-5 px-4 py-6">
            {messages.map((m) => (
              <Message key={m.id} message={m} onCite={setActiveCitation} />
            ))}
            {showTyping && (
              <div className="flex items-center gap-3 pl-11">
                <TypingDots />
                <span className="text-xs text-slate-500">Searching sources…</span>
              </div>
            )}
          </div>
        )}
      </div>

      <Composer disabled={isStreaming} isStreaming={isStreaming} onSend={send} onStop={stop} />

      <SourceDrawer citation={activeCitation} onClose={() => setActiveCitation(null)} />
    </div>
  );
}
