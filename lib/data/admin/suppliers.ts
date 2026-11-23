import "server-only";

import { createClient } from "@/lib/supabase/server";

export interface SupplierRecord {
  id: string;
  name: string;
  contact_name: string | null;
  email: string | null;
  phone: string | null;
  tax_reference: string | null;
  address: string | null;
  notes: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export async function listSuppliers(query?: string): Promise<SupplierRecord[]> {
  const supabase = createClient();
  let request = (supabase.from("suppliers" as any) as any)
    .select("id,name,contact_name,email,phone,tax_reference,address,notes,is_active,created_at,updated_at")
    .order("name", { ascending: true });

  if (query?.trim()) {
    const safe = query.trim().replace(/[,%()]/g, " ").slice(0, 100);
    request = request.or(`name.ilike.%${safe}%,contact_name.ilike.%${safe}%,email.ilike.%${safe}%,phone.ilike.%${safe}%`);
  }

  const { data, error } = await request;
  if (error) {
    console.error("listSuppliers failed:", error.message);
    throw new Error("Could not load supplier records. Refresh the page and try again.");
  }
  return (data ?? []) as SupplierRecord[];
}
