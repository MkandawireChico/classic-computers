"use client";

import { useRouter } from "next/navigation";
import { useId, useState, type FormEvent } from "react";

export function SearchBox({ initialQuery = "" }: { initialQuery?: string }) {
  const router = useRouter();
  const searchInputId = useId();
  const [value, setValue] = useState(initialQuery);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const term = value.trim();
    router.push(term ? `/search?q=${encodeURIComponent(term)}` : "/search");
  }

  return (
    <form role="search" onSubmit={handleSubmit} className="w-full max-w-md">
      <label htmlFor={searchInputId} className="sr-only">
        Search products
      </label>
      <div className="relative">
        <svg
          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-brand-700"
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="1.8" />
          <path d="M21 21l-4-4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
        <input
          id={searchInputId}
          type="search"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Search laptops, phones, printers…"
          className="min-h-11 w-full rounded-full border border-surface-border bg-white py-3 pl-11 pr-4 text-sm text-navy-900 shadow-sm transition-all placeholder:text-navy-500 hover:border-brand-300 focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20"
        />
      </div>
    </form>
  );
}
