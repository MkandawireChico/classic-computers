import { AccountPageHeader } from "@/components/storefront/account-page-header";
import { ChangePasswordForm } from "./change-password-form";

export default function SettingsPage() {
  return (
    <div className="space-y-6">
      <AccountPageHeader
        eyebrow="Account · Security"
        title="Password & security"
        description="Protect your account and manage your sign-in credentials."
      />

      <section className="overflow-hidden rounded-2xl border border-blue-100 bg-white shadow-[0_12px_32px_rgba(20,55,110,0.06)]">
        <div className="border-b border-blue-100 bg-gradient-to-r from-blue-50 via-white to-white px-5 py-5 sm:px-7">
          <div className="flex items-start gap-3">
            <div aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-700 text-white shadow-sm">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <rect x="4" y="10" width="16" height="11" rx="2" />
                <path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2" />
              </svg>
            </div>
            <div className="min-w-0">
              <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-blue-700">Account protection</p>
              <h2 className="mt-1 text-lg font-extrabold tracking-tight text-slate-950">Change password</h2>
              <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-600">Confirm your current password before setting a new one. Use a unique password you do not share with other websites.</p>
            </div>
          </div>
        </div>
        <div className="p-5 sm:p-7">
          <ChangePasswordForm />
        </div>
      </section>
    </div>
  );
}
