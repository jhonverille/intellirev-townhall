import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-2 bg-canvas p-6 text-center">
      <h1 className="text-2xl font-semibold tracking-tight text-fg">Page not found</h1>
      <p className="text-sm text-muted">The address may be mistyped, or the page has moved.</p>
      <Link href="/" className="mt-4 rounded-xl bg-primary-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary-700">Back to Townhall</Link>
    </main>
  );
}
