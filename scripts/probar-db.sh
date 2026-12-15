#!/usr/bin/env bash
# Aplica las migraciones sobre un Postgres 16 local desechable y corre las pruebas de RLS.
set -euo pipefail
cd "$(dirname "$0")/.."
BIN=${PG_BIN:-/usr/lib/postgresql/16/bin}
DIR=$(mktemp -d /var/tmp/gaspar-db.XXXX)
chown postgres "$DIR" 2>/dev/null || true
como() { if [ "$(id -u)" = 0 ]; then su postgres -c "$*"; else bash -c "$*"; fi; }
como "$BIN/initdb -D $DIR/data -A trust >/dev/null"
como "$BIN/pg_ctl -D $DIR/data -o '-p 5498 -k $DIR' -l $DIR/log -w start >/dev/null"
trap 'como "$BIN/pg_ctl -D $DIR/data -m fast stop >/dev/null"; rm -rf "$DIR"' EXIT
cat supabase/tests/stub_supabase.sql supabase/migrations/*.sql supabase/tests/rls.sql \
  | "$BIN/psql" -h "$DIR" -p 5498 -U postgres -v ON_ERROR_STOP=1 -q 2>&1 | grep -E "ok |FALLA|ERROR" 
