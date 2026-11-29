import { z } from "zod";
import { MALAWI_DISTRICTS_AND_CITIES } from "@/lib/locations/malawi";

export const generalEnquirySchema = z
  .object({
    name: z.string().trim().min(2, "Name is required").max(120, "Name is too long"),
    phone: z.string().trim().max(30).optional(),
    email: z.string().trim().email("Enter a valid email").optional().or(z.literal("")),
    topic: z.enum([
      "product",
      "stock",
      "pricing",
      "rental",
      "repair",
      "corporate",
      "order_assistance",
      "other",
    ]),
    message: z.string().trim().min(5, "Message is required").max(2000, "Message must be 2,000 characters or fewer"),
  })
  .refine((data) => Boolean(data.phone || data.email), {
    message: "Enter a phone number or email address so we can reply.",
    path: ["phone"],
  });

export const corporateEnquirySchema = z.object({
  organisationName: z.string().trim().min(2, "Organisation name is required").max(160, "Organisation name must be 160 characters or fewer"),
  contactPerson: z.string().trim().min(2, "Contact person is required").max(120, "Contact name must be 120 characters or fewer"),
  phone: z.string().trim().min(6, "Enter a valid phone number").max(30, "Phone number must be 30 characters or fewer").optional().or(z.literal("")),
  email: z.string().trim().email("Enter a valid email").max(254, "Email address is too long").optional().or(z.literal("")),
  preferredContactMethod: z.enum(["email", "whatsapp"]).default("email"),
  productsRequired: z.string().trim().min(5, "Describe the equipment or products you need").max(4000, "Equipment schedule must be 4,000 characters or fewer"),
  equipmentItems: z.array(z.object({
    item: z.string().trim().min(1).max(120),
    quantity: z.coerce.number().int().positive().max(1000000),
    specifications: z.string().trim().max(240).default(""),
  })).min(1).max(8),
  quantity: z.coerce.number().int().positive().max(1000000, "Quantity is too large").optional(),
  budget: z.coerce.number().finite().positive().max(1000000000000, "Budget is too large").optional(),
  deliveryLocation: z.enum(MALAWI_DISTRICTS_AND_CITIES).optional(),
  additionalRequirements: z.string().trim().max(1000, "Additional requirements must be 1,000 characters or fewer").optional(),
}).superRefine((data, context) => {
  if (data.preferredContactMethod === "email" && !data.email) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: "Enter an email address for the selected response method.", path: ["email"] });
  }
  if (data.preferredContactMethod === "whatsapp" && !data.phone) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: "Enter a WhatsApp number for the selected response method.", path: ["phone"] });
  }
  const equipmentQuantity = data.equipmentItems.reduce((total, item) => total + item.quantity, 0);
  if (equipmentQuantity > 1000000) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: "The combined equipment quantity must not exceed 1,000,000 units.", path: ["equipmentItems"] });
  }
  if (data.quantity !== undefined && data.quantity !== equipmentQuantity) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: "The equipment total does not match the submitted quantity.", path: ["quantity"] });
  }
});
