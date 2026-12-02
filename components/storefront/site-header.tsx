import Link from "next/link";
import Image from "next/image";
import { getSiteMedia } from "@/lib/data/site-media";
import { getPublicStorageUrl } from "@/lib/storage";
import { MobileNav } from "./mobile-nav";
import { SearchBox } from "./search-box";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getMyPermissions } from "@/lib/auth/permissions";
import { getCartItemCount } from "@/lib/data/cart";
import { SmartHeader } from "./smart-header";

const NAV_LINKS = [
  { href: "/shop", label: "Shop" },
  { href: "/repairs", label: "Repairs" },
  { href: "/rentals", label: "Rentals" },
  { href: "/student-deals", label: "Student deals" },
  { href: "/corporate", label: "Corporate" },
  { href: "/contact", label: "Contact" },
  { href: "/about", label: "About" },
  { href: "/reviews", label: "Reviews" },
];

export async function SiteHeader() {
  const [cartCount, logoMedia, user] = await Promise.all([
    getCartItemCount(),
    getSiteMedia("logo", 1),
    getCurrentUser(),
  ]);
  const logo = logoMedia[0] ?? null;
  const logoUrl = logo ? getPublicStorageUrl("site-media", logo.storage_path) : null;
  const permissions = user ? await getMyPermissions() : new Set<string>();

  return (
    <SmartHeader>
    <header className="cc-page-header">
      <div className="cc-header-announcement border-b border-slate-100 bg-[#f7f9fc]">
        <div className="section-shell flex min-h-8 items-center justify-between gap-3 text-[10px] font-semibold tracking-[0.04em] text-slate-500 sm:text-[11px]">
          <p className="truncate">Computers, ICT equipment and practical support.</p>
          <p className="hidden shrink-0 text-navy-800 sm:block">Blantyre, Malawi</p>
        </div>
      </div>

      <div className="cc-header-main section-shell flex min-h-[4.75rem] items-center justify-between gap-3 py-2 sm:gap-5 lg:min-h-[5.25rem]">
        <Link href={user ? (permissions.size > 0 ? "/admin" : "/account") : "/"} aria-label={user ? (permissions.size > 0 ? "Open staff dashboard" : "Open customer account") : "Classic Computers home"} className="group flex min-w-0 shrink-0 items-center gap-2.5 sm:gap-3">
          {logoUrl ? (
            <span className="relative block h-10 w-[3.5rem] shrink-0 overflow-hidden sm:h-12 sm:w-[4.5rem]">
              <Image src={logoUrl} alt="" fill sizes="72px" className="object-contain object-left" />
            </span>
          ) : (
            <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-navy-950 text-sm font-black tracking-tight text-white sm:h-11 sm:w-11">CC</span>
          )}
          <span className="min-w-0 leading-none">
            <span className="block whitespace-nowrap text-[11px] font-black uppercase tracking-[0.08em] text-navy-950 sm:text-[14px] sm:tracking-[0.13em]">Classic Computers</span>
            <span className="mt-1.5 block text-[8px] font-bold uppercase tracking-[0.17em] text-brand-800 sm:text-[9px]">Technology made practical</span>
          </span>
        </Link>

        <div className="hidden min-w-0 flex-1 justify-center px-5 lg:flex xl:px-10">
          <div className="w-full max-w-[34rem]"><SearchBox /></div>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
          <Link
            href="/account"
            aria-label={user ? "My account" : "Sign in or create an account"}
            className="hidden h-10 items-center gap-2 rounded-xl px-3 text-xs font-bold text-navy-800 transition-colors hover:bg-slate-100 hover:text-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 sm:inline-flex"
          >
            <AccountIcon />
            <span className="hidden xl:inline">{user ? "My account" : "Sign in"}</span>
          </Link>
          <Link
            href="/cart"
            aria-label={`Cart${cartCount > 0 ? `, ${cartCount} item${cartCount === 1 ? "" : "s"}` : ""}`}
            className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-navy-800 transition-all hover:border-brand-300 hover:bg-brand-50 hover:text-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            <CartIcon />
            {cartCount > 0 ? <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-700 px-1 text-[10px] font-bold text-white">{cartCount > 99 ? "99+" : cartCount}</span> : null}
          </Link>
          <MobileNav links={NAV_LINKS} isAuthenticated={Boolean(user)} canAccessAdmin={permissions.size > 0} />
        </div>
      </div>

      <div className="cc-header-desktop-nav hidden border-t border-slate-100 bg-white lg:block">
        <nav aria-label="Primary" className="section-shell flex items-center justify-between gap-1 py-1.5 2xl:py-2">
          {NAV_LINKS.filter((link) => !["/about", "/reviews"].includes(link.href)).map((link) => (
            <Link key={link.href} href={link.href} className="group relative inline-flex min-h-10 items-center justify-center rounded-lg px-3 text-[12px] font-bold text-slate-600 transition-colors hover:bg-slate-50 hover:text-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 xl:px-4 xl:text-[13px]">
              {link.label}
              <span aria-hidden="true" className="absolute inset-x-3 bottom-1 h-0.5 origin-left scale-x-0 rounded-full bg-brand-600 transition-transform duration-200 group-hover:scale-x-100" />
            </Link>
          ))}
        </nav>
      </div>

      <div className="cc-header-search border-t border-slate-100 bg-white px-4 py-2 md:px-6 lg:hidden"><SearchBox /></div>
    </header>
    </SmartHeader>
  );
}

function CartIcon() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M3 3h2l.4 2M7 13h10l3-7H6M7 13L5.4 5M7 13l-1.5 6h11M9 21a1 1 0 100-2 1 1 0 000 2zM18 21a1 1 0 100-2 1 1 0 000 2z" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

function AccountIcon() {
  return <svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 12a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}
