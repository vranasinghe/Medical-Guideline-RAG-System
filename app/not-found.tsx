import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center px-6">
      <div className="max-w-md rounded-2xl border border-line bg-bg-panel p-8 text-center">
        <p className="font-mono text-sm text-accent">404</p>
        <h1 className="mt-2 text-lg font-semibold text-slate-100">Page not found</h1>
        <p className="mt-2 text-sm text-slate-400">
          The page you are looking for doesn&apos;t exist.
        </p>
        <Link
          href="/"
          className="mt-6 inline-block rounded-lg bg-accent px-4 py-2 text-sm font-medium text-bg transition hover:opacity-90"
        >
          Back to MedAssist
        </Link>
      </div>
    </main>
  );
}
