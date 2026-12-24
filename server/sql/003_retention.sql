-- Retention + storage: ciphertext is stored as raw bytes (25% smaller than base64 text),
-- and each row is tagged so group-membership events survive the 7-day message purge.
alter table public.hc_messages
  add column if not exists kind text not null default 'msg' check (kind in ('msg','group'));

do $$
begin
  if (select data_type from information_schema.columns
       where table_schema='public' and table_name='hc_messages' and column_name='ciphertext') = 'text' then
    alter table public.hc_messages
      alter column ciphertext type bytea using decode(ciphertext, 'base64'),
      alter column iv         type bytea using decode(iv, 'base64');
  end if;
end $$;

create index if not exists hc_messages_created_idx on public.hc_messages (created_at) where kind = 'msg';
