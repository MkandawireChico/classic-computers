import { getCurrentUser } from "@/lib/auth/current-user";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AccountPageHeader } from "@/components/storefront/account-page-header";
import { formatMoney } from "@/lib/format/money";

export default async function AccountQuotationsPage() {
  const [supabase, user] = [createClient(), await getCurrentUser()];
  if (!user) redirect("/sign-in");
  const { data: documents, error } = await ((supabase as any).from("business_documents") as any)
    .select("id,document_number,source_type,status,grand_total,created_at,valid_until")
    .eq("document_type", "quotation")
    .eq("customer_id", user.id)
    .order("created_at", { ascending: false });

  return (
    <div className="space-y-5">
      <AccountPageHeader eyebrow="My documents" title="Quotations" description="Review quotations issued to your account and respond securely." />
      {error ? <p role="alert" aria-live="assertive" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">Your quotations could not be loaded. Refresh the page to try again.</p> : null}
      {!error && !documents?.length ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
          <h2 className="font-bold text-slate-950">No quotations yet</h2>
          <p className="mt-2 text-sm text-slate-700">Quotations prepared for your account will appear here.</p>
        </div>
      ) : !error && documents?.length ? (
        <div className="space-y-3">
          {documents.map((doc: any) => (
            <Link key={doc.id} href={`/account/quotations/${doc.id}`} className="flex min-h-20 flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-blue-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2">
              <div className="min-w-0 flex-1">
                <p className="break-all font-bold text-slate-950">Quotation #{doc.document_number}</p>
                <p className="mt-1 text-xs capitalize text-slate-500">{doc.source_type} · {new Date(doc.created_at).toLocaleDateString("en-GB", { timeZone: "Africa/Blantyre" })}</p>
                <p className="mt-1 text-xs font-semibold capitalize text-slate-700">{doc.status.replaceAll("_", " ")}</p>
              </div>
              <div className="max-w-full shrink-0 text-left sm:text-right">
                <p className="font-bold tabular-nums text-slate-950">{formatMoney(Number(doc.grand_total))}</p>
                {doc.valid_until ? <p className="mt-1 text-xs text-slate-500">Valid until {new Date(doc.valid_until).toLocaleDateString("en-GB", { timeZone: "Africa/Blantyre" })}</p> : null}
              </div>
            </Link>
          ))}
        </div>
      ) : null}
    </div>
  );
}
