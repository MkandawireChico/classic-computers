import "server-only";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/server-admin";
import { requirePermission, AuthorizationError, getMyPermissions } from "@/lib/auth/permissions";
import { calculateDocumentPricing } from "@/lib/documents/pricing";
import type { ServiceResult } from "@/lib/services/admin/repairs";


async function hasDocumentWritePermission(sourceType: string): Promise<boolean> {
  const keys = sourceType === "order" ? ["orders.write"]
    : sourceType === "rental" ? ["rentals.write"]
    : sourceType === "repair" ? ["repairs.write"]
    : ["orders.write", "repairs.write", "rentals.write"];
  const permissions = await getMyPermissions();
  return keys.some((key) => permissions.has(key));
}

const lineSchema = z.object({
  description: z.string().trim().min(2).max(240),
  quantity: z.coerce.number().positive().max(100000),
  unitPrice: z.coerce.number().min(0).max(999999999),
});
const quotationSchema = z.object({
  ticketId: z.string().uuid(),
  lines: z.array(lineSchema).min(1).max(30),
  discountAmount: z.coerce.number().min(0).default(0),
  discountReason: z.string().trim().max(300).optional().default(""),
  notes: z.string().trim().max(2000).optional().default(""),
  validUntil: z.string().date().optional(),
});

export async function createRepairQuotation(input: unknown): Promise<ServiceResult & { documentId?: string; documentNumber?: number }> {
  const parsed = quotationSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: "Check the quotation details and try again." };

  try {
    await requirePermission("repairs.write");
  } catch (error) {
    if (error instanceof AuthorizationError) return { success: false, error: "You don't have permission to issue repair quotations." };
    throw error;
  }

  const d = parsed.data;
  if (d.discountAmount > 0 && d.discountReason.length < 3) {
    return { success: false, error: "A reason is required for every discount." };
  }

  let pricing;
  try {
    pricing = calculateDocumentPricing({
      lines: d.lines,
      discountAmount: d.discountAmount,
      vatRate: 17.5,
      ppdaRate: 1,
    });
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Invalid quotation values." };
  }

  const supabase = createClient();
  const { data: ticket, error: ticketError } = await (supabase.from("repair_tickets") as any)
    .select("id,ticket_number,customer_id,guest_name,guest_phone,guest_email,device_type,brand,model,status,customers ( profiles ( full_name ) )")
    .eq("id", d.ticketId)
    .maybeSingle();
  if (ticketError || !ticket) return { success: false, error: "Repair ticket not found." };
  if (["completed", "cancelled"].includes(ticket.status)) {
    return { success: false, error: "A quotation cannot be issued for a completed or cancelled repair." };
  }

  const { data: document, error: documentError } = await (((supabase as any).from("business_documents") as any) as any)
    .insert({
      document_type: "quotation",
      source_type: "repair",
      source_id: ticket.id,
      customer_id: ticket.customer_id,
      customer_name: ticket.guest_name || ticket.customers?.profiles?.full_name || "Customer",
      customer_email: ticket.guest_email,
      customer_phone: ticket.guest_phone,
      status: "draft",
      subtotal: pricing.subtotal,
      discount_amount: pricing.discountAmount,
      discount_reason: d.discountAmount > 0 ? d.discountReason : null,
      taxable_amount: pricing.taxableAmount,
      vat_rate: pricing.vatRate,
      vat_amount: pricing.vatAmount,
      ppda_rate: pricing.ppdaRate,
      ppda_amount: pricing.ppdaAmount,
      grand_total: pricing.grandTotal,
      notes: d.notes || null,
      valid_until: d.validUntil || null,
    })
    .select("id,document_number")
    .single();

  if (documentError || !document) {
    console.error("createRepairQuotation document insert failed:", documentError?.message);
    return { success: false, error: "Could not create the quotation. Check the document migration is installed." };
  }

  const items = d.lines.map((line, index) => ({
    document_id: document.id,
    description: line.description,
    quantity: line.quantity,
    unit_price: line.unitPrice,
    line_total: Math.round(line.quantity * line.unitPrice * 100) / 100,
    sort_order: index,
  }));
  const { error: itemError } = await (((supabase as any).from("business_document_items") as any) as any).insert(items);
  if (itemError) {
    console.error("createRepairQuotation item insert failed:", itemError.message);
    return { success: false, error: "The quotation was saved as a draft, but its line items could not be saved. Contact an administrator before retrying." };
  }

  const { error: issueError } = await ((supabase as any).from("business_documents") as any)
    .update({ status: "issued", issued_at: new Date().toISOString() })
    .eq("id", document.id)
    .eq("status", "draft");
  if (issueError) {
    return { success: false, error: "The quotation was saved as a draft but could not be issued." };
  }

  await (supabase.from("repair_tickets") as any)
    .update({ quote_amount: pricing.grandTotal })
    .eq("id", ticket.id);

  return { success: true, documentId: document.id, documentNumber: Number(document.document_number) };
}


const convertSchema = z.object({ quotationId: z.string().uuid() });

export async function convertAcceptedQuotationToInvoice(input: unknown): Promise<ServiceResult & { invoiceId?: string; invoiceNumber?: number }> {
  const parsed = convertSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: "Invalid quotation reference." };
  const supabase = createClient();
  const { data, error } = await (supabase as any).rpc("convert_accepted_quotation_to_invoice", {
    p_quotation_id: parsed.data.quotationId,
  });
  if (error) {
    console.error("convertAcceptedQuotationToInvoice failed:", { code: error.code, message: error.message });
    const message = String(error.message ?? "").toLowerCase();
    if (message.includes("quotation not found")) return { success: false, error: "Quotation not found." };
    if (message.includes("only customer-accepted")) return { success: false, error: "Only customer-accepted quotations can become invoices." };
    if (message.includes("no saved line items")) return { success: false, error: "The quotation has no saved line items." };
    if (message.includes("write permission")) return { success: false, error: "You don't have permission to invoice this quotation." };
    return { success: false, error: "Could not convert the quotation. Check the atomic invoice conversion migration and refresh the page." };
  }
  const invoice = Array.isArray(data) ? data[0] : data;
  if (!invoice?.invoice_id) return { success: false, error: "The invoice was not returned. Check the document list before retrying." };
  return { success: true, invoiceId: invoice.invoice_id, invoiceNumber: Number(invoice.invoice_number) };
}

const transactionSchema = z.object({
  documentId: z.string().uuid(),
  transactionType: z.enum(["payment", "refund"]),
  amount: z.coerce.number().positive().max(999999999),
  provider: z.string().trim().min(2).max(80),
  providerReference: z.string().trim().min(3).max(120),
  providerChecked: z.literal(true),
  notes: z.string().trim().max(500).optional().default(""),
});

export async function recordBusinessDocumentTransaction(input: unknown): Promise<ServiceResult> {
  const parsed = transactionSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: "Check the payment details and try again." };

  const supabase = createClient();
  const { data: document, error: documentError } = await ((supabase as any).from("business_documents") as any)
    .select("id,document_type,source_type")
    .eq("id", parsed.data.documentId)
    .maybeSingle();
  if (documentError || !document || document.document_type !== "invoice") {
    return { success: false, error: "Invoice not found." };
  }

  if (!(await hasDocumentWritePermission(document.source_type))) {
    return { success: false, error: "You don't have permission to record transactions for this invoice." };
  }

  const { error } = await ((supabase as any).from("business_document_transactions") as any).insert({
    document_id: parsed.data.documentId,
    transaction_type: parsed.data.transactionType,
    amount: parsed.data.amount,
    currency: "MWK",
    provider: parsed.data.provider,
    provider_reference: parsed.data.providerReference,
    provider_checked: parsed.data.providerChecked,
    notes: parsed.data.notes || null,
  });
  if (error) {
    console.error("recordBusinessDocumentTransaction failed:", error.message);
    return { success: false, error: error.message.includes("outstanding") || error.message.includes("Refund") || error.message.includes("blocked")
      ? error.message
      : "The transaction was not recorded. Check the reference and confirm the provider account." };
  }
  return { success: true };
}


const businessQuotationSchema = z.object({
  corporateEnquiryId: z.string().uuid().optional(),
  sourceType: z.enum(["order", "rental"]),
  sourceId: z.string().uuid().optional(),
  customerId: z.string().uuid().optional(),
  customerName: z.string().trim().min(2).max(160),
  customerEmail: z.string().trim().email().max(254).optional().or(z.literal("")),
  customerPhone: z.string().trim().max(40).optional().or(z.literal("")),
  billingAddress: z.string().trim().max(500).optional().default(""),
  lines: z.array(lineSchema.extend({ productId: z.string().uuid().optional(), variantId: z.string().uuid().optional() })).min(1).max(40),
  discountAmount: z.coerce.number().min(0).default(0),
  discountReason: z.string().trim().max(300).optional().default(""),
  notes: z.string().trim().max(2000).optional().default(""),
  validUntil: z.string().date().optional(),
});

export async function createBusinessQuotation(input: unknown): Promise<ServiceResult & { documentId?: string; documentNumber?: number }> {
  const parsed = businessQuotationSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: "Check the customer and quotation details." };
  const d = parsed.data;

  const permission = d.sourceType === "rental" ? "rentals.write" : "orders.write";
  try {
    await requirePermission(permission);
  } catch (error) {
    if (error instanceof AuthorizationError) return { success: false, error: "You don't have permission to create this quotation." };
    throw error;
  }

  if (d.discountAmount > 0 && d.discountReason.length < 3) {
    return { success: false, error: "A reason is required for every discount." };
  }

  let preferredDeliveryMethod: "email" | "whatsapp" = "email";
  const adminClient = createAdminClient();
  if (d.corporateEnquiryId) {
    const { data: enquiry, error: enquiryError } = await (adminClient.from("corporate_enquiries") as any)
      .select("id,preferred_contact_method").eq("id", d.corporateEnquiryId).maybeSingle();
    if (enquiryError || !enquiry) return { success: false, error: "The originating corporate enquiry could not be found." };
    preferredDeliveryMethod = enquiry.preferred_contact_method === "whatsapp" ? "whatsapp" : "email";
  }

  let quotationLines = d.lines;
  if (d.sourceType === "order") {
    const catalogueLines = d.lines.filter((line) => line.productId);
    if (catalogueLines.length) {
      const admin = adminClient;
      const productIds = [...new Set(catalogueLines.map((line) => line.productId as string))];
      const [{ data: products, error: productError }, { data: variants, error: variantError }, { data: stockRows, error: stockError }] = await Promise.all([
        (admin.from("products") as any).select("id,status,base_price,sale_price").in("id", productIds),
        (admin.from("product_variants") as any).select("id,product_id,status,price,sale_price").in("product_id", productIds),
        (admin.from("inventory") as any).select("product_id,variant_id,quantity_on_hand,quantity_reserved,status").in("product_id", productIds),
      ]);
      if (productError || variantError || stockError) {
        console.error("Corporate quotation stock validation failed:", productError?.message, variantError?.message, stockError?.message);
        return { success: false, error: "Stock availability could not be confirmed. Refresh and try again." };
      }

      const requiredQuantities = new Map<string, number>();
      for (const line of catalogueLines) {
        const stockKey = `${line.productId}:${line.variantId ?? "base"}`;
        requiredQuantities.set(stockKey, (requiredQuantities.get(stockKey) ?? 0) + line.quantity);
      }

      try {
        quotationLines = d.lines.map((line) => {
        if (!line.productId) return line;
        const product = (products ?? []).find((row: any) => row.id === line.productId);
        if (!product || product.status !== "published") {
          throw new Error("A selected catalogue product is no longer available. Refresh the quotation.");
        }
        const variant = line.variantId
          ? (variants ?? []).find((row: any) => row.id === line.variantId && row.product_id === line.productId)
          : null;
        if (line.variantId && (!variant || variant.status !== "active")) {
          throw new Error("A selected product configuration is no longer available. Refresh the quotation.");
        }
        if (!line.variantId && (variants ?? []).some((row: any) => row.product_id === line.productId && row.status === "active")) {
          throw new Error("Select an active configuration for each product with options.");
        }
        const currentPrice = Number(variant
          ? (variant.sale_price ?? variant.price)
          : (product.sale_price ?? product.base_price));
        if (Math.abs(currentPrice - line.unitPrice) > 0.01) {
          throw new Error("A catalogue price has changed. Refresh the quotation before issuing it.");
        }
        if (!Number.isInteger(line.quantity)) {
          throw new Error("Catalogue product quantities must be whole numbers.");
        }
        const stock = (stockRows ?? []).find((row: any) =>
          row.product_id === line.productId && (row.variant_id ?? null) === (line.variantId ?? null)
        );
        const available = stock ? Number(stock.quantity_on_hand) - Number(stock.quantity_reserved) : 0;
        const requiredQuantity = requiredQuantities.get(`${line.productId}:${line.variantId ?? "base"}`) ?? line.quantity;
        if (!stock || !["in_stock", "low_stock"].includes(stock.status) || available < requiredQuantity) {
          throw new Error(`Insufficient available stock for ${line.description}. Required across matching lines: ${requiredQuantity}. Available: ${Math.max(0, available)}.`);
        }
        return { ...line, unitPrice: currentPrice };
        });
      } catch (error) {
        return { success: false, error: error instanceof Error ? error.message : "Could not validate catalogue stock." };
      }
    }
  }

  let pricing;
  try {
    pricing = calculateDocumentPricing({ lines: quotationLines, discountAmount: d.discountAmount, vatRate: 17.5, ppdaRate: 1 });
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Invalid quotation values." };
  }

  const supabase = createClient();
  const { data: document, error } = await ((supabase as any).from("business_documents") as any).insert({
    document_type: "quotation",
    source_type: d.sourceType,
    source_id: d.sourceId || null,
    corporate_enquiry_id: d.corporateEnquiryId || null,
    preferred_delivery_method: preferredDeliveryMethod,
    customer_id: d.customerId || null,
    customer_name: d.customerName,
    customer_email: d.customerEmail || null,
    customer_phone: d.customerPhone || null,
    billing_address: d.billingAddress || null,
    status: "draft",
    subtotal: pricing.subtotal,
    discount_amount: pricing.discountAmount,
    discount_reason: d.discountAmount > 0 ? d.discountReason : null,
    taxable_amount: pricing.taxableAmount,
    vat_rate: pricing.vatRate,
    vat_amount: pricing.vatAmount,
    ppda_rate: pricing.ppdaRate,
    ppda_amount: pricing.ppdaAmount,
    grand_total: pricing.grandTotal,
    notes: d.notes || null,
    valid_until: d.validUntil || null,
  }).select("id,document_number").single();

  if (error || !document) {
    console.error("createBusinessQuotation failed:", error?.message);
    return { success: false, error: "Could not create the quotation. Check the document migration and customer details." };
  }

  const rows = quotationLines.map((line, index) => ({
    document_id: document.id,
    description: line.description,
    quantity: line.quantity,
    unit_price: line.unitPrice,
    line_total: Math.round(line.quantity * line.unitPrice * 100) / 100,
    sort_order: index,
    product_id: line.productId || null,
    variant_id: line.variantId || null,
  }));
  const { error: lineError } = await ((supabase as any).from("business_document_items") as any).insert(rows);
  if (lineError) {
    console.error("createBusinessQuotation line insert failed:", lineError.message);
    return { success: false, error: "The quotation draft was created but its line items could not be saved. Contact an administrator before retrying." };
  }

  const { error: issueError } = await ((supabase as any).from("business_documents") as any)
    .update({ status: "issued", issued_at: new Date().toISOString() })
    .eq("id", document.id)
    .eq("status", "draft");
  if (issueError) return { success: false, error: "The quotation draft exists but could not be issued." };

  if (d.corporateEnquiryId) {
    const { error: enquiryUpdateError } = await (adminClient.from("corporate_enquiries") as any)
      .update({ status: "quoted" }).eq("id", d.corporateEnquiryId);
    if (enquiryUpdateError) console.error("Corporate enquiry status update failed after quotation issue:", enquiryUpdateError.message);
  }

  return { success: true, documentId: document.id, documentNumber: Number(document.document_number) };
}

export async function issueRentalInvoice(input: unknown): Promise<ServiceResult & { documentId?: string; documentNumber?: number }> {
  const parsed = z.object({ bookingId: z.string().uuid() }).safeParse(input);
  if (!parsed.success) return { success: false, error: "Invalid rental reference." };
  try { await requirePermission("rentals.write"); }
  catch (error) {
    if (error instanceof AuthorizationError) return { success: false, error: "You don't have permission to issue rental invoices." };
    throw error;
  }
  const supabase = createClient();
  const { data, error } = await (supabase as any).rpc("issue_rental_invoice", { p_booking_id: parsed.data.bookingId });
  if (error) {
    console.error("issueRentalInvoice failed:", { code: error.code, message: error.message });
    const message = error.message.toLowerCase();
    if (message.includes("set the agreed rental charge")) return { success: false, error: "Set the agreed rental charge before issuing an invoice." };
    if (message.includes("approve the rental")) return { success: false, error: "Approve the rental before issuing an invoice." };
    if (message.includes("rental booking not found")) return { success: false, error: "Rental booking not found." };
    if (message.includes("permission")) return { success: false, error: "You don't have permission to issue rental invoices." };
    return { success: false, error: "Could not issue the rental invoice. Check the business document migration and refresh the page." };
  }
  const invoice = Array.isArray(data) ? data[0] : data;
  if (!invoice?.document_id) return { success: false, error: "The invoice was not returned. Refresh and check the document list before retrying." };
  return { success: true, documentId: invoice.document_id, documentNumber: Number(invoice.document_number) };
}

export async function issueOrderInvoice(input: unknown): Promise<ServiceResult & { documentId?: string; documentNumber?: number }> {
  const parsed = z.object({ orderId: z.string().uuid() }).safeParse(input);
  if (!parsed.success) return { success: false, error: "Invalid order reference." };
  try { await requirePermission("orders.write"); }
  catch (error) {
    if (error instanceof AuthorizationError) return { success: false, error: "You don't have permission to issue order invoices." };
    throw error;
  }
  const supabase = createClient();
  const { data, error } = await (supabase as any).rpc("issue_order_invoice", { p_order_id: parsed.data.orderId });
  if (error) {
    console.error("issueOrderInvoice failed:", { code: error.code, message: error.message });
    const message = error.message.toLowerCase();
    if (message.includes("order has no items")) return { success: false, error: "This order has no items to invoice." };
    if (message.includes("order not found")) return { success: false, error: "Order not found." };
    if (message.includes("permission")) return { success: false, error: "You don't have permission to issue order invoices." };
    return { success: false, error: "Could not issue the order invoice. Check the invoice workflow migration and refresh the page." };
  }
  const invoice = Array.isArray(data) ? data[0] : data;
  if (!invoice?.document_id) return { success: false, error: "The invoice was not returned. Check the invoice list before retrying." };
  return { success: true, documentId: invoice.document_id, documentNumber: Number(invoice.document_number) };
}
