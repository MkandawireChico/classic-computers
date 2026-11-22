"use server";

import { revalidatePath } from "next/cache";
import * as promotionsService from "@/lib/services/admin/promotions";

export async function createPromotionAction(formData: FormData) {
  const result = await promotionsService.createPromotion({
    mediaId: formData.get("mediaId")?.toString() ?? "",
    title: formData.get("title")?.toString() ?? "",
    description: formData.get("description")?.toString() ?? "",
    ctaLabel: formData.get("ctaLabel")?.toString() ?? "",
    ctaUrl: formData.get("ctaUrl")?.toString() ?? "",
    startsAt: formData.get("startsAt")?.toString() ?? "",
    endsAt: formData.get("endsAt")?.toString() ?? "",
    displayOrder: Number(formData.get("displayOrder") ?? 0),
    isActive: formData.get("isActive") === "on",
  });
  if (result.success) {
    revalidatePath("/admin/promotions");
    revalidatePath("/", "layout");
  }
  return result;
}

export async function setPromotionActiveAction(id: string, isActive: boolean) {
  const result = await promotionsService.setPromotionActive(id, isActive);
  if (result.success) {
    revalidatePath("/admin/promotions");
    revalidatePath("/", "layout");
  }
  return result;
}

export async function deletePromotionAction(id: string) {
  const result = await promotionsService.deletePromotion(id);
  if (result.success) {
    revalidatePath("/admin/promotions");
    revalidatePath("/", "layout");
  }
  return result;
}
