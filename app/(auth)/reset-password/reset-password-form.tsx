"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { requestPasswordReset } from "../actions";

export function ResetPasswordForm({ initialError }: { initialError?: string }) {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialError ?? null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (loading) return;

    setLoading(true);
    setError(null);
    const formData = new FormData();
    formData.set("email", email.trim());

    try {
      const result = await requestPasswordReset({ error: null }, formData);
      if (result.error) {
        setError(result.error);
        return;
      }

      setSubmittedEmail(email.trim());
      setSuccessMessage(
        result.message ?? "If an account exists for this address, a reset email will be sent."
      );
    } catch {
      setError(
        "We couldn't confirm the request reached the server. Check your inbox and spam folder before requesting another link."
      );
    } finally {
      setLoading(false);
    }
  };

  if (successMessage && submittedEmail) {
    return (
      <div className="space-y-5" role="status" aria-live="polite">
        <Alert variant="success" className="space-y-2">
          <p className="font-medium">Check your email</p>
          <p className="text-sm">
            {successMessage} Check the inbox and spam folder for{" "}
            <span className="font-semibold">{submittedEmail}</span>.
          </p>
        </Alert>
        <button
          type="button"
          onClick={() => {
            setSuccessMessage(null);
            setSubmittedEmail(null);
            setError(null);
          }}
          className="text-sm font-semibold text-brand-700 underline underline-offset-4"
        >
          Use a different email address
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="cc-form-section space-y-5">\n      <header><p className="text-xs font-bold uppercase tracking-[0.14em] text-brand-700">Account recovery</p><h2 className="mt-1 text-lg font-bold text-navy-950">Reset your password</h2><p className="mt-1 text-sm leading-6 text-slate-600">Enter the email address linked to your account. If an account exists, we will send a reset link.</p></header>
      {error ? <div role="alert" aria-live="assertive"><Alert variant="danger">{error}</Alert></div> : null}
      <div className="space-y-1">
        <label htmlFor="email" className="cc-form-label">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="cc-form-control"
        />
      </div>
      <div className="cc-form-submit-bar"><Button type="submit" isLoading={loading} disabled={loading} className="w-full">
        {loading ? "Sending reset link..." : "Send reset link"}
      </Button></div>
    </form>
  );
}
