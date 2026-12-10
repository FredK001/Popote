#!/bin/bash
# Applique les migrations de Popote (copiées dans ./migrations) sur le Supabase du VPS, en une transaction.
set -euo pipefail
cd /root/popote-migration
cat migrations/*.sql > /tmp/popote-schema.sql
docker cp /tmp/popote-schema.sql supabase-db:/tmp/popote-schema.sql
rm /tmp/popote-schema.sql
docker exec supabase-db psql -U supabase_admin -d postgres -v ON_ERROR_STOP=1 -1 -q -f /tmp/popote-schema.sql
docker exec supabase-db rm /tmp/popote-schema.sql
docker exec supabase-db psql -U supabase_admin -d postgres -At -c \
  "select 'tables popote : ' || count(*) from pg_tables where schemaname = 'popote'; select 'buckets : ' || string_agg(id, ', ') from storage.buckets;"
