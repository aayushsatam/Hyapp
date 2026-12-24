-- Messages sent to someone who has not created an encryption key yet.
-- The sender's own (self) copy records who is still waiting; the sender's app re-encrypts the
-- message for them once their key exists. The server never sees plaintext.
alter table public.hc_messages
  add column if not exists pending_for uuid[] not null default '{}';
