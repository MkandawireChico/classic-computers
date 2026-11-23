import Link from "next/link";

export function Pagination({
  page,
  pageSize,
  total,
  basePath,
  searchParams,
}: {
  page: number;
  pageSize: number;
  total: number;
  basePath: string;
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  if (totalPages <= 1) return null;

  function hrefFor(targetPage: number) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(searchParams)) {
      if (key === "page") continue;
      if (Array.isArray(value)) {
        value.forEach((v) => params.append(key, v));
      } else if (value) {
        params.set(key, value);
      }
    }
    if (targetPage > 1) params.set("page", String(targetPage));
    const query = params.toString();
    return query ? `${basePath}?${query}` : basePath;
  }

  return (
    <nav aria-label="Pagination" className="mt-8 flex flex-wrap items-center justify-center gap-2">
      <Link
        aria-label="Previous page"
        href={hrefFor(Math.max(1, page - 1))}
        aria-disabled={page === 1}
        tabIndex={page === 1 ? -1 : undefined}
        className={`inline-flex min-h-11 items-center rounded-card border border-surface-border bg-white px-4 text-sm font-medium text-navy-800 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 ${
          page === 1 ? "pointer-events-none cursor-not-allowed opacity-40" : "hover:bg-surface-muted hover:border-slate-300"
        }`}
      >
        Previous
      </Link>
      <span aria-live="polite" aria-atomic="true" className="px-2 text-sm font-medium text-navy-800">
        Page {page} of {totalPages}
      </span>
      <Link
        aria-label="Next page"
        href={hrefFor(Math.min(totalPages, page + 1))}
        aria-disabled={page === totalPages}
        tabIndex={page === totalPages ? -1 : undefined}
        className={`inline-flex min-h-11 items-center rounded-card border border-surface-border bg-white text-navy-800 transition px-3 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 ${
          page === totalPages ? "pointer-events-none opacity-40" : "hover:bg-surface-muted"
        }`}
      >
        Next
      </Link>
    </nav>
  );
}
