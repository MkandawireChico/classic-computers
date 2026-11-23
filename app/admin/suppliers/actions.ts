"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requirePermission, AuthorizationError } from "@/lib/auth/permissions";

const supplierSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(2, "Supplier name must contain at least 2 characters.").max(160),
  contact_name: z.string().trim().max(160).optional().nullable(),
  email: z.string().trim().email("Enter a valid email address.").max(254).optional().or(z.literal("")).nullable(),
  phone: z.string().trim().max(40).optional().nullable(),
  tax_reference: z.string().trim().max(80).optional().nullable(),
  address: z.string().trim().max(500).optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
});

function cleanOptional(value: string | null | undefined) {
  return value?.trim() || null;
}

export async function saveSupplierAction(input: unknown) {
  try {
    const { userId } = await requirePermission("suppliers.write");
    const parsed = supplierSchema.safeParse(input);
    if (!parsed.success) {
      return { success: false as const, error: parsed.error.issues[0]?.message ?? "Check the supplier details." };
    }

    const value = parsed.data;
    const payload = {
      name: value.name,
      contact_name: cleanOptional(value.contact_name),
      email: cleanOptional(value.email),
      phone: cleanOptional(value.phone),
      tax_reference: cleanOptional(value.tax_reference),
      address: cleanOptional(value.address),
      notes: cleanOptional(value.notes),
      updated_at: new Date().toISOString(),
    };
    const supabase = createClient();

    if (value.id) {
      const { error } = await (supabase.from("suppliers" as any) as any)
        .update(payload).eq("id", value.id);
      if (error) throw error;
    } else {
      const { error } = await (supabase.from("suppliers" as any) as any)
        .insert({ ...payload, created_by: userId });
      if (error) throw error;
    }

    revalidatePath("/admin/suppliers");
    return { success: true as const };
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { success: false as const, error: "You do not have permission to manage suppliers." };
    }
    const message = error instanceof Error ? error.message : "";
    if (message.includes("suppliers_name_ci_uidx") || message.includes("duplicate key")) {
      return { success: false as const, error: "A supplier with this name already exists." };
    }
    console.error("saveSupplierAction failed:", message);
    return { success: false as const, error: "Could not save supplier details. Check the information and try again." };
  }
}

export async function setSupplierActiveAction(input: { id: string; isActive: boolean }) {
  try {
    await requirePermission("suppliers.write");
    const parsed = z.object({ id: z.string().uuid(), isActive: z.boolean() }).safeParse(input);
    if (!parsed.success) return { success: false as const, error: "Invalid supplier update." };

    const supabase = createClient();
    const { error } = await (supabase.from("suppliers" as any) as any)
      .update({ is_active: parsed.data.isActive, updated_at: new Date().toISOString() })
      .eq("id", parsed.data.id);
    if (error) throw error;

    revalidatePath("/admin/suppliers");
    return { success: true as const };
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { success: false as const, error: "You do not have permission to manage suppliers." };
    }
    console.error("setSupplierActiveAction failed:", error);
    return { success: false as const, error: "Could not update supplier status." };
  }
}
