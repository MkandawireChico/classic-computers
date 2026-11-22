#!/usr/bin/env bash
set -Eeuo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
SCENARIO="${1:-}"
TEST_DIR="$ROOT/supabase/tests/concurrency"
DATABASE_URL="${DATABASE_URL:-}"
HOLD_SECONDS="${HOLD_SECONDS:-5}"
LOCK_WAIT_TIMEOUT_SECONDS="${LOCK_WAIT_TIMEOUT_SECONDS:-4}"
LOCK_ACQUIRE_TIMEOUT_SECONDS="${LOCK_ACQUIRE_TIMEOUT_SECONDS:-10}"

usage() {
  cat <<'USAGE'
Usage:
  DATABASE_URL=postgresql://... bash supabase/tests/run_two_session_race.sh <scenario>

Scenarios:
  rental-payment-wins
  rental-charge-wins
  last-admin-wins
  inventory-decrement-wins
  rental-checkout-wins
  rental-return-wins
  repair-part-removal-wins
  condition-report-wins

Required environment variables:
  Rental payment/charge scenarios:
    RENTAL_USER_ID, BOOKING_ID, PAYMENT_REFERENCE
  Rental lifecycle/condition scenarios:
    RENTAL_USER_ID, BOOKING_ID, INVENTORY_ID
  Last-admin scenario:
    OPERATOR_USER_ID, ADMIN_A_USER_ID, ADMIN_B_USER_ID, ADMIN_ROLE_ID
  Inventory scenario:
    INVENTORY_USER_ID, INVENTORY_ID, MOVEMENT_A_ID, MOVEMENT_B_ID
  Repair scenario:
    REPAIR_USER_ID, PART_ID, TICKET_ID

Optional:
  HOLD_SECONDS (default 5)
  LOCK_ACQUIRE_TIMEOUT_SECONDS (default 10)
  LOCK_WAIT_TIMEOUT_SECONDS (default 4)

The database URL must point to the local disposable Supabase database.
The runner refuses non-local hosts. It never resets a database or applies migrations.
USAGE
}

fail() { printf 'FAIL: %s\n' "$*" >&2; exit 1; }

[[ -n "$SCENARIO" ]] || { usage; exit 2; }
[[ -n "$DATABASE_URL" ]] || { usage; fail "DATABASE_URL is required"; }
command -v psql >/dev/null 2>&1 || fail "psql is required"
command -v awk >/dev/null 2>&1 || fail "awk is required"
command -v node >/dev/null 2>&1 || fail "Node.js is required to validate the database URL"

case "$SCENARIO" in
  rental-payment-wins)
    A="$TEST_DIR/rental_payment_wins.session_a.sql"
    B="$TEST_DIR/rental_payment_wins.session_b.sql"
    VERIFY="$TEST_DIR/rental_payment_wins.verify.sql"
    EXPECTED_ERROR="Agreed charge cannot be lower than verified funds already received"
    REQUIRED=(RENTAL_USER_ID BOOKING_ID PAYMENT_REFERENCE)
    ;;
  rental-charge-wins)
    A="$TEST_DIR/rental_charge_wins.session_a.sql"
    B="$TEST_DIR/rental_charge_wins.session_b.sql"
    VERIFY="$TEST_DIR/rental_charge_wins.verify.sql"
    EXPECTED_ERROR="Payment exceeds the outstanding rental balance"
    REQUIRED=(RENTAL_USER_ID BOOKING_ID PAYMENT_REFERENCE)
    ;;
  last-admin-wins)
    A="$TEST_DIR/last_admin_wins.session_a.sql"
    B="$TEST_DIR/last_admin_wins.session_b.sql"
    VERIFY="$TEST_DIR/last_admin_wins.verify.sql"
    EXPECTED_ERROR="Cannot remove the last administrator. Assign another admin first"
    REQUIRED=(OPERATOR_USER_ID ADMIN_A_USER_ID ADMIN_B_USER_ID ADMIN_ROLE_ID)
    ;;
  inventory-decrement-wins)
    A="$TEST_DIR/inventory_decrement_wins.session_a.sql"
    B="$TEST_DIR/inventory_decrement_wins.session_b.sql"
    VERIFY="$TEST_DIR/inventory_decrement_wins.verify.sql"
    EXPECTED_ERROR="violates check constraint"
    REQUIRED=(INVENTORY_USER_ID INVENTORY_ID MOVEMENT_A_ID MOVEMENT_B_ID)
    ;;
  rental-checkout-wins)
    A="$TEST_DIR/rental_checkout_wins.session_a.sql"
    B="$TEST_DIR/rental_checkout_wins.session_b.sql"
    VERIFY="$TEST_DIR/rental_checkout_wins.verify.sql"
    EXPECTED_ERROR='Cannot move from "active" to "active"'
    REQUIRED=(RENTAL_USER_ID BOOKING_ID INVENTORY_ID)
    ;;
  rental-return-wins)
    A="$TEST_DIR/rental_return_wins.session_a.sql"
    B="$TEST_DIR/rental_return_wins.session_b.sql"
    VERIFY="$TEST_DIR/rental_return_wins.verify.sql"
    EXPECTED_ERROR='Cannot move from "returned" to "returned"'
    REQUIRED=(RENTAL_USER_ID BOOKING_ID INVENTORY_ID)
    ;;
  repair-part-removal-wins)
    A="$TEST_DIR/repair_part_removal_wins.session_a.sql"
    B="$TEST_DIR/repair_part_removal_wins.session_b.sql"
    VERIFY="$TEST_DIR/repair_part_removal_wins.verify.sql"
    EXPECTED_ERROR="Repair part not found or already removed."
    REQUIRED=(REPAIR_USER_ID PART_ID TICKET_ID INVENTORY_ID)
    ;;
  condition-report-wins)
    A="$TEST_DIR/condition_report_wins.session_a.sql"
    B="$TEST_DIR/condition_report_wins.session_b.sql"
    VERIFY="$TEST_DIR/condition_report_wins.verify.sql"
    B_EXPECT_SUCCESS=1
    REQUIRED=(RENTAL_USER_ID BOOKING_ID INVENTORY_ID)
    ;;
  *) usage; fail "Unknown scenario: $SCENARIO" ;;
esac

for name in "${REQUIRED[@]}"; do
  [[ -n "${!name:-}" ]] || fail "$name is required for $SCENARIO"
done
for file in "$A" "$B" "$VERIFY"; do
  [[ -f "$file" ]] || fail "Missing scenario SQL file: $file"
done

# Accept only local loopback connection hosts. DATABASE_URL is parsed without
# printing credentials to the terminal.
DB_HOST="$(DATABASE_URL="$DATABASE_URL" node -e '
const u = new URL(process.env.DATABASE_URL);
process.stdout.write(u.hostname);
' 2>/dev/null)" || fail "DATABASE_URL must be a valid PostgreSQL URL"
case "$DB_HOST" in
  localhost|127.0.0.1|::1|\[::1\]) ;;
  *) fail "Refusing non-local database host: $DB_HOST" ;;
esac

TMP_DIR="$(mktemp -d)"
A_LOG="$TMP_DIR/session-a.log"
B_LOG="$TMP_DIR/session-b.log"
A_STATUS=0
B_STATUS=0
LOCK_SEEN=0
cleanup() { rm -rf "$TMP_DIR"; }
trap cleanup EXIT

PSQL_ARGS=(-X -v ON_ERROR_STOP=1 -Atq -v hold_seconds="$HOLD_SECONDS")
VERIFY_ARGS=()
if [[ "$SCENARIO" == rental-* || "$SCENARIO" == condition-report-wins ]]; then
  PSQL_ARGS+=(
    -v rental_user_id="$RENTAL_USER_ID"
    -v booking_id="$BOOKING_ID"
  )
  if [[ "$SCENARIO" == rental-payment-wins || "$SCENARIO" == rental-charge-wins ]]; then
    PSQL_ARGS+=(-v payment_reference="$PAYMENT_REFERENCE")
    VERIFY_ARGS=(-v booking_id="$BOOKING_ID" -v payment_reference="$PAYMENT_REFERENCE")
  else
    PSQL_ARGS+=(-v inventory_id="$INVENTORY_ID")
    VERIFY_ARGS=(-v booking_id="$BOOKING_ID" -v inventory_id="$INVENTORY_ID")
  fi
elif [[ "$SCENARIO" == inventory-decrement-wins ]]; then
  PSQL_ARGS+=(
    -v inventory_user_id="$INVENTORY_USER_ID"
    -v inventory_id="$INVENTORY_ID"
    -v movement_a_id="$MOVEMENT_A_ID"
    -v movement_b_id="$MOVEMENT_B_ID"
  )
  VERIFY_ARGS=(-v inventory_id="$INVENTORY_ID")
elif [[ "$SCENARIO" == repair-part-removal-wins ]]; then
  PSQL_ARGS+=(
    -v repair_user_id="$REPAIR_USER_ID"
    -v part_id="$PART_ID"
    -v ticket_id="$TICKET_ID"
    -v inventory_id="$INVENTORY_ID"
  )
  VERIFY_ARGS=(-v part_id="$PART_ID" -v inventory_id="$INVENTORY_ID")
else
  PSQL_ARGS+=(
    -v operator_user_id="$OPERATOR_USER_ID"
    -v admin_a_user_id="$ADMIN_A_USER_ID"
    -v admin_b_user_id="$ADMIN_B_USER_ID"
    -v admin_role_id="$ADMIN_ROLE_ID"
  )
  VERIFY_ARGS=(-v admin_role_id="$ADMIN_ROLE_ID")
fi

printf 'Scenario: %s\n' "$SCENARIO"
printf 'Database host: %s (local only)\n' "$DB_HOST"
printf 'Session A lock hold: %s seconds\n' "$HOLD_SECONDS"

PGAPPNAME=classic-computers-race-a psql "${PSQL_ARGS[@]}" "$DATABASE_URL" -f "$A" >"$A_LOG" 2>&1 &
A_PID=$!

# Session A reaches pg_sleep only after its first operation has acquired
# the target row/advisory lock. Confirm this through pg_stat_activity before
# starting Session B, avoiding timing assumptions between process launches.
acquire_deadline=$((SECONDS + LOCK_ACQUIRE_TIMEOUT_SECONDS))
while true; do
  holding="$(psql -X -Atq -c "
    SELECT count(*)
    FROM pg_catalog.pg_stat_activity
    WHERE application_name = 'classic-computers-race-a'
      AND state = 'active'
      AND wait_event = 'PgSleep';
  " "$DATABASE_URL" 2>/dev/null || true)"
  if [[ "$holding" =~ ^[0-9]+$ ]] && (( holding > 0 )); then break; fi
  if ! kill -0 "$A_PID" 2>/dev/null; then
    wait "$A_PID" || A_STATUS=$?
    cat "$A_LOG" >&2
    fail "Session A exited before reaching its lock-hold point (exit code $A_STATUS)"
  fi
  if (( SECONDS > acquire_deadline )); then
    kill "$A_PID" 2>/dev/null || true
    wait "$A_PID" 2>/dev/null || true
    cat "$A_LOG" >&2
    fail "Timed out waiting for Session A to acquire its lock"
  fi
  sleep 0.1
done

PGAPPNAME=classic-computers-race-b psql "${PSQL_ARGS[@]}" "$DATABASE_URL" -f "$B" >"$B_LOG" 2>&1 &
B_PID=$!

# Confirm Session B is genuinely blocked on a PostgreSQL lock, rather than
# merely running after Session A has already committed.
deadline=$((SECONDS + LOCK_WAIT_TIMEOUT_SECONDS))
while (( SECONDS <= deadline )); do
  waiting="$(psql -X -Atq -c "
    SELECT count(*)
    FROM pg_catalog.pg_stat_activity
    WHERE application_name = 'classic-computers-race-b'
      AND state = 'active'
      AND wait_event_type = 'Lock';
  " "$DATABASE_URL" 2>/dev/null || true)"
  if [[ "$waiting" =~ ^[0-9]+$ ]] && (( waiting > 0 )); then
    LOCK_SEEN=1
    break
  fi
  if ! kill -0 "$B_PID" 2>/dev/null; then break; fi
  sleep 0.1
done

wait "$B_PID" || B_STATUS=$?
wait "$A_PID" || A_STATUS=$?

if (( A_STATUS != 0 )); then
  cat "$A_LOG" >&2
  fail "Session A failed with exit code $A_STATUS"
fi
if (( LOCK_SEEN != 1 )); then
  cat "$B_LOG" >&2
  fail "Session B was not observed waiting on a PostgreSQL lock"
fi
if [[ "${B_EXPECT_SUCCESS:-0}" == "1" ]]; then
  if (( B_STATUS != 0 )); then
    cat "$B_LOG" >&2
    fail "Session B was expected to succeed but exited with code $B_STATUS"
  fi
else
  if (( B_STATUS == 0 )); then
    cat "$B_LOG" >&2
    fail "Session B unexpectedly succeeded; expected rejection: $EXPECTED_ERROR"
  fi
  if ! grep -Fq "$EXPECTED_ERROR" "$B_LOG"; then
    cat "$B_LOG" >&2
    fail "Session B failed, but not with the expected error: $EXPECTED_ERROR"
  fi
fi

VERIFY_RESULT="$(psql -X -v ON_ERROR_STOP=1 -Atq "${VERIFY_ARGS[@]}" "$DATABASE_URL" -f "$VERIFY")" || fail "Final-state verification query failed"

[[ "$VERIFY_RESULT" == "t" ]] || fail "Final-state invariant failed; verification returned: $VERIFY_RESULT"

printf 'PASS: Session B waited on a database lock.\n'
if [[ "${B_EXPECT_SUCCESS:-0}" == "1" ]]; then
  printf 'PASS: Session B succeeded after the required report committed.\n'
else
  printf 'PASS: Session B was rejected with the expected business-rule error.\n'
fi
printf 'PASS: Final-state invariant verified.\n'
