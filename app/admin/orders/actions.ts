"use server";

import { revalidatePath } from "next/cache";
import * as orderService from "@/lib/services/admin/orders";
import { emailBusinessDocumentSafely } from "@/lib/services/admin/business-document-delivery";
import { issueOrderInvoice } from "@/lib/services/admin/business-documents";

export async function updateOrderStatusAction(input: unknown) {
  const result = await orderService.updateOrderStatus(input);
  if (result.success && typeof input === "object" && input && "orderId" in input) {
    revalidatePath(`/admin/orders/${(input as any).orderId}`);
    revalidatePath("/admin/orders");
  }
  return result;
}

export async function updateInternalNotesAction(orderId: string, notes: string) {
  const result = await orderService.updateInternalNotes(orderId, notes);
  if (result.success) revalidatePath(`/admin/orders/${orderId}`);
  return result;
}

export async function saveCourierDispatchAction(input: unknown) {
  const result = await orderService.saveCourierDispatch(input);
  if (result.success && typeof input === "object" && input && "orderId" in input) {
    const orderId = (input as any).orderId;
    revalidatePath(`/admin/orders/${orderId}`);
    revalidatePath("/admin/orders");
    revalidatePath("/account/orders");
  }
  return result;
}

export async function recordPaymentTransactionAction(input: unknown) {
  const result = await orderService.recordPaymentTransaction(input);
  if (result.success && typeof input === "object" && input && "orderId" in input) {
    revalidatePath(`/admin/orders/${(input as any).orderId}`);
    revalidatePath("/admin/orders");
    revalidatePath("/admin/invoices");
    revalidatePath("/account/invoices");
  }
  return result;
}

export async function issueOrderInvoiceAction(input: unknown) {
  const result = await issueOrderInvoice(input);
  if (result.success && result.documentId) {
    const delivery = await emailBusinessDocumentSafely(result.documentId);
    if (!delivery.success) console.info("Order invoice email not sent automatically", { documentId: result.documentId });
    revalidatePath(`/admin/documents/${result.documentId}`);
  }
  if (result.success && typeof input === "object" && input && "orderId" in input) {
    const orderId = (input as any).orderId;
    revalidatePath(`/admin/orders/${orderId}`);
    revalidatePath("/admin/invoices");
    revalidatePath("/account/invoices");
  }
  return result;
}


export async function saveOrderFulfilmentItemCheckAction(input: unknown) {
  const result = await orderService.saveOrderFulfilmentItemCheck(input);
  if (result.success) {
    revalidatePath("/admin/orders");
  }
  return result;
}

export async function completeOrderPackingAction(orderId: string) {
  const result = await orderService.completeOrderPacking(orderId);
  if (result.success) {
    revalidatePath(`/admin/orders/${orderId}`);
    revalidatePath("/admin/orders");
  }
  return result;
}
