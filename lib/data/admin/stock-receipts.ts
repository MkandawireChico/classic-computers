import "server-only";
import { createClient } from "@/lib/supabase/server";

export async function getStockReceivingData() {
  const supabase = createClient();
  const [inventoryResult, suppliersResult, receiptsResult] = await Promise.all([
    (supabase.from("inventory" as any) as any).select("id,quantity_on_hand,quantity_reserved,products(name,sku),product_variants(name,sku)").order("updated_at", { ascending: false }).limit(500),
    (supabase.from("suppliers" as any) as any).select("id,name").eq("is_active", true).order("name"),
    (supabase.from("stock_receipts" as any) as any).select("id,receipt_number,supplier_name_snapshot,supplier_invoice_reference,currency_code,total_cost,received_at,stock_receipt_items(id,product_name_snapshot,sku_snapshot,variant_name_snapshot,quantity_received,unit_cost,line_total)").order("received_at", { ascending: false }).limit(25),
  ]);
  if (inventoryResult.error || suppliersResult.error || receiptsResult.error) {
    console.error("getStockReceivingData failed:", inventoryResult.error?.message ?? suppliersResult.error?.message ?? receiptsResult.error?.message);
    throw new Error("Could not load stock receiving records. Refresh the page and try again.");
  }
  const inventory = (inventoryResult.data ?? []).map((row: any) => ({
    id: row.id,
    label: [row.products?.name ?? "Unknown product", row.product_variants?.name, row.product_variants?.sku ?? row.products?.sku].filter(Boolean).join(" · "),
    sku: row.product_variants?.sku ?? row.products?.sku ?? "",
    onHand: Number(row.quantity_on_hand),
    reserved: Number(row.quantity_reserved),
  }));
  return {
    inventory,
    suppliers: (suppliersResult.data ?? []) as { id: string; name: string }[],
    receipts: (receiptsResult.data ?? []).map((row: any) => ({
      id: row.id,
      receiptNumber: row.receipt_number,
      supplierName: row.supplier_name_snapshot,
      supplierInvoiceReference: row.supplier_invoice_reference,
      currencyCode: row.currency_code,
      totalCost: Number(row.total_cost),
      receivedAt: row.received_at,
      lines: (row.stock_receipt_items ?? []).map((line: any) => ({
        id: line.id,
        productName: line.product_name_snapshot,
        sku: line.sku_snapshot,
        variantName: line.variant_name_snapshot,
        quantity: Number(line.quantity_received),
        unitCost: Number(line.unit_cost),
        lineTotal: Number(line.line_total),
      })),
    })),
  };
}

export async function getStockReceiptDetail(receiptId: string) {
  const supabase = createClient();
  const { data: receipt, error } = await (supabase.from("stock_receipts" as any) as any)
    .select("id,receipt_number,supplier_id,supplier_name_snapshot,supplier_invoice_reference,currency_code,total_cost,received_at,received_by,notes,purchase_order_receipts(purchase_order_id,purchase_orders(order_number))")
    .eq("id", receiptId)
    .maybeSingle();
  if (error) {
    console.error("getStockReceiptDetail failed:", error.message);
    throw new Error("Could not load this goods-received note. Refresh the page and try again.");
  }
  if (!receipt) return null;

  const [itemsResult, movementsResult, profileResult, supplierResult] = await Promise.all([
    (supabase.from("stock_receipt_items" as any) as any)
      .select("id,inventory_id,product_name_snapshot,sku_snapshot,variant_name_snapshot,quantity_received,unit_cost,line_total,created_at")
      .eq("receipt_id", receiptId)
      .order("created_at", { ascending: true }),
    (supabase.from("inventory_movements" as any) as any)
      .select("id,inventory_id,quantity_delta,created_at,note")
      .eq("reference_type", "stock_receipt")
      .eq("reference_id", receiptId)
      .order("created_at", { ascending: true }),
    (supabase.from("profiles" as any) as any)
      .select("id,full_name")
      .eq("id", receipt.received_by)
      .maybeSingle(),
    (supabase.from("suppliers" as any) as any)
      .select("id,name,contact_name,email,phone,tax_reference,address")
      .eq("id", receipt.supplier_id)
      .maybeSingle(),
  ]);
  const failure = itemsResult.error ?? movementsResult.error ?? profileResult.error ?? supplierResult.error;
  if (failure) {
    console.error("getStockReceiptDetail related query failed:", failure.message);
    throw new Error("Could not load the complete receipt audit trail. Refresh the page and try again.");
  }

  const movementByInventory = new Map((movementsResult.data ?? []).map((movement: any) => [movement.inventory_id, movement]));
  return {
    id: receipt.id as string,
    receiptNumber: receipt.receipt_number as string,
    supplierId: receipt.supplier_id as string,
    supplierName: receipt.supplier_name_snapshot as string,
    supplierInvoiceReference: receipt.supplier_invoice_reference as string | null,
    currencyCode: receipt.currency_code as string,
    totalCost: Number(receipt.total_cost),
    receivedAt: receipt.received_at as string,
    receivedBy: receipt.received_by as string,
    receiverName: profileResult.data?.full_name ?? "Staff member",
    notes: receipt.notes as string | null,
    purchaseOrder: receipt.purchase_order_receipts?.[0]?.purchase_orders
      ? {
          id: receipt.purchase_order_receipts[0].purchase_order_id,
          number: receipt.purchase_order_receipts[0].purchase_orders.order_number,
        }
      : null,
    supplier: supplierResult.data ?? null,
    lines: (itemsResult.data ?? []).map((line: any) => {
      const movement: any = movementByInventory.get(line.inventory_id);
      return {
        id: line.id,
        inventoryId: line.inventory_id,
        productName: line.product_name_snapshot,
        sku: line.sku_snapshot,
        variantName: line.variant_name_snapshot,
        quantity: Number(line.quantity_received),
        unitCost: Number(line.unit_cost),
        lineTotal: Number(line.line_total),
        movementId: movement?.id ?? null,
        movementQuantity: movement ? Number(movement.quantity_delta) : null,
        movementAt: movement?.created_at ?? null,
        movementNote: movement?.note ?? null,
      };
    }),
    movementCount: (movementsResult.data ?? []).length,
  };
}
