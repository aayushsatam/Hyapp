-- Profile picture: one of the built-in presets (e.g. 'av1'). Users cannot upload their own.
alter table public.hc_accounts add column if not exists avatar text;
