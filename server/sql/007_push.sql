-- Where to deliver notifications. Additive: a new hc_ table.
create table if not exists public.hc_push_tokens (
  token      text primary key,                 -- web push endpoint, or FCM device token
  account_id uuid not null references public.hc_accounts(id) on delete cascade,
  kind       text not null check (kind in ('web','fcm')),
  data       jsonb not null default '{}',      -- web push keys and notification preferences
  updated_at timestamptz not null default now()
);
create index if not exists hc_push_tokens_account_idx on public.hc_push_tokens (account_id);
alter table public.hc_push_tokens enable row level security;
