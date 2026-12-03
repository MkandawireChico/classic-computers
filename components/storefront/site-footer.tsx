import Link from "next/link";
import { getBusinessInfo, getPaymentMethods } from "@/lib/data/site-settings";

const FOOTER_GROUPS = [
  {
    title: "Shop",
    links: [
      { href: "/shop", label: "All products" },
      { href: "/shop?q=laptop", label: "Laptops" },
      { href: "/shop?q=desktop", label: "Desktop computers" },
      { href: "/shop?q=printer", label: "Printers & accessories" },
      { href: "/student-deals", label: "Student deals" },
    ],
  },
  {
    title: "Services",
    links: [
      { href: "/repairs", label: "Repairs & support" },
      { href: "/repairs/track", label: "Track a repair" },
      { href: "/rentals", label: "Equipment rentals" },
      { href: "/corporate", label: "Business & institutional supply" },
    ],
  },
  {
    title: "Help",
    links: [
      { href: "/contact", label: "Contact us" },
      { href: "/faq", label: "FAQs" },
      { href: "/delivery", label: "Delivery & collection" },
      { href: "/warranty", label: "Warranty" },
      { href: "/returns", label: "Returns & refunds" },
      { href: "/account", label: "My account & orders" },
    ],
  },
];

export async function SiteFooter() {
  const [businessInfo, paymentMethods] = await Promise.all([
    getBusinessInfo(),
    getPaymentMethods(),
  ]);
  const acceptedPaymentMethods = [
    paymentMethods.pay_at_shop ? "Pay at our shop" : null,
    paymentMethods.bank_transfer ? "Bank transfer" : null,
    paymentMethods.mobile_money ? "Mobile money" : null,
  ].filter((value): value is string => Boolean(value));
  const contactPhones = [
    ...new Set(
      [businessInfo?.phone, businessInfo?.phone_alt].filter(
        (value): value is string => Boolean(value),
      ),
    ),
  ];
  const directionsUrl = businessInfo?.address
    ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${businessInfo.name}, ${businessInfo.address}`)}`
    : null;

  return (
    <footer className="bg-[#10243a] text-slate-300">
      <div className="section-shell grid gap-8 py-10 sm:grid-cols-2 sm:gap-10 lg:grid-cols-[1.35fr_repeat(3,minmax(0,1fr))] lg:gap-8 lg:py-12">
        <section className="min-w-0 sm:col-span-2 lg:col-span-1">
          <Link href="/" aria-label="Classic Computers home" className="inline-flex items-center text-lg font-extrabold tracking-tight text-white">
            Classic <span className="ml-1.5 text-blue-100">Computers</span>
          </Link>
          <p className="mt-3 max-w-xs text-sm leading-6 text-blue-50">
            Computers, ICT equipment and practical technology support in Blantyre.
          </p>
          <div className="mt-4 space-y-2 text-sm">
            {businessInfo?.address ? (
              <p className="max-w-xs leading-5 text-slate-300">
                {businessInfo.address}
                {directionsUrl ? <> · <a href={directionsUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-white hover:text-blue-100">Directions ↗</a></> : null}
              </p>
            ) : null}
            {contactPhones.map((phone) => (
              <a key={phone} href={`tel:${phone.replace(/[^\d+]/g, "")}`} className="block font-semibold text-white hover:text-cyan-300">{phone}</a>
            ))}
            {businessInfo?.email ? (
              <a href={`mailto:${businessInfo.email}`} className="block break-all font-semibold text-white hover:text-cyan-300">{businessInfo.email}</a>
            ) : null}
            {businessInfo?.whatsapp ? (
              <a href={`https://wa.me/${businessInfo.whatsapp.replace(/[^0-9]/g, "")}?text=${encodeURIComponent("Hello Classic Computers, I would like to make an enquiry.")}`} target="_blank" rel="noopener noreferrer" className="inline-block font-semibold text-cyan-300 hover:text-white">WhatsApp ↗</a>
            ) : null}
          </div>
        </section>

        {FOOTER_GROUPS.map((group) => (
          <nav key={group.title} aria-label={group.title} className="min-w-0">
            <h2 className="text-xs font-extrabold uppercase tracking-[0.14em] text-white">{group.title}</h2>
            <ul className="mt-3 space-y-1">
              {group.links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="inline-flex min-h-8 items-center text-sm leading-5 text-slate-300 transition-colors hover:text-cyan-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-100">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>

      <div className="border-t border-white/10 bg-[#0b1b2d]">
        <div className="section-shell flex flex-col gap-4 py-5 text-xs sm:flex-row sm:items-center sm:justify-between">
          <p className="text-slate-400">
            © {new Date().getFullYear()} Classic Computers LLC
            <span className="mx-2 text-slate-600">·</span>
            Blantyre, Malawi
          </p>
          <div className="flex flex-col gap-3 sm:items-end">
            {acceptedPaymentMethods.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="mr-1 font-semibold uppercase tracking-[0.12em] text-slate-400">Payments</span>
                {acceptedPaymentMethods.map((method) => (
                  <span key={method} className="rounded-full border border-white/10 bg-white/[0.06] px-3 py-1.5 text-slate-200">
                    {method}
                  </span>
                ))}
              </div>
            ) : null}
            <nav aria-label="Legal" className="flex items-center gap-4 text-slate-400">
              <Link href="/privacy" className="transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-100">Privacy</Link>
              <span aria-hidden="true" className="h-3 w-px bg-white/15" />
              <Link href="/terms" className="transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-100">Terms</Link>
            </nav>
          </div>
        </div>
      </div>
    </footer>
  );
}
