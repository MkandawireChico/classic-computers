"use client";
import {useMemo,useState,useTransition} from "react";
import {useRouter} from "next/navigation";
import {registerSupplierInvoiceAction,recordSupplierInvoicePaymentAction,reverseSupplierPaymentAction,recordSupplierInvoiceAdjustmentAction} from "@/app/admin/supplier-finance/actions";
import type {SupplierFinanceSupplier,UnmatchedReceipt,SupplierInvoiceRow} from "@/lib/data/admin/supplier-finance";

const field="min-h-10 w-full rounded-lg border border-surface-border bg-white px-3 py-2 text-sm text-navy-950 outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:opacity-60";
const money=(amount:number,currency:string)=>currency+" "+Number(amount).toLocaleString("en-MW",{minimumFractionDigits:2,maximumFractionDigits:2});
const dateLabel=(value:string)=>new Date(value+"T12:00:00").toLocaleDateString("en-GB",{day:"2-digit",month:"short",year:"numeric"});
const todayInMalawi=()=>new Intl.DateTimeFormat("en-CA",{timeZone:"Africa/Blantyre",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());

export function SupplierFinanceManager({suppliers,receipts,invoices,canManage}:{suppliers:SupplierFinanceSupplier[];receipts:UnmatchedReceipt[];invoices:SupplierInvoiceRow[];canManage:boolean}){
 const router=useRouter();
 const [supplierId,setSupplierId]=useState("");
 const [reference,setReference]=useState("");
 const [invoiceDate,setInvoiceDate]=useState(todayInMalawi);
 const [dueDate,setDueDate]=useState("");
 const [notes,setNotes]=useState("");
 const [selectedIds,setSelectedIds]=useState<string[]>([]);
 const [error,setError]=useState<string|null>(null);
 const [notice,setNotice]=useState<string|null>(null);
 const [pending,startTransition]=useTransition();
 const supplierReceipts=useMemo(()=>receipts.filter(r=>r.supplier_id===supplierId),[receipts,supplierId]);
 const selectedReceipts=useMemo(()=>supplierReceipts.filter(r=>selectedIds.includes(r.id)),[supplierReceipts,selectedIds]);
 const selectedCurrency=selectedReceipts[0]?.currency_code??"";
 const compatibleReceipts=supplierReceipts.filter(r=>!selectedCurrency||r.currency_code===selectedCurrency);
 const total=selectedReceipts.reduce((sum,r)=>sum+Number(r.total_cost),0);
 function toggleReceipt(id:string){
  setSelectedIds(current=>current.includes(id)?current.filter(x=>x!==id):[...current,id]);
 }
 function createInvoice(event:React.FormEvent<HTMLFormElement>){
  event.preventDefault();setError(null);setNotice(null);
  if(!supplierId||selectedIds.length===0){setError("Select a supplier and at least one unmatched goods-received note.");return;}
  if(!window.confirm("Register this supplier invoice against the selected goods-received notes? The matching is permanent."))return;
  startTransition(async()=>{
   const result=await registerSupplierInvoiceAction({supplierId,supplierInvoiceReference:reference,receiptIds:selectedIds,invoiceDate,dueDate:dueDate||null,totalAmount:Math.round(total*100)/100,notes});
   if(!result.success){setError(result.error);return;}
   setNotice("Supplier invoice registered and matched to the selected goods-received notes.");
   setSupplierId("");setReference("");setDueDate("");setNotes("");setSelectedIds([]);
   router.refresh();
  });
 }
 return <div className="space-y-6">
 {error?<div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</div>:null}
 {notice?<div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</div>:null}
 {canManage?<form onSubmit={createInvoice} className="space-y-4 rounded-2xl border border-surface-border bg-white p-4 shadow-sm sm:p-6">
  <div><h2 className="font-bold text-navy-950">Register supplier invoice</h2><p className="mt-1 text-sm text-slate-500">Match an invoice to one or more unmatched goods-received notes. The invoice value must equal the matched receipt value.</p></div>
  <div className="grid gap-3 sm:grid-cols-2">
   <label className="space-y-1"><span className="text-sm font-semibold">Supplier</span><select required value={supplierId} onChange={e=>{setSupplierId(e.target.value);setSelectedIds([]);}} className={field}><option value="">Choose supplier</option>{suppliers.map(s=><option key={s.id} value={s.id}>{s.name}{s.is_active?"":" (inactive)"}</option>)}</select></label>
   <label className="space-y-1"><span className="text-sm font-semibold">Supplier invoice reference</span><input required maxLength={120} value={reference} onChange={e=>setReference(e.target.value)} className={field} placeholder="Reference printed on supplier invoice"/></label>
   <label className="space-y-1"><span className="text-sm font-semibold">Invoice date</span><input required type="date" value={invoiceDate} onChange={e=>setInvoiceDate(e.target.value)} className={field}/></label>
   <label className="space-y-1"><span className="text-sm font-semibold">Due date</span><input type="date" min={invoiceDate} value={dueDate} onChange={e=>setDueDate(e.target.value)} className={field}/></label>
  </div>
  {supplierId?<section className="space-y-2"><div className="flex items-center justify-between gap-2"><h3 className="text-sm font-bold">Unmatched goods-received notes</h3><span className="text-xs text-slate-500">{compatibleReceipts.length} available</span></div>
   {compatibleReceipts.length===0?<p className="rounded-xl bg-surface-muted p-4 text-sm text-slate-500">No unmatched receipts are available for this supplier.</p>:
    <div className="max-h-72 space-y-2 overflow-y-auto rounded-xl border border-surface-border p-2">{compatibleReceipts.map(r=><label key={r.id} className="flex cursor-pointer items-start gap-3 rounded-lg p-3 hover:bg-surface-muted"><input type="checkbox" checked={selectedIds.includes(r.id)} onChange={()=>toggleReceipt(r.id)} className="mt-1 h-4 w-4 accent-brand-700"/><span className="min-w-0 flex-1"><span className="flex flex-wrap justify-between gap-2"><span className="font-semibold text-navy-950">{r.receipt_number}</span><span className="text-sm font-bold tabular-nums">{money(Number(r.total_cost),r.currency_code)}</span></span><span className="mt-1 block text-xs text-slate-500">{dateLabel(r.received_at.slice(0,10))}{r.supplier_invoice_reference?" · Invoice ref: "+r.supplier_invoice_reference:""}</span></span></label>)}</div>}
  </section>:null}
  {selectedReceipts.length>0?<div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-surface-muted p-4"><div><p className="text-xs font-semibold uppercase text-slate-500">Matched invoice value</p><p className="text-xl font-bold tabular-nums text-navy-950">{money(total,selectedCurrency)}</p></div><p className="text-xs text-slate-500">{selectedReceipts.length} goods-received note(s) · {selectedCurrency}</p></div>:null}
  <label className="block space-y-1"><span className="text-sm font-semibold">Internal notes</span><textarea rows={2} maxLength={1000} value={notes} onChange={e=>setNotes(e.target.value)} className={field}/></label>
  <div className="flex justify-end"><button disabled={pending||!supplierId||selectedIds.length===0} className="min-h-11 rounded-xl bg-brand-700 px-5 text-sm font-bold text-white hover:bg-brand-800 disabled:opacity-50">{pending?"Registering…":"Register matched invoice"}</button></div>
 </form>:null}
 <section className="overflow-hidden rounded-2xl border border-surface-border bg-white shadow-sm">
  <div className="border-b border-surface-border p-4"><h2 className="font-bold text-navy-950">Supplier account statements</h2><p className="mt-1 text-xs text-slate-500">Invoice values, payments recorded and balances outstanding. Separate currency balances are never combined.</p></div>
  {invoices.length===0?<div className="p-8 text-center"><p className="font-semibold">No supplier invoices registered</p><p className="mt-1 text-sm text-slate-500">Register an invoice against goods received to start tracking accounts payable.</p></div>:
   <div className="divide-y divide-surface-border">{invoices.map(invoice=><InvoiceStatement key={invoice.id} invoice={invoice} canManage={canManage}/>)}</div>}
 </section>
 </div>;
}

function InvoiceStatement({invoice,canManage}:{invoice:SupplierInvoiceRow;canManage:boolean}){
 const router=useRouter();
 const [showPayment,setShowPayment]=useState(false);
 const [showAdjustment,setShowAdjustment]=useState(false);
 const [adjustmentType,setAdjustmentType]=useState("credit_note");
 const [adjustmentReference,setAdjustmentReference]=useState("");
 const [adjustmentAmount,setAdjustmentAmount]=useState("");
 const [adjustmentReason,setAdjustmentReason]=useState("");
 const [amount,setAmount]=useState(String(invoice.balance_due));
 const [method,setMethod]=useState("bank_transfer");
 const [provider,setProvider]=useState("");
 const [reference,setReference]=useState("");
 const [checked,setChecked]=useState(false);
 const [notes,setNotes]=useState("");
 const [error,setError]=useState<string|null>(null);
 const [notice,setNotice]=useState<string|null>(null);
 const [pending,startTransition]=useTransition();
 const statusClass=invoice.payment_status==="paid"?"bg-emerald-50 text-emerald-700":invoice.payment_status==="overdue"?"bg-rose-50 text-rose-700":invoice.payment_status==="partially_paid"?"bg-amber-50 text-amber-800":invoice.payment_status==="credit_balance"?"bg-violet-50 text-violet-700":"bg-slate-100 text-slate-700";
 function submitAdjustment(event:React.FormEvent<HTMLFormElement>){
  event.preventDefault();setError(null);setNotice(null);
  startTransition(async()=>{
   const result=await recordSupplierInvoiceAdjustmentAction({invoiceId:invoice.id,adjustmentType,adjustmentReference,amount:Number(adjustmentAmount),reason:adjustmentReason});
   if(!result.success){setError(result.error);return;}
   setNotice(adjustmentType==="credit_note"?"Supplier credit note recorded.":"Supplier debit note recorded.");
   setShowAdjustment(false);setAdjustmentReference("");setAdjustmentAmount("");setAdjustmentReason("");router.refresh();
  });
 }
 function submit(event:React.FormEvent<HTMLFormElement>){
  event.preventDefault();setError(null);setNotice(null);
  startTransition(async()=>{
   const result=await recordSupplierInvoicePaymentAction({invoiceId:invoice.id,amount:Number(amount),paymentMethod:method,provider,providerReference:reference,providerChecked:checked,notes});
   if(!result.success){setError(result.error);return;}
   setNotice("Supplier payment recorded.");setShowPayment(false);router.refresh();
  });
 }
 return <article className="p-4">
  <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
   <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="font-bold text-brand-700">{invoice.invoice_number}</h3><span className={"rounded-full px-2.5 py-1 text-[11px] font-bold "+statusClass}>{invoice.payment_status.replace("_"," ")}</span></div><p className="mt-1 font-semibold text-navy-950">{invoice.supplier_name_snapshot}</p><p className="mt-1 text-xs text-slate-500">Supplier ref: {invoice.supplier_invoice_reference} · Invoice date: {dateLabel(invoice.invoice_date)}{invoice.due_date?" · Due: "+dateLabel(invoice.due_date):""}</p><p className="mt-1 text-xs text-slate-500">Matched GRNs: {invoice.receipts.map(r=>r.receipt_number).join(", ")||"No receipt links"}</p></div>
   <div className="grid grid-cols-3 gap-3 text-right"><div><p className="text-[10px] uppercase text-slate-500">Adjusted total</p><p className="text-sm font-bold tabular-nums">{money(Number(invoice.adjusted_total),invoice.currency_code)}</p></div><div><p className="text-[10px] uppercase text-slate-500">Paid</p><p className="text-sm font-semibold tabular-nums">{money(Number(invoice.amount_paid),invoice.currency_code)}</p></div><div><p className="text-[10px] uppercase text-slate-500">{Number(invoice.balance_due)<0?"Supplier credit":"Balance due"}</p><p className="text-sm font-bold tabular-nums text-navy-950">{money(Math.abs(Number(invoice.balance_due)),invoice.currency_code)}</p></div></div>
  </div>
  {notice?<p role="status" className="mt-3 text-sm text-emerald-700">{notice}</p>:null}
  <div className="mt-3 flex flex-wrap gap-2"><button type="button" onClick={()=>setShowAdjustment(v=>!v)} disabled={!canManage} className="min-h-9 rounded-lg border border-surface-border px-3 text-xs font-semibold text-brand-700 hover:bg-brand-50 disabled:opacity-40">{showAdjustment?"Close adjustment":"Credit / debit note"}</button><button type="button" onClick={()=>setShowPayment(v=>!v)} disabled={!canManage||invoice.balance_due<=0} className="min-h-9 rounded-lg border border-surface-border px-3 text-xs font-semibold text-brand-700 hover:bg-brand-50 disabled:opacity-40">{showPayment?"Close payment form":"Record payment"}</button><details className="min-w-0 flex-1"><summary className="min-h-9 w-fit cursor-pointer rounded-lg px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-surface-muted">Payment history ({invoice.payments.length})</summary>{invoice.payments.length===0?<p className="px-3 py-2 text-xs text-slate-500">No payments recorded.</p>:<div className="mt-2 space-y-2 rounded-lg bg-surface-muted p-3">{invoice.payments.map(p=><PaymentEntry key={p.id} payment={p} canManage={canManage} alreadyReversed={invoice.payments.some(x=>x.original_payment_id===p.id&&x.transaction_type==="reversal")} onDone={()=>router.refresh()}/>) }</div>}</details></div>
  {showAdjustment&&canManage?<form onSubmit={submitAdjustment} className="mt-4 space-y-3 rounded-xl border border-surface-border bg-surface-muted/50 p-3">
   <div className="grid gap-3 sm:grid-cols-2">
    <label className="space-y-1"><span className="text-xs font-semibold">Adjustment type</span><select value={adjustmentType} onChange={e=>setAdjustmentType(e.target.value)} className={field}><option value="credit_note">Supplier credit note</option><option value="debit_note">Supplier debit note</option></select></label>
    <label className="space-y-1"><span className="text-xs font-semibold">Credit / debit note reference</span><input required minLength={2} maxLength={120} value={adjustmentReference} onChange={e=>setAdjustmentReference(e.target.value)} className={field}/></label>
    <label className="space-y-1"><span className="text-xs font-semibold">Amount ({invoice.currency_code})</span><input required type="number" min="0.01" max={adjustmentType==="credit_note"?Math.max(0,Number(invoice.adjusted_total)):999999999999.99} step="0.01" value={adjustmentAmount} onChange={e=>setAdjustmentAmount(e.target.value)} className={field}/></label>
    <label className="space-y-1"><span className="text-xs font-semibold">Reason</span><input required minLength={3} maxLength={1000} value={adjustmentReason} onChange={e=>setAdjustmentReason(e.target.value)} className={field}/></label>
   </div>
   {error?<p role="alert" className="text-sm text-rose-700">{error}</p>:null}
   <div className="flex justify-end"><button disabled={pending} className="min-h-10 rounded-lg bg-brand-700 px-4 text-sm font-bold text-white disabled:opacity-50">{pending?"Saving…":"Record adjustment"}</button></div>
  </form>:null}
  {invoice.adjustments.length>0?<div className="mt-3 rounded-lg bg-surface-muted p-3"><p className="text-xs font-semibold text-slate-600">Invoice adjustments</p><div className="mt-2 space-y-2">{invoice.adjustments.map(a=><div key={a.id} className="flex flex-wrap justify-between gap-2 text-xs"><span><strong>{a.adjustment_type.replace("_"," ")}</strong> · {a.adjustment_reference}<span className="block text-slate-500">{a.reason} · {new Date(a.recorded_at).toLocaleString("en-MW",{timeZone:"Africa/Blantyre"})}</span></span><strong className="tabular-nums">{a.adjustment_type==="credit_note"?"−":"+"}{money(Number(a.amount),a.currency_code)}</strong></div>)}</div></div>:null}
  {showPayment&&canManage?<form onSubmit={submit} className="mt-4 space-y-3 rounded-xl border border-surface-border bg-surface-muted/50 p-3">
   {error?<p role="alert" className="text-sm text-rose-700">{error}</p>:null}
   <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
    <label className="space-y-1"><span className="text-xs font-semibold">Payment amount ({invoice.currency_code})</span><input required type="number" min="0.01" max={invoice.balance_due} step="0.01" value={amount} onChange={e=>setAmount(e.target.value)} className={field}/></label>
    <label className="space-y-1"><span className="text-xs font-semibold">Payment method</span><select value={method} onChange={e=>setMethod(e.target.value)} className={field}><option value="bank_transfer">Bank transfer</option><option value="cash">Cash</option><option value="cheque">Cheque</option><option value="mobile_money">Mobile money</option><option value="other">Other</option></select></label>
    <label className="space-y-1"><span className="text-xs font-semibold">Bank / provider</span><input required minLength={2} maxLength={80} value={provider} onChange={e=>setProvider(e.target.value)} className={field} placeholder="Bank or payment provider"/></label>
    <label className="space-y-1 sm:col-span-2"><span className="text-xs font-semibold">Payment reference</span><input required minLength={2} maxLength={120} value={reference} onChange={e=>setReference(e.target.value)} className={field} placeholder="Transaction or receipt reference"/></label>
    <label className="flex items-center gap-2 self-end rounded-lg border border-surface-border bg-white px-3 py-2 text-xs font-semibold"><input type="checkbox" checked={checked} onChange={e=>setChecked(e.target.checked)} className="h-4 w-4 accent-brand-700"/> Provider reference independently verified <span className="text-rose-600">*</span></label>
   </div>
   <label className="block space-y-1"><span className="text-xs font-semibold">Notes</span><input maxLength={500} value={notes} onChange={e=>setNotes(e.target.value)} className={field}/></label>
   <div className="flex justify-end"><button disabled={pending||!checked} className="min-h-10 rounded-lg bg-brand-700 px-4 text-sm font-bold text-white disabled:opacity-50">{pending?"Recording…":"Record supplier payment"}</button></div>
  </form>:null}
 </article>;
}

function PaymentEntry({payment,canManage,alreadyReversed,onDone}:{payment:{id:string;transaction_type:string;original_payment_id:string|null;amount:number;currency_code:string;payment_method:string;provider:string;provider_reference:string;provider_checked:boolean;recorded_at:string;notes:string|null};canManage:boolean;alreadyReversed:boolean;onDone:()=>void}){
 const [open,setOpen]=useState(false);
 const [provider,setProvider]=useState("");
 const [reference,setReference]=useState("");
 const [reason,setReason]=useState("");
 const [checked,setChecked]=useState(false);
 const [error,setError]=useState<string|null>(null);
 const [pending,startTransition]=useTransition();
 const reversed=payment.transaction_type==="payment";
 const isReversed=payment.transaction_type==="reversal";
 const reversedLabel=isReversed?"Payment reversal":"Payment";
 function submit(event:React.FormEvent<HTMLFormElement>){
  event.preventDefault();setError(null);
  if(!window.confirm("Reverse this supplier payment? The original payment will remain in the ledger."))return;
  startTransition(async()=>{
   const result=await reverseSupplierPaymentAction({originalPaymentId:payment.id,provider,providerReference:reference,providerChecked:checked,reason});
   if(!result.success){setError(result.error);return;}
   setOpen(false);onDone();
  });
 }
 return <div className="space-y-2 rounded-lg border border-surface-border/70 p-2">
  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
   <span><strong>{reversedLabel}</strong> · {payment.payment_method.replace("_"," ")} · {payment.provider} / {payment.provider_reference}{payment.provider_checked?" · verified":""}<span className="block text-slate-500">{new Date(payment.recorded_at).toLocaleString("en-MW",{timeZone:"Africa/Blantyre"})}{payment.notes?" · "+payment.notes:""}</span></span>
   <span className="flex items-center gap-2"><strong className="tabular-nums">{isReversed?"−":""}{money(Number(payment.amount),payment.currency_code)}</strong>{canManage&&reversed&&!alreadyReversed?<button type="button" onClick={()=>setOpen(v=>!v)} className="rounded-md border border-surface-border px-2 py-1 font-semibold text-rose-700 disabled:opacity-40">{open?"Close":"Reverse"}</button>:alreadyReversed&&reversed?<span className="rounded-md bg-slate-100 px-2 py-1 text-[10px] font-semibold text-slate-500">Reversed</span>:null}</span>
  </div>
  {open&&canManage&&reversed?<form onSubmit={submit} className="grid gap-2 rounded-lg bg-surface-muted p-3 sm:grid-cols-2">
   <label className="space-y-1"><span className="text-xs font-semibold">Bank / provider</span><input required minLength={2} maxLength={80} value={provider} onChange={e=>setProvider(e.target.value)} className={field}/></label>
   <label className="space-y-1"><span className="text-xs font-semibold">Reversal reference</span><input required minLength={2} maxLength={120} value={reference} onChange={e=>setReference(e.target.value)} className={field}/></label>
   <label className="space-y-1 sm:col-span-2"><span className="text-xs font-semibold">Reason for reversal</span><input required minLength={3} maxLength={1000} value={reason} onChange={e=>setReason(e.target.value)} className={field}/></label>
   <label className="flex items-center gap-2 text-xs font-semibold sm:col-span-2"><input type="checkbox" checked={checked} onChange={e=>setChecked(e.target.checked)} className="h-4 w-4 accent-brand-700"/> Reversal reference independently verified</label>
   {error?<p role="alert" className="text-xs text-rose-700 sm:col-span-2">{error}</p>:null}
   <div className="flex justify-end sm:col-span-2"><button disabled={pending||!checked} className="min-h-9 rounded-lg bg-rose-700 px-3 text-xs font-bold text-white disabled:opacity-50">{pending?"Reversing…":"Confirm reversal"}</button></div>
  </form>:null}
 </div>;
}
