"use server";

import { submitCorporateEnquiry } from "@/lib/services/enquiries";

export async function submitCorporateEnquiryAction(input: unknown, submissionKey: string, supportingDocument?: File) {
  return submitCorporateEnquiry(input, submissionKey, supportingDocument);
}
