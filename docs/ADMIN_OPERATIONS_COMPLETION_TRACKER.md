# Admin Operations Completion Tracker

Branch: `redesign/phase-1-foundation`

This is the fixed scope for the current admin-operations workstream. It does not claim the entire Classic Computers redesign is complete.

Status definitions:
- [x] Implemented in the codebase and confirmed by source review. Runtime verification remains separate.
- [ ] Outstanding, or not yet verified.
- Database changes remain proposals until separately approved and tested.

## A. Existing implementation reviewed

- [x] Repair status transitions use conditional updates to detect competing changes.
- [x] Repair part consumption uses the inventory movement RPC rather than direct stock quantity writes.
- [x] Repair part removal now calls a database RPC draft that locks the ticket and part, verifies the original deduction, checks legacy/current returns, restores stock and deletes the part in one transaction.
- [x] Rental lifecycle transitions validate allowed stages and required condition reports in the service layer.
- [x] Rental payment ledger validates payment/refund limits under a booking-row lock.
- [x] Rental payment provider references have a uniqueness constraint.
- [x] Rental condition reports are append-only and unique by booking/event.
- [x] Staff role removal prevents self-removal of the administrator role and checks the last-admin case.
- [x] Inventory, staff, audit and rental list queries use bounded result sets.
- [x] Repair, rental and quotation forms hold pending state until asynchronous server actions finish.

## B. Database integrity work outstanding

- [x] Draft atomic, idempotent repair-part removal with row locks and scoped unique ledger indexes. Database application and concurrent-request tests remain outstanding.
- [x] Draft atomic rental status transitions that lock the booking, validate the transition matrix and required condition event, apply checkout/return stock movements, and update status in one transaction. Damage/loss transitions do not create zero-quantity stock movements.
- [x] Draft condition-report trigger validation that locks the same booking row and enforces checkout/return/damage/loss stage rules. Runtime and concurrent-request tests remain outstanding.
- [x] Draft a locked rental-charge RPC and switch the admin service to it. The RPC takes the booking-row lock before reading payment/refund totals, matching the payment-insert trigger. Database application and concurrent-request tests remain outstanding.
- [x] Draft atomic administrator-role removal through a database RPC and a BEFORE DELETE trigger. A transaction-scoped advisory lock serializes all admin-role removals, protects direct-delete and cascade paths, and blocks self-removal and removal of the final administrator. Database application and concurrency tests remain outstanding.
- [x] Draft migration to harden `apply_inventory_movement` with explicit missing-row detection, non-zero delta validation and an empty SECURITY DEFINER search path. Database application and regression tests remain outstanding.
- [x] Identify 23 trigger-only SECURITY DEFINER functions with unnecessary direct API execution and draft a scoped revocation migration. Apply and rerun security advisor after regression testing.
- [x] Review and draft hardening for all ten mutable-search_path functions. Each now has an empty search_path and qualified references. Six trigger wrappers lose direct API execution; four generator helpers retain existing execution grants because trusted invoker triggers/application functions call them. The migration preserves the original SECURITY INVOKER model and replaces weak MD5/pseudo-random tracking tokens with 16 cryptographic random bytes encoded in the existing 32-character format. Application and advisor verification remain outstanding.
- [x] Review the security-definer storefront inventory view and both RLS-enabled/no-policy tables. The view intentionally exposes only product/variant availability status, never stock counts; the two tables intentionally deny direct API access and use server-side/service-role or permission-checked function paths.
- [x] Review and draft caller-bound permission helpers and trigger-only audit logging. `has_permission` and `has_role` now reject UUIDs other than `auth.uid()`, and `log_audit_event` loses direct API execution in migration `20261122101000_restrict_audit_and_permission_helpers.sql`. A read-only catalog review confirmed the existing RLS policies pass `auth.uid()` (or its scalar subquery) to these helpers, and every current `log_audit_event` caller is a same-owner SECURITY DEFINER routine. The pgTAP contract now checks this caller compatibility.
- [x] Pin five additional SECURITY DEFINER RPC/trigger helpers to an empty search path after confirming their relation and auth references are schema-qualified. Draft migration: `20261122102000_empty_search_path_for_public_rpc_helpers.sql`.
- [ ] Review remaining RPC grants and unique constraints after proposed schema changes. The repair-part ledger uniqueness rules are drafted, pending migration tests.
- [ ] Resolve the live security-advisor findings: 28 SECURITY DEFINER functions executable by anon, ten mutable function search paths, one security-definer view warning, and two RLS-enabled tables with no policies. Draft changes do not affect the live advisor until applied.
- [ ] Schedule and approve the managed PostgreSQL upgrade from live version 17.6 to 17.11 after backup and maintenance-window review. Supabase's September 2026 release closes 44 CVEs; preflight findings are documented in the database audit.

## C. Verification and release readiness

- [x] Add the initial pgTAP database security regression contract at `supabase/tests/database_security_regression.test.sql`, with local-only run instructions in `supabase/tests/README.md`. Not executed yet; behavior and concurrency coverage remain outstanding.
- [x] Add ten pgTAP negative behavior tests at `supabase/tests/database_workflow_auth.test.sql` covering unauthenticated and authenticated-but-unprivileged calls to inventory movement, repair-part removal, rental charge changes, rental status transitions and staff-role removal. Tests are written but not executed. The suite now contains 19 catalog/security assertions, including an ownership/context check for all 14 current audit-helper callers.
- [x] Add six transactional inventory behavior assertions in `supabase/tests/database_inventory_behavior.test.sql`, covering successful decrement, ledger creation, negative-stock rejection and rollback. Written but not executed.
- [x] Add seven transactional repair-part behavior assertions in `supabase/tests/database_repair_part_behavior.test.sql`, covering stock restoration, return-ledger creation, original-ledger preservation and rejection of missing consumption history. Written but not executed.
- [x] Add ten transactional rental lifecycle assertions in `supabase/tests/database_rental_lifecycle_behavior.test.sql`, covering approval/readiness, checkout inspection gating, checkout stock deduction, duplicate-checkout rejection, return inspection and stock restoration. Written but not executed.
- [x] Add nine transactional rental charge/payment assertions in `supabase/tests/database_rental_charge_behavior.test.sql`, covering payment recording, charge reductions, rejected-update rollback, valid charge updates, refunds and net-balance enforcement. Written but not executed; these are single-session behavior checks, not concurrency evidence.
- [x] Add six transactional last-administrator assertions in `supabase/tests/database_last_admin_behavior.test.sql`, covering removal while multiple administrators remain, self-removal rejection, final-admin rejection and preservation of one administrator. Written but not executed; concurrent removals still require two-session verification.
- [ ] Add a repeatable automated application test harness for service validation and critical state transitions.
- [x] Add a local-only concurrency fixture bootstrap in `supabase/tests/prepare_concurrency_fixtures.sql` with a loopback-guarded shell wrapper. It creates synthetic least-privilege users and independent workflow fixtures, and isolates the two-admin invariant by removing other seeded admin assignments. The bootstrap is committed but not executed.\n- [x] Document a repeatable two-session concurrency protocol for seven workflow categories in `supabase/tests/CONCURRENCY_TEST_PLAN.md`. Add an executable local `psql` runner and independent session scripts for inventory decrement, rental payment/charge in both lock orders, checkout, return, repair-part removal, last-admin removal, and condition-report/status serialization. The runner observes Session A holding its lock, confirms Session B waits on a PostgreSQL lock, and validates expected outcomes and final business/ledger state. All seven categories have runnable cases; none has been executed.
- [ ] Execute the inventory, repair-part, rental lifecycle, rental charge/payment and last-administrator behavior assertions. Prepare isolated local fixtures and run all eight concurrency cases at least ten times each. The 19-assertion catalog suite and ten workflow authorization tests are written but unexecuted. Atomic workflow migrations remain unexecuted and untested.
- [ ] Run typecheck, lint and production build on the final branch state; record actual results.
- [ ] Complete end-to-end admin workflows for repairs, rentals, inventory, staff roles, audit history and quotations.
- [ ] Complete regression checks for storefront, account, checkout and payment flows affected by shared code.
- [ ] Review accessibility, mobile layouts, error states and empty/loading states across completed admin workflows.
- [ ] Produce a release checklist and obtain explicit approval before production deployment.

## D. Verification constraints found during audit

- The package scripts provide `typecheck`, `lint` and `build`, but no dedicated test script or checked-in Vitest/Playwright configuration was found.
- Recent GitHub Actions runs were cancelled or queued. A green build has not been established by this audit.
- Nine database migration drafts are committed on the development branch. None has been applied. Schema changes require a reviewed migration and explicit approval.
- Source-level completion does not equal successful runtime or production verification.
