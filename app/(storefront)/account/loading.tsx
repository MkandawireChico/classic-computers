export default function AccountLoading() {
  return (
    <div role="status" aria-live="polite" aria-busy="true" className="section-shell flex-1 space-y-5 pb-14 pt-5 sm:pb-20 sm:pt-8">
      <span className="sr-only">Loading your account</span>
      <header className="flex min-w-0 items-center justify-between gap-4 rounded-[1.4rem] border border-blue-100 bg-white px-4 py-4 shadow-sm sm:px-6 sm:py-5">
        <div className="flex min-w-0 items-center gap-3">
          <div className="h-11 w-11 shrink-0 animate-pulse rounded-2xl bg-blue-100 sm:h-12 sm:w-12" />
          <div className="min-w-0 space-y-2">
            <div className="h-2.5 w-40 animate-pulse rounded bg-surface-border" />
            <div className="h-4 w-32 animate-pulse rounded bg-surface-border" />
            <div className="hidden h-2.5 w-56 animate-pulse rounded bg-surface-border sm:block" />
          </div>
        </div>
        <div className="h-11 w-20 shrink-0 animate-pulse rounded-lg bg-surface-border" />
      </header>
      <div className="flex min-h-[4.25rem] items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm sm:px-5">
        <div className="space-y-2">
          <div className="h-2.5 w-28 animate-pulse rounded bg-surface-border" />
          <div className="h-3 w-48 animate-pulse rounded bg-surface-border" />
        </div>
        <div className="h-11 w-36 animate-pulse rounded-xl bg-blue-100" />
      </div>
      <main className="min-w-0 space-y-8" aria-hidden="true">
        <div className="h-56 animate-pulse rounded-[1.75rem] bg-blue-100/70 sm:h-64" />
        <div className="grid gap-3 sm:grid-cols-3">
          {[0, 1, 2].map((item) => <div key={item} className="h-28 animate-pulse rounded-2xl bg-surface-border" />)}
        </div>
        <div className="h-8 w-64 animate-pulse rounded bg-surface-border" />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((item) => <div key={item} className="h-28 animate-pulse rounded-2xl bg-surface-border" />)}
        </div>
      </main>
    </div>
  );
}
