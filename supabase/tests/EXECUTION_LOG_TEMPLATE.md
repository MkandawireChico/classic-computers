# Local database verification record

Use one copy of this record per full concurrency round. Keep the database local and disposable.

## Environment

- Date/time:
- Git branch:
- Commit SHA:
- Supabase CLI version:
- PostgreSQL version:
- Local migration revision:
- Local database host (must be loopback):
- Operator:

## Migration validation

- [ ] Fresh local reset completed
- [ ] All nine migration drafts applied locally
- [ ] No migration errors
- [ ] Function signatures and owners checked
- [ ] Trigger attachments preserved
- [ ] Grants and RLS behavior reviewed

Notes and migration output:

## pgTAP results

| Suite | Expected assertions | Passed | Failed |
|---|---:|---:|---:|
| Database security regression | 19 | | |
| Workflow authorization | 10 | | |
| Inventory behavior | 6 | | |
| Repair-part behavior | 7 | | |
| Rental lifecycle | 10 | | |
| Rental charge/payment | 9 | | |
| Last administrator | 6 | | |
| Total | 67 | | |

- Full command:
- Exit code:
- Output file/location:

## Two-session concurrency results

| Case | Session B waited on lock? | Expected result | Final invariant | Result |
|---|---|---|---|---|
| Inventory decrement | | One succeeds, one rejected | Quantity 0; one movement | |
| Rental payment wins | | Payment succeeds; charge reduction rejected | Charge 100; payment 60 | |
| Rental charge wins | | Charge succeeds; payment rejected | Charge 50; no payment | |
| Rental checkout | | First succeeds; duplicate rejected | Active; stock 0; one checkout movement | |
| Rental return | | First succeeds; duplicate rejected | Returned; stock 1; one return movement | |
| Repair-part removal | | One succeeds; duplicate rejected | Part absent; stock restored once | |
| Last-admin removal | | One succeeds; other rejected | Exactly one administrator | |
| Condition report/status | | Report commits; status transition succeeds | Active; stock 0; one checkout movement | |

- Repetition number:
- Fixture bootstrap commit:
- Fixture IDs recorded:
- Runner command/output:
- Deviations or errors:

## Application verification

- [ ] Typecheck
- [ ] Lint
- [ ] Production build
- [ ] Admin repair regression
- [ ] Admin rental regression
- [ ] Inventory regression
- [ ] Staff-role regression
- [ ] Storefront/account/checkout regression

Results and links:

## Sign-off

- Local validation reviewed by:
- Development database application separately approved:
- Production deployment separately approved:

Do not mark the remediation validated unless every required round and application check has recorded evidence. A completed template is not itself proof of a passing test.
