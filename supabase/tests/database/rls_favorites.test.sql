-- Favourites are personal: only the owner of a notebook entry can set its heart. Run in CI.
begin;
create extension if not exists pgtap with schema extensions;

select plan(4);

insert into auth.users (id, email, raw_user_meta_data) values
  ('99999999-0000-0000-0000-0000000000f1', 'julie-fav@example.com', '{"first_name": "Julie"}'),
  ('99999999-0000-0000-0000-0000000000f2', 'fred-fav@example.com', '{"first_name": "Fred"}');
select popote.create_profile_for(u) from unnest(array['99999999-0000-0000-0000-0000000000f1', '99999999-0000-0000-0000-0000000000f2']::uuid[]) u;

-- Julie's recipe lands in her notebook (trigger); Fred has received it.
insert into popote.recipes (id, author_id, title, visibility) values
  ('aaaaaaaa-0000-0000-0000-0000000000f1', '99999999-0000-0000-0000-0000000000f1', 'Tarte de Julie', 'friends');
insert into popote.notebook_entries (user_id, recipe_id) values
  ('99999999-0000-0000-0000-0000000000f2', 'aaaaaaaa-0000-0000-0000-0000000000f1');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "99999999-0000-0000-0000-0000000000f2", "role": "authenticated"}', true);

update popote.notebook_entries set favorite_at = now()
  where recipe_id = 'aaaaaaaa-0000-0000-0000-0000000000f1';

select isnt(
  (select favorite_at from popote.notebook_entries where user_id = '99999999-0000-0000-0000-0000000000f2' and recipe_id = 'aaaaaaaa-0000-0000-0000-0000000000f1'),
  null, 'Fred can put a heart on his own entry');

select throws_ok(
  $$ update popote.notebook_entries set added_at = now() where recipe_id = 'aaaaaaaa-0000-0000-0000-0000000000f1' $$,
  '42501', null, 'other columns stay read-only');

reset role;
select is(
  (select favorite_at from popote.notebook_entries where user_id = '99999999-0000-0000-0000-0000000000f1' and recipe_id = 'aaaaaaaa-0000-0000-0000-0000000000f1'),
  null, 'Julie''s entry of the same recipe is untouched');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "99999999-0000-0000-0000-0000000000f2", "role": "authenticated"}', true);
update popote.notebook_entries set favorite_at = null
  where recipe_id = 'aaaaaaaa-0000-0000-0000-0000000000f1';
select is(
  (select favorite_at from popote.notebook_entries where recipe_id = 'aaaaaaaa-0000-0000-0000-0000000000f1'),
  null, 'and can take it off again');

select * from finish();
rollback;
