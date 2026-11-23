"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";

/**
 * Root error boundary. Never renders the raw error message to the user
 * (section 57 — don't expose raw database/server errors); logs it
 * server-side-visible via console.error for now, structured logging can be
 * swapped in later without touching call sites.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Unhandled application error:", error);
  }, [error]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-surface-muted px-4 py-10">
      <div className="w-full max-w-md space-y-5 rounded-2xl border border-surface-border bg-white p-6 shadow-sm sm:p-8">
        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-status-danger">Application error</p>
          <Alert variant="danger">
            Something went wrong on our end. Please try again, or contact us if the problem
            continues.
          </Alert>
        </div>
        <Button onClick={reset} className="min-h-11 w-full">
          Try again
        </Button>
      </div>
    </main>
  );
}
