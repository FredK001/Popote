#!/bin/bash
# Export de Popote depuis supabase.co (pg_dump 17 de l'hôte : la base hébergée n'est joignable qu'en IPv6).
set -euo pipefail
cd /root/popote-migration
export PGPASSWORD="$(cat /root/.popote-old-db)"
C="host=db.dlyxwupqucwiglrdrnho.supabase.co user=postgres dbname=postgres sslmode=require"
umask 077
pg_dump "$C" --data-only -t auth.users -t auth.identities > 1-auth.sql
pg_dump "$C" --data-only -n public -T public.push_subscriptions -T public.ai_requests > 2-popote.sql
# Vers le schéma de transit (sans contraintes) ; les séquences sont recalées après l'import.
sed -E 's/^COPY auth\.(users|identities) /COPY popote_stage.\1 /' 1-auth.sql > stage-auth.sql
sed -E 's/^COPY public\./COPY popote_stage./' 2-popote.sql | grep -v "pg_catalog.setval" > stage-popote.sql
psql "$C" -At -c "select 'compte-'||relname||'='||n_live_tup from pg_stat_user_tables where schemaname = 'public' order by 1" > counts-old.txt
psql "$C" -At -c "select 'comptes auth='||count(*) from auth.users" >> counts-old.txt
echo "export OK $(date +%H:%M:%S) : $(grep -c '^COPY' stage-popote.sql) tables"
