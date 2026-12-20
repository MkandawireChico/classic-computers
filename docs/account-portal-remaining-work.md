# Customer Account Portal: Remaining Work

Branch: `redesign/phase-1-foundation`
Scope: customer account portal only.
Status: planning document. This file records areas not yet given a dedicated implementation or end-to-end review. It does not claim the listed features are missing.

## 1. Account pages still awaiting a dedicated page review

- [ ] Notifications: `app/(storefront)/account/notifications/page.tsx`
  - Review page layout, unread/read grouping, empty state, pagination or loading behaviour, and notification destinations.
  - Verify mark-one-read and mark-all-read behaviour, error feedback, and refresh behaviour.
- [ ] Profile: `app/(storefront)/account/profile/page.tsx`
  - Review profile form layout, field completeness, validation messages, save state, and success/error feedback.
  - Recheck alignment between editable profile fields and the customer record.
- [ ] Settings: `app/(storefront)/account/settings/page.tsx`
  - Review security settings, password-change flow, confirmation states, and session-related messaging.
  - Check whether account preferences are clearly separated from security actions.
- [ ] Support: `app/(storefront)/account/support/page.tsx`
  - Review support options, contact paths, service expectations, and mobile layout.
  - Confirm every displayed action leads to a working destination.
- [ ] Reviews: `app/(storefront)/account/reviews/page.tsx`, `app/(storefront)/account/reviews/write/page.tsx`
  - Review eligible-product selection, review form, rating controls, photo upload, validation, submission state, and duplicate-submission handling.
  - Check the customer journey from a completed order to writing and viewing a review.
- [ ] New repair request: `app/(storefront)/account/repairs/new/page.tsx`
  - Review the full request form, device and fault details, attachments, validation, confirmation, and follow-up path.
- [ ] Rental discovery and booking: `app/(storefront)/account/rentals/browse/page.tsx`, `app/(storefront)/account/rentals/new/page.tsx`
  - Review filters and product discovery, rate clarity, date and quantity selection, availability feedback, request confirmation, and mobile usability.

## 2. Cross-page work not yet completed as one full pass

- [ ] Walk through every account route at desktop and mobile widths.
- [ ] Check loading, empty, validation, success, failure, and expired-session states.
- [ ] Check keyboard navigation, visible focus, labels, accessible names, and colour contrast.
- [ ] Check that page titles, breadcrumbs, active navigation, back links, and calls to action remain consistent.
- [ ] Verify long names, long addresses, large totals, and long status labels do not break layouts.
- [ ] Check pagination and search state where those controls exist.
- [ ] Verify that customer-facing errors are useful and do not expose database or server details.
- [ ] Confirm every account action enforces customer ownership on the server, not only in the interface.

## 3. End-to-end scenarios still requiring a complete walkthrough

- [ ] New customer: sign in, complete profile, add an address, browse products, and place an order.
- [ ] Order lifecycle: view order details, status, delivery information, and related invoice.
- [ ] Repair lifecycle: submit a repair request, follow its status, review a quotation, and confirm the resulting customer view.
- [ ] Rental lifecycle: browse equipment, submit a booking request, and follow the booking through its status changes.
- [ ] Documents and payments: view quotations and invoices, respond to a quotation, and verify payment/refund history and balances.
- [ ] Student services: submit verification and confirm the resulting status and student-deal access.
- [ ] Customer support: submit an enquiry, find the response, and follow its status.
- [ ] Notifications: verify notifications are generated for relevant account events and link to the correct records.
- [ ] Reviews: confirm only eligible customers can submit reviews for eligible purchases.
- [ ] Account security: change password and verify failure and success paths.

## 4. Deployment and verification

- [ ] Finish checking the outstanding CI and staging deployment runs for commit `c4aaef7` before treating the invoice refund-balance fix as deployed.
- [ ] After remaining changes, run the repository quality checks and staging build/deploy workflow.
- [ ] Verify the affected pages on `https://preview.classiccomputers.mw`.
- [ ] Keep all work on `redesign/phase-1-foundation`. Do not change production code or production data without explicit approval.

## 5. Already covered, so not listed as untouched

The following areas have already received implementation or focused review: account navigation and dashboard styling; account catalogue pagination and product navigation context; order, repair, rental, address, wishlist, student-verification, referral, enquiry, quotation, and invoice page styling; quotation detail line-item keys and decision payload validation; customer address ownership/default handling; profile name validation; customer self-update policy removal; invoice/payment ownership and ledger rules; and guest checkout delivery-location validation.

Some of these areas still need the end-to-end checks listed above. A focused code review is not the same as a complete customer journey test.
