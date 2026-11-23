import "server-only";
import {createClient} from "@/lib/supabase/server";

export type SupplierFinanceSupplier={id:string;name:string;is_active:boolean};
export type UnmatchedReceipt={id:string;receipt_number:string;supplier_id:string;supplier_name_snapshot:string;currency_code:string;total_cost:number;received_at:string;supplier_invoice_reference:string|null};
export type SupplierInvoiceRow={id:string;invoice_number:string;supplier_id:string;supplier_name_snapshot:string;supplier_invoice_reference:string;currency_code:string;invoice_date:string;due_date:string|null;total_amount:number;amount_paid:number;balance_due:number;payment_status:string;notes:string|null;payments:Array<{id:string;transaction_type:string;original_payment_id:string|null;amount:number;currency_code:string;payment_method:string;provider:string;provider_reference:string;provider_checked:boolean;recorded_at:string;notes:string|null}>;adjustments:Array<{id:string;adjustment_type:string;adjustment_reference:string;amount:number;currency_code:string;reason:string;recorded_at:string}>;credit_total:number;debit_total:number;adjusted_total:number;receipts:Array<{receipt_number:string;total_cost:number;currency_code:string;received_at:string}>};

export async function getSupplierFinanceWorkspace(){
 const supabase=createClient();
 const {data:suppliers,error:supplierError}=await (supabase.from("suppliers" as any) as any)
  .select("id,name,is_active").order("name");
 if(supplierError){console.error("Supplier finance supplier query failed:",supplierError.message);throw new Error("Could not load suppliers.");}

 const receipts:UnmatchedReceipt[]=[];
 for(let offset=0;;offset+=500){
  const {data,error}=await (supabase.from("stock_receipts" as any) as any)
   .select("id,receipt_number,supplier_id,supplier_name_snapshot,currency_code,total_cost,received_at,supplier_invoice_reference")
   .order("received_at",{ascending:false}).order("id",{ascending:false}).range(offset,offset+499);
  if(error){console.error("Supplier finance GRN query failed:",error.message);throw new Error("Could not load goods-received notes.");}
  receipts.push(...(data??[]) as UnmatchedReceipt[]);
  if(!data||data.length<500)break;
 }

 const invoiceRows:any[]=[];
 for(let offset=0;;offset+=500){
  const {data,error}=await (supabase.from("supplier_invoice_balances" as any) as any)
   .select("*").order("invoice_date",{ascending:false}).order("id",{ascending:false}).range(offset,offset+499);
  if(error){console.error("Supplier invoice balance query failed:",error.message);throw new Error("Could not load supplier invoices.");}
  invoiceRows.push(...(data??[]));
  if(!data||data.length<500)break;
 }

 const paymentRows:any[]=[];
 const matchRows:any[]=[];
 const adjustmentRows:any[]=[];
 for(let offset=0;offset<invoiceRows.length;offset+=400){
  const ids=invoiceRows.slice(offset,offset+400).map(row=>row.id);
  if(!ids.length)continue;
  const [paymentsResult,matchesResult]=await Promise.all([
   (supabase.from("supplier_invoice_payments" as any) as any)
    .select("id,supplier_invoice_id,transaction_type,original_payment_id,amount,currency_code,payment_method,provider,provider_reference,provider_checked,recorded_at,notes")
    .in("supplier_invoice_id",ids).order("recorded_at",{ascending:false}),
   (supabase.from("supplier_invoice_receipts" as any) as any)
    .select("supplier_invoice_id,stock_receipt_id,stock_receipts(receipt_number,total_cost,currency_code,received_at)")
    .in("supplier_invoice_id",ids),
  ]);
  if(paymentsResult.error){console.error("Supplier payment ledger failed:",paymentsResult.error.message);throw new Error("Could not load supplier payment records.");}
  if(matchesResult.error){console.error("Supplier invoice receipt links failed:",matchesResult.error.message);throw new Error("Could not load invoice matching records.");}
  const {data:adjustments,error:adjustmentError}=await (supabase.from("supplier_invoice_adjustments" as any) as any)
   .select("id,supplier_invoice_id,adjustment_type,adjustment_reference,amount,currency_code,reason,recorded_at")
   .in("supplier_invoice_id",ids).order("recorded_at",{ascending:false});
  if(adjustmentError){console.error("Supplier invoice adjustment ledger failed:",adjustmentError.message);throw new Error("Could not load supplier invoice adjustments.");}
  paymentRows.push(...(paymentsResult.data??[]));
  matchRows.push(...(matchesResult.data??[]));
  adjustmentRows.push(...(adjustments??[]));
 }
 const paymentsByInvoice=new Map<string,any[]>();
 for(const payment of paymentRows){
  const rows=paymentsByInvoice.get(payment.supplier_invoice_id)??[];
  rows.push(payment);paymentsByInvoice.set(payment.supplier_invoice_id,rows);
 }
 const adjustmentsByInvoice=new Map<string,any[]>();
 for(const adjustment of adjustmentRows){const rows=adjustmentsByInvoice.get(adjustment.supplier_invoice_id)??[];rows.push(adjustment);adjustmentsByInvoice.set(adjustment.supplier_invoice_id,rows);}
 const receiptsByInvoice=new Map<string,any[]>();
 const matchedReceiptIds=new Set<string>();
 for(const row of matchRows){
  matchedReceiptIds.add(row.stock_receipt_id);
  const rows=receiptsByInvoice.get(row.supplier_invoice_id)??[];
  if(row.stock_receipts)rows.push(row.stock_receipts);
  receiptsByInvoice.set(row.supplier_invoice_id,rows);
 }
 const invoices:SupplierInvoiceRow[]=invoiceRows.map(row=>({
  ...row,
  payments:paymentsByInvoice.get(row.id)??[],
  adjustments:adjustmentsByInvoice.get(row.id)??[],
  receipts:receiptsByInvoice.get(row.id)??[],
 }));
 return {
  suppliers:(suppliers??[]) as SupplierFinanceSupplier[],
  unmatchedReceipts:receipts.filter(r=>!matchedReceiptIds.has(r.id)),
  invoices,
 };
}
