#!/usr/bin/env bash
set -euo pipefail
# The CI-only database is seeded by free-booking-request-fixtures.sql.
query="select public.request_free_booking('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000011',(now() at time zone 'UTC')::date+4,'09:00','Concurrent fixture','race@example.invalid','');"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
psql -XqAt -v ON_ERROR_STOP=1 -c "begin; set local role anon; $query select pg_sleep(1); commit;" > "$tmp/one" &
first=$!
psql -XqAt -v ON_ERROR_STOP=1 -c "begin; set local role anon; $query commit;" > "$tmp/two" &
second=$!
wait "$first"
wait "$second"
test "$(grep -h -c '^t$' "$tmp/one" "$tmp/two" | awk '{sum+=$1} END {print sum}')" = 1
test "$(grep -h -c '^f$' "$tmp/one" "$tmp/two" | awk '{sum+=$1} END {print sum}')" = 1
test "$(psql -XqAt -v ON_ERROR_STOP=1 -c "select count(*) from public.bookings where booking_date=(now() at time zone 'UTC')::date+4;")" = 1
echo "Concurrent overlapping requests: one accepted, one rejected."
