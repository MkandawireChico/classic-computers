"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

function readCompareIds() {
  const cookie = document.cookie.split(";").map((entry) => entry.trim()).find((entry) => entry.startsWith("cc_compare="));
  if (!cookie) return [];
  try {
    return decodeURIComponent(cookie.slice("cc_compare=".length)).split(",").filter(Boolean);
  } catch {
    return [];
  }
}

export function CompareBar() {
  const [ids, setIds] = useState<string[]>([]);

  useEffect(() => {
    const refresh = () => setIds(readCompareIds());
    refresh();
    window.addEventListener("cc:compare-updated", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      window.removeEventListener("cc:compare-updated", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  if (ids.length === 0) return null;

  return (
    <div className="fixed inset-x-0 bottom-3 z-[70] px-3 sm:bottom-5 sm:px-6" role="region" aria-label="Product comparison">
      <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-[0_12px_40px_-12px_rgba(15,23,42,0.3)] backdrop-blur-md sm:px-5">
        <div className="min-w-0">
          <p className="text-sm font-bold text-navy-950">Compare products</p>
          <p className="text-xs text-slate-500">{ids.length} of 4 products selected</p>
        </div>
        <Link href="/compare" className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-brand-700 px-4 text-xs font-bold text-white transition-colors hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">
          View comparison <span aria-hidden="true">→</span>
        </Link>
      </div>
    </div>
  );
}
