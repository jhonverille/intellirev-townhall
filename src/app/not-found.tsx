import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-2 bg-canvas p-6 text-center">
      <p className="eyebrow text-primary-600">404</p>
      <h1 className="text-6xl text-fg sm:text-8xl">Page not found</h1>
      <p className="text-sm text-muted">The address may be mistyped, or the page has moved.</p>
      <Link href="/" className="mt-4 rounded-xl bg-ink px-5 py-2.5 text-sm font-medium uppercase tracking-wider text-ink-fg transition-colors hover:bg-primary-600">Back to Townhall</Link>
    </main>
  );
}
