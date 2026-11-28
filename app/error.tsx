'use client';

import { useEffect } from 'react';

export default function Error({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex min-h-screen items-center justify-center px-6">
      <div className="max-w-md rounded-2xl border border-line bg-bg-panel p-8 text-center">
        <h1 className="text-lg font-semibold text-slate-100">Something went wrong</h1>
        <p className="mt-2 text-sm text-slate-400">
          MedAssist hit an unexpected error. Your conversation was not sent anywhere else.
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-6 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-bg transition hover:opacity-90"
        >
          Try again
        </button>
      </div>
    </main>
  );
}
