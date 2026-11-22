import { requirePermission } from "@/lib/auth/permissions";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { listAllSiteMedia } from "@/lib/services/admin/site-media";
import { SiteMediaManager } from "@/components/admin/site-media-manager";

export default async function AdminSiteMediaPage() {
  await requirePermission("settings.write");
  const items = await listAllSiteMedia();

  return (
    <div>
      <AdminPageHeader eyebrow="Content · Storefront assets" title="Site Media" description="Manage images and video assets used across the customer-facing website." />
      <p className="mb-5 max-w-3xl text-sm leading-6 text-slate-500">
        Upload the homepage hero background, then add multiple images for rentals, corporate enquiries, repairs and the shop location. Promotion images and videos belong in the Promotions placement. You can activate or deactivate assets without deleting them. Product photos stay on each product&apos;s own page.
      </p>
      <SiteMediaManager items={items} />
    </div>
  );
}
