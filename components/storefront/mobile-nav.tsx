"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";

export function MobileNav({
  links,
  isAuthenticated,
  canAccessAdmin,
}: {
  links: { href: string; label: string }[];
  isAuthenticated: boolean;
  canAccessAdmin: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [portalRoot, setPortalRoot] = useState<HTMLElement | null>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  const shopLinks = links.filter((link) =>
    ["/", "/shop", "/shop/laptop-computers"].includes(link.href),
  );
  const serviceLinks = links.filter((link) =>
    ["/rentals", "/repairs", "/student-deals", "/corporate"].includes(link.href),
  );
  const infoLinks = links.filter((link) =>
    ["/about", "/contact", "/reviews"].includes(link.href),
  );

  useEffect(() => {
    setPortalRoot(document.body);
  }, []);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    const menuButton = menuButtonRef.current;
    document.body.style.overflow = "hidden";

    const getFocusableElements = () =>
      Array.from(
        dialogRef.current?.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ) ?? [],
      );

    getFocusableElements()[0]?.focus();

    function handleDialogKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        return;
      }

      if (event.key !== "Tab") return;
      const focusable = getFocusableElements();
      if (focusable.length === 0) {
        event.preventDefault();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) return;
      const active = document.activeElement;

      if (event.shiftKey && (active === first || !dialogRef.current?.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    }

    window.addEventListener("keydown", handleDialogKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleDialogKeyDown);
      menuButton?.focus();
    };
  }, [open]);

  return (
    <div className="lg:hidden">
      <button
        ref={menuButtonRef}
        type="button"
        aria-expanded={open}
        aria-controls="mobile-nav-panel"
        aria-label={open ? "Close menu" : "Open menu"}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-surface-border bg-white text-navy-900 shadow-sm transition-colors hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
      >
        {open ? <CloseIcon /> : <MenuIcon />}
      </button>

      {open && portalRoot
        ? createPortal(
            <>
              <button
                type="button"
                aria-label="Close navigation backdrop"
                className="fixed inset-0 z-50 bg-navy-950/35 backdrop-blur-sm"
                onClick={() => setOpen(false)}
              />
              <div
                id="mobile-nav-panel"
                ref={dialogRef}
                role="dialog"
                aria-modal="true"
                aria-label="Store navigation"
                className="fixed inset-x-0 bottom-0 top-[10.5rem] z-[60] flex flex-col overflow-hidden border-b border-surface-border bg-[#f5f8fc] shadow-2xl shadow-navy-950/20"
              >
                <div className="flex shrink-0 items-center justify-between border-b border-white/10 bg-navy-950 px-4 py-4">
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-cyan-300">Classic Computers</p>
                    <p className="mt-1 text-lg font-bold tracking-tight text-white">Explore our store</p>
                  </div>
                  <button
                    type="button"
                    aria-label="Close navigation"
                    onClick={() => setOpen(false)}
                    className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/20 px-3 text-sm font-semibold text-white transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
                  >
                    Close
                    <CloseIcon />
                  </button>
                </div>
                <nav
                  aria-label="Mobile"
                  className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-4"
                >
                  <div className="rounded-2xl border border-surface-border bg-surface-muted p-3">
                    <p className="mb-2 px-3 text-xs font-bold uppercase tracking-wider text-navy-800">
                      Account
                    </p>
                    <div className="grid grid-cols-2 gap-1">
                      {isAuthenticated ? (
                        <Link
                          href="/account"
                          onClick={() => setOpen(false)}
                          className="flex min-h-11 min-w-0 items-center gap-2 rounded-xl px-2 py-2 text-sm font-semibold text-navy-800 transition-colors hover:bg-brand-50 hover:text-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
                        >
                          <AccountIcon />
                          My Account
                        </Link>
                      ) : (
                        <>
                          <Link
                            href="/sign-in"
                            onClick={() => setOpen(false)}
                            className="flex min-h-11 items-center justify-center rounded-xl px-2 py-2 text-sm font-semibold text-navy-800 transition-colors hover:bg-brand-50 hover:text-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
                          >
                            Sign In
                          </Link>
                          <Link
                            href="/sign-up"
                            onClick={() => setOpen(false)}
                            className="flex min-h-11 items-center justify-center rounded-xl bg-brand-600 px-2 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
                          >
                            Create Account
                          </Link>
                        </>
                      )}
                      {isAuthenticated && canAccessAdmin ? (
                        <Link
                          href="/admin"
                          onClick={() => setOpen(false)}
                          className="flex min-h-11 min-w-0 items-center justify-center rounded-xl px-2 py-2 text-center text-sm font-semibold text-navy-800 transition-colors hover:bg-brand-50 hover:text-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
                        >
                          Staff Dashboard
                        </Link>
                      ) : null}
                    </div>
                  </div>

                  {shopLinks.length > 0 ? (
                    <div className="rounded-2xl border border-surface-border bg-white p-3">
                      <p className="mb-2 px-3 text-xs font-bold uppercase tracking-wider text-brand-800">
                        Shop
                      </p>
                      <div className="flex flex-col gap-1">
                        {shopLinks.map((link) => (
                          <Link
                            key={link.href}
                            href={link.href}
                            onClick={() => setOpen(false)}
                            className="flex min-h-11 items-center rounded-xl px-3 py-3 text-base font-semibold text-navy-800 transition-colors hover:bg-brand-50 hover:text-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
                          >
                            {link.label}
                          </Link>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {serviceLinks.length > 0 ? (
                    <div className="rounded-2xl border border-surface-border bg-white p-3">
                      <p className="mb-2 px-3 text-xs font-bold uppercase tracking-wider text-brand-700">
                        Services
                      </p>
                      <div className="flex flex-col gap-1">
                        {serviceLinks.map((link) => (
                          <Link
                            key={link.href}
                            href={link.href}
                            onClick={() => setOpen(false)}
                            className="rounded-xl px-3 py-3 text-base font-semibold text-navy-800 transition-colors hover:bg-brand-50 hover:text-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
                          >
                            {link.label}
                          </Link>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {infoLinks.length > 0 ? (
                    <div className="rounded-2xl border border-surface-border bg-white p-3">
                      <p className="mb-2 px-3 text-xs font-bold uppercase tracking-wider text-navy-800">
                        Information
                      </p>
                      <div className="flex flex-col gap-1">
                        {infoLinks.map((link) => (
                          <Link
                            key={link.href}
                            href={link.href}
                            onClick={() => setOpen(false)}
                            className="rounded-xl px-3 py-3 text-base font-semibold text-navy-800 transition-colors hover:bg-brand-50 hover:text-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
                          >
                            {link.label}
                          </Link>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </nav>
              </div>
            </>,
            portalRoot,
          )
        : null}
    </div>
  );
}

function AccountIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 12a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function MenuIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M4 7h16M4 12h16M4 17h16"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M6 6l12 12M18 6L6 18"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}
