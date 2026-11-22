import Link from "next/link";
import { getBusinessInfo, getHours } from "@/lib/data/site-settings";

const FOOTER_COLUMNS = [
  {
    title: "Shop",
    links: [
      { href: "/shop", label: "All products" },
      { href: "/shop?q=laptop", label: "Laptops" },
    ],
  },
  {
    title: "Services",
    links: [
      { href: "/rentals", label: "Equipment rentals" },
      { href: "/repairs", label: "Repairs and support" },
      { href: "/repairs/track", label: "Track a repair" },
      { href: "/student-deals", label: "Student deals" },
      { href: "/corporate", label: "Corporate supply" },
    ],
  },
  {
    title: "Help and information",
    links: [
      { href: "/about", label: "About us" },
      { href: "/contact", label: "Contact" },
      { href: "/faq", label: "FAQ" },
      { href: "/reviews", label: "Customer reviews" },
      { href: "/delivery", label: "Delivery and collection" },
      { href: "/warranty", label: "Warranty" },
      { href: "/returns", label: "Returns" },
      { href: "/privacy", label: "Privacy policy" },
      { href: "/terms", label: "Terms and conditions" },
    ],
  },
];

export async function SiteFooter() {
  const [businessInfo, hours] = await Promise.all([getBusinessInfo(), getHours()]);
  const directionsUrl = businessInfo?.address
    ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${businessInfo.name}, ${businessInfo.address}`)}`
    : null;
  const contactPhones = [
    ...new Set(
      [businessInfo?.phone, businessInfo?.phone_alt].filter(
        (value): value is string => Boolean(value),
      ),
    ),
  ];

  return (
    <footer className="bg-[#10243a] text-slate-300">
      <div className="border-b border-white/10">
        <div className="section-shell flex flex-col gap-5 py-8 sm:flex-row sm:items-center sm:justify-between sm:py-9">
          <div className="max-w-2xl">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-cyan-300">Classic Computers · Blantyre</p>
            <h2 className="mt-2 text-xl font-bold tracking-tight text-white sm:text-2xl">Need help with your next technology purchase?</h2>
            <p className="mt-2 text-sm leading-6 text-slate-300">Talk to our team about products, repairs, rentals or business supply.</p>
          </div>
          <div className="flex shrink-0 flex-col gap-3 sm:flex-row">
            <Link href="/contact" className="inline-flex min-h-11 items-center justify-center rounded-lg bg-brand-600 px-5 text-sm font-bold text-white transition hover:bg-brand-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#10243a]">
              Contact our team
            </Link>
            <Link href="/shop" className="inline-flex min-h-11 items-center justify-center rounded-lg border border-white/25 px-5 text-sm font-bold text-white transition hover:border-cyan-300 hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#10243a]">
              Browse products
            </Link>
          </div>
        </div>
      </div>

      <div className="section-shell grid grid-cols-1 gap-10 py-10 sm:grid-cols-2 sm:gap-x-8 sm:gap-y-12 sm:py-14 lg:grid-cols-[1.25fr_0.65fr_0.85fr_1.1fr] lg:gap-12">
        <section className="min-w-0">
          <Link href="/" aria-label="Classic Computers home" className="inline-flex items-center text-xl font-extrabold tracking-tight text-white">
            Classic <span className="ml-1.5 text-cyan-300">Computers</span>
          </Link>
          <p className="mt-4 max-w-sm text-sm leading-6 text-slate-300">
            Computers, ICT equipment and practical technology support for individuals, students and organisations.
          </p>
          <div className="mt-6 space-y-4 border-t border-white/10 pt-5 text-sm">
            {businessInfo?.address ? (
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-cyan-300">Visit our shop</p>
                <p className="mt-1.5 max-w-xs leading-6 text-white">{businessInfo.address}</p>
                {directionsUrl ? (
                  <a href={directionsUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-8 items-center font-bold text-cyan-300 underline underline-offset-4 transition hover:text-white">
                    Get directions <span aria-hidden="true" className="ml-1">↗</span>
                  </a>
                ) : null}
              </div>
            ) : null}
            {hours?.enabled && hours.schedule ? (
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-cyan-300">Business hours</p>
                <p className="mt-1.5 leading-6 text-white">{hours.schedule}</p>
              </div>
            ) : null}
          </div>
        </section>

        {FOOTER_COLUMNS.map((column) => (
          <nav key={column.title} aria-label={column.title} className="min-w-0">
            <h2 className="mb-4 text-xs font-extrabold uppercase tracking-[0.16em] text-white">{column.title}</h2>
            <ul className="space-y-2.5">
              {column.links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="inline-flex min-h-8 items-center text-sm text-slate-300 transition-colors hover:text-cyan-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#10243a]">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>

      <div className="border-t border-white/10 bg-[#0b1b2d]">
        <div className="section-shell flex flex-col gap-4 py-5 text-xs text-slate-400 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Classic Computers LLC. Blantyre, Malawi.</p>
          <div aria-label="Contact details" className="flex min-w-0 flex-wrap gap-x-5 gap-y-2">
            {contactPhones.map((phone) => (
              <a key={phone} href={`tel:${phone.replace(/[^\d+]/g, "")}`} aria-label={`Call Classic Computers at ${phone}`} className="max-w-full break-words font-semibold text-slate-300 transition hover:text-cyan-300">
                {phone}
              </a>
            ))}
            {businessInfo?.email ? (
              <a href={`mailto:${businessInfo.email}`} className="max-w-full break-all font-semibold text-slate-300 transition hover:text-cyan-300">{businessInfo.email}</a>
            ) : null}
            {businessInfo?.whatsapp ? (
              <a href={`https://wa.me/${businessInfo.whatsapp.replace(/[^0-9]/g, "")}?text=${encodeURIComponent("Hello Classic Computers, I would like to make an enquiry.")}`} target="_blank" rel="noopener noreferrer" className="font-semibold text-slate-300 transition hover:text-cyan-300">WhatsApp</a>
            ) : null}
          </div>
        </div>
      </div>
    </footer>
  );
}
