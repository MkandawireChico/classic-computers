# Public Storefront: Review and Remaining Work

Branch: `redesign/phase-1-foundation`
Scope: public-facing storefront only. The signed-in customer account portal has its own tracking document at `docs/account-portal-remaining-work.md`.

Status: initial route inventory and review plan. A route listed here is not automatically defective or untouched. Each item needs inspection before implementation decisions are made.

## 1. Core shopping journey

- [ ] Homepage: `app/(storefront)/page.tsx`
  - Review hero content and product image behaviour.
  - Review category discovery, featured products, service sections, corporate supply and reviews.
  - Check content order, calls to action, mobile layout, and page performance.
- [ ] Header and navigation: `components/storefront/site-header.tsx`, `components/storefront/mobile-nav.tsx`, `components/storefront/smart-header.tsx`
  - Review desktop/mobile navigation, search placement, account/cart actions, sticky behaviour and keyboard access.
- [ ] Product catalogue: `app/(storefront)/shop/page.tsx`
  - Review search, categories, filters, sorting, pagination, compare flow, empty results and URL state.
- [ ] Category catalogue: `app/(storefront)/shop/[category]/page.tsx`
  - Review category descriptions, child categories, filters, breadcrumbs and empty states.
- [ ] Product detail: `app/(storefront)/product/[slug]/page.tsx`
  - Review gallery, variants, stock, pricing, warranty, specifications, reviews, wishlist, compare and enquiry.
  - Check product information on mobile and desktop.
- [ ] Product cards and grids:
  - Review price/variant display, stock labels, image fallbacks, wishlist/compare actions and consistent card sizing.
- [ ] Search: `app/(storefront)/search/page.tsx`, `components/storefront/search-box.tsx`, `components/storefront/shop-search.tsx`
  - Review suggestions, submitted queries, no-result handling, search parameter safety and mobile usability.
- [ ] Compare: `app/(storefront)/compare/page.tsx`
  - Review comparison limits, removal, empty state, product differences and responsive table behaviour.
- [ ] Cart: `app/(storefront)/cart/page.tsx`
  - Review quantity updates, unavailable products, price changes, removal, totals, persistence and checkout handoff.
- [ ] Checkout: `app/(storefront)/checkout/page.tsx` and checkout form/actions
  - Review guest and signed-in checkout, addresses, delivery/collection, payment instructions, validation, duplicate submission protection and failure recovery.
- [ ] Confirmation: `app/(storefront)/checkout/confirmation/[orderNumber]/page.tsx`
  - Verify order ownership or guest access token rules, confirmation details and next steps.

## 2. Services and business pages

- [ ] Repairs: `app/(storefront)/repairs/page.tsx`, `app/(storefront)/repairs/book/page.tsx`, `app/(storefront)/repairs/track/page.tsx`
  - Review service explanation, booking, tracking, validation, privacy and status messaging.
- [ ] Rentals: `app/(storefront)/rentals/page.tsx`, `app/(storefront)/rentals/book/page.tsx`
  - Review available equipment, rates, booking requirements, availability and confirmation.
- [ ] Student deals: `app/(storefront)/student-deals/page.tsx`
  - Review eligibility, verification instructions, offer terms and product discovery.
- [ ] Corporate: `app/(storefront)/corporate/page.tsx`, `app/(storefront)/corporate/enquire/page.tsx`
  - Review institutional supply information, enquiry path, required details and response expectations.
- [ ] Contact: `app/(storefront)/contact/page.tsx`
  - Verify phone, email, WhatsApp, address, directions and enquiry submission.
- [ ] About: `app/(storefront)/about/page.tsx`
  - Review company information and consistency with confirmed business profile facts.

## 3. Information, trust and customer guidance

- [ ] FAQ: `app/(storefront)/faq/page.tsx`
- [ ] Delivery and collection: `app/(storefront)/delivery/page.tsx`
- [ ] Warranty: `app/(storefront)/warranty/page.tsx`
- [ ] Returns and refunds: `app/(storefront)/returns/page.tsx`
- [ ] Reviews: `app/(storefront)/reviews/page.tsx`
- [ ] Privacy: `app/(storefront)/privacy/page.tsx`
- [ ] Terms: `app/(storefront)/terms/page.tsx`
  - Check accuracy, clarity, consistency with actual business processes and checkout terms.
- [ ] Footer: `components/storefront/site-footer.tsx`
  - Check contact details, useful links, legal links and the required copyright line.

## 4. Shared storefront experience

- [ ] Review consistent typography, spacing, buttons, form controls, cards, alerts and page backgrounds.
- [ ] Check the established preference for a clean blue storefront. Avoid navy/dark sections except the footer.
- [ ] Check mobile, tablet and desktop layouts.
- [ ] Check accessibility: semantic headings, labels, keyboard access, focus states, contrast and image alternatives.
- [ ] Check loading, empty, error, success and unavailable states.
- [ ] Check metadata, canonical URLs, indexing rules and social sharing previews.
- [ ] Check image optimisation, server/client boundaries, caching and avoidable repeated data requests.
- [ ] Check all public links and calls to action for dead routes or incorrect destinations.
- [ ] Confirm prices, stock, delivery charges and availability come from authoritative server-side data.

## 5. Previously completed fixes to preserve

- Product detail pricing now uses the default active variant, or the first active variant when no default exists, rather than selecting the cheapest variant. This addressed the Lenovo ThinkPad X280 display issue.
- The misleading “Starting configurations from ...” line was removed from the product purchase panel.
- Guest home-delivery checkout now submits the guest delivery location through the city field expected by the database function. The form label and validation were aligned with the field.
- Account-origin product navigation and account catalogue pagination were handled separately. Do not regress those behaviours.

## 6. Verification before release

- [ ] Run quality checks after each focused change.
- [ ] Run the staging build and deployment workflow.
- [ ] Test affected pages on `https://preview.classiccomputers.mw`.
- [ ] Test critical journeys with both guest and signed-in users.
- [ ] Keep all changes on `redesign/phase-1-foundation`.
- [ ] Do not change production code or production data without explicit approval.
