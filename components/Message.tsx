'use client';

import { motion } from 'framer-motion';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { Components } from 'react-markdown';
import type { UiMessage } from '@/lib/useChat';
import type { Citation } from '@/lib/types';

/**
 * Rewrite bare citation tokens like `[1]` into markdown links `[1](#cite-1)`
 * so react-markdown emits an anchor we can render as an interactive chip.
 * We skip tokens already followed by `(` (real links) or `:` (link defs).
 */
function linkifyCitations(text: string): string {
  return text.replace(/\[(\d{1,2})\](?![(:])/g, '[$1](#cite-$1)');
}

interface Props {
  message: UiMessage;
  onCite: (citation: Citation) => void;
}

export function Message({ message, onCite }: Props) {
  const isUser = message.role === 'user';
  const sources = message.sources ?? [];

  const components: Components = {
    a({ href, children, ...props }) {
      const match = href?.match(/^#cite-(\d+)$/);
      if (match) {
        const n = Number(match[1]);
        const citation = sources.find((s) => s.n === n);
        return (
          <button
            type="button"
            onClick={() => citation && onCite(citation)}
            className="mx-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-md bg-accent-soft px-1.5 align-middle text-[0.7rem] font-semibold text-accent transition-colors hover:bg-accent-muted hover:text-white"
            title={citation ? (citation.title ?? citation.source) : `Source ${n}`}
          >
            {n}
          </button>
        );
      }
      return (
        <a href={href} target="_blank" rel="noopener noreferrer" {...props}>
          {children}
        </a>
      );
    },
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
      className={`flex w-full ${isUser ? 'justify-end' : 'justify-start'}`}
    >
      <div className={`flex max-w-[min(46rem,100%)] gap-3 ${isUser ? 'flex-row-reverse' : ''}`}>
        {!isUser && (
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path
                d="M12 2v4M12 18v4M4.9 4.9l2.8 2.8M16.3 16.3l2.8 2.8M2 12h4M18 12h4M4.9 19.1l2.8-2.8M16.3 7.7l2.8-2.8"
                strokeLinecap="round"
              />
            </svg>
          </div>
        )}

        <div
          className={`min-w-0 rounded-2xl px-4 py-3 ${
            isUser
              ? 'bg-accent-muted/25 text-slate-100'
              : message.error
                ? 'border border-red-500/30 bg-red-500/10 text-red-200'
                : 'border border-line bg-bg-panel/70'
          }`}
        >
          {isUser ? (
            <p className="whitespace-pre-wrap text-[0.95rem] leading-relaxed">{message.content}</p>
          ) : (
            <>
              <div className="prose-msg">
                <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
                  {linkifyCitations(message.content)}
                </ReactMarkdown>
              </div>

              {sources.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-line pt-3">
                  <span className="mr-1 text-[0.7rem] uppercase tracking-wide text-slate-500">
                    Sources
                  </span>
                  {sources.map((s) => (
                    <button
                      key={s.n}
                      type="button"
                      onClick={() => onCite(s)}
                      className="inline-flex items-center gap-1 rounded-md border border-line bg-bg-soft/60 px-2 py-1 text-[0.72rem] text-slate-300 transition-colors hover:border-accent-muted hover:text-accent"
                    >
                      <span className="font-semibold text-accent">{s.n}</span>
                      <span className="max-w-[12rem] truncate">{s.title ?? s.source}</span>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </motion.div>
  );
}
