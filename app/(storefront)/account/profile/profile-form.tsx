"use client";

import { useFormState, useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { updateProfile, type ProfileActionState } from "./actions";

const initialState: ProfileActionState = { error: null };

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" isLoading={pending} className="min-h-11 w-full">
      Save changes
    </Button>
  );
}

function ProfileFields({
  initialFullName,
  initialPhone,
}: {
  initialFullName: string;
  initialPhone: string;
}) {
  const { pending } = useFormStatus();

  return (
    <fieldset disabled={pending} aria-busy={pending} className="cc-form-section space-y-5 disabled:opacity-70">
      <legend className="mb-4 text-sm font-bold uppercase tracking-[0.12em] text-navy-700">Personal information</legend>
      <div className="space-y-1">
        <label htmlFor="fullName" className="cc-form-label">Full name</label>
        <input id="fullName" name="fullName" defaultValue={initialFullName} required autoComplete="name" maxLength={120} className="cc-form-control" />
      </div>
      <div className="space-y-1">
        <label htmlFor="phone" className="text-sm font-semibold text-navy-700">Phone number</label>
        <input id="phone" name="phone" type="tel" inputMode="tel" defaultValue={initialPhone} autoComplete="tel" maxLength={30} className="cc-form-control" />
      </div>
    </fieldset>
  );
}

export function ProfileForm({
  initialFullName,
  initialPhone,
}: {
  initialFullName: string;
  initialPhone: string;
}) {
  const [state, formAction] = useFormState(updateProfile, initialState);

  return (
    <form action={formAction} className="mt-5 max-w-3xl space-y-5">\n      <header className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><p className="text-xs font-bold uppercase tracking-[0.14em] text-brand-700">Account settings</p><h2 className="mt-1 text-lg font-bold text-navy-950">Personal profile</h2><p className="mt-1 text-sm text-slate-600">Keep your contact details current so order and service updates reach you.</p></header>
      {state.error ? <div role="alert" aria-live="assertive"><Alert variant="danger">{state.error}</Alert></div> : null}
      {state.success ? <div role="status" aria-live="polite"><Alert variant="success">Profile updated successfully.</Alert></div> : null}
      <ProfileFields initialFullName={initialFullName} initialPhone={initialPhone} />
      <div className="cc-form-submit-bar rounded-xl border border-slate-200 bg-white p-4"><SubmitButton /></div>
    </form>
  );
}
