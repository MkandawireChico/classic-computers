import { redirect } from "next/navigation";
import { signOut } from "@/app/(auth)/actions";
import { AccountNavigation } from "@/components/storefront/account-navigation";
import { Button } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth/current-user";
import { createClient } from "@/lib/supabase/server";

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");

  const supabase = createClient();
  const { data: profile } = await (supabase
    .from("profiles") as any)
    .select("full_name")
    .eq("id", user.id)
    .maybeSingle();

  const displayName = profile?.full_name || user.email?.split("@")[0] || "Customer";
  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .map((part: string) => part[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  return (
    <div className="section-shell flex-1 bg-[#f4f7fc] pb-14 pt-5 sm:pb-20 sm:pt-8">
      <header className="relative mb-5 flex min-w-0 items-center justify-between gap-4 overflow-hidden rounded-[1.4rem] border border-blue-100 bg-white px-4 py-4 shadow-[0_12px_34px_rgba(20,55,110,0.08)] sm:mb-7 sm:px-6 sm:py-5">
        <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-16 h-48 w-48 rounded-full border-[24px] border-blue-200/70" />
        <div className="relative flex min-w-0 items-center gap-3">
          <div aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-blue-600 bg-blue-700 text-sm font-extrabold text-white shadow-[0_8px_18px_rgba(29,78,216,0.24)] sm:h-12 sm:w-12">
            {initials}
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-blue-700">Classic Computers · Customer portal</p>
            <p className="truncate text-base font-extrabold tracking-tight text-slate-950 sm:text-lg">{displayName}</p>
            <p className="mt-0.5 hidden truncate text-xs text-slate-500 sm:block">Manage your purchases, services and account details</p>
          </div>
        </div>
        <div className="relative flex shrink-0 items-center gap-2 sm:gap-3">
          <form action={signOut}>
            <Button type="submit" variant="outline" size="sm" className="min-h-11 rounded-lg border-blue-200 bg-white px-4 font-bold text-blue-800 hover:border-blue-400 hover:bg-blue-50 hover:text-blue-950">Sign out</Button>
          </form>
        </div>
      </header>

      <AccountNavigation />
      <main className="min-w-0">{children}</main>
    </div>
  );
}
