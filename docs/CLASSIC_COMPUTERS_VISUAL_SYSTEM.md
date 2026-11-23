# Classic Computers Visual Design System

## Direction

Modern technology-commerce with professional corporate restraint. The storefront, customer account area and administration workspace share one visual identity. Their layouts may differ by purpose, but colours, typography, controls, focus states, spacing and surface treatments must remain consistent.

## Core palette

- Brand navy: #101D35 for primary text, structural emphasis and selected dark surfaces.
- Deep navy: #091426 for high-emphasis dark surfaces.
- Brand blue: #168BCE for links, primary actions and active indicators.
- Brand blue hover: #0872B2.
- Cyan: reserved for small supporting accents, not a second competing brand colour.
- Page background: #F5F7FB.
- Surface: #FFFFFF.
- Main text: #101D35.
- Muted text: #64748B.
- Borders: #E2E8F0.
- Status colours: semantic success, warning, danger and information only.

## Interaction rules

- Primary action: solid brand-blue button with white text.
- Secondary action: white or muted surface with a clear border and navy text.
- Text link: brand blue, normal or medium weight; underline on hover and keyboard focus.
- Navigation: neutral navy/slate text, brand-blue active indicator and subtle hover surface.
- Destructive action: semantic danger colour, never the default link colour.
- Disabled controls: visibly muted and non-interactive.
- Every interactive control has a visible keyboard focus state and a practical mobile touch target.
- Headings and ordinary text must not look clickable.

## Shared interface rules

- Public storefront, account pages and admin pages use the same palette and typography.
- Account and admin headers use a shared light header treatment. Admin navigation may retain a deep-navy sidebar because it is a structural navigation surface.
- Cards use white surfaces, restrained borders and consistent corner radii.
- Page backgrounds use the same cool neutral family.
- Avoid isolated page-specific palettes unless a clear functional reason exists.
- Respect prefers-reduced-motion.

## Media management

Site Media will manage section-specific assets. Planned placements include:
- homepage_hero: large background image for the homepage hero.
- homepage_banner: optional alternate hero/banner image where retained.
- rental_promo: multiple service images.
- corporate_promo: multiple service images.
- repair_promo: multiple service images.
- location: multiple location/store images.
- promotions: promotional campaigns supporting either image or video media.
- logo and footer_logo: brand assets.

The homepage hero and promotional content must read active media from Site Media. Do not hardcode uploaded asset URLs into page components. Uploads go directly from the browser to the public Storage bucket under authenticated Storage policies; a permission-checked server action verifies the object and records its metadata. This avoids sending large media files through Next.js Server Actions.

## Homepage hero

Use a wide background image with a dark navy gradient overlay. Place the headline, supporting copy and calls to action above the image. Use restrained slow scale/position movement, not distracting motion. Ensure text contrast, responsive crop positions, poster/fallback handling and reduced-motion behavior. The image is administrator-managed.

## Promotions

Promotions are a separate content capability, not another hero placement. Each promotion should support:
- Image or video media.
- Title, short description and optional call-to-action label and destination.
- Active/inactive state.
- Start and end scheduling.
- Display ordering.
- Accessible alt text for images and captions or equivalent text for video.
- Muted inline video playback with user-controlled playback; never autoplay with sound.
- Video uploads are limited to MP4/WebM campaign assets. Images remain available for all placements.
- Mobile-friendly aspect ratios and reduced-motion/accessibility considerations.

Only active promotions inside their configured date window should appear publicly.

## Whole-project coverage

These rules apply to every route and component, not only the homepage:
- Storefront, product detail, search, cart and checkout.
- Sign-in, registration, password recovery and customer account pages.
- Admin dashboard, navigation, data tables, editors, settings and reporting.
- Rental, repair, corporate, student, contact and review journeys.
- Shared dialogs, menus, form fields, alerts, badges, buttons, pagination, loading states and empty states.
- Desktop, tablet and mobile breakpoints.

## Component standards

- Prefer shared components in components/ui for buttons, cards, badges and alerts.
- Use the shared brand palette for primary actions, links, focus indicators and active navigation.
- Use navy for structural emphasis and neutral surfaces for page content.
- Use semantic status tokens only for success, warning, danger and information.
- Avoid introducing page-specific hex colours or one-off brand hues.
- Form fields must have visible labels, clear validation feedback, keyboard focus and consistent sizing.
- Data tables must remain readable on narrow screens and provide a deliberate overflow or responsive layout.
- Loading, empty, error and success states must use the same spacing and status language.
- Keep reduced-motion support and practical touch targets across all routes.

## Audit completion criteria

The project-wide audit is complete only after every route group has been reviewed, shared components have been standardised, responsive layouts have been checked, and typecheck, lint, build and browser regression checks have been run. Code review alone does not count as visual verification.

## Delivery sequence

1. Establish and document shared design tokens and semantic interaction classes.
2. Standardise storefront, account and admin shell/header treatments.
3. Bring existing pages and controls onto the shared system.
4. Extend Site Media for section galleries and video uploads.
5. Build scheduled image/video Promotions management and public rendering.
6. Rebuild the homepage hero as a media-backed background composition.
7. Apply media galleries to rental, corporate, repair and location sections.
8. Review responsive layouts, accessibility, type safety and production build.

## Implementation progress (2026-11-23)

The shared visual system has been applied to the following areas on the redesign branch:

- Shared button, card, alert, and badge primitives.
- Admin shell, sidebar, and header foundations.
- Customer account navigation and account layout.
- Storefront repair, contact, about, rental catalogue, rental request, cart, order confirmation, search, shop catalogue, category catalogue, terms, returns, warranty and privacy pages.
- Shared legal/content page layout, product cards and grids, search input, pagination, and catalogue badges.
- Product purchase panel, specifications table, catalogue sort control, and admin product form.
- Admin settings editor, analytics dashboard, products, orders, customers, inventory, rentals, repairs, repair detail, discounts, brands, reviews, student verification and enquiry workflows.
- Authentication screens: sign-in, registration, password recovery, password update and OAuth provider controls.
- Store footer and mobile navigation foundations.
- Checkout form actions, rental booking form focus states, and customer account dashboard accents.
- Customer profile and saved-address forms, notification list, order detail, repair tracking and repair detail, and rental history.
- Wishlist, enquiries, invoices and quotations lists, referral history, student verification, account security settings, review history, invoice and quotation detail, and supporting customer account controls.

This is a route-level and component-level implementation in progress, not a completed visual QA sign-off. Remaining work includes reviewing the remaining storefront and admin routes, auditing shared controls and responsive states, and running typecheck, lint, build, and browser regression checks in a local environment.


## Customer enquiry and rental form pass

- General enquiry inputs, select and message field now share the standard surface border, navy text and restrained brand focus ring. Removed the oversized two-pixel border and four-pixel focus treatment.
- Rental booking controls now use the shared surface border, navy input text and standard focus ring across equipment, dates, quantity, guest details and notes.
- Rental progress and review panels use shared muted surfaces; the form container uses the shared panel border and shadow.
- Validation errors, availability warnings and success feedback retain their semantic status colours.
- These changes cover styling only. Form submission and availability behaviour were not changed.

- Corporate supply page: replaced remaining hardcoded hero and action colours with shared surface, navy and brand tokens. Standardised corporate section borders and contact action focus treatment while retaining the dark navy process section.

## Repair tracking, reviews and catalogue filter pass

- Repair tracking form inputs, result panels, activity timeline and empty state now use shared surface borders, muted backgrounds and navy typography. Repair status badges continue to use semantic status variants.
- Review submission context panels, text fields, comment field and return action now follow the shared surface and focus system. Amber remains reserved for star-rating and pending-moderation meaning where applicable; form errors remain danger states.
- Shop filters now use the shared navy text scale for headings, labels, category links and filter summaries. Brand blue remains the active and interactive accent.
- These changes are styling-only. Filter query behaviour, repair lookup and review submission logic were not changed.
- No local typecheck, lint, build or browser regression test has been run as part of this pass.

## Shared storefront interaction pass

- Mobile navigation panel, account area and link groups now use shared surface borders, muted panels and navy text. Existing overlay, focus trapping, Escape handling and account access logic were left unchanged.
- Header search and shop search now share consistent placeholder, text and focus treatments.
- Catalogue sorting now uses the shared navy text scale and brand focus treatment.
- Cart quantity controls now use shared surface borders, muted hover surfaces and navy text. Removal errors retain their danger styling.
- These changes standardise presentation only. Search URLs, sort parameters, cart actions and navigation behaviour were not intentionally changed.
- Browser and device-width verification is still pending.
