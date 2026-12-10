#!/bin/bash
# RÉPÉTITION SEULEMENT : vide popote, les fichiers des buckets Popote et les comptes créés par 3-import.
# Ne touche jamais aux comptes qui existaient avant (darts, cave).
set -euo pipefail
cat > /tmp/popote-reset.sql <<'SQL'
\set ON_ERROR_STOP on
begin;
do $$ declare r record; begin
  for r in select tablename from pg_tables where schemaname = 'popote' loop
    execute format('truncate popote.%I cascade', r.tablename);
  end loop;
end $$;
set local storage.allow_delete_query = 'true';
delete from storage.objects where bucket_id in ('recipe-photos', 'avatars');
delete from auth.users where id in (select id from popote_stage.imported_users);
drop schema popote_stage cascade;
commit;
SQL
docker cp /tmp/popote-reset.sql supabase-db:/tmp/popote-reset.sql && rm /tmp/popote-reset.sql
docker exec supabase-db psql -U supabase_admin -d postgres -q -f /tmp/popote-reset.sql
docker exec supabase-db rm /tmp/popote-reset.sql
echo "reset OK : relancer 2-export.sh puis 3-import.sh et 4-storage.sh"
