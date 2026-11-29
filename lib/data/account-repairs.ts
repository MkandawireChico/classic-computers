import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/current-user";

export interface MyRepairListItem {
  id: string;
  ticket_number: string;
  device_type: string;
  status: string;
  created_at: string;
}

export async function getMyRepairs(): Promise<MyRepairListItem[]> {
  const supabase = createClient();
  const user = await getCurrentUser();
  if (!user) return [];
  const { data, error } = await (supabase.from("repair_tickets") as any)
    .select("id, ticket_number, device_type, status, created_at")
    .eq("customer_id", user.id)
    .order("created_at", { ascending: false });
  if (error) {
    console.error("getMyRepairs failed:", error.message);
    throw new Error("Could not load your repairs. Please refresh the page and try again.");
  }
  return data ?? [];
}

export interface MyRepairDetail extends MyRepairListItem {
  brand: string | null;
  model: string | null;
  serial_number: string | null;
  problem_description: string;
  accessories_received: string | null;
  quote_amount: number | null;
  quote_approved_at: string | null;
  updates: Array<{ note: string; created_at: string }>;
}

/**
 * RLS ("customer can read own ticket") already scopes this to the
 * caller's own tickets. repair_updates similarly only exposes
 * is_internal = false rows to the owning customer (0023) — internal
 * technician notes never reach this query at all, not just hidden in the
 * UI.
 */
export async function getMyRepairById(id: string): Promise<MyRepairDetail | null> {
  const supabase = createClient();
  const user = await getCurrentUser();
  if (!user) return null;

  const { data: ticket, error } = await (supabase.from("repair_tickets") as any)
    .select(
      "id, ticket_number, device_type, brand, model, serial_number, status, problem_description, accessories_received, quote_amount, quote_approved_at, created_at",
    )
    .eq("id", id)
    .eq("customer_id", user.id)
    .maybeSingle();
  if (error) {
    console.error("getMyRepairById failed:", error.message);
    throw new Error("Could not load this repair. Please refresh the page and try again.");
  }
  if (!ticket) return null;

  const { data: updates, error: updatesError } = await (supabase.from("repair_updates") as any)
    .select("note, created_at")
    .eq("ticket_id", id)
    .order("created_at", { ascending: true });

  if (updatesError) {
    console.error("getMyRepairById updates failed:", updatesError.message);
    throw new Error("Could not load the repair updates. Please refresh the page and try again.");
  }

  return { ...ticket, quote_amount: ticket.quote_amount !== null ? Number(ticket.quote_amount) : null, updates: updates ?? [] };
}
