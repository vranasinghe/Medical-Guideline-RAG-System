'use client';

import { AnimatePresence, motion } from 'framer-motion';
import type { Citation } from '@/lib/types';

interface Props {
  citation: Citation | null;
  onClose: () => void;
}

const MATCH_LABELS: Record<NonNullable<Citation['matchType']>, { label: string; hint: string }> = {
  hybrid: { label: 'Meaning + keywords', hint: 'Found by both semantic and keyword search.' },
  semantic: { label: 'Meaning match', hint: 'Found by semantic (vector) search.' },
  keyword: { label: 'Keyword match', hint: 'Found by exact-term (full-text) search.' },
};

export function SourceDrawer({ citation, onClose }: Props) {
  return (
    <AnimatePresence>
      {citation && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm"
          />
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 300 }}
            className="fixed right-0 top-0 z-50 flex h-full w-full max-w-md flex-col border-l border-line bg-bg-soft shadow-2xl"
          >
            <header className="flex items-center justify-between border-b border-line px-5 py-4">
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-accent-soft text-xs font-semibold text-accent">
                  {citation.n}
                </span>
                <h2 className="text-sm font-semibold text-slate-100">Retrieved passage</h2>
              </div>
              <button
                onClick={onClose}
                aria-label="Close"
                className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-bg-panel hover:text-slate-100"
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                >
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
            </header>

            <div className="flex-1 overflow-y-auto px-5 py-4">
              <div className="mb-4 space-y-1">
                <p className="text-base font-semibold text-slate-100">
                  {citation.title ?? citation.source}
                </p>
                <p className="text-xs text-slate-500">
                  {citation.source} · chunk #{citation.chunkIndex}
                </p>
                <div className="flex items-center gap-2 pt-1">
                  <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[0.7rem] font-medium text-accent">
                    {(citation.similarity * 100).toFixed(1)}% match
                  </span>
                  {citation.matchType && (
                    <span
                      title={MATCH_LABELS[citation.matchType].hint}
                      className="rounded-full border border-line px-2 py-0.5 text-[0.7rem] font-medium text-slate-300"
                    >
                      {MATCH_LABELS[citation.matchType].label}
                    </span>
                  )}
                  {citation.url && (
                    <a
                      href={citation.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[0.7rem] text-slate-400 underline underline-offset-2 hover:text-accent"
                    >
                      Original source ↗
                    </a>
                  )}
                </div>
              </div>

              <div className="rounded-xl border border-line bg-bg-panel/60 p-4 text-sm leading-relaxed text-slate-300">
                {citation.content}
              </div>

              <p className="mt-4 text-[0.7rem] leading-relaxed text-slate-500">
                This is the exact text the assistant used to ground its answer. Similarity is the
                cosine score between your question and this passage. Passages are ranked by
                combining meaning-based and keyword search.
              </p>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
