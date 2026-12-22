#!/usr/bin/env bash
# Backup / restore of the one-box database and uploaded files. Run on the host, in the deploy folder.
#   bash backup.sh                                 dump to backups/<time>/ and copy to $BACKUP_S3_URI
#   CONFIRM=yes bash backup.sh restore backups/<time>   OVERWRITES the database and files
set -euo pipefail
cd "${LEARN_HOME:-/opt/learn}"
umask 077
compose() { docker compose --env-file .env -f compose.yml "$@"; }
files() { docker run --rm -i --volumes-from "$(compose ps -q minio)" alpine:3 "$@"; }

if [[ "${1:-}" == restore ]]; then
  dir="${2:?usage: backup.sh restore <backup folder>}"
  test -s "$dir/db.dump" && test -s "$dir/files.tar.gz" || { echo "Not a backup folder: $dir" >&2; exit 2; }
  [[ "${CONFIRM:-}" == yes ]] || { echo 'Restore overwrites current data. Re-run with CONFIRM=yes.' >&2; exit 2; }
  compose stop api worker 2>/dev/null || true
  compose exec -T postgres sh -c 'pg_restore --clean --if-exists --no-owner --exit-on-error -U "$POSTGRES_USER" -d "$POSTGRES_DB"' <"$dir/db.dump"
  files tar -C /data -xzf - <"$dir/files.tar.gz"
  echo 'Restored. Start the app again: docker compose --env-file .env -f compose.yml up -d'
  exit 0
fi

dir="backups/$(date -u +%Y%m%dT%H%M%SZ)"
mkdir -p "$dir"
compose exec -T postgres sh -c 'pg_dump -Fc -U "$POSTGRES_USER" "$POSTGRES_DB"' >"$dir/db.dump"
files tar -C /data -czf - . >"$dir/files.tar.gz"
# Keep a week on the host; long-term retention is a lifecycle rule on the bucket.
find backups -mindepth 1 -maxdepth 1 -type d -mtime +7 -exec rm -rf {} +

target="${BACKUP_S3_URI:-$(grep '^BACKUP_S3_URI=' .env | cut -d= -f2- || true)}"
if [[ -z "$target" ]]; then
  echo "Saved $dir ON THIS HOST ONLY. Set BACKUP_S3_URI so a copy survives losing the disk." >&2
  exit 1
fi
aws s3 cp --recursive "$dir" "${target%/}/${dir#backups/}"
echo "Saved $dir and copied it to $target"
