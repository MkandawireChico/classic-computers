"use client";

import Link from "next/link";

export default function CartError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="min-h-[60vh] bg-surface-muted px-4 py-16">
      <section className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-7 text-center shadow-sm sm:p-10">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-800">Your shopping cart</p>
        <h1 className="mt-3 text-2xl font-bold text-navy-950">We couldn't load your cart</h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">Your cart has not been cleared. Refresh the page to try loading your saved items again.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button type="button" onClick={() => reset()} className="min-h-11 rounded-lg bg-navy-950 px-5 text-sm font-bold text-white hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">Try again</button>
          <Link href="/contact" className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 px-5 text-sm font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">Contact us</Link>
        </div>
      </section>
    </main>
  );
}
