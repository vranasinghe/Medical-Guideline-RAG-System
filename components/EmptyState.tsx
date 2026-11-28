'use client';

import { motion } from 'framer-motion';

const SUGGESTIONS = [
  'What are the common triggers for asthma?',
  'How is type 2 diabetes diagnosed?',
  'What lifestyle changes help lower high blood pressure?',
  'When should I seek emergency care for the flu?',
];

export function EmptyState({ onPick }: { onPick: (q: string) => void }) {
  return (
    <div className="flex h-full flex-col items-center justify-center px-4 text-center">
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.4, ease: 'easeOut' }}
        className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-soft text-accent"
      >
        <svg
          width="28"
          height="28"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M12 3v4M9 5h6M6 21V9a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v12" />
          <path d="M9 13h6M12 10v6" />
        </svg>
      </motion.div>

      <h1 className="text-2xl font-semibold text-slate-100">MedAssist</h1>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-400">
        Ask a medical question and get a concise, cited answer drawn strictly from a curated set of
        trusted health documents.
      </p>

      <div className="mt-8 grid w-full max-w-xl grid-cols-1 gap-2.5 sm:grid-cols-2">
        {SUGGESTIONS.map((q, i) => (
          <motion.button
            key={q}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 + i * 0.06 }}
            onClick={() => onPick(q)}
            className="group rounded-xl border border-line bg-bg-panel/50 p-3.5 text-left text-sm text-slate-300 transition-colors hover:border-accent-muted hover:bg-bg-panel"
          >
            <span className="line-clamp-2">{q}</span>
          </motion.button>
        ))}
      </div>
    </div>
  );
}
