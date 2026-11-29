import { AccountPageHeader } from "@/components/storefront/account-page-header";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { ProfileForm } from "./profile-form";

export default async function ProfilePage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/sign-in");

  const { data: profile, error: profileError } = await (supabase
    .from("profiles") as any)
    .select("full_name, phone")
    .eq("id", user.id)
    .maybeSingle();
  if (profileError) {
    console.error("Account profile query failed:", profileError.message);
    throw new Error("Could not load your profile. Please refresh the page and try again.");
  }

  return (
    <div className="space-y-6">
      <AccountPageHeader eyebrow="Account · Personal details" title="Personal profile" description="Keep the contact details associated with your account up to date." />

      <div className="rounded-2xl border border-surface-border bg-white p-5 shadow-sm sm:p-7">
        <div className="mb-6 border-b border-surface-border pb-4">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Sign-in email</p>
          <p className="mt-1 break-all text-base font-semibold text-navy-950">{user?.email}</p>
        </div>
        <h2 className="text-lg font-bold text-navy-950">Contact information</h2>
        <ProfileForm initialFullName={profile?.full_name ?? ""} initialPhone={profile?.phone ?? ""} />
      </div>
    </div>
  );
}
