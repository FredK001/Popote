-- Import de Popote dans le schéma popote du VPS. Une transaction : tout ou rien.
\set ON_ERROR_STOP on
begin;

create schema popote_stage;
do $$ declare r record; begin
  for r in select tablename from pg_tables where schemaname = 'popote' loop
    execute format('create table popote_stage.%I (like popote.%I)', r.tablename, r.tablename);
  end loop;
end $$;
create table popote_stage.users (like auth.users);
create table popote_stage.identities (like auth.identities);

\i /tmp/popote-import/stage-auth.sql
\i /tmp/popote-import/stage-popote.sql
\set ON_ERROR_STOP on

-- Garde-fou : un même identifiant ne doit jamais désigner deux personnes différentes.
do $$ begin
  if exists (select 1 from popote_stage.users s join auth.users u on u.id = s.id and lower(u.email) is distinct from lower(s.email)) then
    raise exception 'identifiant déjà utilisé par un autre compte du VPS';
  end if;
end $$;

-- Comptes déjà présents sur le VPS (même e-mail) : on garde l'identifiant du VPS.
create table popote_stage.map as
  select s.id as old, u.id as new from popote_stage.users s join auth.users u on lower(u.email) = lower(s.email);
-- Comptes créés par cet import (pour 9-reset.sh pendant la répétition).
create table popote_stage.imported_users as
  select id from popote_stage.users where id not in (select old from popote_stage.map);

do $$ declare c text; begin
  select string_agg(quote_ident(column_name), ',' order by ordinal_position) into c
    from information_schema.columns where table_schema = 'auth' and table_name = 'users' and is_generated = 'NEVER';
  execute format('insert into auth.users (%s) select %s from popote_stage.users where id in (select id from popote_stage.imported_users)', c, c);
  select string_agg(quote_ident(column_name), ',' order by ordinal_position) into c
    from information_schema.columns where table_schema = 'auth' and table_name = 'identities' and is_generated = 'NEVER';
  execute format('insert into auth.identities (%s) select %s from popote_stage.identities where user_id in (select id from popote_stage.imported_users)', c, c);
end $$;

-- Remplace les identifiants des comptes fusionnés dans chaque colonne qui désigne un utilisateur.
do $$ declare r record; begin
  for r in
    select c.conrelid::regclass as tbl, a.attname as col
    from pg_constraint c
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any (c.conkey)
    where c.contype = 'f' and c.connamespace = 'popote'::regnamespace
      and c.confrelid in ('popote.profiles'::regclass, 'auth.users'::regclass)
  loop
    execute format('update popote_stage.%I t set %I = m.new from popote_stage.map m where t.%I = m.old',
      (select relname from pg_class where oid = r.tbl), r.col, r.col);
  end loop;
end $$;
update popote_stage.friendships set user_a = least(user_a, user_b), user_b = greatest(user_a, user_b);
update popote_stage.recipes t set photo_path = replace(photo_path, m.old::text, m.new::text)
  from popote_stage.map m where t.photo_path like m.old::text || '/%';
update popote_stage.cooks t set photo_path = replace(photo_path, m.old::text, m.new::text)
  from popote_stage.map m where t.photo_path like m.old::text || '/%';
update popote_stage.profiles set avatar_url = replace(avatar_url, 'https://dlyxwupqucwiglrdrnho.supabase.co', 'https://api.kristof.works');
update popote_stage.profiles t set avatar_url = replace(avatar_url, m.old::text, m.new::text)
  from popote_stage.map m where t.avatar_url like '%' || m.old::text || '%';

-- Recopie dans popote sans déclencheurs (pas de fausse activité, pas de doublons dans les carnets).
-- Le schéma ne contient que les catégories par défaut des migrations : l'export les a aussi,
-- avec les identifiants auxquels renvoient les recettes. On repart donc de zéro.
do $$ declare r record; begin
  for r in select tablename from pg_tables where schemaname = 'popote' loop
    execute format('truncate popote.%I cascade', r.tablename);
  end loop;
end $$;
set local session_replication_role = replica;
do $$ declare r record; begin
  for r in select tablename from pg_tables where schemaname = 'popote' loop
    execute format('insert into popote.%I overriding system value select * from popote_stage.%I', r.tablename, r.tablename);
  end loop;
end $$;
set local session_replication_role = origin;

-- Les clés étrangères n'ont pas été contrôlées pendant la copie : on vérifie maintenant.
do $$ declare r record; n bigint; begin
  for r in
    select c.conrelid::regclass as tbl, a.attname as col, c.confrelid::regclass as ref, fa.attname as refcol
    from pg_constraint c
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
    join pg_attribute fa on fa.attrelid = c.confrelid and fa.attnum = c.confkey[1]
    where c.contype = 'f' and c.connamespace = 'popote'::regnamespace and array_length(c.conkey, 1) = 1
  loop
    execute format('select count(*) from %s t where t.%I is not null and not exists (select 1 from %s p where p.%I = t.%I)',
      r.tbl, r.col, r.ref, r.refcol, r.col) into n;
    if n > 0 then raise exception 'clé étrangère cassée : %.% (% lignes)', r.tbl, r.col, n; end if;
  end loop;
end $$;

select setval(pg_get_serial_sequence('popote.activity', 'id'), coalesce(max(id), 0) + 1, false) from popote.activity;
select setval(pg_get_serial_sequence('popote.ai_requests', 'id'), coalesce(max(id), 0) + 1, false) from popote.ai_requests;

-- On ne garde du transit que ce qui sert à la répétition.
do $$ declare r record; begin
  for r in select tablename from pg_tables where schemaname = 'popote_stage' and tablename not in ('map', 'imported_users') loop
    execute format('drop table popote_stage.%I', r.tablename);
  end loop;
end $$;

select 'comptes fusionnés : ' || count(*) from popote_stage.map;
select 'comptes importés : ' || count(*) from popote_stage.imported_users;
commit;

select 'compte-' || relname || '=' || (xpath('/row/n/text()', query_to_xml(format('select count(*) as n from popote.%I', relname), false, true, '')))[1]::text
from pg_class where relnamespace = 'popote'::regnamespace and relkind = 'r' order by 1;
