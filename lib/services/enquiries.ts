import "server-only";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/server-admin";
import { generalEnquirySchema, corporateEnquirySchema } from "@/schemas/enquiry";
import {
  deliverAdminEmailForRequest,
  findNotificationRequestId,
} from "@/lib/services/admin-email-outbox";

export type EnquiryResult = { success: true } | { success: false; error: string };
const submissionKeySchema = z.string().uuid();

export async function submitGeneralEnquiry(
  input: unknown,
  submissionKey: string,
): Promise<EnquiryResult> {
  const parsed = generalEnquirySchema.safeParse(input);
  if (!parsed.success)
    return { success: false, error: parsed.error.issues[0]?.message ?? "Please check the form." };
  const parsedKey = submissionKeySchema.safeParse(submissionKey);
  if (!parsedKey.success)
    return { success: false, error: "Please refresh the form and try again." };

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { error } = await (supabase.from("enquiries") as any).insert({
    customer_id: user?.id ?? null,
    submission_key: parsedKey.data,
    name: parsed.data.name,
    phone: parsed.data.phone || null,
    email: parsed.data.email || null,
    topic: parsed.data.topic,
    message: parsed.data.message,
  });
  if (error) {
    console.error("General enquiry insert error:", error);
    if (error.code === "23505") {
      const requestId = await findNotificationRequestId("general_enquiry", parsedKey.data);
      if (requestId) {
        await deliverAdminEmailForRequest("general_enquiry", requestId);
        return { success: true };
      }
    }
    return {
      success: false,
      error: "We couldn't submit your enquiry. Please try again or contact us directly.",
    };
  }
  const requestId = await findNotificationRequestId("general_enquiry", parsedKey.data);
  if (requestId) await deliverAdminEmailForRequest("general_enquiry", requestId);
  return { success: true };
}

export async function submitCorporateEnquiry(
  input: unknown,
  submissionKey: string,
  supportingDocument?: File,
): Promise<EnquiryResult> {
  const parsed = corporateEnquirySchema.safeParse(input);
  if (!parsed.success)
    return { success: false, error: parsed.error.issues[0]?.message ?? "Please check the form." };
  const parsedKey = submissionKeySchema.safeParse(submissionKey);
  if (!parsedKey.success)
    return { success: false, error: "Please refresh the form and try again." };
  const d = parsed.data;

  const existingRequestId = await findNotificationRequestId("corporate_enquiry", parsedKey.data);
  if (existingRequestId) {
    await deliverAdminEmailForRequest("corporate_enquiry", existingRequestId);
    return { success: true };
  }

  let uploadedPath: string | null = null;
  let uploadedName: string | null = null;
  let uploadedType: string | null = null;
  let uploadedSize: number | null = null;
  if (supportingDocument && supportingDocument.size > 0) {
    const extension = supportingDocument.name.split(".").pop()?.toLowerCase() ?? "";
    const allowedTypes: Record<string, string> = {
      pdf: "application/pdf",
      doc: "application/msword",
      docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      xls: "application/vnd.ms-excel",
      xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      csv: "text/csv",
    };
    const expectedType = allowedTypes[extension];
    const receivedType = supportingDocument.type || expectedType;
    const mimeAccepted = receivedType === expectedType || receivedType === "application/octet-stream" || (extension === "csv" && receivedType === "application/vnd.ms-excel");
    if (!expectedType || !mimeAccepted) {
      return { success: false, error: "Upload a PDF, Word document, Excel workbook or CSV equipment schedule." };
    }
    if (supportingDocument.size > 10 * 1024 * 1024) {
      return { success: false, error: "The supporting document must be 10 MB or smaller." };
    }
    const safeName = supportingDocument.name
      .replace(/[\\/]/g, "_")
      .replace(/[^a-zA-Z0-9._ ()-]/g, "_")
      .slice(0, 120);
    const admin = createAdminClient();
    const fileId = crypto.randomUUID();
    uploadedPath = `corporate-enquiries/${parsedKey.data}/${fileId}-${safeName}`;
    uploadedName = safeName;
    uploadedType = expectedType;
    uploadedSize = supportingDocument.size;
    const { error: uploadError } = await admin.storage
      .from("corporate-enquiry-files")
      .upload(uploadedPath, Buffer.from(await supportingDocument.arrayBuffer()), {
        contentType: expectedType,
        upsert: false,
      });
    if (uploadError) {
      console.error("Corporate enquiry attachment upload failed:", uploadError.message);
      return { success: false, error: "The supporting document could not be uploaded. Try again or submit the enquiry without the file." };
    }
  }

  const supabase = createClient();
  const { error } = await (supabase.from("corporate_enquiries") as any).insert({
    submission_key: parsedKey.data,
    organisation_name: d.organisationName,
    contact_person: d.contactPerson,
    phone: d.phone || null,
    email: d.email || null,
    preferred_contact_method: d.preferredContactMethod,
    products_required: d.productsRequired || null,
    equipment_items: d.equipmentItems,
    quantity: d.quantity || null,
    budget: d.budget || null,
    delivery_location: d.deliveryLocation || null,
    additional_requirements: d.additionalRequirements || null,
    supporting_document_path: uploadedPath,
    supporting_document_name: uploadedName,
    supporting_document_type: uploadedType,
    supporting_document_size: uploadedSize,
  });
  if (error) {
    console.error("Corporate enquiry insert error:", error);
    if (uploadedPath) {
      await createAdminClient().storage.from("corporate-enquiry-files").remove([uploadedPath]);
    }
    if (error.code === "23505") {
      const requestId = await findNotificationRequestId("corporate_enquiry", parsedKey.data);
      if (requestId) {
        await deliverAdminEmailForRequest("corporate_enquiry", requestId);
        return { success: true };
      }
    }
    return { success: false, error: "We couldn’t save your enquiry. Please try again or contact our team directly." };
  }
  const requestId = await findNotificationRequestId("corporate_enquiry", parsedKey.data);
  if (requestId) await deliverAdminEmailForRequest("corporate_enquiry", requestId);
  return { success: true };
}
