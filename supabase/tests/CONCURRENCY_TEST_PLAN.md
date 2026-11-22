# Database concurrency verification

Status: three two-session scenarios have executable local runner scripts; none have been executed. Four additional scenarios remain procedure-only.

Run only against a disposable local Supabase database. Never use the hosted development
project or production for destructive concurrency tests.

## Runnable two-session scenarios

The repository now includes `run_two_session_race.sh` and independent SQL session files under
`supabase/tests/concurrency/`. The runner starts two separate `psql` processes, checks
`pg_stat_activity` to confirm Session B is waiting on a PostgreSQL lock, checks the expected
business-rule rejection, and runs a final-state assertion.

Prepare committed local fixtures before running a scenario. Do not reuse IDs from the pgTAP
files because their test transactions roll back.

Rental scenarios require:
- A booking with `total_charge = 100`, not cancelled, and no payment rows for the
  `rental-charge-wins` scenario.
- A test user with `rentals.write`.
- A unique payment provider reference for each run.
- For `rental-payment-wins`, the final state must start with no payment rows and
  Session A inserts 60 MWK.
- For `rental-charge-wins`, the final state must start with no payment rows and
  Session A changes the charge to 50 MWK.

Administrator scenario requires:
- Exactly two rows in `user_roles` assigned the `admin` role.
- A separate operator user with `users.manage`.
- Both target administrator user IDs and the actual admin role ID.

Example invocations from the repository root:

```bash
DATABASE_URL='postgresql://postgres:postgres@127.0.0.1:54322/postgres' \
RENTAL_USER_ID='<user-uuid>' BOOKING_ID='<booking-uuid>' \
PAYMENT_REFERENCE='race-payment-001' \
bash supabase/tests/run_two_session_race.sh rental-payment-wins

DATABASE_URL='postgresql://postgres:postgres@127.0.0.1:54322/postgres' \
RENTAL_USER_ID='<user-uuid>' BOOKING_ID='<booking-uuid>' \
PAYMENT_REFERENCE='race-payment-002' \
bash supabase/tests/run_two_session_race.sh rental-charge-wins

DATABASE_URL='postgresql://postgres:postgres@127.0.0.1:54322/postgres' \
OPERATOR_USER_ID='<operator-uuid>' ADMIN_A_USER_ID='<admin-a-uuid>' \
ADMIN_B_USER_ID='<admin-b-uuid>' ADMIN_ROLE_ID='<admin-role-uuid>' \
bash supabase/tests/run_two_session_race.sh last-admin-wins
```

The runner rejects non-loopback database hosts. It does not create fixtures, reset databases,
apply migrations, or clean up fixture rows. Prepare and clean up fixtures manually on the
disposable local database. Never supply a hosted project URL.

The runner currently automates three of the seven scenarios: payment-first/charge-second,
charge-first/payment-second, and concurrent last-admin removal. Inventory, rental checkout,
rental return, repair-part removal, and condition-report/status races remain documented
procedures and still need dedicated fixture SQL and runner cases.

## Preconditions

1. Install the Supabase CLI version pinned by the repository lockfile.
2. Start the local stack and reset the local database so all migrations and the
   development-only seed are applied.
3. Confirm the local database reports PostgreSQL 17.
4. Create isolated fixtures for each scenario. Use dedicated test users with
   only the permissions named below. Record fixture IDs in the test log.
5. Open two independent SQL sessions against the local database. Do not use a
   single transaction/session to simulate concurrency.
6. Set each session's JWT subject and role claims to the intended test user.
   Never copy production user IDs or data into fixtures.

## Required scenarios

| Workflow | Session A | Session B | Required result |
|---|---|---|---|
| Inventory decrement | Deduct stock from one inventory row | Deduct stock from the same row before A commits | Both serialize; the final quantity never becomes negative. If combined demand exceeds stock, one transaction fails and writes no ledger row. |
| Rental payment vs charge | Insert a verified payment for a booking and hold the transaction open | Lower the booking charge below the payment total in the competing session | Session B waits for the booking-row lock. After A commits, B must reject the lower charge. The final charge cannot be below verified net payments. |
| Rental checkout vs checkout | Transition one ready booking to active | Repeat the same transition | Exactly one checkout movement exists. The second transition fails as invalid. |
| Rental return vs return | Transition one active booking to returned | Repeat the same transition | Exactly one return movement exists. The second transition fails as invalid. |
| Repair-part removal vs removal | Remove one repair part | Remove the same part concurrently | At most one call succeeds. Stock is restored exactly once, and the part is absent after commit. |
| Last administrator removal | Remove one of two administrator assignments | Remove the other administrator assignment | One removal succeeds; the other is rejected. At least one administrator remains. |
| Condition report vs status change | Insert the required rental condition report | Transition the same booking to the corresponding status | The booking lock serializes the operations. The status transition succeeds only when a valid report is committed. |

## Rental payment/charge interleavings\n\nRun both orders with fresh fixtures. Use a booking with an agreed charge of 100 MWK.\n\n**Payment insert obtains the lock first**\n\n1. Session A inserts a payment of 60 MWK and leaves the transaction open.\n2. Session B calls `public.set_rental_charge(booking_id, 50)` and must wait on the booking row.\n3. Commit Session A.\n4. Session B must raise `Agreed charge cannot be lower than verified funds already received`; confirm the charge remains 100 MWK and the payment ledger contains exactly one 60 MWK payment.\n\n**Charge update obtains the lock first**\n\n1. Session B calls `public.set_rental_charge(booking_id, 50)` and leaves the transaction open.\n2. Session A attempts to insert a 60 MWK payment and must wait on the same booking row.\n3. Commit Session B.\n4. Session A must raise `Payment exceeds the outstanding rental balance`; confirm the charge remains 50 MWK and no payment row was inserted.\n\nRepeat the two orders at least 10 times each. The nine assertions in `database_rental_charge_behavior.test.sql` cover single-session payment/refund balance rules; this two-session protocol is the concurrency evidence.\n\n## Last-administrator removal interleaving\n\nStart with exactly two administrator assignments and use a separate operator with `users.manage` permission.\n\n1. Session A calls `public.remove_user_role_atomic()` for administrator A and leaves the transaction open.\n2. Session B calls the same RPC for administrator B. It must wait for the shared transaction-scoped advisory lock.\n3. Commit Session A.\n4. Session B must reject removal with `Cannot remove the last administrator. Assign another admin first`.\n5. Confirm exactly one administrator assignment remains and both transactions have no partial side effects beyond the one successful role removal.\n6. Repeat with reversed session order and fresh fixtures at least 10 times.\n\nThe six assertions in `database_last_admin_behavior.test.sql` verify sequential permission, self-removal and last-admin behavior. They do not prove concurrent serialization.\n\n## Execution protocol

For each row:

1. Reset the fixture to a known starting state.
2. Start Session A and execute the first operation without committing.
3. Start Session B and execute the competing operation.
4. Confirm Session B waits where row/advisory locking is expected.
5. Commit Session A.
6. Record whether Session B succeeds or raises the expected validation error.
7. Query the final business row and all related ledger/audit rows.
8. Verify the invariants in the table, not only the returned RPC status.
9. Repeat each case at least 10 times with fresh fixtures to expose timing-sensitive failures.

For error-path checks, deliberately cause the second operation to fail and verify
that its transaction leaves no partial business-row, inventory, payment, or ledger
changes.

## Evidence to retain

Record the local database version, migration revision, fixture IDs, exact SQL
statements, both session start/commit times, returned errors, final row values,
ledger counts, and pass/fail outcome. Keep test data synthetic.

## Exit criteria

- All seven scenarios pass at least 10 repetitions.
- Every rejected operation leaves no partial writes.
- Inventory and rental movement counts match the number of successful lifecycle
  transitions exactly.
- At least one administrator remains after concurrent removals.
- The pgTAP database security regression suite passes in the same local reset.
- Typecheck, lint, and production build pass separately.

Do not mark the database remediation validated until the evidence above exists.
