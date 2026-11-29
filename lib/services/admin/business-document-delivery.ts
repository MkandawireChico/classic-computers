import "server-only";

import nodemailer from "nodemailer";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/server-admin";
import { getMyPermissions } from "@/lib/auth/permissions";
import { buildBusinessDocumentPdf } from "@/lib/documents/pdf";

const inputSchema = z.string().uuid();
const FROM_EMAIL = "notifications@classiccomputers.mw";

function safeErrorCode(error: unknown): string {
  if (error && typeof error === "object" && "code" in error && typeof error.code === "string") {
    return error.code.slice(0, 80);
  }
  if (error instanceof Error && /^[A-Z0-9_]{1,80}$/.test(error.message)) return error.message;
  return "SMTP_DELIVERY_ERROR";
}

function fillTemplate(template: string, values: Record<string, string>): string {
  return template.replace(/\{([a-z_]+)\}/gi, (match, key: string) => values[key.toLowerCase()] ?? match);
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character] ?? character);
}

export async function emailBusinessDocument(documentId: unknown): Promise<
  { success: true; deliveryId: string }
  | { success: false; error: string }
> {
  const parsed = inputSchema.safeParse(documentId);
  if (!parsed.success) return { success: false, error: "Invalid document reference." };

  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "Sign in before sending customer documents." };

  const { data: document, error: documentError } = await (supabase as any)
    .from("business_documents")
    .select("id,document_type,document_number,source_type,customer_name,customer_email,customer_phone,billing_address,preferred_delivery_method,status,subtotal,discount_amount,discount_reason,taxable_amount,vat_rate,vat_amount,ppda_rate,ppda_amount,grand_total,notes,valid_until,issued_at,created_at")
    .eq("id", parsed.data)
    .maybeSingle();
  if (documentError || !document) return { success: false, error: "Document not found or access denied." };

  const permissions = await getMyPermissions();
  const permission = document.source_type === "order" ? "orders.write"
    : document.source_type === "repair" ? "repairs.write"
    : document.source_type === "rental" ? "rentals.write" : null;
  const canWrite = permission ? permissions.has(permission)
    : ["orders.write", "repairs.write", "rentals.write"].some((key) => permissions.has(key));
  if (!canWrite) return { success: false, error: "You do not have permission to send this document." };

  const allowedStatus = document.document_type === "quotation"
    ? ["issued", "accepted", "rejected"].includes(document.status)
    : ["issued", "partially_paid", "paid", "partially_refunded", "refunded"].includes(document.status);
  if (!allowedStatus) return { success: false, error: "Only issued quotations and invoices can be emailed." };
  if (document.preferred_delivery_method === "whatsapp") {
    return { success: false, error: "This customer requested WhatsApp. WhatsApp Business delivery is not connected, so do not send email without the customer's agreement." };
  }
  const recipient = String(document.customer_email ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
    return { success: false, error: "Add a valid customer email address to the document before sending." };
  }

  const { data: items, error: itemError } = await (supabase as any)
    .from("business_document_items")
    .select("description,quantity,unit_price,line_total")
    .eq("document_id", document.id)
    .order("sort_order", { ascending: true });
  if (itemError || !items?.length) return { success: false, error: "The document line items could not be loaded." };

  const admin = createAdminClient();
  const { data: emailSettings } = await (admin as any).from("site_settings")
    .select("value").eq("key", "document_email_templates").maybeSingle();
  const templates = emailSettings?.value ?? {};
  const { data: previous, error: previousError } = await (admin as any)
    .from("business_document_delivery_attempts")
    .select("attempt_number")
    .eq("document_id", document.id)
    .order("attempt_number", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (previousError) return { success: false, error: "Could not check the document delivery history." };

  const { data: attempt, error: attemptError } = await (admin as any)
    .from("business_document_delivery_attempts")
    .insert({
      document_id: document.id,
      recipient,
      status: "sending",
      attempt_number: Number(previous?.attempt_number ?? 0) + 1,
      initiated_by: user.id,
    })
    .select("id")
    .single();
  if (attemptError || !attempt) {
    return { success: false, error: attemptError?.code === "23505"
      ? "A document email attempt was already started. Refresh the delivery history before trying again."
      : "Could not start document delivery. Refresh and try again." };
  }

  let transport: ReturnType<typeof nodemailer.createTransport> | null = null;
  try {
    const host = process.env.SMTP_HOST?.trim();
    const port = Number(process.env.SMTP_PORT ?? "587");
    const smtpUser = process.env.SMTP_USER?.trim();
    const password = process.env.SMTP_PASSWORD;
    const configuredFrom = (process.env.SMTP_FROM_EMAIL || FROM_EMAIL).trim().toLowerCase();
    if (!host || !Number.isInteger(port) || port < 1 || port > 65535 || !smtpUser || !password || configuredFrom !== FROM_EMAIL) {
      throw new Error("SMTP_CONFIGURATION_INCOMPLETE");
    }

    const pdf = buildBusinessDocumentPdf({
      documentType: document.document_type,
      documentNumber: Number(document.document_number),
      customerName: document.customer_name,
      customerEmail: document.customer_email,
      customerPhone: document.customer_phone,
      billingAddress: document.billing_address,
      issuedAt: document.issued_at,
      createdAt: document.created_at,
      validUntil: document.valid_until,
      notes: document.notes,
      subtotal: Number(document.subtotal),
      discountAmount: Number(document.discount_amount),
      discountReason: document.discount_reason,
      taxableAmount: Number(document.taxable_amount),
      vatRate: Number(document.vat_rate),
      vatAmount: Number(document.vat_amount),
      ppdaRate: Number(document.ppda_rate),
      ppdaAmount: Number(document.ppda_amount),
      grandTotal: Number(document.grand_total),
      items: items.map((item: any) => ({
        description: item.description,
        quantity: Number(item.quantity),
        unitPrice: Number(item.unit_price),
        lineTotal: Number(item.line_total),
      })),
    });

    const isQuotation = document.document_type === "quotation";
    const label = isQuotation ? "Quotation" : "Invoice";
    const placeholders = {
      customer_name: String(document.customer_name),
      document_number: String(document.document_number),
      document_type: label.toLowerCase(),
    };
    const defaultSubject = `${label} {document_number} from Classic Computers`;
    const defaultBody = `Your {document_type} {document_number} is attached as a PDF. Please review the document and contact our team if you need clarification.`;
    const subjectTemplate = String(isQuotation ? templates.quotation_subject ?? defaultSubject : templates.invoice_subject ?? defaultSubject);
    const bodyTemplate = String(isQuotation ? templates.quotation_body ?? defaultBody : templates.invoice_body ?? defaultBody);
    const subject = fillTemplate(subjectTemplate, placeholders).replace(/[\r\n]/g, " ").trim().slice(0, 180);
    const body = fillTemplate(bodyTemplate, placeholders).trim();
    if (!subject || !body) throw new Error("DOCUMENT_EMAIL_TEMPLATE_INVALID");
    const signatureName = String(templates.signature_name ?? "Classic Computers").trim();
    const signatureEmail = String(templates.signature_email ?? "info@classiccomputers.mw").trim();
    const signaturePhone = String(templates.signature_phone ?? "+265 (0) 995837735 / 0 880287483").trim();
    const bodyHtml = body.split(/\n{2,}/).map((paragraph) => `<p style="margin:0 0 14px">${escapeHtml(paragraph).replace(/\n/g, "<br>")}</p>`).join("");
    const html = `<!doctype html><html><body style="margin:0;background:#f3f6fb;font-family:Arial,sans-serif;color:#15243b"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:28px 12px"><tr><td align="center"><table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;background:#fff;border:1px solid #e2e8f0"><tr><td style="padding:28px;background:#08265f;color:#fff"><strong style="font-size:20px">CLASSIC COMPUTERS LLC</strong><p style="margin:8px 0 0;color:#dbeafe;font-size:12px">Technology · Sales · Rentals · Repairs</p></td></tr><tr><td style="padding:28px"><p>Hello ${escapeHtml(placeholders.customer_name)},</p>${bodyHtml}<p style="margin-top:28px">Regards,<br><strong>${escapeHtml(signatureName)}</strong><br>${escapeHtml(signatureEmail)}<br>${escapeHtml(signaturePhone)}</p></td></tr></table></td></tr></table></body></html>`;
    const text = "Hello " + document.customer_name + "\n\n" + body + "\n\nRegards,\n" + signatureName + "\n" + signatureEmail + "\n" + signaturePhone;
    transport = nodemailer.createTransport({
      host, port, secure: port === 465, requireTLS: port !== 465,
      auth: { user: smtpUser, pass: password },
      connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 20000,
    });
    const filename = `${isQuotation ? "Quotation" : "Invoice"}-${document.document_number}.pdf`;
    const result = await transport.sendMail({
      from: `Classic Computers <${FROM_EMAIL}>`,
      to: recipient,
      replyTo: "info@classiccomputers.mw",
      subject, text, html,
      attachments: [{ filename, content: pdf, contentType: "application/pdf" }],
    });
    if (!result.accepted?.some((address: string) => String(address).toLowerCase() === recipient)) {
      throw new Error("SMTP_RECIPIENT_REJECTED");
    }

    const { error: sentUpdateError } = await (admin as any).from("business_document_delivery_attempts")
      .update({ status: "sent", sent_at: new Date().toISOString(), provider_message_id: result.messageId ?? null })
      .eq("id", attempt.id).eq("status", "sending");
    if (sentUpdateError) console.error("Email accepted but delivery history update failed", { deliveryId: attempt.id, code: sentUpdateError.code });
    return { success: true, deliveryId: attempt.id };
  } catch (error) {
    const code = safeErrorCode(error);
    const { error: failedUpdateError } = await (admin as any).from("business_document_delivery_attempts")
      .update({ status: "failed", error_code: code })
      .eq("id", attempt.id).eq("status", "sending");
    if (failedUpdateError) console.error("Failed to mark document email attempt failed", { deliveryId: attempt.id, code: failedUpdateError.code });
    console.error("Business document email failed", { documentId: document.id, deliveryId: attempt.id, code });
    return { success: false, error: code === "SMTP_CONFIGURATION_INCOMPLETE"
      ? "Customer email is not configured. Check the SMTP settings and sender address."
      : "The document email could not be delivered. The attempt is recorded and staff can retry after checking SMTP." };
  } finally {
    transport?.close();
  }
}


export async function emailBusinessDocumentSafely(documentId: unknown): Promise<
  { success: true; deliveryId: string }
  | { success: false; error: string }
> {
  try {
    return await emailBusinessDocument(documentId);
  } catch (error) {
    const code = safeErrorCode(error);
    console.error("Business document email could not start", { code });
    return { success: false, error: "The document email could not be started. The document remains saved. Check the delivery settings and try again." };
  }
}
