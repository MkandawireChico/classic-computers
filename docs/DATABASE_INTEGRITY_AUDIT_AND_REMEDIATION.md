# Database Integrity Audit and Remediation Design

Branch: `redesign/phase-1-foundation`
Database inspected: `classic-computers-dev` (PostgreSQL 17.6)
Audit date: 2026-11-22

This document records read-only findings and proposed remediation. No database schema, data, grants, functions, views or policies were changed during this audit.

## 1. Confirmed inventory movement defect

Live definition of `public.apply_inventory_movement(uuid, movement_type_enum, integer, text, uuid, text)` matches migration `0015_inventory_movements.sql`.

The function updates `public.inventory` and then inserts into `public.inventory_movements`, but it does not check whether the UPDATE affected a row. A nonexistent inventory ID therefore does not raise an error from the UPDATE. The movement ledger foreign key rejects the subsequent insert and rolls back the transaction, so this does not create a committed orphan movement. The defect is unclear failure behavior and reliance on a downstream constraint rather than an explicit missing-item check.

Implemented on the development branch in `20261122090000_harden_inventory_movement_function.sql` (not applied to any database):
- Capture the affected UPDATE row count and raise a clear not-found error before ledger insertion.
- Use a fully qualified table name.
- Capture the affected row count with `GET DIAGNOSTICS ... ROW_COUNT`.
- Raise a clear exception if no row was updated.
- Keep the stock update and movement insert in the same transaction.
- Change the SECURITY DEFINER function to `SET search_path = ''` and qualify every referenced object, including `public.has_permission`, `public.inventory`, `public.inventory_movements`, and the enum type.
- Preserve the existing execute grant for authenticated users only.
- Add SQL tests for valid movement, nonexistent inventory ID, negative-stock constraint, insufficient permission and rollback of ledger insertion.

Current function has execute for authenticated and not anon. This grant is correct in principle and must be preserved.

## 2. Rental payment and condition integrity

The payment trigger locks the booking row with `FOR UPDATE` before checking paid/refunded totals. The charge-update application path does not perform the corresponding locked transaction. This leaves a race between changing the agreed charge and recording a payment.

Proposed correction:
- Move charge update into a database function that locks the booking row.
- Re-read paid and refunded totals only after acquiring the same booking lock.
- Reject a new charge below the net amount already paid, and define explicit treatment for refunds.
- Make status transition and its required condition report checks operate under the same booking lock.
- For stock-affecting rental transitions, perform the booking transition and stock movement within one database function/transaction.
- Preserve audit and status-history triggers, and add idempotency protection for retryable requests.

## 3. Repair part return concurrency

Application code checks whether a return movement exists before restoring stock. Two concurrent requests can both pass the check.

Implemented as a development-branch draft in `20261122092000_make_repair_part_removal_atomic.sql`, with the service now calling `public.remove_repair_part(...)`:
- Lock the repair ticket and repair part rows in a consistent order.
- Enforce one negative consumption movement and one dedicated return movement per repair part with scoped unique indexes. A live duplicate scan found no existing collisions for these keys.
- Verify the original deduction and any legacy/current return before restoring stock.
- Verify the original movement is an `adjustment` and its negative quantity exactly matches the part quantity. Mismatches stop for manual reconciliation.
- Restore stock through `public.apply_inventory_movement(...)` and delete the part in the same transaction.
- Preserve inventory permission checks for stocked parts and repair permission checks for every removal.
- Preserve the exported service function and map database errors to safe user-facing messages.

Not applied to the database. Concurrency tests and migration execution remain outstanding.

Do not add a unique constraint on generic `(reference_type, reference_id)` without first checking all movement types and historical duplicates. Scope the constraint to the specific return event semantics.

## 4. Administrator role removal concurrency

The current application-level last-admin check is vulnerable to two administrators removing each other's admin role concurrently.

Proposed correction:
- Move the check and delete into one transaction-scoped database function.
- Serialize admin-role removals using a transaction-level advisory lock or a dedicated singleton guard row.
- Recount active administrators after acquiring the lock.
- Reject removal when the target is the final active administrator.
- Preserve self-removal prevention and audit logging.
- Test two concurrent removal requests.

## 5. Live Supabase security advisor findings

Security advisor snapshot observed on 2026-11-22:

| Finding | Count | Assessment |
|---|---:|---|
| SECURITY DEFINER functions executable by anon | 28 | Requires per-function review |
| Functions with mutable search_path | 10 | Requires hardening and regression tests |
| Security-definer view warning | 1 | Inspect view access semantics |
| RLS enabled with no policies | 2 | Confirm intentional deny-all or add narrow policies |

### 5.1 Trigger-only SECURITY DEFINER functions exposed as RPC

Catalog inspection found trigger-bound functions that are executable by anon and authenticated even though their purpose is trigger execution. Confirmed examples include:
- `audit_discount_change`
- `audit_inventory_adjustment`
- `audit_order_status_change`
- `audit_products`
- `audit_rental_status_change`
- `audit_repair_ticket_change`
- `audit_review_moderation`
- `audit_site_settings_change`
- `audit_student_verification_change`
- `audit_user_roles_change`
- `enqueue_admin_email_outbox`
- `enqueue_admin_review_email`
- `handle_new_user`
- `handle_referral_signup`
- `notify_customer_order_status`
- `notify_referral_status_change`
- `notify_rental_status_change`
- `notify_repair_status_change`
- `notify_student_verification_decision`
- `prevent_duplicate_review`
- `set_ticket_number`
- `sync_customer_student_status`
- `verify_review_purchase`

These are attached to table triggers. Direct RPC execution should be revoked from `PUBLIC`, `anon` and `authenticated` after verifying each has no application call site. PostgreSQL triggers invoke their trigger functions without the caller needing EXECUTE permission on the trigger function.

Some trigger functions were already revoked in the latest migration; retain those protections.

### 5.2 SECURITY DEFINER functions needing individual API review

These functions have a direct call surface and must not be blindly revoked:
- `get_rental_available_quantity(uuid, date, date)`: likely public availability lookup; inspect function body for input bounds, data disclosure and date validation.
- `record_customer_interest_event(...)`: public analytics ingestion may be intentional; inspect validation, payload limits and abuse controls.
- `has_permission(uuid, text)` and `has_role(uuid, text)`: the live helpers accepted an arbitrary user UUID and were executable by anon/authenticated, allowing cross-user role/permission probing. Migration `20261122101000_restrict_audit_and_permission_helpers.sql` now returns false unless the supplied UUID matches `auth.uid()`, revokes anon/PUBLIC execution, and retains authenticated execution for RLS policies.
- `log_audit_event(text, text, uuid, jsonb)`: the live function had default PUBLIC execution and inserted audit rows without checking caller permissions. Catalog and source review show its intended callers are SECURITY DEFINER audit triggers. Migration `20261122101000_restrict_audit_and_permission_helpers.sql` revokes direct execution from PUBLIC, anon and authenticated and sets an empty search path. Trigger callers remain owned by postgres and retain execution.
- `enqueue_admin_email_outbox()` and `enqueue_admin_review_email()`: trigger-only; revoke direct API execution.
- `admin_list_customers(...)`, `get_admin_customer_interest_analytics(...)`: authenticated-only administrative RPCs; verify permission checks inside each function, not merely EXECUTE grants.
- `apply_inventory_movement(...)`, `create_order(...)`: authenticated-only application RPCs; preserve intended grants and inspect internal authorization and input validation.

A blanket revoke of every SECURITY DEFINER function would break intentional application RPCs and is not an acceptable remediation. A live privilege check also confirmed `anon`, `authenticated`, `service_role` and `PUBLIC` have no CREATE privilege on schema `public`, reducing the ability of untrusted API roles to shadow objects there. This does not replace empty search paths for SECURITY DEFINER functions.

### 5.3 Mutable search_path

The advisor reports ten functions:
- `set_updated_at`
- `generate_referral_code`
- `set_referral_code`
- `sync_inventory_status`
- `generate_order_number`
- `set_order_number`
- `generate_ticket_number`
- `generate_tracking_token`
- `set_repair_tracking_token`
- `set_rental_tracking_token`

Live inspection confirmed all ten are ordinary PL/pgSQL/SQL trigger helpers or internal generators. Their definitions, attached triggers, sequence dependencies and repository call sites were reviewed. Migration `20261122100000_harden_mutable_search_path_functions.sql` now:
- Sets an empty search path on all ten functions and qualifies relation, sequence and built-in function references.
- Preserves the original SECURITY INVOKER execution model. The functions only manipulate trigger rows, generate identifiers, or read the referral-code collision check; this remediation does not elevate their privileges.
- Revokes direct API execution from six trigger wrapper functions. Four generator helpers retain their existing execution grants because invoker trigger/application functions call them.
- Preserves referral, inventory status, order number and repair ticket number generation. Tracking tokens now use `extensions.gen_random_bytes(16)` encoded as 32 lowercase hexadecimal characters. Live inspection confirmed `pgcrypto` 1.3 is installed in the `extensions` schema and both tracking-token columns are unbounded `text`, so the existing 32-character format is preserved while providing 128 bits of cryptographic randomness.

This remains a migration draft. The replacement uses `extensions.gen_random_bytes(16)` and preserves the existing 32-character hexadecimal token format. Live catalog inspection confirmed `pgcrypto` is installed in `extensions` and the function is executable by the invoker. Validate extension privileges, sequence/table access and trigger behavior in a disposable database before applying.

### 5.4 Security-definer view

The advisor flags `public.storefront_inventory_status`. Live inspection and migration `0054_storefront_inventory_status_view.sql` confirm the view is deliberately a narrow public storefront interface: it exposes only `product_id`, `variant_id` and `status`, while withholding `quantity_on_hand` and other inventory columns. `anon` and `authenticated` have SELECT on the view, but anon has no SELECT policy on the base inventory table. Changing this view to `security_invoker = true` would therefore hide every inventory row from the anonymous storefront and break product availability, cart, comparison and wishlist reads. The existing `security_barrier = true` is present. Keep the definer view as an explicitly accepted, narrowly scoped exception unless a replacement endpoint is designed and regression-tested. The advisor warning is expected to remain until the view architecture changes.

### 5.5 RLS enabled with no policies

The advisor identifies `public.admin_email_outbox` and `public.customer_interest_events`. Live inspection confirms both have RLS enabled and no policies, so ordinary API roles are denied by default.

- `admin_email_outbox` grants data access to `service_role` for the server-side notification worker. Its trigger function `enqueue_admin_email_outbox()` inserts notification payloads. The table is not intended for direct browser access.
- `customer_interest_events` has no direct CRUD grant for anon/authenticated/service_role. The public analytics ingestion path is the SECURITY DEFINER RPC `record_customer_interest_event(...)`, which validates the event allowlist, payload shape and size, and applies a per-visitor transaction lock/rate limit before inserting. Direct table access remains denied.

These no-policy findings are intentional deny-by-default controls, not missing customer-facing policies. Do not add broad policies to silence the advisor. Continue reviewing the RPC's authorization and abuse resistance separately. Migration `20261122102000_empty_search_path_for_public_rpc_helpers.sql` also pins the analytics ingestion RPC, admin analytics RPC, public rental availability RPC and admin email outbox trigger to an empty search path after confirming their relation and auth references are schema-qualified.

### 5.6 Latest advisor snapshot

A fresh security-advisor run on 2026-11-22 returned the same live database findings because none of the proposed migrations has been applied:

| Finding | Count | Current interpretation |
|---|---:|---|
| Anonymous execution of SECURITY DEFINER functions | 28 | 23 trigger-only functions plus five individually reviewed RPC/helper functions |
| Authenticated execution of SECURITY DEFINER functions | 32 | Includes the 23 trigger-only functions plus intended authenticated RPCs |
| Mutable function search path not explicitly set | 10 | Addressed in draft migration 7 |
| Security-definer view | 1 | Narrow public storefront availability view; accepted exception pending replacement design |
| RLS enabled with no policies | 2 | Both intentionally deny direct API access |
| Leaked-password protection disabled | 1 | Auth dashboard configuration follow-up |
| Extension installed in public schema | 1 | `citext`; assess migration to a non-exposed extension schema |

The 28 anonymous SECURITY DEFINER functions separate into 23 trigger-only functions and five functions with intentional or separately reviewed call surfaces: `get_rental_available_quantity`, `has_permission`, `has_role`, `log_audit_event` and `record_customer_interest_event`. Draft migrations 2 and 8 address the 23 trigger-only functions and three helper functions. The two remaining anonymous RPCs are intentional public interfaces: computed rental availability and validated customer-interest event ingestion.

The 32 authenticated findings include the 23 trigger-only functions, six intended application RPCs and two permission helpers. The six application RPCs are `admin_list_customers`, `apply_inventory_movement`, `create_order`, `get_admin_customer_interest_analytics`, `get_rental_available_quantity` and `record_customer_interest_event`. Each requires its own permission, ownership or input-validation checks. The definitions reviewed for the first four contain internal authorization/ownership checks; the latter two intentionally support public storefront availability and analytics ingestion. `has_permission` and `has_role` remain executable by authenticated users because RLS policies call them; draft migration 8 binds both functions to the current `auth.uid()` so callers cannot inspect another user's permissions or roles.

The advisor also confirms the two no-policy RLS tables and the security-definer view. These are not being changed blindly. No live database change has been made.

### 5.7 Automated database test foundation

Added `supabase/tests/database_security_regression.test.sql`, a pgTAP security contract with 19 assertions. It checks the ten search-path functions, preserves invoker security, verifies trigger-only RPC revocations, tests permission/audit helper grants, checks the intentionally public storefront RPCs, validates the security-barrier view and deny-by-default RLS tables, and verifies the five atomic workflow RPCs and critical triggers.

Added `supabase/tests/README.md` with the local-only workflow:
```bash
npx supabase --version
npx supabase start
npx supabase db reset
npx supabase test db
```

The seven pgTAP suites now contain 67 assertions: 19 catalog/security, 10 workflow authorization, 6 inventory behavior, 7 repair-part behavior, 10 rental lifecycle, 9 rental charge/payment and 6 last-administrator assertions. Eight two-session runner cases cover seven workflow categories, with rental payment/charge tested in both lock orders. A guarded local fixture bootstrap creates the required synthetic users and rows. None of these tests or fixtures has been executed. No hosted database was linked or changed. The test suite is not evidence of passing migrations or runtime behavior.

### 5.8 PostgreSQL minor-version security update

Live verification on 2026-11-22 returned PostgreSQL `17.6`. Supabase's 2026-09-25 release notice identifies PostgreSQL `17.11` as the current minor release from `17.6`, closing 44 CVEs across five upstream security cycles. The upgrade became available for existing projects from 2026-09-28. This project should be scheduled for the managed database upgrade through Supabase Project Settings after a backup and maintenance-window review. No upgrade was performed during this audit.

Preflight observations:
- Installed extensions are `citext`, `pg_stat_statements`, `pgcrypto`, `plpgsql`, `supabase_vault` and `uuid-ossp`.
- `ltree` and `btree_gist` are not installed, so their index-specific upgrade checks do not apply to the current extension set.
- The official custom-operator detection query returned no rows.
- Repository search found no calls to `pgp_sym_encrypt`, `pgp_pub_encrypt`, `pgp_sym_decrypt` or `pgp_pub_decrypt`. `pgcrypto` is used for random bytes in the proposed tracking-token improvement, not PGP encryption. This source review does not rule out ad hoc SQL or data encrypted outside the repository.

Before upgrading, confirm backups and check the project's service version in the Supabase dashboard. Review the official PostgreSQL 17.11 release notice for any project-specific pgcrypto legacy-cipher data checks. The upgrade itself is an operational change and requires separate approval.

## 6. Migration drafts committed to the development branch

Nine migrations have been drafted and committed, but none has been applied to the database:

1. `20261122090000_harden_inventory_movement_function.sql` explicitly detects a missing inventory row, rejects zero deltas, checks authentication, uses an empty search path and preserves the authenticated-only RPC grant.
2. `20261122091000_revoke_trigger_only_function_execution.sql` revokes direct API execution from 23 confirmed trigger-only functions. Their attached triggers remain in place. The list was cross-checked against live `pg_proc` and `pg_trigger` catalog results.
3. `20261122092000_make_repair_part_removal_atomic.sql` adds scoped unique ledger indexes and a locked `remove_repair_part` RPC. The admin repair service now uses this RPC. A live duplicate scan returned no conflicting repair-part consumption or return keys.
4. `20261122093000_serialize_rental_charge_updates.sql` adds `set_rental_charge(uuid, numeric)`. It locks the booking before reading payment/refund totals, matching the lock already taken by the payment-validation trigger. The admin rental service now calls this RPC.
5. `20261122094000_make_rental_status_and_stock_atomic.sql` adds `update_rental_status_atomic(uuid, rental_status_enum)` and strengthens the condition-report trigger. Booking status, checkout/return stock movement and required condition-event checks now share a transaction and booking-row lock. Damage/loss transitions rely on their condition report and status audit rather than invalid zero-quantity inventory movements.
6. `20261122095000_protect_last_admin_removal.sql` adds a transaction-scoped advisory lock in a `BEFORE DELETE` trigger on `user_roles`, enforcing the last-administrator invariant across concurrent UI requests and direct/cascade deletes. The `remove_user_role_atomic(uuid, uuid)` RPC adds authenticated permission checks and is now used by the admin service.
7. `20261122100000_harden_mutable_search_path_functions.sql` hardens all ten advisor-flagged functions with empty search paths and qualified references while preserving SECURITY INVOKER. It revokes direct API execution from six trigger wrappers and retains generator-helper grants required by invoker callers. Existing trigger attachments are preserved.
8. `20261122101000_restrict_audit_and_permission_helpers.sql` binds `has_permission` and `has_role` to `auth.uid()` to prevent cross-user UUID probing, removes anon execution while retaining authenticated RLS use, and revokes direct API execution from the trigger-only `log_audit_event` helper.
9. `20261122102000_empty_search_path_for_public_rpc_helpers.sql` pins the customer-interest analytics ingestion RPC, admin analytics RPC, public rental availability RPC and admin email outbox trigger to an empty search path after confirming schema-qualified references.

All nine drafts require execution in a disposable/local database and regression tests. The security advisor's count will not change until the grants migration is applied and the advisor is rerun. The 28-function finding includes both trigger-only functions and functions with intentional API call surfaces; the revocation migration addresses only the confirmed trigger-only subset.

## 7. Migration sequencing

1. Validate all six migration drafts in a disposable/local PostgreSQL database.
2. Validate all seven migration drafts, including function-owner and trigger-call behavior, in a disposable/local PostgreSQL database.
3. Add concurrent database tests for repair returns, rental charge/payment races, rental condition-stage races, rental checkout/return and last-admin removal.
4. Review public RPC grants, RLS policies and the storefront security-definer view individually.
5. Run Supabase security and performance advisors.
6. Run database tests, app typecheck, lint, build and end-to-end regression.
7. Apply to development only after explicit approval and successful local validation.
8. Production remains untouched until separate release approval.

## 8. Current state and constraints

- Database inspection was read-only. The rental payment trigger and original definitions for the ten mutable-search-path functions and five empty-search-path helpers were inspected. Migration 7 was checked against the original generator/trigger definitions; migrations 8 and 9 were checked against live signatures and caller patterns.
- Nine migration drafts are committed to the development branch. None has been applied to any database.
- No live data was changed.
- No permissions were changed.
- The live development database runs PostgreSQL 17.6.
- Supabase documentation recommends empty `search_path` for SECURITY DEFINER functions and explicit grants. The design follows those recommendations.
