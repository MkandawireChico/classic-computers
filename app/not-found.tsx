import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-surface-muted px-4 py-10 text-center">
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-700">Classic Computers</p>
      <h1 className="text-3xl font-extrabold tracking-tight text-navy-950">Page not found</h1>
      <p className="text-sm text-gray-600">
        The page you're looking for doesn't exist or may have moved.
      </p>
      <Link
        href="/"
        className="inline-flex min-h-11 items-center justify-center rounded-xl bg-brand-700 px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
      >
        Back to home
      </Link>
    </main>
  );
}
