import "server-only";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/server-admin";

export interface AdminGeneralEnquiry {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  topic: string;
  message: string;
  status: string;
  internal_notes: string | null;
  created_at: string;
  customer_id: string | null;
}

export async function listGeneralEnquiries(status?: string, page = 1, pageSize = 25) {
  const supabase = createClient();
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  let query = (supabase.from("enquiries") as any)
    .select("id, name, phone, email, topic, message, status, internal_notes, created_at, customer_id", { count: "exact" })
    .order("created_at", { ascending: false });
  if (status) query = query.eq("status", status);
  const { data, error, count } = await query.range(from, to);
  if (error) {
    console.error("listGeneralEnquiries failed:", error.message);
    throw new Error("Could not load general enquiries. Please refresh the page and try again.");
  }
  return { items: (data ?? []) as AdminGeneralEnquiry[], total: count ?? 0, page, pageSize };
}

export async function getGeneralEnquiryById(id: string): Promise<AdminGeneralEnquiry | null> {
  const supabase = createClient();
  const { data, error } = await (supabase.from("enquiries") as any)
    .select("id, name, phone, email, topic, message, status, internal_notes, created_at, customer_id")
    .eq("id", id)
    .maybeSingle();
  if (error || !data) return null;
  return data;
}

export interface AdminCorporateEnquiry {
  id: string;
  organisation_name: string;
  contact_person: string;
  phone: string | null;
  email: string | null;
  preferred_contact_method: "email" | "whatsapp";
  products_required: string | null;
  equipment_items: Array<{ item: string; quantity: number; specifications: string }>;
  quantity: number | null;
  budget: number | null;
  delivery_location: string | null;
  additional_requirements: string | null;
  supporting_document_name?: string | null;
  supporting_document_url?: string | null;
  status: string;
  internal_notes: string | null;
  created_at: string;
}

export async function listCorporateEnquiries(status?: string, page = 1, pageSize = 25) {
  const supabase = createClient();
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  let query = (supabase.from("corporate_enquiries") as any)
    .select(
      "id, organisation_name, contact_person, phone, email, preferred_contact_method, products_required, equipment_items, quantity, budget, delivery_location, additional_requirements, supporting_document_path, supporting_document_name, status, internal_notes, created_at",
      { count: "exact" },
    )
    .order("created_at", { ascending: false });
  if (status) query = query.eq("status", status);
  const { data, error, count } = await query.range(from, to);
  if (error) {
    console.error("listCorporateEnquiries failed:", error.message);
    throw new Error("Could not load corporate enquiries. Please refresh the page and try again.");
  }
  const admin = createAdminClient();
  const items = await Promise.all((data ?? []).map(async (row: any) => {
    let supportingDocumentUrl: string | null = null;
    if (row.supporting_document_path) {
      const { data: signed } = await admin.storage.from("corporate-enquiry-files")
        .createSignedUrl(row.supporting_document_path, 300);
      supportingDocumentUrl = signed?.signedUrl ?? null;
    }
    const { supporting_document_path: _privateStoragePath, ...publicFields } = row;
    return {
      ...publicFields,
      budget: row.budget ? Number(row.budget) : null,
      supporting_document_url: supportingDocumentUrl,
    };
  }));
  return { items: items as AdminCorporateEnquiry[], total: count ?? 0, page, pageSize };
}

export async function getCorporateEnquiryById(id: string): Promise<AdminCorporateEnquiry | null> {
  const supabase = createClient();
  const { data, error } = await (supabase.from("corporate_enquiries") as any)
    .select(
      "id, organisation_name, contact_person, phone, email, preferred_contact_method, products_required, equipment_items, quantity, budget, delivery_location, additional_requirements, status, internal_notes, created_at",
    )
    .eq("id", id)
    .maybeSingle();
  if (error || !data) return null;
  return { ...data, budget: data.budget ? Number(data.budget) : null };
}
