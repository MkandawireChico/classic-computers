import Link from "next/link";

const HIGHLIGHTS = [
  {
    href: "/shop",
    number: "01",
    label: "Retail & wholesale",
    title: "Computers and ICT equipment",
    description: "Browse equipment for work, study and business.",
  },
  {
    href: "/rentals",
    number: "02",
    label: "Flexible equipment",
    title: "Rental enquiries",
    description: "Ask about equipment, rental periods and availability.",
  },
  {
    href: "/repairs",
    number: "03",
    label: "Technical assistance",
    title: "Repairs and after-sales",
    description: "Get support from the team beyond the point of sale.",
  },
];

export function StorefrontHighlights() {
  return (
    <section aria-label="Classic Computers retail and support services" className="relative z-10 overflow-hidden bg-navy-950 text-white">
      <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 w-1/3 bg-[radial-gradient(ellipse_at_100%_50%,rgba(22,139,206,0.22),transparent_68%)]" />
      <div className="section-shell relative grid divide-y divide-white/15 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {HIGHLIGHTS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="group flex min-w-0 items-start gap-4 py-6 transition-colors first:sm:pl-0 last:sm:pr-0 sm:px-5 lg:py-7 xl:px-7"
          >
            <span className="pt-1 font-mono text-xs font-semibold tracking-[0.12em] text-cyan-300">{item.number}</span>
            <span className="min-w-0 flex-1">
              <span className="block text-[9px] font-bold uppercase tracking-[0.18em] text-slate-400 sm:text-[10px]">{item.label}</span>
              <span className="mt-2 block text-base font-bold tracking-[-0.02em] text-white transition-colors group-hover:text-cyan-200 sm:text-lg">{item.title}</span>
              <span className="mt-1.5 block max-w-xs text-xs leading-5 text-slate-300 sm:text-[13px]">{item.description}</span>
            </span>
            <span aria-hidden="true" className="mt-1 text-lg text-cyan-300 transition-transform group-hover:translate-x-1">↗</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
