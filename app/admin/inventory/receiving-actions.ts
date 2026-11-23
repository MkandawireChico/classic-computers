"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requirePermission, AuthorizationError } from "@/lib/auth/permissions";

const receiptSchema = z.object({
  supplierId: z.string().uuid(),
  supplierInvoiceReference: z.string().trim().max(120).optional().default(""),
  currencyCode: z.string().regex(/^[A-Z]{3}$/, "Enter a three-letter currency code."),
  notes: z.string().trim().max(1000).optional().default(""),
  lines: z.array(z.object({
    inventoryId: z.string().uuid(),
    quantity: z.number().int().positive().max(2147483647),
    unitCost: z.number().finite().min(0).max(999999999999.99),
  })).min(1).max(100),
}).superRefine((value, ctx) => {
  const ids = value.lines.map((line) => line.inventoryId);
  if (new Set(ids).size !== ids.length) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Each inventory item must appear only once.", path: ["lines"] });
  }
});

export async function receiveSupplierStockAction(input: unknown) {
  try {
    await requirePermission("inventory.write");
    const parsed = receiptSchema.safeParse(input);
    if (!parsed.success) {
      return { success: false as const, error: parsed.error.issues[0]?.message ?? "Check the receipt details." };
    }
    const value = parsed.data;
    const supabase = createClient();
    const { data, error } = await supabase.rpc("receive_supplier_stock" as any, {
      p_supplier_id: value.supplierId,
      p_lines: value.lines.map((line) => ({
        inventory_id: line.inventoryId,
        quantity: line.quantity,
        unit_cost: line.unitCost,
      })),
      p_supplier_invoice_reference: value.supplierInvoiceReference || null,
      p_currency_code: value.currencyCode,
      p_notes: value.notes || null,
    } as any);
    if (error) {
      console.error("receiveSupplierStockAction RPC failed:", error.message);
      const message = error.message ?? "";
      if (message.includes("Active supplier not found")) return { success: false as const, error: "The selected supplier is inactive or no longer exists." };
      if (message.includes("Inventory item")) return { success: false as const, error: "An inventory item is no longer available. Refresh and try again." };
      if (message.includes("permission")) return { success: false as const, error: "You do not have permission to receive stock." };
      return { success: false as const, error: "The stock receipt was not recorded. Check the details and try again." };
    }
    revalidatePath("/admin/inventory");
    revalidatePath("/admin/inventory/receiving");
    revalidatePath("/admin/inventory/receipts");
    return { success: true as const, receiptId: data as string };
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { success: false as const, error: "You do not have permission to receive stock." };
    }
    console.error("receiveSupplierStockAction failed:", error);
    return { success: false as const, error: "The stock receipt could not be completed." };
  }
}
