#!/usr/bin/env bash
set -Eeuo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
DATABASE_URL="${DATABASE_URL:-}"

[[ -n "$DATABASE_URL" ]] || {
  printf 'DATABASE_URL is required. Use the disposable local Supabase database.\n' >&2
  exit 2
}
command -v psql >/dev/null 2>&1 || {
  printf 'psql is required.\n' >&2
  exit 2
}
command -v node >/dev/null 2>&1 || {
  printf 'Node.js is required to validate DATABASE_URL.\n' >&2
  exit 2
}

DB_HOST="$(DATABASE_URL="$DATABASE_URL" node -e '
const u = new URL(process.env.DATABASE_URL);
process.stdout.write(u.hostname);
' 2>/dev/null)" || {
  printf 'DATABASE_URL must be a valid PostgreSQL URL.\n' >&2
  exit 2
}

case "$DB_HOST" in
  localhost|127.0.0.1|::1|\[::1\]) ;;
  *)
    printf 'Refusing non-local database host: %s\n' "$DB_HOST" >&2
    exit 1
    ;;
esac

printf 'Preparing synthetic concurrency fixtures on local host %s.\n' "$DB_HOST"
psql -X -v ON_ERROR_STOP=1 "$DATABASE_URL" -f "$ROOT/supabase/tests/prepare_concurrency_fixtures.sql"
