-- Only messages that carry files expire after 7 days; text and emojis are kept.
-- Additive: one column on hc_messages.
alter table public.hc_messages add column if not exists has_file boolean;
-- Existing rows: the server cannot read them, so large ciphertext is treated as a file.
update public.hc_messages set has_file = (octet_length(ciphertext) > 4000) where has_file is null;
alter table public.hc_messages alter column has_file set default false;
alter table public.hc_messages alter column has_file set not null;
