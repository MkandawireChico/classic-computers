"use client";

import { useFormState, useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { changePassword, type ChangePasswordState } from "./actions";

const initialState: ChangePasswordState = { error: null };

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" isLoading={pending}>
      Change password
    </Button>
  );
}

function PasswordFields() {
  const { pending } = useFormStatus();

  return (
    <fieldset disabled={pending} aria-busy={pending} className="space-y-5 disabled:opacity-70">
      <div className="space-y-1">
        <label htmlFor="currentPassword" className="text-sm font-semibold text-navy-700">Current password</label>
        <input id="currentPassword" name="currentPassword" type="password" autoComplete="current-password" required className="min-h-11 w-full rounded-xl border border-surface-border bg-white px-3 py-2.5 text-sm text-navy-950 outline-none transition focus:border-brand-500 focus-visible:ring-2 focus-visible:ring-brand-500/30" />
      </div>
      <div className="space-y-1">
        <label htmlFor="newPassword" className="text-sm font-semibold text-navy-700">New password</label>
        <input id="newPassword" name="newPassword" type="password" autoComplete="new-password" required minLength={8} aria-describedby="account-new-password-help" className="min-h-11 w-full rounded-xl border border-surface-border bg-white px-3 py-2.5 text-sm text-navy-950 outline-none transition focus:border-brand-500 focus-visible:ring-2 focus-visible:ring-brand-500/30" />
        <p id="account-new-password-help" className="text-sm text-slate-500">Use at least 8 characters for your new password.</p>
      </div>
    </fieldset>
  );
}

export function ChangePasswordForm() {
  const [state, formAction] = useFormState(changePassword, initialState);

  return (
    <form action={formAction} className="mt-5 max-w-2xl space-y-6">
      {state.error ? <div role="alert" aria-live="assertive"><Alert variant="danger">{state.error}</Alert></div> : null}
      {state.success ? <div role="status" aria-live="polite"><Alert variant="success">Password updated.</Alert></div> : null}
      <PasswordFields />
      <SubmitButton />
    </form>
  );
}
