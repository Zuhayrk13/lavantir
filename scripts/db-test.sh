#!/usr/bin/env bash
# Builds a throwaway local database (Supabase shim + our migrations + seed) and runs the pgTAP tests.
# Needs a local PostgreSQL with PostGIS and pgTAP, and pg_prove. Connection comes from PG* env vars.
set -euo pipefail
cd "$(dirname "$0")/.."
DB="${DB_TEST_NAME:-laventir_test}"
PSQL=(psql -X -q -v ON_ERROR_STOP=1 -d "$DB")

dropdb --if-exists "$DB"
createdb "$DB"
"${PSQL[@]}" -f supabase/tests/shim/supabase_shim.sql > /dev/null
for f in supabase/migrations/*.sql; do [ -e "$f" ] && "${PSQL[@]}" -f "$f" > /dev/null; done
[ -f supabase/seed.sql ] && "${PSQL[@]}" -f supabase/seed.sql > /dev/null
for f in supabase/seed/*.sql; do [ -e "$f" ] && "${PSQL[@]}" -f "$f" > /dev/null; done
pg_prove -d "$DB" --ext .sql supabase/tests/*.test.sql
