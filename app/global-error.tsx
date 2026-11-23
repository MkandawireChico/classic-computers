"use client";

import { useEffect } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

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
    <html lang="en">
      <body className="min-h-screen bg-surface-muted px-4 py-10 antialiased text-navy-950">
        <main className="mx-auto flex min-h-[60vh] max-w-md items-center justify-center" aria-labelledby="global-error-title">
          <div className="w-full space-y-5 rounded-2xl border border-surface-border bg-white p-6 shadow-sm sm:p-8">
            <div>
              <p id="global-error-title" className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-status-danger">Application error</p>
              <Alert variant="danger">
                Something went wrong on our end. Please refresh the page or try again.
              </Alert>
            </div>
            <Button onClick={reset} className="min-h-11 w-full">
              Try again
            </Button>
          </div>
        </main>
      </body>
    </html>
  );
}
