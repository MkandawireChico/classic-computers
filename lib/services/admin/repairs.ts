import "server-only";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requirePermission, AuthorizationError } from "@/lib/auth/permissions";

export type ServiceResult = { success: true } | { success: false; error: string };

const REPAIR_STATUS_TRANSITIONS: Record<string, string[]> = {
  checked_in: ["diagnosing", "cancelled"],
  diagnosing: ["quoted", "cancelled"],
  quoted: ["awaiting_approval", "cancelled"],
  awaiting_approval: ["in_progress", "cancelled"],
  in_progress: ["ready_for_pickup", "cancelled"],
  ready_for_pickup: ["completed", "cancelled"],
  completed: [],
  cancelled: [],
};

async function guard(permission: string): Promise<ServiceResult | null> {
  try {
    await requirePermission(permission);
    return null;
  } catch (e) {
    if (e instanceof AuthorizationError) return { success: false, error: "You don't have permission for this action." };
    throw e;
  }
}

async function guardInventoryMovement(): Promise<ServiceResult | null> {
  try {
    await requirePermission("inventory.write");
    return null;
  } catch (error) {
    if (!(error instanceof AuthorizationError)) throw error;
  }

  try {
    await requirePermission("inventory.adjust");
    return null;
  } catch (error) {
    if (!(error instanceof AuthorizationError)) throw error;
    return {
      success: false,
      error: "You need inventory write or inventory adjustment permission to change stock for repair parts. Ask an administrator to update your role.",
    };
  }
}

/**
 * A technician may only act on repairs assigned to them — enforced here,
 * on top of the RLS policy that already scopes their SELECT the same way
 * (0023: "assigned technician can read ticket"). Staff/admin with
 * repairs.write can act on any ticket.
 */
async function assertCanActOnTicket(ticketId: string): Promise<ServiceResult | null> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "Not signed in." };

  const { data: roleCheck, error: permissionError } = await supabase.rpc("has_permission" as any, {
    uid: user.id,
    permission_key: "repairs.write",
  } as any);
  if (permissionError) {
    console.error("assertCanActOnTicket permission lookup failed:", permissionError.message);
    return { success: false, error: "Could not verify your repair permissions. Refresh the page and try again." };
  }
  if (roleCheck) return null; // staff/admin with repairs.write can act on anything

  const { data: ticket, error: ticketError } = await (supabase.from("repair_tickets") as any)
    .select("assigned_technician_id")
    .eq("id", ticketId)
    .maybeSingle();
  if (ticketError) {
    console.error("assertCanActOnTicket ticket lookup failed:", ticketError.message);
    return { success: false, error: "Could not verify this repair assignment. Refresh the page and try again." };
  }
  if (ticket?.assigned_technician_id === user.id) return null;

  return { success: false, error: "This repair isn't assigned to you." };
}

const statusSchema = z.object({
  ticketId: z.string().uuid(),
  newStatus: z.enum(["diagnosing", "quoted", "awaiting_approval", "in_progress", "ready_for_pickup", "completed", "cancelled"]),
});

export async function updateRepairStatus(input: unknown): Promise<ServiceResult> {
  const parsed = statusSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: "Invalid status." };

  const actionGuard = await assertCanActOnTicket(parsed.data.ticketId);
  if (actionGuard) return actionGuard;

  const supabase = createClient();
  const { data: ticket, error: ticketError } = await (supabase.from("repair_tickets") as any)
    .select("status,quote_amount,quote_approved_at")
    .eq("id", parsed.data.ticketId)
    .maybeSingle();
  if (ticketError) {
    console.error("updateRepairStatus ticket lookup failed:", ticketError.message);
    return { success: false, error: "Could not verify the repair status. Refresh the page and try again." };
  }
  if (!ticket) return { success: false, error: "Repair not found." };

  const allowed = REPAIR_STATUS_TRANSITIONS[ticket.status] ?? [];
  if (parsed.data.newStatus === "in_progress" && Number(ticket.quote_amount ?? 0) > 0 && !ticket.quote_approved_at) {
    return { success: false, error: "Record the customer's approval of the repair quotation before starting work." };
  }

  if (!allowed.includes(parsed.data.newStatus)) {
    return { success: false, error: `Cannot move from "${ticket.status}" to "${parsed.data.newStatus}".` };
  }

  // notify_repair_status_trigger (0036) + audit_repair_ticket_change
  // (Phase 2) both fire automatically on this update.
  const { data: updatedTicket, error } = await (supabase.from("repair_tickets") as any)
    .update({ status: parsed.data.newStatus })
    .eq("id", parsed.data.ticketId)
    .eq("status", ticket.status)
    .select("id")
    .maybeSingle();
  if (error) return { success: false, error: "Could not update status." };
  if (!updatedTicket) return { success: false, error: "Another staff member updated this repair. Refresh the page before trying again." };
  return { success: true };
}

const assignSchema = z.object({ ticketId: z.string().uuid(), technicianId: z.string().uuid().nullable() });

export async function assignTechnician(input: unknown): Promise<ServiceResult> {
  const guardResult = await guard("repairs.write");
  if (guardResult) return guardResult;

  const parsed = assignSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: "Invalid assignment." };

  const supabase = createClient();
  if (parsed.data.technicianId) {
    const { data: technicianRole, error: roleError } = await (supabase.from("roles") as any)
      .select("id")
      .eq("name", "technician")
      .maybeSingle();
    if (roleError || !technicianRole) return { success: false, error: "Could not verify the technician role." };

    const { data: roleAssignment, error: assignmentError } = await (supabase.from("user_roles") as any)
      .select("user_id")
      .eq("user_id", parsed.data.technicianId)
      .eq("role_id", technicianRole.id)
      .maybeSingle();
    if (assignmentError) return { success: false, error: "Could not verify the selected technician." };
    if (!roleAssignment) return { success: false, error: "Choose an account with the technician role." };
  }

  const { data: updatedTicket, error } = await (supabase.from("repair_tickets") as any)
    .update({ assigned_technician_id: parsed.data.technicianId })
    .eq("id", parsed.data.ticketId)
    .select("id")
    .maybeSingle();
  if (error) return { success: false, error: "Could not assign technician." };
  if (!updatedTicket) return { success: false, error: "Repair ticket not found or unavailable." };
  return { success: true };
}

const quoteSchema = z.object({
  ticketId: z.string().uuid(),
  quoteAmount: z.coerce.number().finite().min(0).max(1_000_000_000),
});

export async function setRepairQuote(input: unknown): Promise<ServiceResult> {
  const parsed = quoteSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: "Enter a valid repair quotation amount." };

  const actionGuard = await assertCanActOnTicket(parsed.data.ticketId);
  if (actionGuard) return actionGuard;

  const supabase = createClient();
  const { data: updated, error } = await (supabase.from("repair_tickets") as any)
    .update({ quote_amount: parsed.data.quoteAmount })
    .eq("id", parsed.data.ticketId)
    .select("id")
    .maybeSingle();
  if (error) {
    console.error("setRepairQuote failed:", error.message);
    return { success: false, error: "Could not save the repair quotation. Refresh and try again." };
  }
  if (!updated) return { success: false, error: "Repair ticket not found or unavailable for updates." };
  return { success: true };
}

const noteSchema = z.object({ ticketId: z.string().uuid(), note: z.string().trim().min(1).max(1000), isInternal: z.coerce.boolean() });

export async function addRepairUpdate(input: unknown): Promise<ServiceResult> {
  const parsed = noteSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: "Note is required." };

  const actionGuard = await assertCanActOnTicket(parsed.data.ticketId);
  if (actionGuard) return actionGuard;

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { error } = await (supabase.from("repair_updates") as any).insert({
    ticket_id: parsed.data.ticketId,
    note: parsed.data.note,
    is_internal: parsed.data.isInternal,
    created_by: user?.id ?? null,
  });
  if (error) return { success: false, error: "Could not add update." };
  return { success: true };
}

const addPartSchema = z.object({
  ticketId: z.string().uuid(),
  partName: z.string().trim().min(1).max(200),
  cost: z.coerce.number().finite().min(0).max(1_000_000_000),
  quantity: z.coerce.number().int().positive().max(100_000),
  productId: z.string().uuid().nullable().optional(),
  variantId: z.string().uuid().nullable().optional(),
});

export async function addRepairPart(input: unknown): Promise<ServiceResult> {
  const guardResult = await guard("repairs.write");
  if (guardResult) return guardResult;

  const parsed = addPartSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: "Invalid part." };
  const d = parsed.data;

  const supabase = createClient();
  const { data: ticket, error: ticketError } = await (supabase.from("repair_tickets") as any)
    .select("id, status, ticket_number")
    .eq("id", d.ticketId)
    .maybeSingle();
  if (ticketError) return { success: false, error: "Could not verify the repair ticket. No part was added." };
  if (!ticket) return { success: false, error: "Repair ticket not found." };
  if (["completed", "cancelled"].includes(ticket.status)) {
    return { success: false, error: "Parts cannot be added to a completed or cancelled repair." };
  }

  if (d.productId) {
    const inventoryGuard = await guardInventoryMovement();
    if (inventoryGuard) return inventoryGuard;

    const { data: product, error: productError } = await (supabase.from("products") as any)
      .select("id")
      .eq("id", d.productId)
      .maybeSingle();
    if (productError) return { success: false, error: "Could not verify the selected stock product." };
    if (!product) return { success: false, error: "The selected stock product was not found." };

    if (d.variantId) {
      const { data: variant, error: variantError } = await (supabase.from("product_variants") as any)
        .select("id")
        .eq("id", d.variantId)
        .eq("product_id", d.productId)
        .maybeSingle();
      if (variantError) return { success: false, error: "Could not verify the selected product variant." };
      if (!variant) return { success: false, error: "The selected variant does not belong to this product." };
    }

    const { data: stockRecord, error: stockLookupError } = await (supabase.from("inventory") as any)
      .select("id")
      .eq("product_id", d.productId)
      .is("variant_id", d.variantId ?? null)
      .maybeSingle();
    if (stockLookupError || !stockRecord) {
      return { success: false, error: "No matching inventory record exists for this repair part." };
    }
  }

  const { data: part, error } = await (supabase.from("repair_parts") as any)
    .insert({
      ticket_id: d.ticketId,
      part_name: d.partName,
      cost: d.cost,
      quantity: d.quantity,
      product_id: d.productId || null,
      variant_id: d.variantId || null,
    })
    .select("id")
    .single();
  if (error) return { success: false, error: "Could not add part." };

  // If this part maps to a real stocked item, consume the inventory now,
  // through the existing atomic movement RPC — never a direct quantity
  // write. inventory_movement_id is set immediately after, which is what
  // stops a duplicate submission from double-consuming (see
  // consumeRepairPartInventory below, which checks this column first).
  if (d.productId) {
    const consumption = await consumeRepairPartInventoryInternal(
      part.id, d.productId, d.variantId ?? null, d.quantity, d.ticketId,
    );
    if (!consumption.success) {
      // Keep the part row whenever a stock movement might already exist.
      // Deleting it would sever the audit reference and make retries unsafe.
      if (!consumption.error.startsWith("Stock was deducted") &&
          !consumption.error.startsWith("Stock movement was not found")) {
        const { error: cleanupError } = await (supabase.from("repair_parts") as any).delete().eq("id", part.id);
        if (cleanupError) {
          console.error("addRepairPart cleanup failed:", cleanupError.message);
          return { success: false, error: "Stock was not deducted, but the pending repair part could not be removed. Do not add it again until the repair record is checked." };
        }
      }
      return consumption;
    }
  }

  return { success: true };
}

async function consumeRepairPartInventoryInternal(
  repairPartId: string,
  productId: string,
  variantId: string | null,
  quantity: number,
  ticketId: string,
): Promise<ServiceResult> {
  const supabase = createClient();

  const { data: existingMovement, error: existingMovementError } = await (supabase.from("inventory_movements") as any)
    .select("id")
    .eq("reference_type", "repair_part")
    .eq("reference_id", repairPartId)
    .lt("quantity_delta", 0)
    .maybeSingle();
  if (existingMovementError) {
    return { success: false, error: "Could not verify prior stock consumption. Do not retry this part until the inventory ledger is checked." };
  }
  if (existingMovement) {
    const { error: linkError } = await (supabase.from("repair_parts") as any)
      .update({ inventory_movement_id: existingMovement.id })
      .eq("id", repairPartId);
    return linkError
      ? { success: false, error: "Stock was deducted, but the repair record could not be linked. Do not retry this part; ask an administrator to reconcile it." }
      : { success: true };
  }

  const { data: inventoryRow, error: inventoryError } = await (supabase.from("inventory") as any)
    .select("id")
    .eq("product_id", productId)
    .is("variant_id", variantId)
    .maybeSingle();
  if (inventoryError) return { success: false, error: "Could not verify the stock record. No stock movement was attempted." };
  if (!inventoryRow) return { success: false, error: "No matching inventory record exists for this repair part." };

  const { data: ticket, error: ticketError } = await (supabase.from("repair_tickets") as any).select("ticket_number").eq("id", ticketId).maybeSingle();
  if (ticketError || !ticket) return { success: false, error: "Could not verify the repair reference. No stock movement was attempted." };

  // apply_inventory_movement() does its own inventory.write/adjust
  // permission check and the atomic decrement + ledger insert — this is
  // the SAME rpc used by admin manual stock adjustments (Phase 5), not a
  // separate path.
  const { error } = await supabase.rpc("apply_inventory_movement" as any, {
    p_inventory_id: inventoryRow.id,
    p_movement_type: "adjustment",
    p_quantity_delta: -quantity,
    p_reference_type: "repair_part",
    p_reference_id: repairPartId,
    p_note: `Used in repair ${ticket?.ticket_number ?? ticketId}`,
  } as any);

  if (error) {
    return {
      success: false,
      error: error.message.includes("check constraint")
        ? "There is not enough stock for the requested repair part."
        : "Could not deduct stock for this repair part.",
    };
  }

  const { data: movement, error: movementLookupError } = await (supabase.from("inventory_movements") as any)
    .select("id")
    .eq("reference_type", "repair_part")
    .eq("reference_id", repairPartId)
    .lt("quantity_delta", 0)
    .maybeSingle();
  if (movementLookupError || !movement) {
    return { success: false, error: "Stock was deducted, but its movement record could not be linked. Do not retry this part; ask an administrator to reconcile it." };
  }

  const { error: linkError } = await (supabase.from("repair_parts") as any)
    .update({ inventory_movement_id: movement.id })
    .eq("id", repairPartId);
  if (linkError) {
    return { success: false, error: "Stock was deducted, but the repair record could not be linked. Do not retry this part; ask an administrator to reconcile it." };
  }
  return { success: true };
}

export async function removeRepairPart(partId: string, ticketId: string): Promise<ServiceResult> {
  const guardResult = await guard("repairs.write");
  if (guardResult) return guardResult;

  const supabase = createClient();
  const { data: part, error: partError } = await (supabase.from("repair_parts") as any)
    .select("ticket_id, product_id, variant_id, quantity, inventory_movement_id")
    .eq("id", partId)
    .eq("ticket_id", ticketId)
    .maybeSingle();
  if (partError) return { success: false, error: "Could not verify the repair part. No stock was changed." };
  if (!part) return { success: false, error: "Repair part not found." };

  const { data: ticket, error: ticketError } = await (supabase.from("repair_tickets") as any)
    .select("status")
    .eq("id", ticketId)
    .maybeSingle();
  if (ticketError) return { success: false, error: "Could not verify the repair status. The part was kept." };
  if (!ticket) return { success: false, error: "Repair ticket not found." };
  if (["completed", "cancelled"].includes(ticket.status)) {
    return { success: false, error: "Parts cannot be removed from a completed or cancelled repair." };
  }

  if (part.product_id) {
    const inventoryGuard = await guardInventoryMovement();
    if (inventoryGuard) return inventoryGuard;
  }

  // Resolve the original ledger movement even when the part's link column
  // is empty. A previous stock deduction might have succeeded while linking
  // the movement back to this row failed.
  if (part.product_id) {
    const { data: consumption, error: consumptionError } = await (supabase.from("inventory_movements") as any)
      .select("id, inventory_id")
      .eq("reference_type", "repair_part")
      .eq("reference_id", partId)
      .lt("quantity_delta", 0)
      .maybeSingle();
    if (consumptionError) {
      return { success: false, error: "Could not verify the original stock deduction. The repair part was kept for reconciliation." };
    }
    if (!consumption) {
      return { success: false, error: "No original stock deduction was found for this linked part. The repair part was kept for reconciliation." };
    }
    if (part.inventory_movement_id && part.inventory_movement_id !== consumption.id) {
      return { success: false, error: "The linked stock movement does not match the inventory ledger. The repair part was kept for reconciliation." };
    }
    if (!part.inventory_movement_id) {
      const { error: linkError } = await (supabase.from("repair_parts") as any)
        .update({ inventory_movement_id: consumption.id })
        .eq("id", partId);
      if (linkError) {
        return { success: false, error: "The original stock deduction was found, but the repair link could not be repaired. The part was kept." };
      }
    }

    const [priorReturnResult, legacyReturnResult] = await Promise.all([
      (supabase.from("inventory_movements") as any)
        .select("id")
        .eq("reference_type", "repair_part_return")
        .eq("reference_id", partId)
        .maybeSingle(),
      (supabase.from("inventory_movements") as any)
        .select("id")
        .eq("reference_type", "repair_part")
        .eq("reference_id", partId)
        .eq("movement_type", "return")
        .maybeSingle(),
    ]);
    if (priorReturnResult.error || legacyReturnResult.error) {
      return { success: false, error: "Could not verify whether the part was already returned. The repair part was kept." };
    }
    if (!priorReturnResult.data && !legacyReturnResult.data) {
      const { error: returnError } = await supabase.rpc("apply_inventory_movement" as any, {
        p_inventory_id: consumption.inventory_id,
        p_movement_type: "return",
        p_quantity_delta: part.quantity,
        p_reference_type: "repair_part_return",
        p_reference_id: partId,
        p_note: `Removed from repair ${ticketId}`,
      } as any);
      if (returnError) {
        return { success: false, error: "Could not restore the part to stock. The repair part was kept." };
      }
    }
  }

  const { data: removed, error } = await (supabase.from("repair_parts") as any)
    .delete()
    .eq("id", partId)
    .eq("ticket_id", ticketId)
    .select("id")
    .maybeSingle();
  if (error) {
    console.error("removeRepairPart delete failed:", error.message);
    return { success: false, error: "Could not remove the repair part. Check the repair and inventory records before trying again." };
  }
  if (!removed) {
    return { success: false, error: "The repair part was already removed or changed. Refresh the repair before continuing." };
  }
  return { success: true };
}

const workLogSchema = z.object({
  ticketId: z.string().uuid(),
  durationMinutes: z.coerce.number().int().min(1).max(1440),
  workPerformed: z.string().trim().min(3).max(2000),
  workDate: z.string().date(),
});

export async function addRepairWorkLog(input: unknown): Promise<ServiceResult> {
  const parsed = workLogSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: "Enter a valid work description and duration." };
  const actionGuard = await assertCanActOnTicket(parsed.data.ticketId);
  if (actionGuard) return actionGuard;

  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "Not signed in." };
  const { data: ticket, error: ticketError } = await (supabase.from("repair_tickets") as any)
    .select("status,assigned_technician_id")
    .eq("id", parsed.data.ticketId)
    .maybeSingle();
  if (ticketError) {
    console.error("addRepairWorkLog ticket lookup failed:", ticketError.message);
    return { success: false, error: "Could not verify the repair status. The work log was not saved." };
  }
  if (!ticket) return { success: false, error: "Repair ticket not found." };
  if (["completed", "cancelled"].includes(ticket.status)) {
    return { success: false, error: "Work cannot be logged against a completed or cancelled repair." };
  }

  const { error } = await (supabase.from("repair_work_logs" as any) as any).insert({
    ticket_id: parsed.data.ticketId,
    technician_id: user.id,
    duration_minutes: parsed.data.durationMinutes,
    work_performed: parsed.data.workPerformed,
    work_date: parsed.data.workDate,
  });
  if (error) return { success: false, error: "Could not save the work log. Check the repair work-log migration." };
  return { success: true };
}
