import "server-only";
import {createClient} from "@/lib/supabase/server";
import {requirePermission} from "@/lib/auth/permissions";

export type SupplierDocumentRecordType="supplier"|"purchase_order"|"stock_receipt"|"supplier_invoice"|"supplier_reconciliation"|"supplier_invoice_adjustment"|"supplier_invoice_payment"|"supplier_contract";
export type SupplierDocumentItem={id:string;supplier_id:string;supplier_name:string;record_type:SupplierDocumentRecordType;record_id:string;document_type:string;document_reference:string|null;original_file_name:string;mime_type:string;file_size_bytes:number;description:string|null;uploaded_by:string;created_at:string};
export async function getSupplierDocumentsWorkspace(){
 await requirePermission("suppliers.documents.read");
 const db=createClient();
 const [suppliers,documents,invoices,receipts,orders,reconciliations,adjustments,payments,contracts]=await Promise.all([
  (db.from("suppliers" as any) as any).select("id,name,is_active").order("name"),
  (db.from("supplier_documents" as any) as any).select("id,supplier_id,record_type,record_id,document_type,document_reference,original_file_name,mime_type,file_size_bytes,description,uploaded_by,created_at").order("created_at",{ascending:false}).order("id",{ascending:false}).limit(500),
  (db.from("supplier_invoices" as any) as any).select("id,supplier_id,invoice_number,supplier_invoice_reference,currency_code").order("created_at",{ascending:false}).limit(500),
  (db.from("stock_receipts" as any) as any).select("id,supplier_id,receipt_number,currency_code").order("received_at",{ascending:false}).limit(500),
  (db.from("purchase_orders" as any) as any).select("id,supplier_id,order_number,currency_code").order("created_at",{ascending:false}).limit(500),
  (db.from("supplier_reconciliations" as any) as any).select("id,supplier_id,reconciliation_number,currency_code,statement_date").order("created_at",{ascending:false}).limit(500),
  (db.from("supplier_invoice_adjustments" as any) as any).select("id,supplier_invoice_id,adjustment_type,adjustment_reference").order("recorded_at",{ascending:false}).limit(500),
  (db.from("supplier_invoice_payments" as any) as any).select("id,supplier_invoice_id,transaction_type,provider_reference").order("recorded_at",{ascending:false}).limit(500),
  (db.from("supplier_contracts" as any) as any).select("id,supplier_id,contract_number,title").order("created_at",{ascending:false}).limit(500)
 ]);
 for(const [label,result] of [["suppliers",suppliers],["documents",documents],["invoices",invoices],["goods received notes",receipts],["purchase orders",orders],["reconciliations",reconciliations],["adjustments",adjustments],["payments",payments],["contracts",contracts]] as const){
  if(result.error){console.error("getSupplierDocumentsWorkspace "+label+":",result.error.message);throw new Error("Could not load supplier document "+label+".");}
 }
 const supplierNames=new Map((suppliers.data??[]).map((s:any)=>[s.id,s.name]));
 const invoiceMap = new Map<string, { supplier_id: string }>(\n  (invoices.data ?? []).map((invoice: { id: string; supplier_id: string }) => [invoice.id, { supplier_id: invoice.supplier_id }] as const)\n );
 const recordOptions=[
  ...(suppliers.data??[]).map((s:any)=>({id:s.id,supplier_id:s.id,record_type:"supplier",label:"Supplier · "+s.name})),
  ...(orders.data??[]).map((r:any)=>({id:r.id,supplier_id:r.supplier_id,record_type:"purchase_order",label:"Purchase order · "+r.order_number})),
  ...(receipts.data??[]).map((r:any)=>({id:r.id,supplier_id:r.supplier_id,record_type:"stock_receipt",label:"Goods received · "+r.receipt_number})),
  ...(invoices.data??[]).map((r:any)=>({id:r.id,supplier_id:r.supplier_id,record_type:"supplier_invoice",label:"Supplier invoice · "+r.invoice_number+" / "+r.supplier_invoice_reference})),
  ...(reconciliations.data??[]).map((r:any)=>({id:r.id,supplier_id:r.supplier_id,record_type:"supplier_reconciliation",label:"Reconciliation · "+r.reconciliation_number+" · "+r.statement_date})),
  ...(adjustments.data??[]).map((r:any)=>({id:r.id,supplier_id:invoiceMap.get(r.supplier_invoice_id)?.supplier_id,record_type:"supplier_invoice_adjustment",label:(r.adjustment_type==="credit_note"?"Credit note · ":"Debit note · ")+r.adjustment_reference})).filter((r:any)=>r.supplier_id),
  ...(payments.data??[]).map((r:any)=>({id:r.id,supplier_id:invoiceMap.get(r.supplier_invoice_id)?.supplier_id,record_type:"supplier_invoice_payment",label:(r.transaction_type==="reversal"?"Payment reversal · ":"Payment · ")+r.provider_reference})).filter((r:any)=>r.supplier_id),
  ...(contracts.data??[]).map((r:any)=>({id:r.id,supplier_id:r.supplier_id,record_type:"supplier_contract",label:"Contract · "+r.contract_number+" · "+r.title})),
 ];
 return {
  suppliers:suppliers.data??[],
  documents:(documents.data??[]).map((d:any)=>({...d,supplier_name:supplierNames.get(d.supplier_id)??"Supplier"})) as SupplierDocumentItem[],
  recordOptions
 };
}
