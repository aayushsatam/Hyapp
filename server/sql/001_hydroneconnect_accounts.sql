-- HydroneConnect: accounts layer.
-- Additive only. Does NOT alter public.users or any other existing table,
-- so the other app sharing this database is unaffected.

create table if not exists public.hc_accounts (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid references public.users(id) on delete cascade,   -- link to existing user (null = standalone)
  name          text not null,
  email         text not null default '',
  country_code  text not null default '+91',
  phone         text not null,                                        -- unique login number
  access_code   text not null,                                        -- unique 6-digit code (admin can view/edit)
  employee_id   text not null,                                        -- HC-0001 ...
  department    text not null default '',
  designation   text not null default '',
  status        text not null default 'active'
                  check (status in ('active','suspended','pending')),
  is_admin      boolean not null default false,
  last_login_at timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint hc_accounts_phone_unique unique (country_code, phone),
  constraint hc_accounts_code_unique  unique (access_code),
  constraint hc_accounts_empid_unique unique (employee_id),
  constraint hc_accounts_code_format  check (access_code ~ '^[0-9]{6}$')
);

create index if not exists hc_accounts_status_idx on public.hc_accounts (status);

-- Sign-up requests that wait for an admin to approve.
create table if not exists public.hc_access_requests (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  email        text not null default '',
  country_code text not null default '+91',
  phone        text not null,
  state        text not null default 'pending' check (state in ('pending','approved','rejected')),
  requested_at timestamptz not null default now()
);

-- Admin action trail.
create table if not exists public.hc_admin_log (
  id         bigint generated always as identity primary key,
  actor      uuid references public.hc_accounts(id) on delete set null,
  action     text not null,
  target     uuid,
  detail     jsonb,
  at         timestamptz not null default now()
);

create or replace function public.hc_touch() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

drop trigger if exists hc_accounts_touch on public.hc_accounts;
create trigger hc_accounts_touch before update on public.hc_accounts
  for each row execute function public.hc_touch();

-- Lock these tables from the public Supabase API; only the server (direct connection) uses them.
alter table public.hc_accounts        enable row level security;
alter table public.hc_access_requests enable row level security;
alter table public.hc_admin_log       enable row level security;
