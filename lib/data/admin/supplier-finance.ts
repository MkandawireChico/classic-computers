import "server-only";
import {createClient} from "@/lib/supabase/server";

export type SupplierFinanceSupplier={id:string;name:string;is_active:boolean};
export type UnmatchedReceipt={id:string;receipt_number:string;supplier_id:string;supplier_name_snapshot:string;currency_code:string;total_cost:number;received_at:string;supplier_invoice_reference:string|null};
export type SupplierInvoiceRow={id:string;invoice_number:string;supplier_id:string;supplier_name_snapshot:string;supplier_invoice_reference:string;currency_code:string;invoice_date:string;due_date:string|null;total_amount:number;amount_paid:number;balance_due:number;payment_status:string;notes:string|null;payments:Array<{id:string;amount:number;currency_code:string;payment_method:string;provider:string;provider_reference:string;provider_checked:boolean;recorded_at:string;notes:string|null}>;receipts:Array<{receipt_number:string;total_cost:number;currency_code:string;received_at:string}>};

export async function getSupplierFinanceWorkspace(){
 const supabase=createClient();
 const [suppliersResult,receiptsResult,invoicesResult]=await Promise.all([
  (supabase.from("suppliers" as any) as any).select("id,name,is_active").order("name"),
  (supabase.from("stock_receipts" as any) as any).select("id,receipt_number,supplier_id,supplier_name_snapshot,currency_code,total_cost,received_at,supplier_invoice_reference").order("received_at",{ascending:false}).limit(3000),
  (supabase.from("supplier_invoice_balances" as any) as any).select("*").order("invoice_date",{ascending:false}).limit(2000),
 ]);
 for(const [label,result] of [["suppliers",suppliersResult],["goods-received notes",receiptsResult],["supplier invoices",invoicesResult]] as const){
  if(result.error){console.error("getSupplierFinanceWorkspace "+label+" failed:",result.error.message);throw new Error("Could not load supplier financial records. Refresh and try again.");}
 }
 const invoiceRows=(invoicesResult.data??[]) as any[];
 const ids=invoiceRows.map(x=>x.id);
 let paymentRows:any[]=[];\n let matchRows:any[]=[];
 if(ids.length){
  const {data,error}=await (supabase.from("supplier_invoice_payments" as any) as any)
   .select("id,supplier_invoice_id,amount,currency_code,payment_method,provider,provider_reference,provider_checked,recorded_at,notes")
   .in("supplier_invoice_id",ids).order("recorded_at",{ascending:false});
  if(error){console.error("Supplier payment ledger failed:",error.message);throw new Error("Could not load supplier payment records.");}
  paymentRows=data??[];
 }
 const matched=new Set<string>();
 if(ids.length){
  const {data,error}=await (supabase.from("supplier_invoice_receipts" as any) as any)
   .select("stock_receipt_id").in("supplier_invoice_id",ids);
  if(error){console.error("Supplier invoice receipt links failed:",error.message);throw new Error("Could not load invoice matching records.");}
  for(const row of data??[])matched.add(row.stock_receipt_id);
 }
 const paymentsByInvoice=new Map<string,any[]>();
 for(const payment of paymentRows){
  const current=paymentsByInvoice.get(payment.supplier_invoice_id)??[];
  current.push(payment);paymentsByInvoice.set(payment.supplier_invoice_id,current);
 }
 const receiptsByInvoice=new Map<string,any[]>();\n for(const row of matchRows){const list=receiptsByInvoice.get(row.supplier_invoice_id)??[];if(row.stock_receipts)list.push(row.stock_receipts);receiptsByInvoice.set(row.supplier_invoice_id,list);}\n const invoices:SupplierInvoiceRow[]=invoiceRows.map(row=>({...row,payments:paymentsByInvoice.get(row.id)??[],receipts:receiptsByInvoice.get(row.id)??[]}));
 return {
  suppliers:(suppliersResult.data??[]) as SupplierFinanceSupplier[],
  unmatchedReceipts:((receiptsResult.data??[]) as UnmatchedReceipt[]).filter(r=>!matched.has(r.id)),
  invoices,
 };
}
