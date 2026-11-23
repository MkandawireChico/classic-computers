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
