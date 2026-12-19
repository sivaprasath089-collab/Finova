-- FINOVA read-only Supabase security audit
-- Run in Supabase Dashboard > SQL Editor while connected to the FINOVA project.
-- This file contains SELECT statements only. It does not create, update or delete data.
-- Review every result set; an empty result is not automatically a pass.

-- 1) Confirm expected tables exist and RLS is enabled.
with expected(table_name) as (
  values ('transactions'), ('budgets'), ('savings_goals'), ('categories')
)
select
  e.table_name,
  (c.oid is not null) as table_exists,
  coalesce(c.relrowsecurity, false) as rls_enabled,
  coalesce(c.relforcerowsecurity, false) as force_rls_enabled
from expected e
left join pg_namespace n on n.nspname = 'public'
left join pg_class c on c.relnamespace = n.oid
  and c.relname = e.table_name
  and c.relkind in ('r', 'p')
order by e.table_name;

-- 2) Inspect all policies on the four FINOVA tables.
-- Expected: authenticated role policies whose USING and WITH CHECK expressions
-- bind the row's user_id to auth.uid().
select
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd,
  qual as using_expression,
  with_check
from pg_policies
where schemaname = 'public'
  and tablename in ('transactions', 'budgets', 'savings_goals', 'categories')
order by tablename, policyname;

-- 3) Inspect table privileges for public, anon and authenticated.
-- Expected: no table privileges for anon or PUBLIC; authenticated needs only
-- the CRUD privileges used by the application.
select
  grantee,
  table_name,
  privilege_type
from information_schema.role_table_grants
where table_schema = 'public'
  and table_name in ('transactions', 'budgets', 'savings_goals', 'categories')
  and grantee in ('PUBLIC', 'anon', 'authenticated')
order by table_name, grantee, privilege_type;

-- 4) Confirm indexes support per-user access and transaction date ordering.
select
  tablename,
  indexname,
  indexdef
from pg_indexes
where schemaname = 'public'
  and tablename in ('transactions', 'budgets', 'savings_goals', 'categories')
order by tablename, indexname;

-- 5) Review SECURITY DEFINER functions in public.
-- Investigate any function executable by anon/PUBLIC, and verify every
-- SECURITY DEFINER function has a safe, explicit search_path.
select
  p.proname as function_name,
  pg_get_function_identity_arguments(p.oid) as arguments,
  p.prosecdef as security_definer,
  p.proconfig as function_settings,
  has_function_privilege('anon', p.oid, 'EXECUTE') as anon_can_execute,
  has_function_privilege('authenticated', p.oid, 'EXECUTE') as authenticated_can_execute
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.prosecdef
order by p.proname;

-- 6) Inspect triggers attached to auth.users and their target functions.
select
  t.tgname as trigger_name,
  pg_get_triggerdef(t.oid) as trigger_definition,
  p.proname as function_name,
  p.prosecdef as function_is_security_definer,
  p.proconfig as function_settings
from pg_trigger t
join pg_class c on c.oid = t.tgrelid
join pg_namespace n on n.oid = c.relnamespace
join pg_proc p on p.oid = t.tgfoid
where n.nspname = 'auth'
  and c.relname = 'users'
  and not t.tgisinternal
order by t.tgname;

-- 7) Confirm the application-facing schema columns exist.
select
  table_name,
  column_name,
  data_type,
  is_nullable
from information_schema.columns
where table_schema = 'public'
  and (
    (table_name = 'transactions' and column_name in ('id','user_id','description','category','type','amount','occurred_at'))
    or (table_name = 'budgets' and column_name in ('id','user_id','category','monthly_limit'))
    or (table_name = 'savings_goals' and column_name in ('id','user_id','name','saved_amount','target_amount'))
    or (table_name = 'categories' and column_name in ('id','user_id','name','type','is_default'))
  )
order by table_name, ordinal_position;
