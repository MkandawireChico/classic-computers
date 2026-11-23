import "server-only";
import {createClient} from "@/lib/supabase/server";

export type ReconciliationCandidate={
 id:string;supplier_id:string;currency_code:string;record_type:"supplier_invoice"|"supplier_payment"|"supplier_adjustment"|"stock_receipt"|"purchase_order";
 label:string;amount:number;direction:"charge"|"credit";transaction_date:string;
};
async function readAll(build:(from:number,to:number)=>any,label:string){
 const rows:any[]=[];
 for(let offset=0;;offset+=500){
  const {data,error}=await build(offset,offset+499);
  if(error){console.error("Supplier reconciliation "+label+" query failed:",error.message);throw new Error("Could not load supplier reconciliation "+label+".");}
  rows.push(...(data??[]));
  if(!data||data.length<500)break;
 }
 return rows;
}
export async function getSupplierReconciliationWorkspace(){
 const db=createClient();
 const [suppliers,reconciliations,invoices,receipts,orders]=await Promise.all([
  readAll((from,to)=>(db.from("suppliers" as any) as any).select("id,name,is_active").order("name").order("id").range(from,to),"suppliers"),
  readAll((from,to)=>(db.from("supplier_reconciliations" as any) as any).select("*").order("statement_date",{ascending:false}).order("created_at",{ascending:false}).order("id").range(from,to),"reconciliations"),
  readAll((from,to)=>(db.from("supplier_invoice_balances" as any) as any).select("*").order("invoice_date",{ascending:false}).order("id",{ascending:false}).range(from,to),"supplier invoices"),
  readAll((from,to)=>(db.from("stock_receipts" as any) as any).select("id,receipt_number,supplier_id,currency_code,total_cost,received_at").order("received_at",{ascending:false}).order("id",{ascending:false}).range(from,to),"goods-received notes"),
  readAll((from,to)=>(db.from("purchase_orders" as any) as any).select("id,order_number,supplier_id,supplier_name_snapshot,currency_code,status,created_at,expected_delivery_date,purchase_order_items(line_total,quantity_ordered,quantity_received,unit_cost),purchase_order_receipts(stock_receipt_id)").order("created_at",{ascending:false}).order("id",{ascending:false}).range(from,to),"purchase orders")
 ]);
 const reconciliationIds=reconciliations.map((r:any)=>r.id);
 const invoiceIds=invoices.map((i:any)=>i.id);
 const [lines,events,payments,adjustments,matches]=await Promise.all([
  readAll((from,to)=>(db.from("supplier_reconciliation_lines" as any) as any).select("*").order("transaction_date",{ascending:false}).order("id",{ascending:false}).range(from,to),"statement lines"),
  readAll((from,to)=>(db.from("supplier_reconciliation_events" as any) as any).select("*").order("created_at",{ascending:true}).order("id",{ascending:true}).range(from,to),"reconciliation events"),
  readAll((from,to)=>(db.from("supplier_invoice_payments" as any) as any).select("id,supplier_invoice_id,transaction_type,amount,currency_code,recorded_at,provider_reference").order("recorded_at",{ascending:false}).order("id",{ascending:false}).range(from,to),"supplier payments"),
  readAll((from,to)=>(db.from("supplier_invoice_adjustments" as any) as any).select("id,supplier_invoice_id,adjustment_type,amount,currency_code,recorded_at,adjustment_reference").order("recorded_at",{ascending:false}).order("id",{ascending:false}).range(from,to),"supplier adjustments"),
  readAll((from,to)=>(db.from("supplier_invoice_receipts" as any) as any).select("supplier_invoice_id,stock_receipt_id").order("supplier_invoice_id").order("stock_receipt_id").range(from,to),"invoice receipt matches")
 ]);
 const supplierName=new Map(suppliers.map((s:any)=>[s.id,s.name]));
 const linesById=new Map<string,any[]>();for(const line of lines){const list=linesById.get(line.reconciliation_id)??[];list.push(line);linesById.set(line.reconciliation_id,list);}
 const eventsById=new Map<string,any[]>();for(const event of events){const list=eventsById.get(event.reconciliation_id)??[];list.push(event);eventsById.set(event.reconciliation_id,list);}
 const invoiceSupplier=new Map(invoices.map((i:any)=>[i.id,i.supplier_id]));
 const candidates:ReconciliationCandidate[]=[];
 for(const i of invoices)candidates.push({id:i.id,supplier_id:i.supplier_id,currency_code:i.currency_code,record_type:"supplier_invoice",label:"Invoice "+i.supplier_invoice_reference+" ("+i.invoice_number+")",amount:Number(i.total_amount),direction:"charge",transaction_date:i.invoice_date});
 for(const p of payments){const supplierId=invoiceSupplier.get(p.supplier_invoice_id);if(!supplierId)continue;candidates.push({id:p.id,supplier_id:supplierId as string,currency_code:p.currency_code,record_type:"supplier_payment",label:(p.transaction_type==="reversal"?"Payment reversal ":"Payment ")+p.provider_reference,amount:Number(p.amount),direction:p.transaction_type==="reversal"?"charge":"credit",transaction_date:p.recorded_at.slice(0,10)});}
 for(const a of adjustments){const supplierId=invoiceSupplier.get(a.supplier_invoice_id);if(!supplierId)continue;candidates.push({id:a.id,supplier_id:supplierId as string,currency_code:a.currency_code,record_type:"supplier_adjustment",label:(a.adjustment_type==="credit_note"?"Credit note ":"Debit note ")+a.adjustment_reference,amount:Number(a.amount),direction:a.adjustment_type==="credit_note"?"credit":"charge",transaction_date:a.recorded_at.slice(0,10)});}
 for(const r of receipts)candidates.push({id:r.id,supplier_id:r.supplier_id,currency_code:r.currency_code,record_type:"stock_receipt",label:"GRN "+r.receipt_number,amount:Number(r.total_cost),direction:"charge",transaction_date:r.received_at.slice(0,10)});
 for(const po of orders){const amount=(po.purchase_order_items??[]).reduce((sum:number,line:any)=>sum+Number(line.line_total),0);candidates.push({id:po.id,supplier_id:po.supplier_id,currency_code:po.currency_code,record_type:"purchase_order",label:"PO "+po.order_number,amount,direction:"charge",transaction_date:po.created_at.slice(0,10)});}
 const receiptById=new Map(receipts.map((r:any)=>[r.id,r]));
 const matchedReceiptIds=new Set(matches.map((m:any)=>m.stock_receipt_id));
 const threeWay=orders.map((po:any)=>{
  const poReceipts=(po.purchase_order_receipts??[]).map((x:any)=>receiptById.get(x.stock_receipt_id)).filter(Boolean);
  const orderedValue=(po.purchase_order_items??[]).reduce((sum:number,line:any)=>sum+Number(line.line_total),0);
  const receivedValue=poReceipts.reduce((sum:number,r:any)=>sum+Number(r.total_cost),0);
  const invoicedValue=poReceipts.filter((r:any)=>matchedReceiptIds.has(r.id)).reduce((sum:number,r:any)=>sum+Number(r.total_cost),0);
  return {id:po.id,order_number:po.order_number,supplier_name:po.supplier_name_snapshot,supplier_id:po.supplier_id,currency_code:po.currency_code,status:po.status,ordered_value:orderedValue,received_value:receivedValue,invoiced_value:invoicedValue,uninvoiced_value:receivedValue-invoicedValue,receipt_count:poReceipts.length,unmatched_receipt_count:poReceipts.filter((r:any)=>!matchedReceiptIds.has(r.id)).length};
 });
 return {
  suppliers,
  reconciliations:reconciliations.map((r:any)=>({...r,supplier_name:supplierName.get(r.supplier_id)??r.supplier_name_snapshot,lines:linesById.get(r.id)??[],events:eventsById.get(r.id)??[]})),
  candidates,threeWay,
 };
}
