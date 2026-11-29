import { notFound } from "next/navigation";
import { getMyPermissions } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/server-admin";
import { AdminDetailHeader } from "@/components/admin/admin-detail-header";
import { BusinessQuotationBuilder } from "@/components/admin/business-quotation-builder";

export default async function NewBusinessQuotationPage({ searchParams }: { searchParams: { enquiryId?: string } }) {
  const permissions = await getMyPermissions();
  if (!permissions.has("orders.write") && !permissions.has("rentals.write")) notFound();

  const supabase = createClient();
  const [{ data: products }, { data: rentalRows }, customerResult, enquiryResult] = await Promise.all([
    (supabase.from("products") as any)
      .select("id,name,sku,base_price,sale_price,product_variants(id,name,sku,price,sale_price,status,is_default)")
      .eq("status", "published")
      .order("name")
      .limit(1000),
    permissions.has("rentals.write")
      ? (supabase.from("rental_products") as any)
        .select("id,product_id,variant_id,daily_rate,weekly_rate,monthly_rate,products(name,sku,status),product_variants(name,sku,status)")
        .eq("is_available", true)
        .eq("products.status", "published")
      : Promise.resolve({ data: [] }),
    permissions.has("customers.read")
      ? (supabase.from("customers") as any).select("id,profiles(full_name,phone)").order("created_at", { ascending: false }).limit(250)
      : Promise.resolve({ data: [] }),
    searchParams.enquiryId && /^[0-9a-f-]{36}$/i.test(searchParams.enquiryId)
      ? (supabase.from("corporate_enquiries") as any).select("organisation_name,contact_person,phone,email,delivery_location,products_required,equipment_items,additional_requirements").eq("id", searchParams.enquiryId).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  const productIds = (products ?? []).map((product: any) => product.id);
  const { data: inventoryRows } = productIds.length
    ? await (createAdminClient().from("inventory") as any).select("product_id,variant_id,quantity_on_hand,quantity_reserved,status").in("product_id", productIds)
    : { data: [] };
  const availableStock = (productId: string, variantId?: string) => {
    const row = (inventoryRows ?? []).find((item: any) => item.product_id === productId && (item.variant_id ?? null) === (variantId ?? null));
    return row && ["in_stock", "low_stock"].includes(row.status)
      ? Math.max(0, Number(row.quantity_on_hand) - Number(row.quantity_reserved))
      : 0;
  };

  const productOptions = (products ?? []).flatMap((product: any) => {
    const variants = (product.product_variants ?? []).filter((variant: any) => variant.status === "active");
    if (variants.length) return variants.map((variant: any) => ({
      id: variant.id,
      label: `${product.name} · ${variant.name || variant.sku || product.sku}`,
      description: `${product.name}${variant.name ? ` · ${variant.name}` : ""}`,
      unitPrice: Number(variant.sale_price ?? variant.price),
      availableQuantity: availableStock(product.id, variant.id),
      productId: product.id,
      variantId: variant.id,
    }));
    return [{ id: product.id, label: `${product.name} · ${product.sku}`, description: product.name, unitPrice: Number(product.sale_price ?? product.base_price), availableQuantity: availableStock(product.id), productId: product.id }];
  });

  const rentalOptions = (rentalRows ?? []).flatMap((rental: any) => {
    if (rental.products?.status !== "published" || (rental.variant_id && rental.product_variants?.status !== "active")) return [];
    const productName = rental.products?.name ?? "Rental equipment";
    const variantName = rental.product_variants?.name;
    const label = `${productName}${variantName ? ` · ${variantName}` : ""}`;
    return [
      rental.daily_rate ? { id: `${rental.id}:daily`, sourceId: rental.id, productId: rental.product_id, variantId: rental.variant_id ?? undefined, label: `${label} · Daily`, description: `${label} rental (daily rate)`, unitPrice: Number(rental.daily_rate) } : null,
      rental.weekly_rate ? { id: `${rental.id}:weekly`, sourceId: rental.id, productId: rental.product_id, variantId: rental.variant_id ?? undefined, label: `${label} · Weekly`, description: `${label} rental (weekly rate)`, unitPrice: Number(rental.weekly_rate) } : null,
      rental.monthly_rate ? { id: `${rental.id}:monthly`, sourceId: rental.id, productId: rental.product_id, variantId: rental.variant_id ?? undefined, label: `${label} · Monthly`, description: `${label} rental (monthly rate)`, unitPrice: Number(rental.monthly_rate) } : null,
    ].filter(Boolean);
  });

  const enquiry = enquiryResult.data;
  const initialCustomer = enquiry ? {
    name: enquiry.organisation_name,
    phone: enquiry.phone ?? "",
    email: enquiry.email ?? "",
    billingAddress: enquiry.delivery_location ?? "",
    notes: [
      `Corporate enquiry contact: ${enquiry.contact_person}`,
      enquiry.products_required ? `Requested equipment: ${enquiry.products_required}` : "",
      enquiry.additional_requirements ? `Additional requirements: ${enquiry.additional_requirements}` : "",
      "Stock is checked again when the quotation is issued. Items are not reserved until an order is confirmed.",
    ].filter(Boolean).join("\n\n"),
  } : undefined;

  const requestedItems = Array.isArray(enquiry?.equipment_items) ? enquiry.equipment_items : [];
  const initialLines = requestedItems.map((requested: any) => {
    const name = String(requested.item ?? "").trim().toLocaleLowerCase();
    const candidates = productOptions.filter((option: any) => {
      const product = (products ?? []).find((row: any) => row.id === option.productId);
      const variant = (product?.product_variants ?? []).find((row: any) => row.id === option.variantId);
      return [product?.name, product?.sku, variant?.name, variant?.sku].some((value) => String(value ?? "").trim().toLocaleLowerCase() === name);
    });
    const exact = candidates.length === 1 ? candidates[0] : null;
    if (!exact || (exact.availableQuantity ?? 0) < Number(requested.quantity)) return null;
    return { description: exact.description, quantity: Number(requested.quantity), unitPrice: exact.unitPrice, optionId: exact.id, productId: exact.productId, variantId: exact.variantId };
  });
  const matchedLines = initialLines.filter(Boolean);
  const unmatchedItems = requestedItems.filter((_: any, index: number) => !initialLines[index]).map((item: any) => String(item.item));
  const matchSummary = requestedItems.length ? { matched: matchedLines.length, total: requestedItems.length, unmatched: unmatchedItems } : undefined;

  const customers = (customerResult.data ?? []).map((customer: any) => ({
    id: customer.id,
    name: customer.profiles?.full_name || `Customer ${customer.id.slice(0, 8)}`,
    phone: customer.profiles?.phone ?? null,
  }));

  return (
    <div className="space-y-6">
      <AdminDetailHeader eyebrow="Commerce · Customer documents" title="New quotation" description="Prepare a product sales or equipment rental quotation. Catalogue prices remain VAT-exclusive." backHref="/admin/documents" backLabel="Back to documents" />
      <BusinessQuotationBuilder products={productOptions} rentals={rentalOptions as any} customers={customers} allowSales={permissions.has("orders.write")} allowRentals={permissions.has("rentals.write")} initialCustomer={initialCustomer} corporateEnquiryId={enquiry ? searchParams.enquiryId : undefined} initialLines={matchedLines as any} matchSummary={matchSummary} />
    </div>
  );
}
