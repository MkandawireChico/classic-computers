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
    <fieldset disabled={pending} aria-busy={pending} className="cc-form-section space-y-5 disabled:opacity-70">
      <div className="space-y-1">
        <label htmlFor="currentPassword" className="cc-form-label">Current password</label>
        <input id="currentPassword" name="currentPassword" type="password" autoComplete="current-password" required className="cc-form-control" />
      </div>
      <div className="space-y-1">
        <label htmlFor="newPassword" className="text-sm font-semibold text-navy-700">New password</label>
        <input id="newPassword" name="newPassword" type="password" autoComplete="new-password" required minLength={8} aria-describedby="account-new-password-help" className="cc-form-control" />
        <p id="account-new-password-help" className="text-sm text-slate-500">Use at least 8 characters for your new password.</p>
      </div>
    </fieldset>
  );
}

export function ChangePasswordForm() {
  const [state, formAction] = useFormState(changePassword, initialState);

  return (
    <form action={formAction} className="mt-5 max-w-3xl space-y-6">\n      <header className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><p className="text-xs font-bold uppercase tracking-[0.14em] text-brand-700">Account security</p><h2 className="mt-1 text-lg font-bold text-navy-950">Change your password</h2><p className="mt-1 text-sm leading-6 text-slate-600">Enter your current password, then choose a new password with at least eight characters.</p></header>
      {state.error ? <div role="alert" aria-live="assertive"><Alert variant="danger">{state.error}</Alert></div> : null}
      {state.success ? <div role="status" aria-live="polite"><Alert variant="success">Password updated.</Alert></div> : null}
      <PasswordFields />
      <div className="cc-form-submit-bar rounded-xl border border-slate-200 bg-white p-4"><SubmitButton /></div>
    </form>
  );
}
