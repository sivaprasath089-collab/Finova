begin;
create table if not exists public.live_upi_transactions (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 merchant text not null check (char_length(trim(merchant)) between 1 and 120),
 amount numeric(14,2) not null check (amount > 0),
 transaction_type text not null check (transaction_type in ('expense','income')),
 category text not null default 'Needs review',
 occurred_at timestamptz not null,
 provider_package text not null check (char_length(provider_package) <= 180),
 dedupe_key text not null check (char_length(dedupe_key) between 16 and 128),
 confidence numeric(4,3) not null default 0 check (confidence between 0 and 1),
 review_status text not null default 'confirmed' check (review_status in ('confirmed','needs_review')),
 created_at timestamptz not null default now(),
 unique(user_id,dedupe_key)
);
create table if not exists public.merchant_category_rules (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 merchant_key text not null,
 display_name text not null,
 category text not null,
 created_at timestamptz not null default now(),
 unique(user_id,merchant_key)
);
alter table public.live_upi_transactions enable row level security;
alter table public.merchant_category_rules enable row level security;
drop policy if exists "Users manage own live UPI transactions" on public.live_upi_transactions;
create policy "Users manage own live UPI transactions" on public.live_upi_transactions for all to authenticated using (auth.uid()=user_id) with check (auth.uid()=user_id);
drop policy if exists "Users manage own merchant rules" on public.merchant_category_rules;
create policy "Users manage own merchant rules" on public.merchant_category_rules for all to authenticated using (auth.uid()=user_id) with check (auth.uid()=user_id);
revoke all on public.live_upi_transactions, public.merchant_category_rules from anon, public;
grant select,insert,update,delete on public.live_upi_transactions, public.merchant_category_rules to authenticated;
create index if not exists live_upi_user_time_idx on public.live_upi_transactions(user_id,occurred_at desc);
create index if not exists live_upi_user_category_idx on public.live_upi_transactions(user_id,category,occurred_at desc);
commit;
