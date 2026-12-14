import Image from "next/image";
import Link from "next/link";
import { getRentableProducts } from "@/lib/data/rental-tracking";
import { formatMoney } from "@/lib/format/money";
import { getPublicStorageUrl } from "@/lib/storage";

export default async function AccountRentalCataloguePage() {
  const products = await getRentableProducts();
  return (
    <div className="space-y-7">
      <header className="rounded-[1.6rem] border border-blue-100 bg-white p-6 shadow-[0_14px_40px_rgba(15,55,120,0.06)] sm:p-8">
        <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-blue-700">Customer services · Equipment hire</p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-950">Browse equipment rentals</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Review listed equipment and rental rates, then send a request from your customer account. Availability is confirmed by our team.</p>
        <Link href="/account/rentals" className="mt-4 inline-flex min-h-10 items-center text-sm font-bold text-blue-800 hover:underline">View my rental requests →</Link>
      </header>
      {products.length ? <section className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {products.map((product) => {
          const imageUrl = product.imagePath ? getPublicStorageUrl("product-images", product.imagePath) : null;
          return <article key={`${product.productId}-${product.variantId ?? "default"}`} className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md">
            <div className="relative aspect-[4/3] bg-slate-50">{imageUrl ? <Image src={imageUrl} alt={product.productName} fill sizes="(max-width: 768px) 100vw, 33vw" className="object-contain p-5" /> : <div className="flex h-full items-center justify-center text-sm text-slate-400">Image unavailable</div>}<span className="absolute left-3 top-3 rounded-full border border-blue-100 bg-white/95 px-3 py-1 text-[11px] font-bold text-blue-800">Request availability</span></div>
            <div className="flex flex-1 flex-col p-5"><h2 className="text-base font-extrabold leading-snug text-slate-950">{product.productName}</h2>{product.variantName ? <p className="mt-1 text-sm text-slate-500">{product.variantName}</p> : null}
              <div className="mt-4 space-y-2 border-t border-slate-100 pt-4">{product.dailyRate ? <p className="text-sm font-bold text-slate-900">{formatMoney(product.dailyRate)} <span className="font-normal text-slate-500">/ day</span></p> : null}{product.weeklyRate ? <p className="text-sm text-slate-600">{formatMoney(product.weeklyRate)} / week</p> : null}{product.monthlyRate ? <p className="text-sm text-slate-600">{formatMoney(product.monthlyRate)} / month</p> : null}{!product.dailyRate && !product.weeklyRate && !product.monthlyRate ? <p className="text-sm text-slate-600">Pricing confirmed on request</p> : null}{product.depositAmount ? <p className="border-t border-slate-100 pt-2 text-xs text-slate-500">Deposit: {formatMoney(product.depositAmount)}</p> : null}</div>
              <Link href={`/account/rentals/new?product=${encodeURIComponent(product.productId)}&variant=${encodeURIComponent(product.variantId ?? "")}`} className="mt-5 inline-flex min-h-11 items-center justify-center rounded-xl bg-blue-700 px-4 text-sm font-extrabold text-white hover:bg-blue-800">Request this equipment</Link>
            </div>
          </article>;
        })}
      </section> : <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center"><h2 className="text-lg font-bold text-slate-900">No equipment is listed right now</h2><p className="mt-2 text-sm text-slate-600">Check back later or send an enquiry about your equipment requirements.</p><Link href="/account/enquiries" className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-blue-700 px-5 text-sm font-bold text-white hover:bg-blue-800">Contact the team</Link></div>}
      <p className="rounded-xl border border-blue-100 bg-blue-50/70 px-4 py-3 text-xs leading-5 text-slate-600">A rental request is not a confirmed booking. The team will check equipment availability and contact you before confirming the arrangement.</p>
    </div>
  );
}
