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
          className="inline-flex w-full items-center justify-center inline-flex min-h-11 w-full items-center justify-center rounded-card border border-surface-border px-4 py-2.5 text-sm font-semibold text-navy-800 transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/30"
        >
          Go to sign in
        </Link>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-5">
      {state.error ? <div role="alert" aria-live="assertive"><Alert variant="danger">{state.error}</Alert></div> : null}
      <div className="space-y-1">
        <label htmlFor="password" className="text-sm font-medium text-navy-800">
          New password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          className="w-full h-11 w-full rounded-card border border-surface-border bg-white px-3 text-sm text-navy-900 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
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
          className="w-full h-11 w-full rounded-card border border-surface-border bg-white px-3 text-sm text-navy-900 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
        />
      </div>
      <SubmitButton />
    </form>
  );
}
