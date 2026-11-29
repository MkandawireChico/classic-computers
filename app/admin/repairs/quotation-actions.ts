"use server";

import { revalidatePath } from "next/cache";
import { createRepairQuotation } from "@/lib/services/admin/business-documents";
import { emailBusinessDocumentSafely } from "@/lib/services/admin/business-document-delivery";

export async function createRepairQuotationAction(input: unknown) {
  const result = await createRepairQuotation(input);
  if (result.success && result.documentId) {
    const delivery = await emailBusinessDocumentSafely(result.documentId);
    if (!delivery.success) console.info("Repair quotation email not sent automatically", { documentId: result.documentId });
  }
  if (result.success && typeof input === "object" && input && "ticketId" in input) {
    revalidatePath(`/admin/repairs/${(input as any).ticketId}`);
    revalidatePath("/admin/documents");
    revalidatePath("/account/quotations");
    revalidatePath("/account/invoices");
    if (result.documentId) revalidatePath(`/admin/documents/${result.documentId}`);
  }
  return result;
}
