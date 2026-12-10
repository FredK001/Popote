#!/bin/bash
# Charge l'export (2-export.sh) dans le schéma popote du VPS. Suppose un schéma popote vide.
set -euo pipefail
cd /root/popote-migration
docker exec supabase-db mkdir -p /tmp/popote-import
for f in stage-auth.sql stage-popote.sql 3-import.sql; do docker cp "$f" supabase-db:/tmp/popote-import/; done
docker exec supabase-db psql -U supabase_admin -d postgres -q -At -f /tmp/popote-import/3-import.sql | tee counts-new.txt
docker exec supabase-db rm -rf /tmp/popote-import
echo "--- à comparer (supabase.co, statistiques approximatives) :"; cat counts-old.txt
