begin;

-- Additive fields for live notification-captured UPI transactions.
alter table public.transactions
  add column if not exists source text,
  add column if not exists dedupe_key text,
  add column if not exists merchant_name text,
  add column if not exists upi_transaction_id text;

create unique index if not exists transactions_user_dedupe_key_uidx
  on public.transactions(user_id, dedupe_key)
  where dedupe_key is not null;

create unique index if not exists transactions_user_upi_reference_uidx
  on public.transactions(user_id, upi_transaction_id)
  where upi_transaction_id is not null;

create table if not exists public.merchant_category_rules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  merchant_key text not null check (char_length(trim(merchant_key)) between 1 and 120),
  display_name text not null check (char_length(trim(display_name)) between 1 and 120),
  category text not null check (char_length(trim(category)) between 1 and 40),
  created_at timestamptz not null default now(),
  unique(user_id, merchant_key)
);

alter table public.merchant_category_rules enable row level security;
drop policy if exists "Users manage own merchant rules" on public.merchant_category_rules;
create policy "Users manage own merchant rules"
  on public.merchant_category_rules for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

revoke all on public.merchant_category_rules from anon, public;
grant select, insert, update, delete on public.merchant_category_rules to authenticated;
create index if not exists merchant_category_rules_user_idx on public.merchant_category_rules(user_id);

commit;
