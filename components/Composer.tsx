'use client';

import { useRef, useState } from 'react';

interface Props {
  disabled: boolean;
  isStreaming: boolean;
  onSend: (text: string) => void;
  onStop: () => void;
}

export function Composer({ disabled, isStreaming, onSend, onStop }: Props) {
  const [value, setValue] = useState('');
  const taRef = useRef<HTMLTextAreaElement>(null);

  const grow = () => {
    const el = taRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 180) + 'px';
  };

  const submit = () => {
    if (!value.trim() || disabled) return;
    onSend(value);
    setValue('');
    requestAnimationFrame(() => {
      if (taRef.current) taRef.current.style.height = 'auto';
    });
  };

  return (
    <div className="border-t border-line bg-bg/80 px-4 py-4 backdrop-blur">
      <div className="mx-auto flex max-w-3xl items-end gap-2 rounded-2xl border border-line bg-bg-panel/80 p-2 focus-within:border-accent-muted">
        <textarea
          ref={taRef}
          value={value}
          rows={1}
          placeholder="Ask about a condition, symptom, or treatment…"
          onChange={(e) => {
            setValue(e.target.value);
            grow();
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              submit();
            }
          }}
          className="max-h-44 flex-1 resize-none bg-transparent px-3 py-2 text-[0.95rem] text-slate-100 placeholder:text-slate-500 focus:outline-none"
        />
        {isStreaming ? (
          <button
            onClick={onStop}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-700 text-slate-100 transition-colors hover:bg-slate-600"
            aria-label="Stop"
          >
            <span className="h-3 w-3 rounded-sm bg-current" />
          </button>
        ) : (
          <button
            onClick={submit}
            disabled={!value.trim() || disabled}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent text-bg transition-colors hover:bg-accent/90 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-500"
            aria-label="Send"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M22 2 11 13M22 2l-7 20-4-9-9-4 20-7z" />
            </svg>
          </button>
        )}
      </div>
      <p className="mx-auto mt-2 max-w-3xl text-center text-[0.7rem] text-slate-500">
        MedAssist answers only from its curated sources and can make mistakes. This is general
        information, not medical advice — consult a qualified clinician.
      </p>
    </div>
  );
}
