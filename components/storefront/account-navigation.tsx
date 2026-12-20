"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

const GROUPS = [
  { title: "Overview", links: [
    ["/account", "Account overview", "home"],
  ] },
  { title: "Discover", links: [
    ["/account/catalog", "Browse products", "bag"],
    ["/account/rentals/browse", "Browse equipment rentals", "calendar"],
    ["/account/wishlist", "Wishlist", "heart"],
  ] },
  { title: "Services", links: [
    ["/account/repairs/new", "Request a repair", "wrench"],
    ["/account/repairs", "Track repairs", "wrench"],
    ["/account/rentals", "My rental requests", "calendar"],
    ["/account/support", "Contact customer care", "message"],
  ] },
  { title: "My activity", links: [
    ["/account/orders", "Orders", "bag"],
    ["/account/quotations", "Quotations", "file"],
    ["/account/invoices", "Invoices", "file"],
    ["/account/reviews", "Product reviews", "star"],
    ["/account/enquiries", "My enquiries", "message"],
    ["/account/notifications", "Notifications", "bell"],
  ] },
  { title: "My account", links: [
    ["/account/profile", "Personal profile", "user"],
    ["/account/addresses", "Saved addresses", "pin"],
    ["/account/settings", "Password & security", "settings"],
    ["/account/student-verification", "Student verification", "cap"],
    ["/account/referrals", "Referrals", "users"],
  ] },
] as const;

function Icon({ name }: { name: string }) {
  const paths: Record<string, string> = {
    home: "M3 10 12 3l9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1V10Z",
    user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21a8 8 0 0 1 16 0",
    pin: "M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0ZM12 10h.01",
    settings: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm0-6v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42",
    bag: "M5 8h14l1 13H4L5 8Zm4 0a3 3 0 0 1 6 0",
    wrench: "m14 6 4-4a5 5 0 0 1-6 7l-8 8a2 2 0 1 0 3 3l8-8a5 5 0 0 0 7-6l-4 4-4-4Z",
    calendar: "M4 5h16v16H4zM8 3v4m8-4v4M4 10h16",
    message: "M20 11.5a8 8 0 0 1-8 8 9 9 0 0 1-4-.9L3 20l1.4-4.1A8 8 0 1 1 20 11.5Z",
    cap: "m2 9 10-5 10 5-10 5L2 9Zm4 2v5c3.5 3 8.5 3 12 0v-5m4-2v6",
    users: "M9 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM2 21a7 7 0 0 1 14 0m1-16a4 4 0 0 1 0 8m1 2a6 6 0 0 1 4 6",
    heart: "M20.8 8.6c0 5.2-8.8 11-8.8 11S3.2 13.8 3.2 8.6A4.6 4.6 0 0 1 12 6.5a4.6 4.6 0 0 1 8.8 2.1Z",
    compare: "M8 4H4v16h4M16 4h4v16h-4M9 8h6m-6 4h6m-6 4h6",
    bell: "M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9Zm4 13h4",
    file: "M7 3h7l5 5v13H7zM14 3v6h5M10 13h6m-6 4h6",
    star: "m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9L12 3Z",
    building: "M3 21h18M5 21V5l7-3v19m7 0V9l-7-4M9 9v.01M9 13v.01M9 17v.01M15 13v.01M15 17v.01",
  };
  return <svg aria-hidden="true" className="h-[18px] w-[18px] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name] ?? paths.home} /></svg>;
}

function isActivePath(pathname: string, href: string): boolean {
  const matchingHrefs = GROUPS.flatMap((group) => group.links.map(([linkHref]) => linkHref))
    .filter((linkHref) => pathname === linkHref || (linkHref !== "/account" && pathname.startsWith(`${linkHref}/`)));
  const mostSpecificHref = matchingHrefs.sort((a, b) => b.length - a.length)[0];
  return mostSpecificHref === href;
}

export function AccountNavigation() {
  const pathname = usePathname() ?? "/account";
  const [isOpen, setIsOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const panel = panelRef.current;
    const trigger = triggerRef.current;
    const focusable = () => panel?.querySelectorAll<HTMLElement>('a[href], button:not([disabled])');
    focusable()?.[0]?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
      if (event.key === "Tab") {
        const elements = focusable();
        if (!elements?.length) return;
        const first = elements[0], last = elements[elements.length - 1];
        if (!first || !last) return;
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
      trigger?.focus();
    };
  }, [isOpen]);

  useEffect(() => setIsOpen(false), [pathname]);

  return (
    <div className="relative z-30 mb-5 sm:mb-7">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-[0_5px_20px_rgba(15,45,90,0.05)] sm:px-5">
        <div className="min-w-0">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-blue-700">Customer workspace</p>
          <p className="mt-0.5 text-sm font-semibold text-slate-700">Everything you need, in one place.</p>
        </div>
        <button ref={triggerRef} type="button" aria-haspopup="dialog" aria-expanded={isOpen} aria-controls="customer-account-menu" onClick={() => setIsOpen(value => !value)} className="inline-flex min-h-11 items-center gap-2.5 rounded-xl bg-blue-700 px-4 text-sm font-extrabold text-white shadow-[0_7px_18px_rgba(29,78,216,0.2)] transition-colors hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2">
          <svg aria-hidden="true" className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
          Account menu
          <svg aria-hidden="true" className={`h-4 w-4 transition-transform ${isOpen ? "rotate-180" : ""}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg>
        </button>
      </div>
      {isOpen ? (
        <div className="fixed inset-0 z-50">
          <button type="button" aria-label="Close account menu" onClick={() => setIsOpen(false)} className="absolute inset-0 bg-slate-950/55 backdrop-blur-[2px]" />
          <div ref={panelRef} id="customer-account-menu" role="dialog" aria-modal="true" aria-label="Customer account menu" className="absolute inset-x-0 top-0 max-h-[88dvh] overflow-y-auto rounded-b-[1.6rem] border border-slate-200 bg-white p-4 pt-5 shadow-2xl sm:inset-x-6 sm:top-6 sm:rounded-[1.6rem] sm:p-6 lg:inset-x-[8%] lg:top-10 lg:p-8">
            <div className="mb-6 flex items-start justify-between gap-4 border-b border-slate-100 pb-5">
              <div><p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-blue-700">Classic Computers</p><h2 className="mt-1 text-xl font-extrabold tracking-tight text-slate-950 sm:text-2xl">Your customer portal</h2><p className="mt-1 text-sm text-slate-500">Shop, request services and manage everything linked to your account.</p></div>
              <button type="button" onClick={() => setIsOpen(false)} aria-label="Close account menu" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-xl text-slate-600 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600">×</button>
            </div>
            <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-5">
              {GROUPS.map(group => (
                <section key={group.title}>
                  <h3 className="mb-3 text-[10px] font-extrabold uppercase tracking-[0.16em] text-slate-400">{group.title}</h3>
                  <ul className="space-y-1.5">
                    {group.links.map(([href, label, icon]) => {
                      const selected = isActivePath(pathname, href);
                      return <li key={href}><Link href={href} aria-current={selected ? "page" : undefined} onClick={() => setIsOpen(false)} className={`flex min-h-11 items-center gap-3 rounded-xl px-3 py-2 text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${selected ? "bg-blue-700 text-white shadow-sm" : "text-slate-700 hover:bg-blue-50 hover:text-blue-800"}`}><Icon name={icon} /><span className="min-w-0 flex-1">{label}</span>{selected ? <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-white" /> : null}</Link></li>;
                    })}
                  </ul>
                </section>
              ))}
            </div>
            <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
              <p className="text-xs text-slate-500">Explore services, follow activity and manage your account in one workspace.</p>
              <button type="button" onClick={() => setIsOpen(false)} className="min-h-10 rounded-lg px-4 text-sm font-bold text-blue-800 hover:bg-blue-50">Close menu</button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
