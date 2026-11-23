"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requirePermission, AuthorizationError } from "@/lib/auth/permissions";

const adjustSchema = z.object({
  inventoryId: z.string().uuid(),
  movementType: z.enum(["opening", "adjustment", "damage", "lost", "correction", "return"]),
  quantityDelta: z.coerce.number().int().safe().min(-2147483647).max(2147483647).refine((v) => v !== 0, "Quantity change cannot be zero"),
  note: z.string().trim().min(3, "Add a short reason for the stock movement.").max(500),
}).superRefine((value, ctx) => {
  if (["opening", "return"].includes(value.movementType) && value.quantityDelta < 0) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Opening stock and returns must increase stock.", path: ["quantityDelta"] });
  }
  if (["damage", "lost"].includes(value.movementType) && value.quantityDelta > 0) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Damage and lost stock must reduce stock.", path: ["quantityDelta"] });
  }
});

export async function adjustInventoryAction(input: unknown) {
  try {
    await requirePermission("inventory.adjust");
  } catch (e) {
    if (e instanceof AuthorizationError) {
      return { success: false as const, error: "You don't have permission to adjust inventory." };
    }
    throw e;
  }

  const parsed = adjustSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false as const, error: parsed.error.issues[0]?.message ?? "Invalid adjustment." };
  }
  const d = parsed.data;

  const supabase = createClient();
  // apply_inventory_movement() (0015) does its own permission check,
  // the atomic quantity_on_hand update, and the ledger insert all inside
  // one security-definer function call — this Server Action's own
  // requirePermission() above is a friendlier early error, not a
  // replacement for the function's own check.
  const { error } = await supabase.rpc("apply_inventory_movement" as any, {
    p_inventory_id: d.inventoryId,
    p_movement_type: d.movementType,
    p_quantity_delta: d.quantityDelta,
    p_reference_type: "manual_admin_adjustment",
    p_reference_id: null,
    p_note: d.note,
  } as any);

  if (error) {
    // The function's own CHECK-constraint-driven negative-stock rejection
    // surfaces here as a Postgres error — safe to show directly, it's not
    // an internal detail, it's the actual business reason the adjustment
    // was rejected.
    return { success: false as const, error: error.message.includes("check constraint") ? "This would make stock negative." : "Could not apply adjustment." };
  }

  revalidatePath("/admin/inventory");
  revalidatePath(`/admin/inventory/${d.inventoryId}`);
  return { success: true as const };
}

export async function recordInventoryReconciliationAction(input: unknown) {
  try {
    await requirePermission("inventory.adjust");
  } catch (e) {
    if (e instanceof AuthorizationError) {
      return { success: false as const, error: "You don't have permission to reconcile inventory." };
    }
    throw e;
  }

  const schema = z.object({
    inventoryId: z.string().uuid(),
    note: z.string().trim().min(10, "Explain how the physical stock count was verified.").max(500),
  });
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return { success: false as const, error: parsed.error.issues[0]?.message ?? "Invalid reconciliation details." };
  }

  const supabase = createClient();
  const { data, error } = await supabase.rpc("record_inventory_reconciliation" as any, {
    p_inventory_id: parsed.data.inventoryId,
    p_note: parsed.data.note,
  } as any);

  if (error) {
    const message = error.message ?? "";
    if (message.includes("already reconciled")) {
      return { success: false as const, error: "This inventory record is already reconciled. Refresh the page." };
    }
    if (message.includes("not found")) {
      return { success: false as const, error: "The inventory record no longer exists. Refresh the page." };
    }
    if (message.includes("permission")) {
      return { success: false as const, error: "You don't have permission to reconcile inventory." };
    }
    return { success: false as const, error: "Could not record the reconciliation. Verify the physical count and try again." };
  }

  revalidatePath("/admin/inventory");
  revalidatePath(`/admin/inventory/${parsed.data.inventoryId}`);
  return { success: true as const, difference: Number(data) };
}
