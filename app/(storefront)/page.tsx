import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getMyPermissions } from "@/lib/auth/permissions";
import { getCategories } from "@/lib/data/categories";
import { formatCategoryName } from "@/lib/format/category";
import { ShopSearch } from "@/components/storefront/shop-search";

export const metadata: Metadata = {
  title: "Classic Computers | Find Your Technology",
  description: "Search laptops, computers and ICT equipment from Classic Computers in Malawi.",
  alternates: { canonical: "/" },
};

export default async function HomePage() {
  const user = await getCurrentUser();
  if (user) {
    const permissions = await getMyPermissions();
    if (permissions.size > 0) redirect("/admin");
  }

  const categories = await getCategories();
  const topCategories = categories.filter((category) => category.parent_id === null && category.name.trim() && category.slug.trim()).slice(0, 6);

  return (
    <main className="flex min-h-[calc(100svh-13rem)] flex-col items-center bg-white px-4 pb-16 pt-16 sm:pt-24 lg:min-h-[calc(100svh-14rem)] lg:pt-32">
      <div className="mx-auto flex w-full max-w-3xl flex-col items-center text-center">
        <p className="text-xs font-bold uppercase tracking-[0.24em] text-brand-800">CLASSIC COMPUTERS</p>
        <h1 className="mt-5 max-w-2xl text-3xl font-semibold leading-tight tracking-[-0.045em] text-navy-950 sm:text-5xl">
          What are you looking for?
        </h1>
        <p className="mt-4 max-w-xl text-sm leading-6 text-slate-500 sm:text-base">
          Find laptops, computers and ICT equipment for work, study and everyday use.
        </p>

        <div className="mt-9 w-full rounded-full border border-slate-200 bg-white p-2 shadow-[0_8px_35px_-18px_rgba(15,23,42,0.28)] transition-shadow focus-within:shadow-[0_10px_38px_-16px_rgba(15,23,42,0.24)] sm:mt-10">
          <ShopSearch initialQuery="" />
        </div>
        <p className="mt-3 text-xs text-slate-400">Search by product, brand or model</p>

        {topCategories.length > 0 ? (
          <nav aria-label="Popular categories" className="mt-9 flex max-w-full flex-wrap items-center justify-center gap-2">
            {topCategories.map((category) => (
              <Link
                key={category.id}
                href={`/shop/${category.slug}`}
                className="inline-flex min-h-10 items-center rounded-full border border-slate-200 px-4 text-xs font-medium text-slate-600 transition-colors hover:border-brand-300 hover:bg-brand-50 hover:text-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              >
                {formatCategoryName(category.name)}
              </Link>
            ))}
          </nav>
        ) : null}

        <div className="mt-12 flex flex-wrap items-center justify-center gap-x-6 gap-y-3 text-xs font-semibold text-slate-500">
          <Link href="/shop" className="hover:text-brand-800">Browse all products <span aria-hidden="true">→</span></Link>
          <Link href="/corporate" className="hover:text-brand-800">Business and bulk orders</Link>
          <Link href="/contact" className="hover:text-brand-800">Need help?</Link>
        </div>
      </div>
    </main>
  );
}
