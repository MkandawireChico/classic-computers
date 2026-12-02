"use client";

import { useEffect, useRef, useState } from "react";
import { useFormState, useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { AuthProviderButtons } from "@/components/auth-provider-buttons";
import { resendSignupConfirmation, signIn, type AuthActionState } from "../actions";
import { createBrowserClient } from "@supabase/ssr";
import { getAuthRedirectUrl } from "@/lib/auth/site-url";

const initialState: AuthActionState = { error: null };

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" isLoading={pending} disabled={pending} className="min-h-12 w-full rounded-xl bg-brand-700 px-5 py-3 text-sm font-bold text-white shadow-sm transition-colors hover:bg-brand-800">
      {pending ? "Signing you in..." : "Sign in to your account"}
    </Button>
  );
}

export function SignInForm({ redirectTo }: { redirectTo?: string }) {
  const [state, formAction] = useFormState(signIn, initialState);
  const emailInput = useRef<HTMLInputElement>(null);
  const [resendError, setResendError] = useState<string | null>(null);
  const [resendMessage, setResendMessage] = useState<string | null>(null);
  const [resending, setResending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  useEffect(() => {
    if (resendCooldown === 0) return;
    const timer = window.setTimeout(() => setResendCooldown((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [resendCooldown]);

  const handleResend = async () => {
    const email = emailInput.current?.value ?? "";
    setResending(true);
    setResendError(null);
    setResendMessage(null);
    setResendCooldown(30);
    try {
      const result = await resendSignupConfirmation(email, redirectTo);
      if (result.error) setResendError(result.error);
      else setResendMessage(result.message ?? "The request was accepted; email delivery is not confirmed.");
    } catch {
      setResendError("Could not request another confirmation link. Check your connection and try again.");
    } finally {
      setResending(false);
    }
  };

  const handleOAuthSignIn = async (provider: "google" | "azure") => {
    const supabase = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );
    const safeRedirect = redirectTo && redirectTo.startsWith("/") && !redirectTo.startsWith("//") ? redirectTo : "/account";
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: getAuthRedirectUrl(`/auth/callback?next=${encodeURIComponent(safeRedirect)}`) },
    });

    if (error) {
      console.error("OAuth sign-in error:", error);
      window.location.href = `/sign-in?error=${encodeURIComponent("Failed to sign in with " + (provider === "azure" ? "Microsoft" : "Google"))}`;
      return;
    }
    if (data.url) window.location.href = data.url;
  };

  return (
    <div className="space-y-6">
      <AuthProviderButtons onProviderSelect={handleOAuthSignIn} />

      <div className="relative flex items-center" aria-hidden="true">
        <span className="h-px flex-1 bg-slate-200" />
        <span className="px-4 text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400">Or sign in with email</span>
        <span className="h-px flex-1 bg-slate-200" />
      </div>

      <form action={formAction} className="space-y-5">
        {redirectTo ? <input type="hidden" name="redirectTo" value={redirectTo} /> : null}
        {state.error ? <div role="alert" aria-live="assertive"><Alert variant="danger">{state.error}</Alert></div> : null}
        {state.error?.startsWith("Please confirm your email") ? (
          <div className="space-y-3">
            {resendError ? <div role="alert" aria-live="assertive"><Alert variant="danger">{resendError}</Alert></div> : null}
            {resendMessage ? <div role="status" aria-live="polite"><Alert variant="info">{resendMessage}</Alert></div> : null}
            <Button type="button" onClick={handleResend} disabled={resending || resendCooldown > 0} isLoading={resending} className="w-full">
              {resendCooldown > 0 ? `Resend link in ${resendCooldown}s` : "Resend confirmation link"}
            </Button>
          </div>
        ) : null}

        <div className="space-y-2">
          <label htmlFor="email" className="block text-sm font-semibold text-navy-900">Email address</label>
          <input
            id="email"
            ref={emailInput}
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            required
            className="cc-form-control min-h-12 rounded-xl border-slate-300 px-4 text-sm focus:border-brand-600 focus:ring-brand-600"
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="password" className="block text-sm font-semibold text-navy-900">Password</label>
            <a href="/reset-password" className="text-sm font-semibold text-brand-700 transition-colors hover:text-brand-900 hover:underline">
              Forgot password?
            </a>
          </div>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            placeholder="Enter your password"
            required
            className="cc-form-control min-h-12 rounded-xl border-slate-300 px-4 text-sm focus:border-brand-600 focus:ring-brand-600"
          />
        </div>

        <div className="pt-1">
          <SubmitButton />
        </div>
      </form>
    </div>
  );
}
