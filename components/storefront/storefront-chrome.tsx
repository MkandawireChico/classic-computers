"use client";

import { usePathname } from "next/navigation";

export function StorefrontChrome({
  header,
  footer,
  assistant,
  children,
}: {
  header: React.ReactNode;
  footer: React.ReactNode;
  assistant: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname() ?? "/";
  const isCustomerAccount = pathname === "/account" || pathname.startsWith("/account/");

  if (isCustomerAccount) {
    return <div className="min-h-screen bg-slate-50"><main className="min-h-screen">{children}</main></div>;
  }

  return (
    <div className="flex min-h-screen flex-col">
      {header}
      <main className="flex-1">{children}</main>
      {footer}
      {assistant}
    </div>
  );
}
