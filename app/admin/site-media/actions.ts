"use server";

import { revalidatePath } from "next/cache";
import * as siteMediaService from "@/lib/services/admin/site-media";

export async function registerSiteMediaUploadAction(
  placement: string,
  storagePath: string,
  mimeType: string,
  fileSize: number,
  altText: string,
  title: string,
) {
  const result = await siteMediaService.registerSiteMediaUpload(
    placement,
    storagePath,
    mimeType,
    fileSize,
    altText,
    title,
  );
  if (result.success) {
    revalidatePath("/admin/site-media");
    revalidatePath("/", "layout");
  }
  return result;
}

export async function toggleSiteMediaActiveAction(id: string, isActive: boolean) {
  const result = await siteMediaService.toggleSiteMediaActive(id, isActive);
  if (result.success) {
    revalidatePath("/admin/site-media");
    revalidatePath("/", "layout");
  }
  return result;
}

export async function deleteSiteMediaAction(id: string) {
  const result = await siteMediaService.deleteSiteMedia(id);
  if (result.success) {
    revalidatePath("/admin/site-media");
    revalidatePath("/", "layout");
  }
  return result;
}
