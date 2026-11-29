import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/current-user";

export interface MyEnquiry {
  id: string;
  topic: string;
  message: string;
  status: string;
  created_at: string;
}

export async function getMyEnquiries(): Promise<MyEnquiry[]> {
  const supabase = createClient();
  const user = await getCurrentUser();
  if (!user) return [];
  const { data, error } = await (supabase.from("enquiries") as any)
    .select("id, topic, message, status, created_at")
    .eq("customer_id", user.id)
    .order("created_at", { ascending: false });
  if (error) {
    console.error("getMyEnquiries failed:", error.message);
    throw new Error("Could not load your enquiries. Please refresh the page and try again.");
  }
  return data ?? [];
}
