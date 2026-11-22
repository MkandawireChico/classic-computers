import { requirePermission } from "@/lib/auth/permissions";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { listAllSiteMedia } from "@/lib/services/admin/site-media";
import { listAdminPromotions } from "@/lib/services/admin/promotions";
import { PromotionsManager } from "@/components/admin/promotions-manager";

export default async function AdminPromotionsPage() {
  await requirePermission("settings.write");
  const [media, promotions] = await Promise.all([listAllSiteMedia(), listAdminPromotions()]);

  return (
    <div className="space-y-5">
      <AdminPageHeader eyebrow="Content · Campaigns" title="Promotions" description="Create and schedule image or video campaigns for the public website." />
      <PromotionsManager media={media} promotions={promotions} />
    </div>
  );
}
