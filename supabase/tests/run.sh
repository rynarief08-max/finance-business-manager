#!/usr/bin/env bash
# Runs the database checks against the local Supabase stack (npx supabase start).
set -euo pipefail
DB="${DATABASE_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"
total=0
for f in core audit purchase; do
  out=$(psql "$DB" -X -q -t -A -f "$(dirname "$0")/$f.sql" 2>&1) || { echo "$out" | grep -v '^$' | tail -8; exit 1; }
  echo "$out" | grep -oE 'ok  .*'
  total=$((total + $(echo "$out" | grep -c 'ok  ')))
done
echo "$total checks passed"
