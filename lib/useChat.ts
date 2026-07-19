'use client';

import { useCallback, useRef, useState } from 'react';
import type { Citation, StreamEvent } from './types';

export interface UiMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  sources?: Citation[];
  error?: boolean;
}

const uid = () => Math.random().toString(36).slice(2);

export function useChat() {
  const [messages, setMessages] = useState<UiMessage[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const patchLast = useCallback((patch: Partial<UiMessage>) => {
    setMessages((prev) => {
      const next = [...prev];
      const last = next[next.length - 1];
      next[next.length - 1] = { ...last, ...patch };
      return next;
    });
  }, []);

  const appendToLast = useCallback((text: string) => {
    setMessages((prev) => {
      const next = [...prev];
      const last = next[next.length - 1];
      next[next.length - 1] = { ...last, content: last.content + text };
      return next;
    });
  }, []);

  const send = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || isStreaming) return;

      const userMsg: UiMessage = { id: uid(), role: 'user', content: trimmed };
      const assistantMsg: UiMessage = { id: uid(), role: 'assistant', content: '' };

      // Snapshot history to send (before adding the empty assistant turn).
      const history = [...messages, userMsg].map((m) => ({
        role: m.role,
        content: m.content,
      }));

      setMessages((prev) => [...prev, userMsg, assistantMsg]);
      setIsStreaming(true);

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ messages: history }),
          signal: controller.signal,
        });

        if (!res.ok || !res.body) {
          const err = await res.json().catch(() => ({ error: 'Request failed.' }));
          patchLast({ content: err.error ?? 'Request failed.', error: true });
          return;
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          let nl: number;
          while ((nl = buffer.indexOf('\n')) !== -1) {
            const line = buffer.slice(0, nl).trim();
            buffer = buffer.slice(nl + 1);
            if (!line) continue;

            let event: StreamEvent;
            try {
              event = JSON.parse(line) as StreamEvent;
            } catch {
              continue;
            }

            if (event.type === 'sources') patchLast({ sources: event.sources });
            else if (event.type === 'token') appendToLast(event.value);
            else if (event.type === 'error')
              patchLast({ content: event.message, error: true });
          }
        }
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          patchLast({ content: 'Connection error. Please try again.', error: true });
        }
      } finally {
        setIsStreaming(false);
        abortRef.current = null;
      }
    },
    [messages, isStreaming, patchLast, appendToLast],
  );

  const stop = useCallback(() => abortRef.current?.abort(), []);
  const reset = useCallback(() => {
    abortRef.current?.abort();
    setMessages([]);
  }, []);

  return { messages, isStreaming, send, stop, reset };
}
