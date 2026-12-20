import type { ReactNode } from "react";

export function AccountPageHeader({
  eyebrow = "Your account",
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <header className="relative mb-6 flex flex-col gap-4 overflow-hidden rounded-2xl border border-blue-100 bg-white px-5 py-5 shadow-[0_10px_30px_rgba(15,55,120,0.045)] sm:flex-row sm:items-end sm:justify-between sm:px-7 sm:py-6">
      <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-16 h-44 w-44 rounded-full border-[22px] border-blue-50" />
      <div className="relative min-w-0">
        <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-blue-700">{eyebrow}</p>
        <h1 className="mt-1.5 text-2xl font-extrabold tracking-[-0.04em] text-slate-950 sm:text-3xl">{title}</h1>
        <p className="mt-1.5 max-w-2xl text-sm leading-6 text-slate-600">{description}</p>
      </div>
      {action ? <div className="relative shrink-0">{action}</div> : null}
    </header>
  );
}
