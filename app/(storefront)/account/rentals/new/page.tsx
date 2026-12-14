import Link from "next/link";
import { notFound } from "next/navigation";
import { getRentableProducts } from "@/lib/data/rental-tracking";
import { RentalBookingForm } from "@/components/storefront/rental-booking-form";
import { formatMoney } from "@/lib/format/money";

export default async function AccountNewRentalPage({ searchParams }: { searchParams?: { product?: string; variant?: string } }) {
  const products = await getRentableProducts();
  const productId = searchParams?.product ?? null;
  const variantId = searchParams?.variant ?? null;
  const selected = products.find((product) => product.productId === productId && (variantId ? product.variantId === variantId : product.variantId === null));
  if (productId && !selected) notFound();
  const defaultRentalProductId = selected?.rentalProductId ?? products[0]?.rentalProductId ?? "";
  return <div className="space-y-6">
    <header className="rounded-[1.6rem] border border-blue-100 bg-white p-6 shadow-[0_14px_40px_rgba(15,55,120,0.06)] sm:p-8"><p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-blue-700">Customer services · Rental request</p><h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-950">Request equipment</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Choose the equipment and dates you need. Your request will be linked to your customer account.</p><Link href="/account/rentals/browse" className="mt-4 inline-flex min-h-10 items-center text-sm font-bold text-blue-800 hover:underline">← Back to rental catalogue</Link></header>
    {selected ? <aside className="rounded-xl border border-blue-100 bg-blue-50/70 p-4"><p className="text-[10px] font-extrabold uppercase tracking-[0.15em] text-blue-800">Selected equipment</p><p className="mt-1 font-bold text-slate-900">{selected.productName}{selected.variantName ? ` · ${selected.variantName}` : ""}</p><div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">{selected.dailyRate ? <span>{formatMoney(selected.dailyRate)} / day</span> : null}{selected.weeklyRate ? <span>{formatMoney(selected.weeklyRate)} / week</span> : null}{selected.monthlyRate ? <span>{formatMoney(selected.monthlyRate)} / month</span> : null}</div></aside> : null}
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8"><h2 className="text-lg font-extrabold text-slate-950">Your rental details</h2><p className="mt-1 text-sm text-slate-500">Submitting a request does not reserve equipment. Our team confirms availability before approval.</p><div className="mt-6"><RentalBookingForm products={products} isAuthenticated defaultRentalProductId={defaultRentalProductId} /></div></section>
  </div>;
}
