#!/usr/bin/env bash
# Deploy a fast-forwarded GitHub revision without modifying MySQL or its volume.
set -Eeuo pipefail

APP_DIR="${OPS_APP_DIR:-/DATA/AppData/ops-report-source}"
BRANCH="${OPS_GIT_BRANCH:-main}"
COMPOSE_FILE="$APP_DIR/casaos/compose.yaml"
PROJECT="${OPS_COMPOSE_PROJECT:-ops-report}"
LOCK_FILE="/var/lock/ops-report-github-update.lock"

log() { printf '[%s] %s\n' "$(date -Is)" "$*"; }
fail() { log "ERROR: $*" >&2; exit 1; }

exec 9>"$LOCK_FILE"
flock -n 9 || { log 'Pembaruan lain masih berjalan; dilewati.'; exit 0; }

[[ -d "$APP_DIR/.git" ]] || fail "Repositori tidak ditemukan: $APP_DIR"
[[ -f "$COMPOSE_FILE" ]] || fail "Compose tidak ditemukan: $COMPOSE_FILE"
cd "$APP_DIR"

# Changes made directly on CasaOS must be resolved intentionally, never overwritten.
git diff --quiet || fail 'Ada perubahan kode lokal. Deployment otomatis dihentikan.'
git fetch --prune origin "$BRANCH"
REMOTE="origin/$BRANCH"
CURRENT="$(git rev-parse HEAD)"
TARGET="$(git rev-parse "$REMOTE")"

if [[ "$CURRENT" == "$TARGET" ]]; then
  log "Sudah memakai revision terbaru: ${CURRENT:0:12}"
  exit 0
fi

git merge-base --is-ancestor "$CURRENT" "$TARGET" || fail 'Riwayat Git bukan fast-forward. Periksa branch secara manual.'
log "Deploy ${CURRENT:0:12} -> ${TARGET:0:12}"

# Build before replacing the running application. MySQL/phpMyAdmin are not touched.
git reset --hard "$TARGET"
EXPECTED_BUILD="$(sed -n "s/^const buildVersion = '\([^']*\)';/\1/p" server.js | head -n 1)"
[[ -n "$EXPECTED_BUILD" ]] || fail 'Versi build tidak ditemukan di server.js.'
if ! docker compose -p "$PROJECT" -f "$COMPOSE_FILE" build ops-report; then
  git reset --hard "$CURRENT"
  fail 'Build gagal; kode dikembalikan ke revision sebelumnya.'
fi

# Recreate is intentional: a successful build is not enough if Docker keeps a
# previous container alive.  MySQL and phpMyAdmin remain untouched by --no-deps.
docker compose -p "$PROJECT" -f "$COMPOSE_FILE" up -d --no-deps --force-recreate ops-report

LAST_HEALTH='belum ada respons'
for attempt in {1..12}; do
  if LAST_HEALTH="$(curl -fsS --max-time 5 http://127.0.0.1:4173/api/health 2>/dev/null)" \
    && grep -Fq "\"build\":\"$EXPECTED_BUILD\"" <<<"$LAST_HEALTH"; then
    log "Deploy berhasil: ${TARGET:0:12}, build ${EXPECTED_BUILD} aktif."
    exit 0
  fi
  sleep 5
done

log "Health check build ${EXPECTED_BUILD} gagal (respons terakhir: ${LAST_HEALTH}); mengembalikan aplikasi ke revision sebelumnya."
git reset --hard "$CURRENT"
docker compose -p "$PROJECT" -f "$COMPOSE_FILE" build ops-report
docker compose -p "$PROJECT" -f "$COMPOSE_FILE" up -d --no-deps --force-recreate ops-report
fail 'Deployment dibatalkan dan rollback telah dijalankan.'
