import Link from "next/link";
import { getBusinessInfo, getHours, getPaymentMethods } from "@/lib/data/site-settings";

const FOOTER_COLUMNS = [
  {
    title: "Company",
    description: "Learn more about Classic Computers.",
    links: [
      { href: "/about", label: "About us" },
      { href: "/contact", label: "Contact our team" },
      { href: "/reviews", label: "Customer reviews" },
    ],
  },
  {
    title: "Shop",
    description: "Find the technology you need.",
    links: [
      { href: "/shop", label: "All products" },
      { href: "/shop?q=laptop", label: "Laptops" },
      { href: "/shop?q=desktop", label: "Desktop computers" },
      { href: "/shop?q=printer", label: "Printers" },
      { href: "/shop?q=accessories", label: "Accessories" },
    ],
  },
  {
    title: "Services",
    description: "Technology for work, study and business.",
    links: [
      { href: "/repairs", label: "Repairs and support" },
      { href: "/repairs/track", label: "Track a repair" },
      { href: "/rentals", label: "Equipment rentals" },
      { href: "/corporate", label: "Corporate supply" },
      { href: "/student-deals", label: "Student deals" },
    ],
  },
  {
    title: "Customer support",
    description: "Help with orders and after-sales care.",
    links: [
      { href: "/faq", label: "Frequently asked questions" },
      { href: "/delivery", label: "Delivery and collection" },
      { href: "/warranty", label: "Warranty information" },
      { href: "/returns", label: "Returns and refunds" },
      { href: "/privacy", label: "Privacy policy" },
      { href: "/terms", label: "Terms and conditions" },
    ],
  },
  {
    title: "My account",
    description: "Manage your customer account.",
    links: [
      { href: "/account", label: "Account overview" },
      { href: "/account/orders", label: "My orders" },
      { href: "/account/invoices", label: "Invoices" },
      { href: "/account/wishlist", label: "Saved products" },
    ],
  },
];

export async function SiteFooter() {
  const [businessInfo, hours, paymentMethods] = await Promise.all([
    getBusinessInfo(),
    getHours(),
    getPaymentMethods(),
  ]);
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
  const acceptedPaymentMethods = [
    paymentMethods.pay_at_shop ? "Pay at our shop" : null,
    paymentMethods.bank_transfer ? "Bank transfer" : null,
    paymentMethods.mobile_money ? "Mobile money" : null,
    paymentMethods.cash_on_delivery ? "Cash on delivery" : null,
  ].filter((value): value is string => Boolean(value));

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

      <div className="section-shell grid grid-cols-1 gap-x-8 gap-y-10 py-10 sm:grid-cols-2 sm:py-12 lg:grid-cols-[1.2fr_repeat(3,minmax(0,0.8fr))] xl:grid-cols-[1.25fr_repeat(5,minmax(0,0.8fr))] xl:gap-x-7 xl:py-14">
        <section className="min-w-0 sm:col-span-2 lg:col-span-1">
          <Link href="/" aria-label="Classic Computers home" className="inline-flex items-center text-xl font-extrabold tracking-tight text-white">
            Classic <span className="ml-1.5 text-cyan-300">Computers</span>
          </Link>
          <p className="mt-4 max-w-sm text-sm leading-6 text-slate-300">
            Computers, ICT equipment and practical technology support for individuals, students and organisations.
          </p>

          <div className="mt-6 space-y-5 border-t border-white/10 pt-5 text-sm">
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

            {contactPhones.length > 0 || businessInfo?.email || businessInfo?.whatsapp ? (
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-cyan-300">Contact details</p>
                <div className="mt-2 flex flex-col items-start gap-2">
                  {contactPhones.map((phone) => (
                    <a key={phone} href={`tel:${phone.replace(/[^\d+]/g, "")}`} className="break-words font-semibold text-white transition hover:text-cyan-300">{phone}</a>
                  ))}
                  {businessInfo?.email ? (
                    <a href={`mailto:${businessInfo.email}`} className="break-all font-semibold text-white transition hover:text-cyan-300">{businessInfo.email}</a>
                  ) : null}
                  {businessInfo?.whatsapp ? (
                    <a href={`https://wa.me/${businessInfo.whatsapp.replace(/[^0-9]/g, "")}?text=${encodeURIComponent("Hello Classic Computers, I would like to make an enquiry.")}`} target="_blank" rel="noopener noreferrer" className="font-semibold text-white transition hover:text-cyan-300">Chat on WhatsApp ↗</a>
                  ) : null}
                </div>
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
            <h2 className="text-xs font-extrabold uppercase tracking-[0.16em] text-white">{column.title}</h2>
            <p className="mt-2 min-h-10 text-xs leading-5 text-slate-400">{column.description}</p>
            <ul className="mt-3 space-y-1.5">
              {column.links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="inline-flex min-h-8 items-center text-sm leading-5 text-slate-300 transition-colors hover:text-cyan-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#10243a]">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>

      <div className="border-t border-white/10 bg-[#0b1b2d]">
        <div className="section-shell flex flex-col gap-4 py-5 text-xs text-slate-400">
          {acceptedPaymentMethods.length > 0 ? (
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <p className="font-bold uppercase tracking-[0.12em] text-slate-300">Payment options</p>
              <ul className="flex flex-wrap gap-x-5 gap-y-2" aria-label="Available payment options">
                {acceptedPaymentMethods.map((method) => <li key={method}>{method}</li>)}
              </ul>
            </div>
          ) : null}
          <div className="flex flex-col gap-3 border-t border-white/10 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p>© {new Date().getFullYear()} Classic Computers LLC. Blantyre, Malawi.</p>
            <p className="text-slate-400">Technology for work, study and everyday life.</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
