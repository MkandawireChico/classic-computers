import "server-only";
import { createClient } from "@/lib/supabase/server";

export async function getPurchaseOrderWorkspace() {
  const supabase = createClient();
  const [ordersResult, suppliersResult, inventoryResult] = await Promise.all([
    (supabase.from("purchase_orders" as any) as any).select("id,order_number,supplier_name_snapshot,status,currency_code,expected_delivery_date,created_at,purchase_order_items(quantity_ordered,quantity_received,unit_cost,line_total)").order("created_at",{ascending:false}).limit(100),
    (supabase.from("suppliers" as any) as any).select("id,name").eq("is_active",true).order("name"),
    (supabase.from("inventory" as any) as any).select("id,quantity_on_hand,products(name,sku),product_variants(name,sku)").order("updated_at",{ascending:false}).limit(500),
  ]);
  const failure=ordersResult.error??suppliersResult.error??inventoryResult.error;
  if(failure){console.error("getPurchaseOrderWorkspace failed:",failure.message);throw new Error("Could not load procurement records. Refresh and try again.");}
  return {
    orders:(ordersResult.data??[]).map((o:any)=>({
      id:o.id,number:o.order_number,supplier:o.supplier_name_snapshot,status:o.status,currency:o.currency_code,
      expectedDate:o.expected_delivery_date,createdAt:o.created_at,
      lineCount:(o.purchase_order_items??[]).length,
      ordered:(o.purchase_order_items??[]).reduce((n:number,l:any)=>n+Number(l.quantity_ordered),0),
      received:(o.purchase_order_items??[]).reduce((n:number,l:any)=>n+Number(l.quantity_received),0),
      total:(o.purchase_order_items??[]).reduce((n:number,l:any)=>n+Number(l.line_total),0),
    })),
    suppliers:suppliersResult.data??[],
    inventory:(inventoryResult.data??[]).map((i:any)=>({id:i.id,label:[i.products?.name,i.product_variants?.name].filter(Boolean).join(" · "),sku:i.product_variants?.sku??i.products?.sku??""})),
  };
}

export async function getPurchaseOrderDetail(id:string) {
  const supabase=createClient();
  const {data,error}=await (supabase.from("purchase_orders" as any) as any)
    .select("id,order_number,supplier_id,supplier_name_snapshot,status,currency_code,expected_delivery_date,notes,created_at,created_by,submitted_at,submitted_by,approved_at,approved_by,purchase_order_items(id,inventory_id,product_name_snapshot,sku_snapshot,variant_name_snapshot,quantity_ordered,quantity_received,unit_cost,line_total),purchase_order_receipts(id,stock_receipt_id,linked_at,stock_receipts(receipt_number,total_cost,received_at,supplier_invoice_reference))")
    .eq("id",id).maybeSingle();
  if(error){console.error("getPurchaseOrderDetail failed:",error.message);throw new Error("Could not load purchase order details.");}
  if(!data)return null;
  return {
    id:data.id,number:data.order_number,supplierId:data.supplier_id,supplier:data.supplier_name_snapshot,status:data.status,
    currency:data.currency_code,expectedDate:data.expected_delivery_date,notes:data.notes,createdAt:data.created_at,
    submittedAt:data.submitted_at,approvedAt:data.approved_at,
    lines:(data.purchase_order_items??[]).map((l:any)=>({id:l.id,inventoryId:l.inventory_id,product:l.product_name_snapshot,sku:l.sku_snapshot,variant:l.variant_name_snapshot,ordered:Number(l.quantity_ordered),received:Number(l.quantity_received),unitCost:Number(l.unit_cost),total:Number(l.line_total)})),
    receipts:(data.purchase_order_receipts??[]).map((r:any)=>({id:r.id,receiptId:r.stock_receipt_id,number:r.stock_receipts?.receipt_number??"Goods received",receivedAt:r.stock_receipts?.received_at??r.linked_at,total:Number(r.stock_receipts?.total_cost??0),invoiceRef:r.stock_receipts?.supplier_invoice_reference??null})),
  };
}
