#!/usr/bin/env bash
set -Eeuo pipefail
umask 077
export LC_ALL=C
vault=/backups
scratch=/work
mode=$1
keep=$(printenv KEEP || echo 7)
[[ $keep =~ ^([2-9]|[1-9][0-9])$ ]] || exit 64
exec 9<"$vault"
flock -n 9 || { echo "Another recovery operation is active" >&2; exit 75; }
dbs=(delivery banner event payment)
capture() {
  for db in "${dbs[@]}"; do
    pg_dump --no-password --format=custom --lock-wait-timeout=30s --file="$1/$db.dump" "$db"
  done
}
restore_database() (
  unset PGPASSWORD PGPORT PGSERVICE
  export PGHOST="$scratch" PGUSER=delivery
  initdb -D "$2/pgdata" -U delivery --auth-local=trust --auth-host=scram-sha-256 --encoding=UTF8 --locale=C >/dev/null
  pg_ctl -D "$2/pgdata" -o "-c listen_addresses='' -k $scratch" -w start >/dev/null
  trap 'pg_ctl -D "$2/pgdata" -m fast -w stop >/dev/null' EXIT
  for db in "${dbs[@]}"; do
    createdb "$db"
    pg_restore --no-owner --no-privileges --exit-on-error --single-transaction --dbname="$db" "$1/$db.dump"
    psql -X -v ON_ERROR_STOP=1 -d "$db" -Atc "SELECT current_database(),count(*) FROM pg_tables WHERE schemaname='public'"
  done
  pg_amcheck --all --install-missing
  pg_ctl -D "$2/pgdata" -m fast -w stop >/dev/null
  trap - EXIT
)
verify() {
  local src=$1 dest=$2
  [[ -d "$src" && ! -L "$src" && -f "$src/COMPLETE" ]]
  (cd "$src"; sha256sum delivery.dump banner.dump event.dump payment.dump uploads.tar > "$scratch/expected"; cmp -s "$scratch/expected" COMPLETE || { echo "Checksum mismatch" >&2; exit 1; })
  mkdir "$dest"
  mkdir "$dest/uploads"
  tar --no-same-owner --no-same-permissions -xf "$src/uploads.tar" -C "$dest/uploads"
  restore_database "$src" "$dest"
  echo "RESTORE_OK $(basename "$src")"
}
snapshots() {
  find "$vault" -mindepth 1 -maxdepth 1 -type d -name 'delivery-*' -printf '%f\n' | grep -Ex 'delivery-[0-9]{8}T[0-9]{6}Z-[a-zA-Z0-9]{8}' | sort -r
}
case "$mode" in
  backup)
    test -d /uploads
    stage=$(mktemp -d "$vault/.pending-XXXXXXXX")
    trap 'rm -rf -- "$stage"' EXIT
    capture "$stage"
    bad=$(find /uploads ! -type f ! -type d -printf x -quit)
    if [[ -n "$bad" ]]; then echo 'Unsupported media type' >&2; exit 1; fi
    tar --hard-dereference -cf "$stage/uploads.tar" -C /uploads .
    (cd "$stage"; sha256sum delivery.dump banner.dump event.dump payment.dump uploads.tar > COMPLETE)
    verify "$stage" "$scratch/check"
    id=delivery-$(date -u +%Y%m%dT%H%M%SZ)-${stage##*-}
    mv -T "$stage" "$vault/$id"
    trap - EXIT
    echo "BACKUP_OK $id"
    snapshots > "$scratch/inventory"
    n=0
    while read -r old; do
      [[ -f "$vault/$old/COMPLETE" && $old != "$id" ]] || continue
      n=$((n+1))
      if ((n >= keep)); then rm -rf -- "$vault/$old"; fi
    done < "$scratch/inventory"
    ;;
  restore)
    id=$2
    [[ $id =~ ^delivery-[0-9]{8}T[0-9]{6}Z-[a-zA-Z0-9]{8}$ ]] || exit 64
    verify "$vault/$id" /recovered/result
    ;;
  *) exit 64 ;;
esac
