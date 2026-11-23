import Link from "next/link";

const HIGHLIGHTS = [
  {
    href: "/shop",
    eyebrow: "Browse the catalogue",
    title: "Shop in MWK",
    description: "Compare listed products and current prices.",
    icon: (
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
        <path d="M4 7h16l-1.2 13H5.2L4 7Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
        <path d="M9 8V6a3 3 0 0 1 6 0v2" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    href: "/rentals",
    eyebrow: "Flexible equipment options",
    title: "Rental enquiries",
    description: "Ask about equipment and rental periods.",
    icon: (
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
        <rect x="3" y="4" width="18" height="13" rx="1.5" stroke="currentColor" strokeWidth="1.7" />
        <path d="M2 21h20l-2-4H4l-2 4Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    href: "/corporate/enquire",
    eyebrow: "For organisations",
    title: "Request a quotation",
    description: "Send your ICT equipment requirements.",
    icon: (
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
        <path d="M7 3h7l4 4v14H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
        <path d="M14 3v5h5M9 13h6M9 17h6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      </svg>
    ),
  },
];

export function StorefrontHighlights() {
  return (
    <section aria-label="Shop and service shortcuts" className="relative z-10 border-y border-slate-200 bg-white">
      <div className="section-shell grid divide-y divide-slate-200 sm:grid-cols-3 sm:divide-x sm:divide-y-0 lg:py-1">
        {HIGHLIGHTS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="group flex min-w-0 items-center gap-4 px-1 py-5 transition-colors first:sm:pl-0 last:sm:pr-0 sm:px-5 lg:py-5 xl:px-6"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-800 transition-colors group-hover:bg-brand-700 group-hover:text-white">
              {item.icon}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">{item.eyebrow}</span>
              <span className="mt-1 block text-sm font-extrabold text-navy-900 transition-colors group-hover:text-brand-800">{item.title}</span>
              <span className="mt-1 block text-xs leading-5 text-slate-600">{item.description}</span>
            </span>
            <svg viewBox="0 0 20 20" className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-1 group-hover:text-brand-700" fill="none" aria-hidden="true">
              <path d="M3.5 10h13m-5-5 5 5-5 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </Link>
        ))}
      </div>
    </section>
  );
}
