#!/usr/bin/env bash
# Runs the database checks against the local Supabase stack (npx supabase start).
set -euo pipefail
DB="${DATABASE_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"
out=$(psql "$DB" -X -q -t -A -f "$(dirname "$0")/core.sql" 2>&1) || { echo "$out" | grep -v '^$' | tail -8; exit 1; }
echo "$out" | grep -oE 'ok  .*'
echo "$(echo "$out" | grep -c 'ok  ') checks passed"
