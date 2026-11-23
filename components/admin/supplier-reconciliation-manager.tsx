"use client";
import {useMemo,useState,useTransition} from "react";
import {useRouter} from "next/navigation";
import type {ReconciliationCandidate} from "@/lib/data/admin/supplier-reconciliations";
import {createSupplierReconciliationAction,addSupplierReconciliationLineAction,submitSupplierReconciliationAction,decideSupplierReconciliationAction} from "@/app/admin/supplier-finance/reconciliation-actions";

const field="min-h-10 w-full rounded-lg border border-surface-border bg-white px-3 py-2 text-sm text-navy-950 outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2";
const money=(n:number,c:string)=>c+" "+Number(n).toLocaleString("en-MW",{minimumFractionDigits:2,maximumFractionDigits:2});
const today=()=>new Intl.DateTimeFormat("en-CA",{timeZone:"Africa/Blantyre",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
const targetType=(type:string)=>type==="invoice"?"supplier_invoice":type==="payment"?"supplier_payment":type==="credit_note"||type==="debit_note"?"supplier_adjustment":type==="goods_received"?"stock_receipt":type==="purchase_order"?"purchase_order":null;
type Reconciliation=any;
export function SupplierReconciliationManager({suppliers,reconciliations,candidates,threeWay,canManage,canApprove}:{suppliers:{id:string;name:string;is_active:boolean}[];reconciliations:Reconciliation[];candidates:ReconciliationCandidate[];threeWay:any[];canManage:boolean;canApprove:boolean}){
 const router=useRouter();
 const [supplierId,setSupplierId]=useState("");
 const [currency,setCurrency]=useState("MWK");
 const [periodStart,setPeriodStart]=useState(today);
 const [periodEnd,setPeriodEnd]=useState(today);
 const [statementDate,setStatementDate]=useState(today);
 const [statementBalance,setStatementBalance]=useState("");
 const [notes,setNotes]=useState("");
 const [selectedId,setSelectedId]=useState(reconciliations[0]?.id??"");
 const [reference,setReference]=useState("");
 const [documentType,setDocumentType]=useState("invoice");
 const [transactionDate,setTransactionDate]=useState(today);
 const [direction,setDirection]=useState("charge");
 const [amount,setAmount]=useState("");
 const [matchedId,setMatchedId]=useState("");
 const [lineNotes,setLineNotes]=useState("");
 const [decisionReason,setDecisionReason]=useState("");
 const [error,setError]=useState<string|null>(null);
 const [notice,setNotice]=useState<string|null>(null);
 const [pending,startTransition]=useTransition();
 const active=reconciliations.find((r:any)=>r.id===selectedId);
 const availableCandidates=useMemo(()=>active?candidates.filter(c=>c.supplier_id===active.supplier_id&&c.currency_code===active.currency_code&&c.transaction_date>=active.statement_period_start&&c.transaction_date<=active.statement_period_end):[],[active,candidates]);
 const filteredCandidates=availableCandidates.filter(c=>c.record_type===targetType(documentType)&&(documentType==="credit_note"?c.label.startsWith("Credit note "):documentType==="debit_note"?c.label.startsWith("Debit note "):true));
 function create(event:React.FormEvent<HTMLFormElement>){
  event.preventDefault();setError(null);setNotice(null);
  startTransition(async()=>{const result=await createSupplierReconciliationAction({supplierId,currencyCode:currency,periodStart,periodEnd,statementDate,statementBalance:Number(statementBalance),notes});if(!result.success){setError(result.error);return;}setNotice("Supplier reconciliation created. Add statement lines and submit for review.");setSelectedId(result.id);setStatementBalance("");setNotes("");router.refresh();});
 }
 function addLine(event:React.FormEvent<HTMLFormElement>){
  event.preventDefault();setError(null);setNotice(null);
  if(!window.confirm("Add this statement line? Reconciliation evidence is append-only and cannot be edited or deleted."))return;
  startTransition(async()=>{const result=await addSupplierReconciliationLineAction({reconciliationId:active.id,reference,documentType,transactionDate,direction,amount:Number(amount),matchedRecordType:matchedId?targetType(documentType):null,matchedRecordId:matchedId||null,notes:lineNotes});if(!result.success){setError(result.error);return;}setNotice("Statement line added to the reconciliation.");setReference("");setAmount("");setMatchedId("");setLineNotes("");router.refresh();});
 }
 function submit(){
  if(!active||!window.confirm("Submit this supplier reconciliation for independent approval?"))return;
  setError(null);startTransition(async()=>{const result=await submitSupplierReconciliationAction(active.id);if(!result.success){setError(result.error);return;}setNotice("Reconciliation submitted for approval.");router.refresh();});
 }
 function decide(approve:boolean){
  if(!active)return;
  if(approve&&(variance!==0||active.lines.some((l:any)=>l.match_status!=="matched"))&&decisionReason.trim().length<3){setError("Explain why you are approving a reconciliation with unresolved differences.");return;}
  if(!window.confirm(approve?"Approve this supplier reconciliation?":"Reject this supplier reconciliation?"))return;
  setError(null);startTransition(async()=>{const result=await decideSupplierReconciliationAction({id:active.id,approve,reason:decisionReason});if(!result.success){setError(result.error);return;}setNotice(approve?"Reconciliation approved.":"Reconciliation rejected.");setDecisionReason("");router.refresh();});
 }
 const variance=active?Number(active.balance_variance):0;
 return <div className="space-y-6">
  {error?<div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</div>:null}
  {notice?<div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</div>:null}
  {canManage?<form onSubmit={create} className="space-y-4 rounded-2xl border border-surface-border bg-white p-4 shadow-sm sm:p-6">
   <div><h2 className="font-bold text-navy-950">Start supplier statement reconciliation</h2><p className="mt-1 text-sm text-slate-500">Compare the supplier's closing balance with our internal accounts-payable ledger as at the statement date. Balances are separated by currency.</p></div>
   <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
    <label className="space-y-1"><span className="text-xs font-semibold">Supplier</span><select required value={supplierId} onChange={e=>setSupplierId(e.target.value)} className={field}><option value="">Choose supplier</option>{suppliers.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
    <label className="space-y-1"><span className="text-xs font-semibold">Currency</span><select value={currency} onChange={e=>setCurrency(e.target.value)} className={field}>{["MWK","USD","ZAR","GBP","EUR"].map(c=><option key={c}>{c}</option>)}</select></label>
    <label className="space-y-1"><span className="text-xs font-semibold">Supplier statement closing balance</span><input required type="number" step="0.01" value={statementBalance} onChange={e=>setStatementBalance(e.target.value)} className={field}/></label>
    <label className="space-y-1"><span className="text-xs font-semibold">Period start</span><input required type="date" value={periodStart} onChange={e=>setPeriodStart(e.target.value)} className={field}/></label>
    <label className="space-y-1"><span className="text-xs font-semibold">Period end</span><input required type="date" min={periodStart} value={periodEnd} onChange={e=>setPeriodEnd(e.target.value)} className={field}/></label>
    <label className="space-y-1"><span className="text-xs font-semibold">Statement date</span><input required type="date" min={periodEnd} value={statementDate} onChange={e=>setStatementDate(e.target.value)} className={field}/></label>
   </div>
   <label className="block space-y-1"><span className="text-xs font-semibold">Notes</span><input maxLength={1000} value={notes} onChange={e=>setNotes(e.target.value)} className={field} placeholder="Statement source, contact or context"/></label>
   <div className="flex justify-end"><button disabled={pending||!supplierId||statementBalance===""} className="min-h-10 rounded-lg bg-brand-700 px-4 text-sm font-bold text-white disabled:opacity-50">{pending?"Creating…":"Create reconciliation"}</button></div>
  </form>:null}
  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
   <Metric label="Reconciliations" value={String(reconciliations.length)}/>
   <Metric label="Balance differences" value={String(reconciliations.filter((r:any)=>Number(r.balance_variance)!==0).length)} tone={reconciliations.some((r:any)=>Number(r.balance_variance)!==0)?"warn":"good"}/>
   <Metric label="Awaiting approval" value={String(reconciliations.filter((r:any)=>r.status==="submitted").length)}/>
   <Metric label="Unresolved statement lines" value={String(reconciliations.reduce((n:number,r:any)=>n+(r.lines??[]).filter((l:any)=>l.match_status!=="matched").length,0))} tone={reconciliations.some((r:any)=>(r.lines??[]).some((l:any)=>l.match_status!=="matched"))?"warn":"good"}/>
  </div>
  <section className="rounded-2xl border border-surface-border bg-white p-4 shadow-sm sm:p-6">
   <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-bold text-navy-950">Reconciliation register</h2><p className="mt-1 text-xs text-slate-500">{reconciliations.length} records loaded</p></div><select aria-label="Select supplier reconciliation" value={selectedId} onChange={e=>setSelectedId(e.target.value)} className={field+" max-w-sm"}><option value="">Select reconciliation</option>{reconciliations.map((r:any)=><option key={r.id} value={r.id}>{r.reconciliation_number} · {r.supplier_name} · {r.status}</option>)}</select></div>
   {reconciliations.length>0?<div className="mt-4 overflow-x-auto"><table className="w-full min-w-[680px] text-left text-xs"><thead className="bg-surface-muted text-slate-500"><tr><th className="p-3">Reconciliation</th><th className="p-3">Statement date</th><th className="p-3 text-right">Statement balance</th><th className="p-3 text-right">Difference</th><th className="p-3">Status</th><th className="p-3"></th></tr></thead><tbody className="divide-y divide-surface-border">{reconciliations.map((r:any)=><tr key={r.id} className={selectedId===r.id?"bg-brand-50/50":""}><td className="p-3"><strong>{r.reconciliation_number}</strong><span className="block text-slate-500">{r.supplier_name} · {r.currency_code}</span></td><td className="p-3">{r.statement_date}</td><td className="p-3 text-right tabular-nums">{money(Number(r.supplier_statement_balance),r.currency_code)}</td><td className="p-3 text-right tabular-nums">{Number(r.balance_variance)>0?"+":Number(r.balance_variance)<0?"−":""}{money(Math.abs(Number(r.balance_variance)),r.currency_code)}</td><td className="p-3">{r.status}</td><td className="p-3"><button type="button" onClick={()=>setSelectedId(r.id)} className="min-h-8 rounded-md border border-surface-border px-2 font-semibold text-brand-700">Open</button></td></tr>)}</tbody></table></div>:null}
   {!active?<p className="mt-4 rounded-xl bg-surface-muted p-5 text-sm text-slate-500">Select a reconciliation or create a new one.</p>:<>
    <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
     <Metric label="Supplier statement" value={money(Number(active.supplier_statement_balance),active.currency_code)}/>
     <Metric label="Internal ledger" value={money(Number(active.internal_ledger_balance),active.currency_code)}/>
     <Metric label={variance>0?"Supplier statement higher":variance<0?"Internal ledger higher":"Difference"} value={(variance>0?"+":variance<0?"−":"")+money(Math.abs(variance),active.currency_code)} tone={variance===0?"good":"warn"}/>
     <Metric label="Status" value={active.status.replace("_"," ").toUpperCase()}/>
    </div>
    <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-500"><span>{active.statement_period_start} to {active.statement_period_end}</span><span>· Statement dated {active.statement_date}</span><span>· {active.lines.length} statement lines</span><span>· {active.lines.filter((l:any)=>l.match_status!=="matched").length} unmatched / variance</span></div>
    {active.notes?<p className="mt-2 text-sm text-slate-600">{active.notes}</p>:null}
    {active.status==="draft"&&canManage?<form onSubmit={addLine} className="mt-5 space-y-3 rounded-xl border border-surface-border bg-surface-muted/40 p-3">
     <h3 className="text-sm font-bold text-navy-950">Add supplier statement line</h3>
     <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <label className="space-y-1"><span className="text-xs font-semibold">Statement reference</span><input required value={reference} onChange={e=>setReference(e.target.value)} className={field}/></label>
      <label className="space-y-1"><span className="text-xs font-semibold">Document type</span><select value={documentType} onChange={e=>{setDocumentType(e.target.value);setMatchedId("");setDirection(["payment","credit_note"].includes(e.target.value)?"credit":"charge");}} className={field}><option value="invoice">Invoice</option><option value="payment">Payment</option><option value="credit_note">Credit note</option><option value="debit_note">Debit note</option><option value="goods_received">Goods received</option><option value="purchase_order">Purchase order</option><option value="other">Other</option></select></label>
      <label className="space-y-1"><span className="text-xs font-semibold">Transaction date</span><input required type="date" min={active.statement_period_start} max={active.statement_period_end} value={transactionDate} onChange={e=>setTransactionDate(e.target.value)} className={field}/></label>
      <label className="space-y-1"><span className="text-xs font-semibold">Direction</span><select value={direction} onChange={e=>setDirection(e.target.value)} className={field}><option value="charge">Charge (increases payable)</option><option value="credit">Credit (reduces payable)</option></select></label>
      <label className="space-y-1"><span className="text-xs font-semibold">Amount ({active.currency_code})</span><input required type="number" min="0.01" step="0.01" value={amount} onChange={e=>setAmount(e.target.value)} className={field}/></label>
      <label className="space-y-1 sm:col-span-2"><span className="text-xs font-semibold">Match internal document (optional)</span><select value={matchedId} onChange={e=>{setMatchedId(e.target.value);const c=filteredCandidates.find(x=>x.id===e.target.value);if(c){setAmount(String(c.amount));setDirection(c.direction);setTransactionDate(c.transaction_date);}}} className={field}><option value="">Leave unmatched / investigate</option>{filteredCandidates.map(c=><option key={c.id} value={c.id}>{c.label} · {money(c.amount,c.currency_code)}</option>)}</select></label>
      <label className="space-y-1 sm:col-span-2"><span className="text-xs font-semibold">Investigation notes</span><input value={lineNotes} onChange={e=>setLineNotes(e.target.value)} className={field} maxLength={500}/></label>
     </div>
     <div className="flex justify-end"><button disabled={pending||!reference||!amount} className="min-h-9 rounded-lg bg-brand-700 px-4 text-xs font-bold text-white disabled:opacity-50">Add statement line</button></div>
    </form>:null}
    <div className="mt-5 overflow-x-auto"><table className="w-full min-w-[760px] text-left text-xs"><thead className="bg-surface-muted text-slate-500"><tr><th className="p-3">Reference / type</th><th className="p-3">Date</th><th className="p-3">Direction</th><th className="p-3 text-right">Amount</th><th className="p-3">Matched record</th><th className="p-3">Result</th></tr></thead><tbody className="divide-y divide-surface-border">{active.lines.map((line:any)=><tr key={line.id}><td className="p-3"><strong>{line.statement_reference}</strong><span className="block text-slate-500">{line.document_type.replace("_"," ")}</span>{line.notes?<span className="block text-slate-500">{line.notes}</span>:null}</td><td className="p-3">{line.transaction_date}</td><td className="p-3">{line.direction}</td><td className="p-3 text-right tabular-nums">{money(Number(line.amount),active.currency_code)}</td><td className="p-3">{line.matched_record_id?(candidates.find((c)=>c.id===line.matched_record_id&&c.record_type===line.matched_record_type)?.label??line.matched_record_type):"Unmatched"}{line.variance_amount!==0?<span className="block text-amber-700">Difference: {money(Math.abs(Number(line.variance_amount)),active.currency_code)}</span>:null}</td><td className="p-3"><span className={line.match_status==="matched"?"text-emerald-700":"text-amber-700"}>{line.match_status.replace(/_/g," ")}</span></td></tr>)}{active.lines.length===0?<tr><td colSpan={6} className="p-5 text-center text-slate-500">No statement lines have been entered.</td></tr>:null}</tbody></table></div>
    <div className="mt-5 rounded-xl border border-surface-border p-3"><h3 className="text-xs font-bold uppercase text-slate-500">Reconciliation audit trail</h3><ol className="mt-3 space-y-2">{active.events.map((event:any)=><li key={event.id} className="flex flex-wrap justify-between gap-2 text-xs"><span><strong>{event.event_type.replace("_"," ")}</strong><span className="block text-slate-500">Actor {event.actor_id.slice(0,8)}{event.event_data?.reason?" · "+event.event_data.reason:""}</span></span><time className="text-slate-500">{new Date(event.created_at).toLocaleString("en-MW",{timeZone:"Africa/Blantyre"})}</time></li>)}</ol></div>
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
     <div className="text-xs text-slate-500">Created by {active.created_by.slice(0,8)}{active.submitted_at?" · Submitted "+new Date(active.submitted_at).toLocaleString("en-MW",{timeZone:"Africa/Blantyre"}):""}{active.decided_at?" · Decided "+new Date(active.decided_at).toLocaleString("en-MW",{timeZone:"Africa/Blantyre"}):""}</div>
     {active.status==="draft"&&canManage?<button type="button" onClick={submit} disabled={pending||active.lines.length===0} className="min-h-10 rounded-lg bg-brand-700 px-4 text-sm font-bold text-white disabled:opacity-50">Submit for approval</button>:null}
     {active.status==="submitted"&&canApprove?<div className="flex flex-wrap gap-2"><input aria-label="Rejection reason" value={decisionReason} onChange={e=>setDecisionReason(e.target.value)} className={field+" max-w-xs"} placeholder="Reason if rejecting or accepting differences"/><button type="button" onClick={()=>decide(false)} disabled={pending||decisionReason.trim().length<3} className="min-h-10 rounded-lg border border-rose-300 px-3 text-sm font-bold text-rose-700">Reject</button><button type="button" onClick={()=>decide(true)} disabled={pending} className="min-h-10 rounded-lg bg-emerald-700 px-3 text-sm font-bold text-white">Approve</button></div>:null}
     {active.status==="rejected"?<p className="text-sm text-rose-700">Rejected: {active.rejection_reason}</p>:null}
     {active.status==="approved"?<p className="text-sm font-semibold text-emerald-700">Approved by {active.decided_by?.slice(0,8)}</p>:null}
    </div>
   </>}
  </section>
  <section className="rounded-2xl border border-surface-border bg-white p-4 shadow-sm sm:p-6">
   <div><h2 className="font-bold text-navy-950">Purchase order · GRN · invoice reconciliation</h2><p className="mt-1 text-sm text-slate-500">Compare approved order values with received goods and the value of receipts matched to supplier invoices.</p></div>
   <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[760px] text-left text-xs"><thead className="bg-surface-muted text-slate-500"><tr><th className="p-3">Purchase order / supplier</th><th className="p-3">Status</th><th className="p-3 text-right">Ordered</th><th className="p-3 text-right">Received</th><th className="p-3 text-right">Invoiced GRNs</th><th className="p-3 text-right">Awaiting invoice</th></tr></thead><tbody className="divide-y divide-surface-border">{threeWay.map((row:any)=><tr key={row.id}><td className="p-3"><strong>{row.order_number}</strong><span className="block text-slate-500">{row.supplier_name}</span><span className="block text-slate-500">{row.receipt_count} GRNs</span></td><td className="p-3">{row.status.replace("_"," ")}</td><td className="p-3 text-right tabular-nums">{money(row.ordered_value,row.currency_code)}</td><td className="p-3 text-right tabular-nums">{money(row.received_value,row.currency_code)}</td><td className="p-3 text-right tabular-nums">{money(row.invoiced_value,row.currency_code)}</td><td className="p-3 text-right tabular-nums">{money(row.uninvoiced_value,row.currency_code)}</td></tr>)}{threeWay.length===0?<tr><td colSpan={6} className="p-5 text-center text-slate-500">No supplier purchase orders found.</td></tr>:null}</tbody></table></div>
  </section>
 </div>;
}
function Metric({label,value,tone="normal"}:{label:string;value:string;tone?:"normal"|"good"|"warn"}){return <div className="rounded-xl border border-surface-border p-3"><p className="text-[10px] font-semibold uppercase text-slate-500">{label}</p><p className={"mt-1 break-words text-lg font-bold tabular-nums "+(tone==="good"?"text-emerald-700":tone==="warn"?"text-amber-700":"text-navy-950")}>{value}</p></div>}
