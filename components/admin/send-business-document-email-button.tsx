"use client";

import { useState, useTransition } from "react";
import { emailBusinessDocumentAction } from "@/app/admin/documents/actions";

export function SendBusinessDocumentEmailButton({
  documentId,
  recipient,
  disabled = false,
}: {
  documentId: string;
  recipient: string | null;
  disabled?: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  function send() {
    setMessage(null);
    setFailed(false);
    startTransition(async () => {
      const result = await emailBusinessDocumentAction(documentId);
      setFailed(!result.success);
      setMessage(result.success
        ? "Email accepted by the mail server. Check the delivery history below."
        : result.error);
    });
  }

  return (
    <div className="flex min-w-0 flex-col items-start gap-2">
      <button
        type="button"
        onClick={send}
        disabled={disabled || pending || !recipient}
        className="inline-flex min-h-11 items-center justify-center rounded-xl bg-brand-700 px-4 text-sm font-bold text-white transition-colors hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {pending ? "Sending document..." : "Email PDF to customer"}
      </button>
      {!recipient ? <p className="text-xs text-amber-700">Add a customer email address before sending.</p> : null}
      {message ? <p role={failed ? "alert" : "status"} className={`max-w-xl text-xs leading-5 ${failed ? "text-rose-700" : "text-emerald-700"}`}>{message}</p> : null}
    </div>
  );
}
