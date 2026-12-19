#!/usr/bin/env bash
# Run on the CasaOS host. Existing MySQL volumes and .env are preserved.
set -euo pipefail
cd /DATA/AppData/ops-report-source
git diff --quiet && git diff --cached --quiet || {
  echo 'Ada perubahan source lokal. Hentikan deploy dan periksa git diff terlebih dahulu.'
  exit 1
}
test -f .env
umask 077
backup_dir="/DATA/AppData/ops-report-backups/$(date +%Y%m%d-%H%M%S)"
mkdir -p "$backup_dir"
compose=(docker compose --env-file .env -p ops-report -f casaos/compose.yaml)
"${compose[@]}" config --quiet
curl -fsS --max-time 20 http://127.0.0.1:4173/api/state > "$backup_dir/state-before.json"
curl -fsS --max-time 20 http://127.0.0.1:4173/api/internet/state > "$backup_dir/internet-before.json"
"${compose[@]}" exec -T mysql sh -c 'MYSQL_PWD="$MYSQL_PASSWORD" mysqldump --single-transaction --skip-lock-tables --no-tablespaces -u "$MYSQL_USER" "$MYSQL_DATABASE"' > "$backup_dir/mysql.sql"
test -s "$backup_dir/mysql.sql"
cp .env "$backup_dir/environment.env"
if [ -d casaos/data ]; then
  tar -czf "$backup_dir/app-files.tar.gz" -C casaos data
fi
git rev-parse HEAD > "$backup_dir/previous-commit.txt"
git pull --ff-only origin main
"${compose[@]}" up -d --no-deps --build ops-report
healthy=0
for attempt in $(seq 1 24); do
  if curl -fsS --max-time 5 http://127.0.0.1:4173/api/health > "$backup_dir/health-after.json"; then
    healthy=1
    break
  fi
  sleep 3
done
if [ "$healthy" != 1 ]; then
  echo "Aplikasi belum sehat. Backup tersedia di $backup_dir"
  "${compose[@]}" logs --tail=40 ops-report
  exit 1
fi
curl -fsS --max-time 20 http://127.0.0.1:4173/api/state > "$backup_dir/state-after.json"
curl -fsS --max-time 20 http://127.0.0.1:4173/api/internet/state > "$backup_dir/internet-after.json"
python3 - "$backup_dir" <<'PY'
import json, pathlib, sys
directory = pathlib.Path(sys.argv[1])
before = json.loads((directory/'state-before.json').read_text()).get('data') or {}
after = json.loads((directory/'state-after.json').read_text()).get('data') or {}
for module in ['attendance','work','server','reimburse','request','expenses','internet']:
    old, new = len(before.get(module, [])), len(after.get(module, []))
    print(f'{module}: {old} -> {new}')
    if new < old:
        raise SystemExit('Jumlah data berkurang. Periksa backup sebelum melanjutkan penggunaan.')
internet_before = json.loads((directory/'internet-before.json').read_text()).get('entries') or []
internet_after = json.loads((directory/'internet-after.json').read_text()).get('entries') or []
print(f'internet_state: {len(internet_before)} -> {len(internet_after)}')
if len(internet_after) < len(internet_before):
    raise SystemExit('Jumlah arsip Internet berkurang. Periksa backup sebelum melanjutkan.')
print('Deploy selesai; pemeriksaan jumlah arsip lulus.')
PY
cat "$backup_dir/health-after.json"
printf '\nBackup: %s\n' "$backup_dir"
