"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/format/money";
import { calculateDocumentPricing } from "@/lib/documents/pricing";
import { createBusinessQuotationAction } from "@/app/admin/documents/actions";

type Option = { id: string; label: string; description: string; unitPrice: number; availableQuantity?: number; sourceId?: string; productId?: string; variantId?: string };
type Customer = { id: string; name: string; phone: string | null };
type InitialCustomer = { name: string; phone: string; email: string; billingAddress?: string; notes?: string };
type Line = { description: string; quantity: number; unitPrice: number; optionId: string; productId?: string; variantId?: string };

export function BusinessQuotationBuilder({ products, rentals, customers, allowSales, allowRentals, initialCustomer, corporateEnquiryId, initialLines, matchSummary }: { products: Option[]; rentals: Option[]; customers: Customer[]; allowSales: boolean; allowRentals: boolean; initialCustomer?: InitialCustomer; corporateEnquiryId?: string; initialLines?: Line[]; matchSummary?: { matched: number; total: number; unmatched: string[] } }) {
  const router = useRouter();
  const [sourceType, setSourceType] = useState<"order" | "rental">(allowSales ? "order" : "rental");
  const [customerId, setCustomerId] = useState("");
  const [customerName, setCustomerName] = useState(initialCustomer?.name ?? "");
  const [customerEmail, setCustomerEmail] = useState(initialCustomer?.email ?? "");
  const [customerPhone, setCustomerPhone] = useState(initialCustomer?.phone ?? "");
  const [billingAddress, setBillingAddress] = useState(initialCustomer?.billingAddress ?? "");
  const [lines, setLines] = useState<Line[]>(initialLines?.length ? initialLines : [{ description: "", quantity: 1, unitPrice: 0, optionId: "" }]);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [discountReason, setDiscountReason] = useState("");
  const [notes, setNotes] = useState(initialCustomer?.notes ?? "");
  const [validUntil, setValidUntil] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const options = sourceType === "order" ? products : rentals;
  const selectedSourceIds = sourceType === "rental"
    ? Array.from(new Set(lines.map((line) => options.find((option) => option.id === line.optionId)?.sourceId).filter(Boolean)))
    : [];
  const sourceId = selectedSourceIds.length === 1 ? selectedSourceIds[0] : undefined;
  const totals = useMemo(() => {
    try {
      return calculateDocumentPricing({ lines, discountAmount, vatRate: 17.5, ppdaRate: 1 });
    } catch {
      return null;
    }
  }, [lines, discountAmount]);

  function updateLine(index: number, patch: Partial<Line>) {
    setLines((current) => current.map((line, i) => i === index ? { ...line, ...patch } : line));
  }

  function chooseCustomer(id: string) {
    setCustomerId(id);
    const customer = customers.find((item) => item.id === id);
    if (customer) {
      setCustomerName(customer.name);
      setCustomerPhone(customer.phone ?? "");
    }
  }

  function chooseOption(index: number, optionId: string) {
    const option = options.find((item) => item.id === optionId);
    updateLine(index, option
      ? { optionId, description: option.description, unitPrice: option.unitPrice, productId: option.productId, variantId: option.variantId }
      : { optionId: "", description: "", unitPrice: 0 });
  }

  function issue() {
    setError(null);
    startTransition(async () => {
      try {
        const result = await createBusinessQuotationAction({
          ...(corporateEnquiryId ? { corporateEnquiryId } : {}),
          sourceType, ...(sourceId ? { sourceId } : {}),
          ...(customerId ? { customerId } : {}),
          customerName, customerEmail, customerPhone, billingAddress,
          lines: lines.map(({ description, quantity, unitPrice, productId, variantId }) => ({ description, quantity, unitPrice, productId, variantId })),
          discountAmount, discountReason, notes,
          ...(validUntil ? { validUntil } : {}),
        });
        if (!result.success) {
          setError(result.error);
          return;
        }
        if (result.documentId) router.push(`/admin/documents/${result.documentId}`);
      } catch {
        setError("The quotation could not be created. Refresh and try again.");
      }
    });
  }

  return (
    <div className="max-w-6xl space-y-6">
      <header className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"><p className="text-xs font-bold uppercase tracking-[0.14em] text-brand-700">Business documents</p><h1 className="mt-1 text-xl font-bold tracking-tight text-navy-950">Prepare a formal quotation</h1><p className="mt-1 max-w-2xl text-sm leading-6 text-slate-600">Build a customer-ready quotation from catalogue items or rental rates. Formal quotation totals include the applicable VAT and PPDA breakdown.</p><div className="mt-4 grid grid-cols-2 gap-2 text-xs font-semibold text-slate-600 sm:grid-cols-4"><span className="rounded-lg bg-slate-50 px-3 py-2">01 Type</span><span className="rounded-lg bg-slate-50 px-3 py-2">02 Customer</span><span className="rounded-lg bg-slate-50 px-3 py-2">03 Items</span><span className="rounded-lg bg-slate-50 px-3 py-2">04 Terms and total</span></div></header>
      {matchSummary ? <section className="rounded-2xl border border-slate-200 bg-white p-4"><h2 className="font-semibold text-slate-900">Corporate enquiry catalogue check</h2><p className="mt-1 text-sm text-slate-600">{matchSummary.matched} of {matchSummary.total} requested lines matched an exact catalogue item with sufficient stock. Review every line and confirm current pricing before issuing.</p>{matchSummary.unmatched.length ? <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-amber-800">{matchSummary.unmatched.map((item) => <li key={item}>{item}</li>)}</ul> : null}</section> : null}
      <section className="cc-form-section">
        <h2 className="font-bold text-slate-950">Quotation type</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button type="button" size="sm" disabled={!allowSales || pending} variant={sourceType === "order" ? "primary" : "outline"} onClick={() => { setSourceType("order"); setLines([{ description: "", quantity: 1, unitPrice: 0, optionId: "" }]); }}>Product sales</Button>
          <Button type="button" size="sm" disabled={!allowRentals || pending} variant={sourceType === "rental" ? "primary" : "outline"} onClick={() => { setSourceType("rental"); setLines([{ description: "", quantity: 1, unitPrice: 0, optionId: "" }]); }}>Equipment rental</Button>
        </div>
        <p className="mt-2 text-sm text-slate-600">Catalogue prices and rental rates are entered before tax. VAT and PPDA are calculated in the formal quotation.</p>
      </section>

      <section className="cc-form-section space-y-3">
        <h2 className="font-bold text-slate-950">Customer details</h2>
        {customers.length ? <label className="block space-y-1.5 text-sm font-semibold text-slate-700">Registered customer (optional)
          <select disabled={pending} value={customerId} onChange={(e) => chooseCustomer(e.target.value)} className="cc-form-control mt-1 w-full">
            <option value="">Guest / enter customer manually</option>
            {customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.name}{customer.phone ? ` · ${customer.phone}` : ""}</option>)}
          </select>
        </label> : null}
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1.5 text-sm font-semibold text-slate-700">Customer / organisation<input disabled={pending} value={customerName} onChange={(e) => setCustomerName(e.target.value)} maxLength={160} className="cc-form-control mt-1 w-full" /></label>
          <label className="space-y-1.5 text-sm font-semibold text-slate-700">Phone<input disabled={pending} value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} maxLength={40} className="cc-form-control mt-1 w-full" /></label>
          <label className="space-y-1.5 text-sm font-semibold text-slate-700">Email<input disabled={pending} type="email" value={customerEmail} onChange={(e) => setCustomerEmail(e.target.value)} maxLength={254} className="cc-form-control mt-1 w-full" /></label>
          <label className="space-y-1.5 text-sm font-semibold text-slate-700">Billing address<input disabled={pending} value={billingAddress} onChange={(e) => setBillingAddress(e.target.value)} maxLength={500} className="cc-form-control mt-1 w-full" /></label>
        </div>
        {customerId ? <p className="text-xs text-emerald-700">This quotation will appear in the customer's account for online approval.</p> : <p className="text-xs text-slate-500">For guest customers, staff will record approval received by phone or in person.</p>}
      </section>

      <section className="cc-form-section space-y-4">
        <div><h2 className="font-bold text-slate-950">Items and selling prices</h2><p className="mt-1 text-xs text-slate-500">{sourceType === "order" ? "Choose products from the published catalogue or enter a custom line." : "Choose a rental product and rate period, or enter a custom rental line."}</p></div>
        {lines.map((line, index) => (
          <div key={index} className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/60 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-xs font-bold uppercase tracking-wide text-slate-500">Line {index + 1}</p><Button type="button" size="sm" variant="ghost" disabled={lines.length === 1 || pending} onClick={() => setLines((current) => current.filter((_, i) => i !== index))}>Remove</Button></div>
            <select disabled={pending} value={line.optionId} onChange={(e) => chooseOption(index, e.target.value)} className="cc-form-control w-full">
              <option value="">Custom line / choose catalogue item</option>
              {options.map((option) => <option key={option.id} value={option.id} disabled={sourceType === "order" && (option.availableQuantity ?? 0) < 1}>{option.label}{sourceType === "order" ? ` · ${option.availableQuantity ?? 0} available` : ""} · ${formatMoney(option.unitPrice)}</option>)}
            </select>
            <input disabled={pending} value={line.description} onChange={(e) => updateLine(index, { description: e.target.value })} maxLength={240} placeholder="Item description" className="cc-form-control w-full" />
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="space-y-1.5 text-sm font-semibold text-slate-700">{sourceType === "rental" ? "Number of rate periods" : "Quantity"}<input disabled={pending} type="number" min={line.optionId ? 1 : 0.01} step={line.optionId ? 1 : 0.01} value={line.quantity} onChange={(e) => updateLine(index, { quantity: Number(e.target.value) })} className="cc-form-control mt-1 w-full" /></label>
              <label className="space-y-1.5 text-sm font-semibold text-slate-700">Unit selling price (MWK, excl. VAT)<input disabled={pending} type="number" min="0" step="0.01" readOnly={Boolean(line.optionId)} value={line.unitPrice} onChange={(e) => updateLine(index, { unitPrice: Number(e.target.value) })} className={`cc-form-control mt-1 ${line.optionId ? "bg-slate-50 text-slate-500" : ""}`} /></label>
            </div>
          </div>
        ))}
        <Button type="button" size="sm" variant="outline" disabled={pending || lines.length >= 40} onClick={() => setLines((current) => [...current, { description: "", quantity: 1, unitPrice: 0, optionId: "" }])}>Add item</Button>
      </section>

      <section className="cc-form-section space-y-3">
        <h2 className="font-bold text-slate-950">Discount and terms</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="space-y-1.5 text-sm font-semibold text-slate-700">Authorised discount (MWK)<input disabled={pending} type="number" min="0" step="0.01" value={discountAmount} onChange={(e) => setDiscountAmount(Number(e.target.value))} className="cc-form-control mt-1 w-full" /></label>
          <label className="space-y-1.5 text-sm font-semibold text-slate-700">Discount reason<input disabled={pending} value={discountReason} onChange={(e) => setDiscountReason(e.target.value)} maxLength={300} placeholder="Required when discount is applied" className="cc-form-control mt-1 w-full" /></label>
          <label className="space-y-1.5 text-sm font-semibold text-slate-700">Valid until<input disabled={pending} type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} className="cc-form-control mt-1 w-full" /></label>
          <label className="space-y-1.5 text-sm font-semibold text-slate-700">Notes / terms<input disabled={pending} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={2000} className="cc-form-control mt-1 w-full" /></label>
        </div>
        {totals ? <div className="ml-auto mt-5 max-w-md space-y-2 rounded-xl bg-slate-50 p-4 text-sm">
          <div className="flex justify-between"><span>Selling subtotal</span><span>{formatMoney(totals.subtotal)}</span></div>
          <div className="flex justify-between"><span>Discount</span><span>-{formatMoney(totals.discountAmount)}</span></div>
          <div className="flex justify-between"><span>Taxable selling price</span><span>{formatMoney(totals.taxableAmount)}</span></div>
          <div className="flex justify-between"><span>VAT (17.5%)</span><span>{formatMoney(totals.vatAmount)}</span></div>
          <div className="flex justify-between"><span>PPDA (1%)</span><span>{formatMoney(totals.ppdaAmount)}</span></div>
          <div className="flex justify-between border-t border-slate-300 pt-3 text-lg font-bold text-navy-950"><span>Grand total</span><span>{formatMoney(totals.grandTotal)}</span></div>
        </div> : <p className="mt-4 text-sm text-rose-700">Add valid item descriptions, quantities and prices.</p>}
        {error ? <p role="alert" className="mt-3 text-sm text-rose-700">{error}</p> : null}
        <div className="cc-form-submit-bar mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><p className="text-xs text-slate-500">Issuing creates a formal quotation. Check customer details, line items, discount authority and tax totals first.</p><Button type="button" disabled={pending || !totals || customerName.trim().length < 2 || (discountAmount > 0 && discountReason.trim().length < 3)} isLoading={pending} onClick={issue}>Issue quotation</Button></div>
      </section>
    </div>
  );
}
