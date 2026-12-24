-- HydroneConnect: end-to-end encrypted messaging.
-- The server stores ONLY public keys, an optional passphrase-encrypted private-key backup,
-- and opaque ciphertext. It can never read a message.

alter table public.hc_accounts
  add column if not exists public_key     jsonb,        -- ECDH P-256 public JWK
  add column if not exists key_backup     jsonb,        -- private key encrypted with the user's recovery passphrase
  add column if not exists key_updated_at timestamptz;

-- One row per (message, recipient). The sender also gets a copy so history reloads on any device.
create table if not exists public.hc_messages (
  seq         bigint generated always as identity primary key,
  sender_id   uuid  not null references public.hc_accounts(id) on delete cascade,
  recipient_id uuid not null references public.hc_accounts(id) on delete cascade,
  sender_pub  jsonb not null,       -- public key the sender used (lets old messages stay decryptable after rotation)
  ciphertext  text  not null,       -- base64 AES-256-GCM
  iv          text  not null,       -- base64 96-bit nonce
  created_at  timestamptz not null default now()
);

create index if not exists hc_messages_recipient_idx on public.hc_messages (recipient_id, seq);

alter table public.hc_messages enable row level security;
