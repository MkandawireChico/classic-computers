import { getCurrentUser } from "@/lib/auth/current-user";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { AccountPageHeader } from "@/components/storefront/account-page-header";
import { formatMoney } from "@/lib/format/money";

export default async function AccountInvoicesPage() {
  const [supabase, user] = [createClient(), await getCurrentUser()];
  const { data: invoices, error } = await ((supabase as any).from("business_documents") as any)
    .select("id,document_number,source_type,status,grand_total,created_at")
    .eq("document_type", "invoice")
    .eq("customer_id", user?.id ?? "00000000-0000-0000-0000-000000000000")
    .order("created_at", { ascending: false });

  return (
    <div className="space-y-5">
      <AccountPageHeader eyebrow="My documents" title="Invoices" description="View invoices issued to your account and track payment balances." />
      {error ? <p role="alert" aria-live="assertive" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">Your invoices could not be loaded. Refresh the page to try again.</p> : null}
      {!error && !invoices?.length ? <div className="rounded-2xl border border-surface-border bg-white p-8 text-center"><h2 className="font-bold text-navy-950">No invoices yet</h2><p className="mt-2 text-sm text-navy-700">Invoices issued to your account will appear here.</p></div> : (
        <div className="space-y-3">
          {(invoices ?? []).map((invoice: any) => <Link key={invoice.id} href={`/account/invoices/${invoice.id}`} className="flex min-h-20 flex-wrap items-center justify-between gap-4 rounded-2xl border border-surface-border bg-white p-4 shadow-sm transition hover:border-brand-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">
            <div><p className="font-bold text-navy-950">Invoice #{invoice.document_number}</p><p className="mt-1 text-xs capitalize text-slate-500">{invoice.source_type} · {new Date(invoice.created_at).toLocaleDateString("en-GB", { timeZone: "Africa/Blantyre" })}</p><p className="mt-1 text-xs font-semibold capitalize text-navy-700">{invoice.status.replaceAll("_", " ")}</p></div>
            <p className="font-bold tabular-nums text-navy-950">{formatMoney(Number(invoice.grand_total))}</p>
          </Link>)}
        </div>
      )}
    </div>
  );
}
