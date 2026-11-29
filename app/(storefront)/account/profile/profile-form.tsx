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
    <fieldset disabled={pending} aria-busy={pending} className="space-y-4 disabled:opacity-70">
      <legend className="mb-4 text-sm font-bold uppercase tracking-[0.12em] text-navy-700">Personal information</legend>
      <div className="space-y-1">
        <label htmlFor="fullName" className="text-sm font-semibold text-navy-700">Full name</label>
        <input id="fullName" name="fullName" defaultValue={initialFullName} required autoComplete="name" maxLength={120} className="min-h-11 w-full rounded-xl border border-surface-border bg-white px-3 py-2.5 text-sm text-navy-950 focus:border-brand-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/30" />
      </div>
      <div className="space-y-1">
        <label htmlFor="phone" className="text-sm font-semibold text-navy-700">Phone number</label>
        <input id="phone" name="phone" type="tel" inputMode="tel" defaultValue={initialPhone} autoComplete="tel" maxLength={30} className="min-h-11 w-full rounded-xl border border-surface-border bg-white px-3 py-2.5 text-sm text-navy-950 focus:border-brand-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/30" />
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
    <form action={formAction} className="mt-5 max-w-2xl space-y-6">
      {state.error ? <div role="alert" aria-live="assertive"><Alert variant="danger">{state.error}</Alert></div> : null}
      {state.success ? <div role="status" aria-live="polite"><Alert variant="success">Profile updated successfully.</Alert></div> : null}
      <ProfileFields initialFullName={initialFullName} initialPhone={initialPhone} />
      <SubmitButton />
    </form>
  );
}
