import { SiteHeader } from "@/components/storefront/site-header";
import { SiteFooter } from "@/components/storefront/site-footer";
import { BackButton } from "@/components/navigation/back-button";
import { StorefrontAssistant } from "@/components/storefront/storefront-assistant";
import { CompareBar } from "@/components/product/compare-bar";
import { StorefrontChrome } from "@/components/storefront/storefront-chrome";
import { getSiteMedia } from "@/lib/data/site-media";
import { getPublicStorageUrl } from "@/lib/storage";

export default async function StorefrontLayout({ children }: { children: React.ReactNode }) {
  const logoMedia = await getSiteMedia("logo", 1);
  const logoUrl = logoMedia[0] ? getPublicStorageUrl("site-media", logoMedia[0].storage_path) : null;

  return (
    <StorefrontChrome
      header={<><SiteHeader /><BackButton /></>}
      footer={<SiteFooter />}
      assistant={<StorefrontAssistant logoUrl={logoUrl} />}
    >
      {children}
      <CompareBar />
    </StorefrontChrome>
  );
}
