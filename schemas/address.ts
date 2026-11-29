import { z } from "zod";
import { MALAWI_DISTRICTS_AND_CITIES } from "@/lib/locations/malawi";

export const addressSchema = z.object({
  label: z.string().trim().max(50).optional(),
  line1: z.string().trim().min(3, "Address is required"),
  line2: z.string().trim().max(200).optional(),
  city: z.enum(MALAWI_DISTRICTS_AND_CITIES, { errorMap: () => ({ message: "Select a Malawi district or city." }) }),
  isDefault: z.boolean().optional(),
});

export const addressUpdateSchema = addressSchema.extend({ id: z.string().uuid() });

export type AddressInput = z.infer<typeof addressSchema>;
