#!/usr/bin/env bash
# Test synthetic, private scratch data only. No live volumes are attached.
set -Eeuo pipefail
cd "$(dirname "$0")/../.."
if command -v cygpath >/dev/null; then export MSYS_NO_PATHCONV=1; volume=$(cygpath -m "$PWD"); else volume=$PWD; fi
docker run --rm --network none --read-only --user 999:1000 \
  --tmpfs /work:uid=999,gid=1000,mode=0700 --tmpfs /backups:uid=999,gid=1000,mode=0700 \
  --tmpfs /uploads:uid=999,gid=1000,mode=0700 --tmpfs /recovered:uid=999,gid=1000,mode=0700 \
  --tmpfs /data:uid=999,gid=1000,mode=0700 --tmpfs /tmp \
  -v "$volume/k8s/recovery/recovery.sh:/scripts/recovery.sh:ro" \
  --entrypoint bash -i postgres:16-bookworm -se <<'TEST'
set -Eeuo pipefail
export KEEP=2 TMPDIR=/work
export PGUSER=delivery PGHOST=/data
initdb -U delivery -D /data/db --auth-local=trust --auth-host=scram-sha-256 >/dev/null
pg_ctl -D /data/db -o "-c listen_addresses='' -k /data" -w start >/dev/null
trap 'pg_ctl -D /data/db -m fast -w stop >/dev/null' EXIT
for db in delivery banner event payment; do
  createdb "$db"
  psql -d "$db" -c 'CREATE TABLE sample(id integer PRIMARY KEY); INSERT INTO sample VALUES (1)' >/dev/null
done
cd /backups
mkdir unrelated
for version in one two three; do
  echo "$version" > /uploads/proof
  bash /scripts/recovery.sh backup
  rm -rf /work/check
  sleep 1
done
[[ -d unrelated && $(find . -name COMPLETE | wc -l) == 2 ]]
id=$(ls -1d delivery-* | sort | tail -1)
echo modified > /uploads/proof
bash /scripts/recovery.sh restore "$id"
grep -Fx three /recovered/result/uploads/proof
if bash /scripts/recovery.sh restore "$id"; then exit 1; fi
if bash /scripts/recovery.sh restore '../invalid'; then exit 1; fi
rm -rf /recovered/result
echo broken >> "$id/uploads.tar"
if bash /scripts/recovery.sh restore "$id"; then exit 1; fi
[[ ! -e /recovered/result ]]
ln -s /etc/passwd /uploads/not-media
if bash /scripts/recovery.sh backup; then exit 1; fi
[[ $(find . -name COMPLETE | wc -l) == 2 ]]
echo RECOVERY_TEST_OK
TEST
