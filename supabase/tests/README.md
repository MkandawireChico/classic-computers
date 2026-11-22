# Database regression tests

The SQL files in this directory use pgTAP and run through the Supabase CLI.

## Safe local workflow

Run these commands from the repository root, using the repository's pinned Supabase CLI dependency:

```bash
npx supabase --version
npx supabase start
npx supabase db reset
npx supabase test db
```

Important safeguards:

- Run against the local disposable stack only. Do not use `--linked`, a production URL, or hosted database credentials.
- `db reset` rebuilds the local database and applies the repository migrations and seed file. It does not apply migrations to the hosted project when run without `--linked`.
- The test runner executes each pgTAP file inside a transaction and rolls the transaction back.
- Do not run the local reset until the migration drafts have been reviewed and local execution has been explicitly approved.
- Record the CLI version and complete test output. A committed test file is not evidence of a passing test.

## Current coverage

Eight pgTAP suites now contain 79 assertions: 19 catalog/security, 10 workflow authorization, 6 inventory behavior, 7 repair-part behavior, 10 rental lifecycle, 9 rental charge/payment behavior, 6 last-administrator behavior and 12 Site Media/promotions schema-security checks. All remain unexecuted until the migration drafts are reviewed and local test execution is approved.

`database_security_regression.test.sql` is the initial catalog-level security contract with 19 assertions. It checks:

- Empty search paths and preserved invoker security for the ten mutable-search-path functions.
- Direct execution grants for trigger-only functions and helper functions.
- Reviewed public storefront RPC access.
- The storefront availability view's security-barrier configuration.
- Deny-by-default RLS posture for internal event/outbox tables.
- Presence and security configuration of the five atomic workflow RPCs.
- Critical last-admin and rental-condition triggers.
- Trusted SECURITY DEFINER ownership for all routines calling the restricted audit helper.


`database_inventory_behavior.test.sql` creates disposable auth, role, product and inventory fixtures inside the pgTAP transaction. It verifies a permitted decrement, the matching ledger entry, rejection of a decrement that would make stock negative, and rollback of both the stock update and ledger insert. The test is written for local execution only and has not been run.


`database_repair_part_behavior.test.sql` creates disposable repair, inventory, movement, user and permission fixtures. It verifies successful part removal, stock restoration, a single dedicated return movement, preservation of the original consumption ledger, and rejection of a linked part with no matching stock deduction. The seven assertions are written for local execution and have not been run.


`database_rental_lifecycle_behavior.test.sql` creates disposable rental, product, inventory, user and permission fixtures. It covers approval and readiness, rejection without a checkout inspection, checkout stock deduction, duplicate checkout rejection, return inspection and stock restoration. The ten assertions are written for local execution and have not been run.

`database_rental_charge_behavior.test.sql` creates a disposable booking, records a payment and refund, and checks charge reductions against net verified funds. Its nine assertions cover payment insertion, rejected reductions, rollback, valid charge changes and refund-adjusted balances. The suite is written for local execution only and has not been run. These are single-session transactional behavior checks, not concurrency evidence.

`database_last_admin_behavior.test.sql` creates synthetic staff users and role assignments. Its six assertions cover permitted removal while multiple administrators remain, self-removal rejection, final-administrator rejection and preservation of one administrator. The suite is written for local execution only and has not been run. These are single-session behavior checks, not concurrent-removal evidence.

`database_workflow_auth.test.sql` adds ten negative behavior tests. Each of the five critical workflow RPCs must reject both an unauthenticated request and an authenticated user with no relevant permission before accessing or changing business data. The test uses synthetic UUIDs and performs no writes.

`prepare_concurrency_fixtures.sql` and its `prepare_concurrency_fixtures.sh` wrapper create committed synthetic fixtures for the eight two-session cases. The wrapper validates the database URL and refuses non-loopback hosts. The SQL fixture setup is intended to run once after a fresh local reset; it creates least-privilege test users and workflow rows, then leaves exactly two synthetic administrators so the global last-admin test is deterministic. It also removes other seeded administrator assignments, so never run it outside a disposable local database. It has not been executed.\n\n`CONCURRENCY_TEST_PLAN.md` documents seven workflow categories and eight runnable two-session cases. The local runner now covers inventory decrement, rental payment/charge in both lock orders, checkout, return, repair-part removal, last-admin removal, and condition-report/status serialization. It observes Session A holding its lock before starting B, confirms Session B waits on a PostgreSQL lock, checks the expected success or rejection, and validates final business and ledger state. It refuses non-loopback database hosts. Fixtures must be prepared manually. No concurrency scenario has been run. All SQL test files remain unexecuted. Committed test files are not evidence of successful migrations or runtime behavior.

The inventory, repair-part, rental lifecycle, rental charge/payment and last-administrator fixture tests still need local execution. Run the concurrency harness only after migrations are reviewed and applied to a disposable local database, and after fixtures have been created. The harness never resets the database or applies migrations.


`database_site_media_promotions.test.sql` adds twelve catalog-level checks for the Site Media metadata columns and placements, media bucket restrictions, promotions table RLS, scheduled public reads, staff write permissions, and the campaign-to-media cascade relationship. The suite is written for local execution only and has not been run.
