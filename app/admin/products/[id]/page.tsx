import { notFound, redirect } from "next/navigation";
import { AuthorizationError, requirePermission } from "@/lib/auth/permissions";
import { getAdminProductById, getAdminRentalConfigurations, getSpecDefinitionsForType } from "@/lib/data/admin/products";
import { getMyPermissions } from "@/lib/auth/permissions";
import { getBrands } from "@/lib/data/brands";
import { getCategories } from "@/lib/data/categories";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { ProductForm } from "@/components/admin/product-form";
import { VariantsManager } from "@/components/admin/variants-manager";
import { SpecificationsManager } from "@/components/admin/specifications-manager";
import { ImagesManager } from "@/components/admin/images-manager";
import { RentalSettingsManager } from "@/components/admin/rental-settings-manager";
import { AdminDetailHeader } from "@/components/admin/admin-detail-header";
import { DeleteProductButton } from "@/components/admin/delete-product-button";

export default async function EditProductPage({ params }: { params: { id: string } }) {
  try {
    await requirePermission("products.read");
  } catch (error) {
    if (error instanceof AuthorizationError) {
      redirect(`/sign-in?redirectTo=/admin/products/${params.id}`);
    }
    throw error;
  }

  const [product, brands, categories, permissions] = await Promise.all([
    getAdminProductById(params.id),
    getBrands(),
    getCategories(),
    getMyPermissions(),
  ]);
  if (!product) notFound();

  const canManageRentals = permissions.has("products.write") && permissions.has("rentals.write");
  const [specDefinitions, rentalConfigurations] = await Promise.all([
    getSpecDefinitionsForType(product.product_type),
    canManageRentals ? getAdminRentalConfigurations(product.id) : Promise.resolve([]),
  ]);
  const rentalTargets = product.variants.length > 0
    ? product.variants.map((variant) => ({
        variantId: variant.id,
        label: variant.name,
        status: variant.status,
        inventoryQuantity: variant.inventory?.quantity_on_hand ?? 0,
        isDefault: variant.is_default,
      }))
    : [{
        variantId: null,
        label: product.name,
        status: product.status,
        inventoryQuantity: product.inventory?.quantity_on_hand ?? 0,
        isDefault: true,
      }];

  const editorSections = [
    { href: "#product-information", label: "Details" },
    { href: "#product-variants", label: `Configurations (${product.variants.length})` },
    { href: "#product-rentals", label: "Rental" },
    { href: "#product-specifications", label: "Specifications" },
    { href: "#product-images", label: "Photos" },
  ];

  return (
    <main className="space-y-6">
      <AdminDetailHeader
        eyebrow="Commerce · Catalogue"
        title={product.name}
        description={`SKU ${product.sku}. Manage product information, variants, specifications, images and rental settings.`}
        backHref="/admin/products"
        backLabel="Back to products"
      />

      {permissions.has("products.delete") ? (
        <div className="flex justify-end rounded-2xl border border-rose-100 bg-rose-50/50 p-3 sm:p-4">
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center sm:gap-4">
            <p className="text-xs leading-5 text-slate-600">Remove this listing from the catalogue. Products with order history are archived.</p>
            <DeleteProductButton productId={product.id} productName={product.name} />
          </div>
        </div>
      ) : null}

      <nav aria-label="Product editor sections" className="sticky top-2 z-30 -mx-1 overflow-x-auto rounded-2xl border border-slate-200 bg-white/95 p-2 shadow-sm backdrop-blur">
        <div className="flex min-w-max gap-2">
          {editorSections.map((section) => (
            <a
              key={section.href}
              href={section.href}
              className="inline-flex min-h-10 items-center rounded-xl px-3 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-100 hover:text-navy-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              {section.label}
            </a>
          ))}
        </div>
      </nav>

      <section id="product-information" aria-label="Product information" className="scroll-mt-24">
        <Card>
          <CardHeader>
            <CardTitle>Product information</CardTitle>
          </CardHeader>
          <ProductForm
            initial={{
              id: product.id,
              name: product.name,
              slug: product.slug,
              sku: product.sku,
              brandId: product.brand_id,
              categoryId: product.category_id,
              productType: product.product_type,
              condition: product.condition,
              description: product.description,
              basePrice: product.base_price,
              salePrice: product.sale_price,
              warrantyText: product.warranty_text,
              status: product.status,
              isFeatured: product.is_featured,
              seoTitle: product.seo_title,
              seoDescription: product.seo_description,
            }}
            brands={brands}
            categories={categories}
          />
        </Card>
      </section>

      <section id="product-variants" aria-label="Product configurations" className="scroll-mt-24">
        <Card>
          <CardHeader>
            <CardTitle>Configurations and stock</CardTitle>
          </CardHeader>
          <VariantsManager product={product} />
        </Card>
      </section>

      <section id="product-rentals" aria-label="Product rental settings" className="scroll-mt-24">
        <Card>
          <CardHeader>
            <CardTitle>Rental settings</CardTitle>
          </CardHeader>
          <RentalSettingsManager
            productId={product.id}
            targets={rentalTargets}
            configurations={rentalConfigurations}
            canManage={canManageRentals}
          />
        </Card>
      </section>

      <section id="product-specifications" aria-label="Product specifications" className="scroll-mt-24">
        <Card>
          <CardHeader>
            <CardTitle>Specifications</CardTitle>
          </CardHeader>
          <SpecificationsManager product={product} specDefinitions={specDefinitions as any} />
        </Card>
      </section>

      <section id="product-images" aria-label="Product photos" className="scroll-mt-24">
        <Card>
          <CardHeader>
            <CardTitle>Product photos</CardTitle>
          </CardHeader>
          <ImagesManager product={product} />
        </Card>
      </section>
    </main>
  );
}
