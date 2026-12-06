#!/bin/sh
# Runs every migration on a fresh local database and then the tests, so a
# migration can be tried with its row level security before it reaches the
# production database. Nothing here talks to Supabase.
#
# Needs a plain local Postgres (17 works). Once, with a short socket folder
# (macOS allows at most 103 characters in its path):
#   initdb -D <folder> -U postgres --auth=trust
#   pg_ctl -D <folder> -o "-p 54329 -k /tmp/bkpg -c listen_addresses=''" start
# Then:
#   PG="psql -h /tmp/bkpg -p 54329 -U postgres" sh supabase/tests/run.sh [extra.sql ...]
# Extra files (drafts in docs/taslak) are applied after the migrations, in
# order. Each test file skips itself when the draft it tests is not applied.
set -e
cd "$(dirname "$0")/../.."
PG=${PG:-psql}
DB=bookish_test
$PG -q -d postgres -c "drop database if exists $DB" -c "create database $DB" >/dev/null
run() { $PG -q -v ON_ERROR_STOP=1 -d $DB -f "$1" >/dev/null 2>"/tmp/bkpg/err.txt" || { echo "failed: $1"; cat /tmp/bkpg/err.txt; exit 1; }; }
run supabase/tests/stub.sql
for f in supabase/migrations/*.sql "$@"; do run "$f"; echo "applied $(basename "$f")"; done
run supabase/tests/helpers.sql
out=/tmp/bkpg/out.txt
: > $out
for t in supabase/tests/*.test.sql; do
  [ -e "$t" ] || continue
  echo "== $(basename "$t")" | tee -a $out
  $PG -q -d $DB -v ON_ERROR_STOP=1 -f "$t" 2>&1 | sed -nE -e 's/^.*(NOTICE|WARNING):  //p' -e 's/^.*ERROR:  /ERROR  /p' | tee -a $out
done
# Failures are counted from the output: most checks run in transactions that
# are rolled back, which would take a failure row with them.
fails=$(grep -cE "^(FAIL|ERROR|.*ERROR)" $out || true)
echo "failures: $fails"
[ "$fails" = "0" ]
