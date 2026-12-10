-- Phase 4: Web Push subscriptions (one per device/browser).

create table popote.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references popote.profiles (id) on delete cascade,
  endpoint text not null unique check (endpoint ~ '^https://'),
  p256dh text not null,
  auth text not null,
  user_agent text check (char_length(user_agent) <= 300),
  created_at timestamptz not null default now()
);

create index push_subscriptions_user_idx on popote.push_subscriptions (user_id);

alter table popote.push_subscriptions enable row level security;
revoke all on popote.push_subscriptions from anon;

-- Users manage their own devices; sending is done server-side with the service role.
create policy "push_subscriptions: read own"
  on popote.push_subscriptions for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "push_subscriptions: add own"
  on popote.push_subscriptions for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "push_subscriptions: remove own"
  on popote.push_subscriptions for delete
  to authenticated
  using ((select auth.uid()) = user_id);

revoke update on popote.push_subscriptions from authenticated;
