import { AccountPageHeader } from "@/components/storefront/account-page-header";
import { ChangePasswordForm } from "./change-password-form";

export default function SettingsPage() {
  return (
    <div className="space-y-6">
      <AccountPageHeader eyebrow="Account · Security" title="Password & security" description="Protect your account and manage your sign-in credentials." />

      <div className="rounded-xl border border-surface-border bg-white p-4 sm:p-6">
        <h2 className="text-lg font-bold text-navy-950">Change password</h2>
        <ChangePasswordForm />
      </div>
    </div>
  );
}
