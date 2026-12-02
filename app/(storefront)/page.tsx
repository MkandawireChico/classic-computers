import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getMyPermissions } from "@/lib/auth/permissions";
import { Hero } from "@/components/storefront/hero";
import { PromotionsSection } from "@/components/storefront/promotions-section";
import { FeaturedProductsSection } from "@/components/storefront/featured-products-section";
import { CategorySection } from "@/components/storefront/category-section";
import { CorporateSupplySection } from "@/components/storefront/corporate-supply-section";
import { ServicesSection } from "@/components/storefront/services-section";
import { ReviewsSection } from "@/components/storefront/reviews-section";
import { getCategories } from "@/lib/data/categories";
import { getFeaturedProducts } from "@/lib/data/products";

export const metadata: Metadata = {
  title: "Laptops, Computers & ICT Equipment in Blantyre",
  description:
    "Shop laptops and ICT equipment from Classic Computers in Blantyre, Malawi. Browse products, explore services, or request a business quotation.",
  alternates: { canonical: "/" },
  openGraph: {
    title: "Laptops, Computers & ICT Equipment in Blantyre | Classic Computers",
    description:
      "Shop laptops and ICT equipment from Classic Computers in Blantyre, Malawi, or request a business quotation.",
    url: "/",
    type: "website",
    siteName: "Classic Computers LLC",
    locale: "en_MW",
  },
};

export default async function HomePage() {
  const user = await getCurrentUser();
  if (user) {
    const permissions = await getMyPermissions();
    redirect(permissions.size > 0 ? "/admin" : "/account");
  }

  const [categories, featuredProducts] = await Promise.all([
    getCategories(),
    getFeaturedProducts(16),
  ]);

  return (
    <>
      <Hero fallbackProduct={featuredProducts[0]} />
      <PromotionsSection />
      <CategorySection categories={categories} />
      <FeaturedProductsSection products={featuredProducts.slice(0, 4)} />
      <ServicesSection />
      <CorporateSupplySection />
      <ReviewsSection />
    </>
  );
}
