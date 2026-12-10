#!/bin/bash
# Copie les photos et avatars : supabase.co -> Supabase du VPS (lecture seule côté supabase.co).
# Les fichiers des comptes fusionnés passent dans le dossier de leur identifiant VPS.
set -euo pipefail
OLD_URL=https://dlyxwupqucwiglrdrnho.supabase.co
OLD_KEY=$(cat /root/.popote-old-secret)
NEW_URL=http://127.0.0.1:8000
NEW_KEY=$(grep -E "^SUPABASE_SECRET_KEY=" /opt/supabase/.env | cut -d= -f2-)
export PGPASSWORD="$(cat /root/.popote-old-db)"
SRC="host=db.dlyxwupqucwiglrdrnho.supabase.co port=5432 user=postgres dbname=postgres sslmode=require"
MAP=$(docker exec supabase-db psql -U supabase_admin -d postgres -At -F' ' -c "select old, new from popote_stage.map")
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
ok=0; ko=0
while IFS="|" read -r bucket name mime; do
  [ -n "$bucket" ] || continue
  dest="$name"
  while read -r old new; do [ -n "$old" ] && dest="${dest//$old/$new}"; done <<< "$MAP"
  if curl -fsS -o "$T/f" -H "apikey: $OLD_KEY" -H "Authorization: Bearer $OLD_KEY" "$OLD_URL/storage/v1/object/$bucket/$name" \
  && curl -fsS -o /dev/null -X POST -H "apikey: $NEW_KEY" -H "Authorization: Bearer $NEW_KEY" -H "x-upsert: true" \
       -H "Content-Type: ${mime:-application/octet-stream}" --data-binary @"$T/f" "$NEW_URL/storage/v1/object/$bucket/$dest"; then
    ok=$((ok+1))
  else
    echo "ECHEC $bucket/$name"; ko=$((ko+1))
  fi
done < <(psql "$SRC" -At -F"|" -c "select bucket_id, name, metadata->>'mimetype' from storage.objects where bucket_id in ('recipe-photos','avatars') order by 1,2")
echo "copiés : $ok, échecs : $ko"
[ "$ko" -eq 0 ]
