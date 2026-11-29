"use client";

import { useFormState, useFormStatus } from "react-dom";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { updatePassword, type AuthActionState } from "../actions";

const initialState: AuthActionState = { error: null };

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" isLoading={pending} className="w-full">
      Update password
    </Button>
  );
}

export function UpdatePasswordForm() {
  const [state, formAction] = useFormState(updatePassword, initialState);

  if (state.success) {
    return (
      <div className="space-y-5">
        <Alert variant="success" className="space-y-2">
          <p className="font-medium">Password updated successfully</p>
          <p className="text-sm">Your password has been changed. You can now sign in with your new password.</p>
        </Alert>
        <Link
          href="/sign-in"
          className="inline-flex min-h-11 w-full items-center justify-center rounded-card border border-surface-border px-4 py-2.5 text-sm font-semibold text-navy-800 transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/30"
        >
          Go to sign in
        </Link>
      </div>
    );
  }

  return (
    <form action={formAction} className="cc-form-section space-y-5">\n      <header><p className="text-xs font-bold uppercase tracking-[0.14em] text-brand-700">Account recovery</p><h2 className="mt-1 text-lg font-bold text-navy-950">Choose a new password</h2><p className="mt-1 text-sm leading-6 text-slate-600">Enter your new password twice. Use at least eight characters.</p></header>
      {state.error ? <div role="alert" aria-live="assertive"><Alert variant="danger">{state.error}</Alert></div> : null}
      <div className="space-y-1">
        <label htmlFor="password" className="cc-form-label">
          New password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          className="cc-form-control"
        />
      </div>
      <div className="space-y-1">
        <label htmlFor="confirmPassword" className="text-sm font-medium text-navy-800">
          Confirm new password
        </label>
        <input
          id="confirmPassword"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          className="cc-form-control"
        />
      </div>
      <div className="cc-form-submit-bar"><SubmitButton /></div>
    </form>
  );
}
