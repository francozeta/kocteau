#!/usr/bin/env bash
# Disposable local Supabase only; this does not write migration-history rows.
set -euo pipefail

if [[ "${KOCTEAU_DISPOSABLE_CATALOG_REHEARSAL:-}" != "1" ]]; then
  echo 'Refusing to reset a non-disposable database. Set KOCTEAU_DISPOSABLE_CATALOG_REHEARSAL=1 only for an isolated test stack.' >&2
  exit 1
fi

unset SUPABASE_ACCESS_TOKEN SUPABASE_DB_PASSWORD SUPABASE_PROJECT_ID
cd "$(dirname "$0")/../.."
phase="${1:-}"
case "$phase" in
  prepare|expand|gate|rollback) ;;
  *) echo 'Usage: bash supabase/scripts/rehearse-catalog-cutover.sh {prepare|expand|gate|rollback}' >&2; exit 2 ;;
esac

# Verify the exact local stack, then use only its named database container.
# Never accept a DSN, project selector or externally supplied database target.
status="$(pnpm exec supabase status -o env)"
grep -Fxq 'API_URL="http://127.0.0.1:54321"' <<<"$status"
grep -Fxq 'DB_URL="postgresql://postgres:postgres@127.0.0.1:54322/postgres"' <<<"$status"
unset status
container=supabase_db_kocteau
test "$(docker inspect --format '{{.State.Running}}' "$container")" = "true"
test "$(docker inspect --format '{{ (index (index .NetworkSettings.Ports "5432/tcp") 0).HostPort }}' "$container")" = "54322"

run_sql() {
  docker exec -i "$container" psql -X -v ON_ERROR_STOP=1 -U postgres -d postgres < "$1"
}

reload_schema() {
  docker exec "$container" psql -X -v ON_ERROR_STOP=1 -U postgres -d postgres -c "NOTIFY pgrst, 'reload schema';"
}

case "$phase" in
  prepare)
    pnpm exec supabase db reset --local --version 20261217130756 --no-seed
    run_sql supabase/tests/rehearsal/catalog-cutover-prepare.sql
    ;;
  expand)
    run_sql supabase/tests/rehearsal/catalog-cutover-before-expand.sql
    run_sql supabase/migrations/20261227024932_catalog_authoritative_writes.sql
    run_sql supabase/tests/rehearsal/catalog-cutover-expanded.sql
    reload_schema
    ;;
  gate)
    run_sql supabase/tests/rehearsal/catalog-cutover-before-gate.sql
    run_sql supabase/migrations/20261227024938_catalog_write_gate.sql
    run_sql supabase/tests/rehearsal/catalog-cutover-gated.sql
    run_sql supabase/migrations/20261228142652_separate_listener_taste_from_catalog_knowledge.sql
    run_sql supabase/migrations/20261228145930_quarantine_legacy_catalog_signals.sql
    reload_schema
    ;;
  rollback)
    run_sql supabase/tests/rehearsal/catalog-cutover-rollback.sql
    reload_schema
    ;;
esac
