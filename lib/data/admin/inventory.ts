import "server-only";
import { createClient } from "@/lib/supabase/server";

export interface AdminInventoryRow {
  id: string;
  product_id: string;
  variant_id: string | null;
  product_name: string;
  variant_name: string | null;
  sku: string;
  quantity_on_hand: number;
  quantity_reserved: number;
  quantity_available: number;
  low_stock_threshold: number;
  status: string;
  updated_at: string;
}

export interface InventoryFilters {
  query?: string;
  status?: string;
  page?: number;
  pageSize?: number;
}

export async function listInventory(filters: InventoryFilters) {
  const supabase = createClient();
  const requestedPage = filters.page ?? 1;
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? Math.min(requestedPage, 100_000) : 1;
  const requestedPageSize = filters.pageSize ?? 25;
  const pageSize = Number.isSafeInteger(requestedPageSize) && requestedPageSize > 0 ? Math.min(requestedPageSize, 100) : 25;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let matchingProductIds: string[] | null = null;
  const rawTerm = filters.query?.trim().slice(0, 100);
  const term = rawTerm?.replace(/[\\%_]/g, "\\$&");
  if (term) {
    const [nameMatches, skuMatches, variantMatches] = await Promise.all([
      (supabase.from("products") as any).select("id").ilike("name", `%${term}%`),
      (supabase.from("products") as any).select("id").ilike("sku", `%${term}%`),
      (supabase.from("product_variants") as any).select("product_id").ilike("sku", `%${term}%`),
    ]);
    if (nameMatches.error || skuMatches.error || variantMatches.error) {
      console.error("listInventory search failed:", nameMatches.error?.message ?? skuMatches.error?.message ?? variantMatches.error?.message);
      throw new Error("Could not search inventory. Please refresh the page and try again.");
    }
    matchingProductIds = Array.from(new Set([
      ...(nameMatches.data ?? []).map((row: any) => row.id),
      ...(skuMatches.data ?? []).map((row: any) => row.id),
      ...(variantMatches.data ?? []).map((row: any) => row.product_id),
    ]));
    if (matchingProductIds.length === 0) {
      return { items: [] as AdminInventoryRow[], total: 0, page, pageSize };
    }
  }

  let query = (supabase.from("inventory") as any)
    .select(
      `
      id, product_id, variant_id, quantity_on_hand, quantity_reserved, low_stock_threshold, status, updated_at,
      products ( name, sku ),
      product_variants ( name, sku )
    `,
      { count: "exact" },
    )
    .order("updated_at", { ascending: false });

  if (filters.status && ["in_stock", "low_stock", "out_of_stock", "discontinued", "coming_soon"].includes(filters.status)) query = query.eq("status", filters.status);
  if (matchingProductIds) query = query.in("product_id", matchingProductIds);

  const { data, error, count } = await query.range(from, to);
  if (error) {
    console.error("listInventory failed:", error.message);
    throw new Error("Could not load inventory. Please refresh the page and try again.");
  }

  const items: AdminInventoryRow[] = (data ?? []).map((row: any) => ({
    id: row.id,
    product_id: row.product_id,
    variant_id: row.variant_id,
    product_name: row.products?.name ?? "Unknown product",
    variant_name: row.product_variants?.name ?? null,
    sku: row.product_variants?.sku ?? row.products?.sku ?? "",
    quantity_on_hand: row.quantity_on_hand,
    quantity_reserved: row.quantity_reserved,
    quantity_available: row.quantity_on_hand - row.quantity_reserved,
    low_stock_threshold: row.low_stock_threshold,
    status: row.status,
    updated_at: row.updated_at,
  }));

  return { items, total: count ?? items.length, page, pageSize };
}

export interface InventoryOverview {
  totalRecords: number;
  inStock: number;
  lowStock: number;
  outOfStock: number;
  discontinued: number;
}

export async function getInventoryOverview(): Promise<InventoryOverview> {
  const supabase = createClient();
  const count = async (status?: string) => {
    let query = (supabase.from("inventory") as any).select("id", { count: "exact", head: true });
    if (status) query = query.eq("status", status);
    const { count: total, error } = await query;
    if (error) {
      console.error("getInventoryOverview failed:", error.message);
      throw new Error("Could not load inventory overview. Please refresh the page and try again.");
    }
    return total ?? 0;
  };

  const [totalRecords, inStock, lowStock, outOfStock, discontinued] = await Promise.all([
    count(),
    count("in_stock"),
    count("low_stock"),
    count("out_of_stock"),
    count("discontinued"),
  ]);

  return { totalRecords, inStock, lowStock, outOfStock, discontinued };
}

export interface MovementRow {
  id: string;
  movement_type: string;
  quantity_delta: number;
  reference_type: string | null;
  reference_id: string | null;
  note: string | null;
  created_at: string;
  actor_name: string | null;
}

export async function getInventoryDetail(inventoryId: string) {
  const supabase = createClient();
  const { data, error } = await (supabase.from("inventory") as any)
    .select(`
      id, product_id, variant_id, quantity_on_hand, quantity_reserved, low_stock_threshold, status,
      products ( name, sku ),
      product_variants ( name, sku )
    `)
    .eq("id", inventoryId)
    .maybeSingle();
  if (error) {
    console.error("getInventoryDetail failed:", error.message);
    throw new Error("Could not load this inventory record. Please refresh the page and try again.");
  }
  if (!data) return null;

  const { data: movementTotals, error: reconciliationError } = await (supabase.from("inventory_movement_totals") as any)
    .select("net_quantity_delta, movement_count, last_movement_at")
    .eq("inventory_id", inventoryId)
    .maybeSingle();

  if (reconciliationError) {
    console.error("getInventoryDetail reconciliation failed:", reconciliationError.message);
    throw new Error("Could not reconcile this inventory record. Please refresh the page and try again.");
  }

  const ledgerQuantity = Number(movementTotals?.net_quantity_delta ?? 0);
  const movementCount = Number(movementTotals?.movement_count ?? 0);

  return {
    ...data,
    reconciliation: {
      ledger_quantity: ledgerQuantity,
      movement_count: movementCount,
      last_movement_at: movementTotals?.last_movement_at ?? null,
      difference: Number(data.quantity_on_hand) - ledgerQuantity,
      is_reconciled: Number(data.quantity_on_hand) === ledgerQuantity,
    },
  };
}

export const INVENTORY_MOVEMENT_TYPES = [
  "opening",
  "sale",
  "return",
  "adjustment",
  "rental_checkout",
  "rental_return",
  "damage",
  "lost",
  "correction",
  "supplier_receipt",
] as const;

export interface InventoryMovementFilters {
  page?: number;
  pageSize?: number;
  movementType?: string;
}

export async function getInventoryMovements(
  inventoryId: string,
  filters: InventoryMovementFilters = {},
): Promise<{ items: MovementRow[]; total: number; page: number; pageSize: number; movementType: string }> {
  const requestedPage = filters.page ?? 1;
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? Math.min(requestedPage, 100_000) : 1;
  const requestedPageSize = filters.pageSize ?? 25;
  const pageSize = Number.isSafeInteger(requestedPageSize) && requestedPageSize > 0 ? Math.min(requestedPageSize, 100) : 25;
  const movementType = filters.movementType && (INVENTORY_MOVEMENT_TYPES as readonly string[]).includes(filters.movementType)
    ? filters.movementType
    : "";
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  const supabase = createClient();

  let query = (supabase.from("inventory_movements") as any)
    .select("id, movement_type, quantity_delta, reference_type, reference_id, note, created_at, created_by", { count: "exact" })
    .eq("inventory_id", inventoryId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false });

  if (movementType) query = query.eq("movement_type", movementType);

  const { data, error, count } = await query.range(from, to);
  if (error) {
    console.error("getInventoryMovements failed:", error.message);
    throw new Error("Could not load stock movement history. Please refresh the page and try again.");
  }

  const rows = data ?? [];
  const actorIds = Array.from(new Set(rows.map((row: any) => row.created_by).filter(Boolean)));
  const { data: profiles, error: profileError } = actorIds.length
    ? await (supabase.from("profiles") as any).select("id, full_name").in("id", actorIds)
    : { data: [], error: null };
  if (profileError) {
    console.error("getInventoryMovements profile lookup failed:", profileError.message);
    throw new Error("Could not load stock movement staff details. Please refresh the page and try again.");
  }
  const actorNames = new Map((profiles ?? []).map((profile: any) => [profile.id, profile.full_name]));

  return {
    items: rows.map((row: any) => ({
      id: row.id,
      movement_type: row.movement_type,
      quantity_delta: row.quantity_delta,
      reference_type: row.reference_type,
      reference_id: row.reference_id,
      note: row.note,
      created_at: row.created_at,
      actor_name: row.created_by ? actorNames.get(row.created_by) ?? "Staff member" : "System",
    })),
    total: count ?? rows.length,
    page,
    pageSize,
    movementType,
  };
}
