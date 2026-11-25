import "server-only";
import {createClient} from "@/lib/supabase/server";

type Row=Record<string,any>;
async function readAll(query:(from:number,to:number)=>PromiseLike<{data:Row[]|null;error:{message:string}|null}>,label:string){
 const rows:Row[]=[];const size=500;
 for(let from=0;;from+=size){const {data,error}=await query(from,from+size-1);if(error){console.error("Procurement analytics "+label+":",error.message);throw new Error("Could not load procurement analytics "+label+".");}rows.push(...(data??[]));if(!data||data.length<size)break;}
 return rows;
}
function localDate(value:string|Date){return new Intl.DateTimeFormat("en-CA",{timeZone:"Africa/Blantyre",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(value));}
function monthKey(value:string){return localDate(value).slice(0,7);}
function monthWindow(now:Date){const today=localDate(now);const parts=today.split("-").map(Number);const year=parts[0] ?? now.getFullYear();const month=parts[1] ?? now.getMonth()+1;const start=new Date(Date.UTC(year,month-1-11,1));return Array.from({length:12},(_,i)=>{const d=new Date(Date.UTC(start.getUTCFullYear(),start.getUTCMonth()+i,1));return d.toISOString().slice(0,7);});}
function add(map:Map<string,number>,key:string,value:number){map.set(key,(map.get(key)??0)+value);}
export async function getProcurementAnalytics(permissions:Set<string>){
 const db=createClient();const now=new Date();const today=localDate(now);const months=monthWindow(now);const monthSet=new Set(months);
 const canOrders=permissions.has("procurement.orders.read")||permissions.has("suppliers.finance.read");
 const canFinance=permissions.has("suppliers.finance.read");
 const canContracts=permissions.has("suppliers.contracts.read");
 const canCompliance=permissions.has("suppliers.compliance.read");
 const [orders,invoices,payments,adjustments,contracts,compliance,profiles,reconciliations]=await Promise.all([
  canOrders?readAll((from,to)=>(db.from("purchase_orders" as any) as any).select("id,order_number,supplier_id,supplier_name_snapshot,status,currency_code,created_at,approved_at,expected_delivery_date,purchase_order_items(line_total,quantity_ordered,quantity_received,unit_cost)").order("created_at",{ascending:false}).order("id",{ascending:false}).range(from,to),"purchase orders"):Promise.resolve([]),
  canFinance?readAll((from,to)=>(db.from("supplier_invoice_balances" as any) as any).select("id,invoice_number,supplier_id,supplier_name_snapshot,currency_code,invoice_date,due_date,total_amount,amount_paid,balance_due,payment_status,credit_total,debit_total,adjusted_total").order("invoice_date",{ascending:false}).order("id",{ascending:false}).range(from,to),"supplier invoices"):Promise.resolve([]),
  canFinance?readAll((from,to)=>(db.from("supplier_invoice_payments" as any) as any).select("id,supplier_invoice_id,transaction_type,amount,currency_code,provider_checked,recorded_at").order("recorded_at",{ascending:false}).order("id",{ascending:false}).range(from,to),"verified payments"):Promise.resolve([]),
  canFinance?readAll((from,to)=>(db.from("supplier_invoice_adjustments" as any) as any).select("id,supplier_invoice_id,adjustment_type,amount,currency_code,recorded_at").order("recorded_at",{ascending:false}).order("id",{ascending:false}).range(from,to),"credit and debit notes"):Promise.resolve([]),
  canContracts?readAll((from,to)=>(db.from("supplier_contract_register" as any) as any).select("id,supplier_id,status,effective_status,effective_date,expiry_date,renewal_notice_days,currency_code,contract_value").order("expiry_date").order("id").range(from,to),"supplier contracts"):Promise.resolve([]),
  canCompliance?readAll((from,to)=>(db.from("supplier_compliance_register" as any) as any).select("id,supplier_id,requirement_code,requirement_name,is_required,status,effective_status,expires_at").order("supplier_id").order("id").range(from,to),"supplier compliance"):Promise.resolve([]),
  canCompliance?readAll((from,to)=>(db.from("supplier_compliance_profiles" as any) as any).select("supplier_id,status").order("supplier_id").range(from,to),"supplier approval profiles"):Promise.resolve([]),
  canFinance?readAll((from,to)=>(db.from("supplier_reconciliations" as any) as any).select("id,supplier_id,currency_code,status,statement_date,balance_variance,created_at").order("created_at",{ascending:false}).order("id",{ascending:false}).range(from,to),"supplier reconciliations"):Promise.resolve([])
 ]);
 const commitments=new Map<string,number>(),invoiceTotals=new Map<string,number>(),cashPayments=new Map<string,number>(),overdueByCurrency=new Map<string,number>(),creditByCurrency=new Map<string,number>(),debitByCurrency=new Map<string,number>(),monthlyCommitments=new Map<string,number>(),monthlyInvoices=new Map<string,number>(),monthlyPayments=new Map<string,number>();
 const invoiceById=new Map(invoices.map(i=>[i.id,i]));
 const suppliers=new Map<string,Row>();
 let orderValue=0,approvedCommitments=0,receivedValue=0,invoiceValue=0,outstanding=0,overdueValue=0,verifiedNetPayments=0,creditNotes=0,debitNotes=0;
 let overdueInvoices=0,openInvoices=0,completedOrders=0,openOrders=0,lateOrders=0;
 for(const o of orders){if(o.status==="cancelled")continue;const lines=o.purchase_order_items??[];const amount=lines.reduce((s:number,l:Row)=>s+Number(l.line_total??0),0);orderValue+=amount;
  const approved=["approved","partially_received","received"].includes(o.status);if(approved){approvedCommitments+=amount;add(commitments,o.currency_code,amount);if(o.status==="received")completedOrders++;else openOrders++;}
  receivedValue+=lines.reduce((s:number,l:Row)=>s+Number(l.unit_cost??0)*Number(l.quantity_received??0),0);
  const key=o.supplier_id+"::"+o.currency_code;const item=suppliers.get(key)??{supplier_id:o.supplier_id,supplier:o.supplier_name_snapshot,currency:o.currency_code,orders:0,committed:0,received:0,invoiced:0,outstanding:0,paid:0,overdue:0};item.orders++;item.committed+=approved?amount:0;item.received+=lines.reduce((s:number,l:Row)=>s+Number(l.unit_cost??0)*Number(l.quantity_received??0),0);suppliers.set(key,item);
  if(approved&&o.approved_at&&monthSet.has(monthKey(o.approved_at)))add(monthlyCommitments,monthKey(o.approved_at)+"::"+o.currency_code,amount);
  if(["approved","partially_received"].includes(o.status)&&o.expected_delivery_date&&o.expected_delivery_date<today)lateOrders++;
 }
 for(const i of invoices){const currency=i.currency_code;invoiceValue+=Number(i.total_amount);outstanding+=Number(i.balance_due);if(Number(i.balance_due)>0)openInvoices++;if(i.payment_status==="overdue"&&Number(i.balance_due)>0){overdueInvoices++;overdueValue+=Number(i.balance_due);}
  add(invoiceTotals,currency,Number(i.total_amount));const key=i.supplier_id+"::"+currency;const item=suppliers.get(key)??{supplier_id:i.supplier_id,supplier:i.supplier_name_snapshot,currency,orders:0,committed:0,received:0,invoiced:0,outstanding:0,paid:0,overdue:0};item.invoiced+=Number(i.total_amount);item.outstanding+=Number(i.balance_due);item.overdue+=i.payment_status==="overdue"?Number(i.balance_due):0;
  if(i.payment_status==="overdue")add(overdueByCurrency,currency,Number(i.balance_due));suppliers.set(key,item);
  if(monthSet.has(i.invoice_date.slice(0,7)))add(monthlyInvoices,i.invoice_date.slice(0,7)+"::"+currency,Number(i.total_amount));
 }
 for(const p of payments){if(!p.provider_checked)continue;const amount=Number(p.amount)*(p.transaction_type==="reversal"?-1:1);verifiedNetPayments+=amount;add(cashPayments,p.currency_code,amount);if(monthSet.has(monthKey(p.recorded_at)))add(monthlyPayments,monthKey(p.recorded_at)+"::"+p.currency_code,amount);
  const invoice=invoiceById.get(p.supplier_invoice_id);if(invoice){const key=invoice.supplier_id+"::"+p.currency_code;const item=suppliers.get(key)??{supplier_id:invoice.supplier_id,supplier:invoice.supplier_name_snapshot,currency:p.currency_code,orders:0,committed:0,received:0,invoiced:0,outstanding:0,paid:0,overdue:0};item.paid+=amount;suppliers.set(key,item);}
 }
 for(const a of adjustments){if(a.adjustment_type==="credit_note"){creditNotes+=Number(a.amount);add(creditByCurrency,a.currency_code,Number(a.amount));}else{debitNotes+=Number(a.amount);add(debitByCurrency,a.currency_code,Number(a.amount));}}
 const supplierRows=Array.from(suppliers.values()).sort((a,b)=>a.currency.localeCompare(b.currency)||b.outstanding-a.outstanding||b.committed-a.committed||a.supplier.localeCompare(b.supplier));
 const expiringContracts=contracts.filter(c=>c.effective_status==="renewal_due"||c.effective_status==="expired");
 const contractsExpired=contracts.filter(c=>c.effective_status==="expired").length;
 const complianceExpired=compliance.filter(c=>c.effective_status==="expired").length;
 const complianceRejected=compliance.filter(c=>c.status==="rejected").length;
 const complianceAwaitingEvidence=compliance.filter(c=>c.is_required&&c.status==="pending").length;
 const complianceAwaitingReview=compliance.filter(c=>c.is_required&&c.status==="submitted").length;
 const profileCounts={pending:profiles.filter(p=>p.status==="pending").length,approved:profiles.filter(p=>p.status==="approved").length,suspended:profiles.filter(p=>p.status==="suspended").length};
 const reconciliationCounts={draft:reconciliations.filter(r=>r.status==="draft").length,submitted:reconciliations.filter(r=>r.status==="submitted").length,approved:reconciliations.filter(r=>r.status==="approved").length,rejected:reconciliations.filter(r=>r.status==="rejected").length};
 const currencies=new Set<string>([...commitments.keys(),...invoiceTotals.keys(),...cashPayments.keys(),...creditByCurrency.keys(),...debitByCurrency.keys(),...contracts.map(c=>c.currency_code)]);
 const financialByCurrency=Array.from(currencies).sort().map(currency=>({currency,committed:Number(commitments.get(currency)??0),invoiced:Number(invoiceTotals.get(currency)??0),verifiedNetPayments:Number(cashPayments.get(currency)??0),outstanding:Number(invoices.filter(i=>i.currency_code===currency).reduce((s:number,i:Row)=>s+Number(i.balance_due),0)),overdue:Number(overdueByCurrency.get(currency)??0),creditNotes:Number(creditByCurrency.get(currency)??0),debitNotes:Number(debitByCurrency.get(currency)??0)}));
 const monthly=months.map(month=>({month,series:Array.from(new Set([...orders.map(o=>o.currency_code),...invoices.map(i=>i.currency_code),...payments.filter(p=>p.provider_checked).map(p=>p.currency_code)])).sort().map(currency=>({currency,committed:Number(monthlyCommitments.get(month+"::"+currency)??0),invoiced:Number(monthlyInvoices.get(month+"::"+currency)??0),verifiedPayments:Number(monthlyPayments.get(month+"::"+currency)??0)}))}));
 return {asOf:today,months,totals:{suppliers:new Set(supplierRows.map(s=>s.supplier_id)).size,purchaseOrders:orders.filter(o=>o.status!=="cancelled").length,orderValue,approvedCommitments,receivedValue,invoiceValue,outstanding,overdueValue,overdueInvoices,openInvoices,verifiedNetPayments,creditNotes,debitNotes,contracts:contracts.length,contractsExpiring:expiringContracts.length,contractsExpired,complianceRecords:compliance.length,complianceExpired,complianceRejected,complianceAwaitingEvidence,complianceAwaitingReview,reconciliations:reconciliations.length,reconciliationSubmitted:reconciliationCounts.submitted,lateOrders,openOrders,completedOrders},financialByCurrency,monthly,suppliers:supplierRows.slice(0,100),contractAlerts:expiringContracts.slice(0,50),complianceRisk:{...profileCounts,expired:complianceExpired,rejected:complianceRejected,awaitingEvidence:complianceAwaitingEvidence,awaitingReview:complianceAwaitingReview},reconciliationCounts,access:{orders:canOrders,finance:canFinance,contracts:canContracts,compliance:canCompliance}};
}
