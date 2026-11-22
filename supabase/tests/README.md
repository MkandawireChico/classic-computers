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

`database_security_regression.test.sql` is the initial catalog-level security contract with 19 assertions. It checks:

- Empty search paths and preserved invoker security for the ten mutable-search-path functions.
- Direct execution grants for trigger-only functions and helper functions.
- Reviewed public storefront RPC access.
- The storefront availability view's security-barrier configuration.
- Deny-by-default RLS posture for internal event/outbox tables.
- Presence and security configuration of the five atomic workflow RPCs.
- Critical last-admin and rental-condition triggers.
- Trusted SECURITY DEFINER ownership for all routines calling the restricted audit helper.

This is not a substitute for behavior and concurrency tests. Separate transactional test cases are still required for inventory rollback, repair-part returns, rental payment/charge races, rental status and stock transitions, and concurrent administrator removal.
