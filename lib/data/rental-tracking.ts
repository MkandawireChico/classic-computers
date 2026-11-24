import "server-only";
import { createAdminClient } from "@/lib/supabase/server-admin";
import { createClient } from "@/lib/supabase/server";
import { rentalTrackingSchema } from "@/schemas/rental";

export interface TrackedRental {
  status: string;
  startDate: string;
  endDate: string;
  quantity: number;
  totalCharge: number | null;
  notes: string | null;
  productName: string | null;
}

/**
 * Same pattern as guest repair tracking: rental_bookings has no anon
 * SELECT policy at all (by design — an anonymous session has no stable
 * identity for RLS to key off), so this uses the privileged client and
 * the tracking_token match IS the access check, not a formality on top
 * of one.
 */
export async function trackRentalAsGuest(input: unknown): Promise<TrackedRental | { error: string }> {
  const parsed = rentalTrackingSchema.safeParse(input);
  if (!parsed.success) return { error: "Enter your tracking code." };

  const admin = createAdminClient();
  const { data: booking, error } = await (admin.from("rental_bookings") as any)
    .select(`
      status, start_date, end_date, quantity, total_charge, notes,
      rental_products ( products ( name ) )
    `)
    .eq("tracking_token", parsed.data.trackingToken.trim())
    .maybeSingle();

  if (error || !booking) return { error: "No matching rental found. Check your tracking code." };

  return {
    status: booking.status,
    startDate: booking.start_date,
    endDate: booking.end_date,
    quantity: booking.quantity,
    totalCharge: booking.total_charge !== null ? Number(booking.total_charge) : null,
    notes: booking.notes,
    productName: booking.rental_products?.products?.name ?? null,
  };
}

export interface RentableProduct {
  rentalProductId: string;
  productId: string;
  variantId: string | null;
  productName: string;
  variantName: string | null;
  productSlug: string;
  dailyRate: number | null;
  weeklyRate: number | null;
  monthlyRate: number | null;
  depositAmount: number | null;
  imagePath: string | null;
  availableQuantity: number;
  inventoryStatus: string | null;
}

/** Public listing — real rentable products only, never hard-coded. RLS
 * (0022) already restricts this to is_available = true for anon/
 * authenticated readers; the .eq() here is defense in depth. */
export async function getRentableProducts(includeUnavailable = false): Promise<RentableProduct[]> {
  const supabase = createClient();
  const { data, error } = await (supabase.from("rental_products") as any)
    .select(`
      id, product_id, variant_id, is_available, daily_rate, weekly_rate, monthly_rate, deposit_amount,
      products!inner (
        id, name, slug, status,
        product_images ( id, storage_path, alt_text, display_order, is_primary, variant_id ),
        product_variants ( id, name, is_default, status )
      )
    `)
    .eq("is_available", true)
    .eq("products.status", "published");

  if (error || !data) {
    if (error) console.error("getRentableProducts failed:", error.message);
    return [];
  }

  const candidates = (data as any[])
    .filter((row) => row.products)
    .map((row) => {
      const product = row.products;
      const variantRows: any[] = Array.isArray(product.product_variants) ? product.product_variants : [];
      const selectedVariant = row.variant_id
        ? variantRows.find((variant: any) => variant.id === row.variant_id) ?? null
        : null;
      if (row.variant_id && (!selectedVariant || selectedVariant.status !== "active")) return null;
      if (!row.variant_id && variantRows.length > 0) return null;

      const images: any[] = Array.isArray(product.product_images) ? product.product_images : [];
      const relevantImages = selectedVariant
        ? images.filter((image: any) => image.variant_id === selectedVariant.id)
        : [];
      const genericImages = images.filter((image: any) => image.variant_id === null);
      const primary =
        relevantImages.find((image: any) => image.is_primary) ??
        relevantImages[0] ??
        genericImages.find((image: any) => image.is_primary) ??
        genericImages[0] ??
        null;

      return {
        rentalProductId: row.id,
        productId: product.id,
        variantId: selectedVariant?.id ?? null,
        productName: product.name,
        variantName: selectedVariant?.name ?? null,
        productSlug: product.slug,
        dailyRate: row.daily_rate === null ? null : Number(row.daily_rate),
        weeklyRate: row.weekly_rate === null ? null : Number(row.weekly_rate),
        monthlyRate: row.monthly_rate === null ? null : Number(row.monthly_rate),
        depositAmount: row.deposit_amount === null ? null : Number(row.deposit_amount),
        imagePath: primary?.storage_path ?? null,
      };
    })
    .filter(Boolean) as Omit<RentableProduct, "availableQuantity" | "inventoryStatus">[];

  const withAvailability = await Promise.all(candidates.map(async (product) => {
    const { data: quantity, error: availabilityError } = await (supabase.rpc as any)("get_rental_available_quantity", {
      p_rental_product_id: product.rentalProductId,
    });
    if (availabilityError) {
      console.error("getRentableProducts availability failed:", availabilityError.message);
      return null;
    }
    const availableQuantity = Number(quantity ?? 0);
    if (availableQuantity <= 0 && !includeUnavailable) return null;
    return {
      ...product,
      availableQuantity,
      inventoryStatus: availableQuantity > 0 ? "in_stock" : "out_of_stock",
    };
  }));

  return withAvailability.filter(Boolean) as RentableProduct[];
}

export async function getRentableProductsForProduct(productId: string): Promise<RentableProduct[]> {
  // Product detail pages should still show a configured rental offer when
  // the item is temporarily out of stock, so customers see its status.
  const products = await getRentableProducts(true);
  return products.filter((product) => product.productId === productId);
}
