"use server";

import { revalidatePath } from "next/cache";
import * as rentalService from "@/lib/services/admin/rentals";
import { issueRentalInvoice } from "@/lib/services/admin/business-documents";
import { emailBusinessDocumentSafely } from "@/lib/services/admin/business-document-delivery";

export async function updateRentalStatusAction(input: unknown) {
  const result = await rentalService.updateRentalStatus(input);
  if (result.success && typeof input === "object" && input && "bookingId" in input) {
    revalidatePath(`/admin/rentals/${(input as any).bookingId}`);
    revalidatePath("/admin/rentals");
    revalidatePath("/admin/inventory");
    revalidatePath(`/account/rentals/${(input as any).bookingId}`);
    revalidatePath("/account/rentals");
  }
  return result;
}

export async function updateRentalInternalNotesAction(input: unknown) {
  const result = await rentalService.updateRentalInternalNotes(input);
  if (result.success && typeof input === "object" && input && "bookingId" in input) {
    revalidatePath(`/admin/rentals/${(input as any).bookingId}`);
  }
  return result;
}

export async function setRentalChargeAction(input: unknown) {
  const result = await rentalService.setRentalCharge(input);
  if (result.success && typeof input === "object" && input && "bookingId" in input) {
    revalidatePath(`/admin/rentals/${(input as any).bookingId}`);
    revalidatePath("/admin/rentals");
    revalidatePath(`/account/rentals/${(input as any).bookingId}`);
    revalidatePath("/account/rentals");
  }
  return result;
}

export async function recordRentalPaymentAction(input: unknown) {
  const result = await rentalService.recordRentalPayment(input);
  if (result.success && typeof input === "object" && input && "bookingId" in input) {
    revalidatePath(`/admin/rentals/${(input as any).bookingId}`);
    revalidatePath("/admin/rentals");
    revalidatePath(`/account/rentals/${(input as any).bookingId}`);
    revalidatePath("/account/rentals");
    revalidatePath("/admin/invoices");
    revalidatePath("/account/invoices");
  }
  return result;
}

export async function recordRentalConditionAction(input: unknown) {
  const result = await rentalService.recordRentalCondition(input);
  if (result.success && typeof input === "object" && input && "bookingId" in input) {
    revalidatePath(`/admin/rentals/${(input as any).bookingId}`);
  }
  return result;
}

export async function issueRentalInvoiceAction(input: unknown) {
  const result = await issueRentalInvoice(input);
  if (result.success && result.documentId) {
    const delivery = await emailBusinessDocumentSafely(result.documentId);
    if (!delivery.success) console.info("Rental invoice email not sent automatically", { documentId: result.documentId });
    revalidatePath(`/admin/documents/${result.documentId}`);
  }
  if (result.success && typeof input === "object" && input && "bookingId" in input) {
    const bookingId = (input as any).bookingId;
    revalidatePath(`/admin/rentals/${bookingId}`);
    revalidatePath("/admin/invoices");
    revalidatePath("/account/invoices");
  }
  return result;
}
