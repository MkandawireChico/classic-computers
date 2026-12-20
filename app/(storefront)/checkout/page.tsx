import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCartSummary } from "@/lib/data/cart";
import { listAddresses } from "@/lib/services/addresses";
import { getPaymentMethods } from "@/lib/data/site-settings";
import { CheckoutForm } from "./checkout-form";
import { formatMoney } from "@/lib/format/money";
import { getPublicStorageUrl } from "@/lib/storage";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

export default async function CheckoutPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const cart = await getCartSummary();
  const availableItems = cart.items.filter((i) => i.isAvailable);

  if (availableItems.length === 0) {
    redirect("/cart");
  }

  const [addresses, paymentMethods] = await Promise.all([
    user ? listAddresses() : Promise.resolve([]),
    getPaymentMethods(),
  ]);

  return (
    <main className="min-h-screen bg-[#f3f6fb] pb-16">
      <section className="relative isolate overflow-hidden border-b border-blue-100 bg-gradient-to-br from-white via-[#f2f8ff] to-[#e7f2ff] text-slate-900">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-60">
          <div className="absolute -right-24 -top-36 h-96 w-96 rounded-full bg-blue-300/30 blur-3xl" />
          <div className="absolute -bottom-48 left-1/3 h-80 w-80 rounded-full bg-sky-200/50 blur-3xl" />
          <div className="absolute inset-0 bg-[linear-gradient(115deg,rgba(255,255,255,0.72)_0%,rgba(239,247,255,0.52)_55%,rgba(226,240,255,0.48)_100%)]" />
        </div>
        <div className="section-shell relative py-9 sm:py-12 lg:py-14">
          <nav aria-label="Breadcrumb" className="mb-7 flex items-center gap-2 text-xs font-semibold text-slate-600">
            <Link href="/cart" className="transition hover:text-brand-800">Shopping cart</Link>
            <span aria-hidden="true">/</span>
            <span className="text-slate-900">Checkout</span>
          </nav>
          <div className="flex flex-col gap-7 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <p className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-white/80 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-brand-800 shadow-sm">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                Secure order placement
              </p>
              <h1 className="mt-4 text-3xl font-extrabold tracking-[-0.04em] text-slate-950 sm:text-4xl lg:text-5xl">
                Checkout, made clear.
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-6 text-slate-600 sm:text-base">
                Review your items, choose how to receive your order and select a payment method. You will see the confirmed order total before making a transfer.
              </p>
            </div>
            <div className="grid grid-cols-3 gap-2 sm:min-w-[390px]">
              {[
                ["01", "Your details"],
                ["02", "Fulfilment"],
                ["03", "Payment"],
              ].map(([number, label], index) => (
                <div key={number} className="rounded-xl border border-blue-100 bg-white/85 px-3 py-3 shadow-sm backdrop-blur-sm">
                  <span className="block text-[10px] font-extrabold tracking-[0.16em] text-brand-700">{number}</span>
                  <span className="mt-1 block text-xs font-semibold text-slate-800 sm:text-sm">{label}</span>
                  <span className={`mt-3 block h-1 rounded-full ${index === 0 ? "bg-brand-600" : "bg-slate-200"}`} />
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <div className="section-shell pt-7 sm:pt-9">
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_390px] xl:gap-8">
          <div className="min-w-0">
            <CheckoutForm
              isAuthenticated={Boolean(user)}
              userEmail={user?.email ?? null}
              addresses={addresses}
              paymentMethods={paymentMethods}
              hasUnavailableItems={cart.items.length > availableItems.length}
            />
          </div>

          <aside className="order-first h-fit overflow-hidden rounded-[1.65rem] border border-slate-200 bg-white shadow-[0_22px_65px_-38px_rgba(9,26,49,0.38)] xl:order-last xl:sticky xl:top-28" aria-labelledby="checkout-summary-heading">
            <div className="border-b border-blue-100 bg-gradient-to-br from-[#f3f8ff] to-[#e7f2ff] px-5 py-5 text-slate-900 sm:px-6">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-brand-700">Order overview</p>
                  <h2 id="checkout-summary-heading" className="mt-1 text-xl font-bold tracking-tight text-slate-950">Your selection</h2>
                </div>
                <span className="rounded-full border border-blue-200 bg-white px-3 py-1.5 text-xs font-bold text-brand-800">{availableItems.length} {availableItems.length === 1 ? "item" : "items"}</span>
              </div>
              <Link href="/cart" className="mt-4 inline-flex min-h-9 items-center gap-2 text-xs font-bold text-brand-800 underline decoration-brand-300 underline-offset-4 transition hover:text-brand-950">
                Edit shopping cart
                <span aria-hidden="true">↗</span>
              </Link>
            </div>

            <div className="px-5 sm:px-6">
              <ul className="divide-y divide-slate-100">
                {availableItems.map((item) => {
                  const imageUrl = item.imagePath ? getPublicStorageUrl("product-images", item.imagePath) : null;
                  return (
                    <li key={item.cartItemId} className="flex gap-3 py-5">
                      <div className="relative h-[76px] w-[76px] shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-[#f6f8fb]">
                        {imageUrl ? (
                          <Image src={imageUrl} alt={item.imageAlt ?? item.productName} fill sizes="76px" className="object-contain p-2" />
                        ) : (
                          <div className="flex h-full items-center justify-center text-[10px] font-semibold text-slate-400">No image</div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        {item.productSlug ? (
                          <Link href={"/product/" + item.productSlug} className="line-clamp-2 text-sm font-bold leading-5 text-[#10243a] transition hover:text-brand-800">{item.productName}</Link>
                        ) : (
                          <p className="line-clamp-2 text-sm font-bold leading-5 text-[#10243a]">{item.productName}</p>
                        )}
                        {item.variantName ? <p className="mt-1 text-xs text-slate-500">{item.variantName}</p> : null}
                        <p className="mt-1 text-xs text-slate-500">Qty {item.quantity} · {formatMoney(item.unitPrice)} each</p>
                        <p className="mt-2 text-sm font-extrabold tabular-nums text-[#10243a]">{formatMoney(item.unitPrice * item.quantity)}</p>
                      </div>
                    </li>
                  );
                })}
              </ul>

              <div className="border-t border-slate-200 py-5">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm font-semibold text-slate-600">Items subtotal</span>
                  <span className="text-xl font-extrabold tabular-nums text-[#10243a]">{formatMoney(cart.subtotal)}</span>
                </div>
                <p className="mt-3 text-xs leading-5 text-slate-500">Eligible discounts are applied automatically when you place your order. Your order confirmation shows the discount and final total before you make a bank or mobile-money transfer.</p>
                <div className="mt-4 rounded-xl border border-sky-100 bg-sky-50/80 p-3.5">
                  <p className="text-xs font-bold text-[#12395b]">Delivery is arranged separately</p>
                  <p className="mt-1 text-xs leading-5 text-slate-600">Courier charges are paid directly to the courier. They are not included in your order total.</p>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
