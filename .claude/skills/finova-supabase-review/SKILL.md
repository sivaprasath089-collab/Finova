---
name: finova-supabase-review
description: Review FINOVA Supabase schema, PostgreSQL, Auth, RLS, Edge Functions, and AI data flows for security and correctness.
---

# FINOVA Supabase and financial-data review

Use this skill whenever a change touches Supabase, authentication, SQL, transactions, budgets, savings goals, statement imports, or AI features.

## Read first

- `SECURITY.md`
- `README-V5-AI-SETUP.md`
- `FINOVA_AI_SETUP.md` when the AI assistant is involved
- `supabase/config.toml`
- Relevant schema/security SQL, Edge Function, and browser call sites

## Required review

1. **Identity:** establish the authenticated identity server-side. Never trust a client-supplied `user_id` as proof of ownership.
2. **RLS:** verify RLS is enabled and policies cover SELECT, INSERT, UPDATE, and DELETE as appropriate. Confirm `USING` and `WITH CHECK` enforce the same owner boundary.
3. **Privileges:** review grants and SECURITY DEFINER functions. Keep a fixed safe `search_path`, minimize privileges, and avoid broad public execution.
4. **Queries:** use parameterized SQL or Supabase query builders. Never concatenate user input into SQL.
5. **JWT:** preserve `verify_jwt = true` for authenticated functions and validate authorization inside sensitive operations as required.
6. **Secrets:** keep provider keys and service-role credentials server-side in managed secrets. Never expose them in browser JavaScript, logs, examples, or commits.
7. **Financial values:** validate finite positive amounts, currency/precision assumptions, dates, categories, and transaction types at trusted boundaries. Avoid floating-point money arithmetic where exact decimal handling is required.
8. **Statement imports:** treat files and parsed rows as untrusted. Validate size, format, page/row limits, dates, amounts, duplicate handling, and explicit user confirmation before writes.
9. **AI privacy:** honor opt-in defaults and disclosure; send only the minimum necessary account summary; do not send personal records when personalisation is off. Treat prompts and model output as untrusted.
10. **Failure behavior:** do not leak SQL, stack traces, secrets, tokens, or other users' data in client-facing errors.

## Required verification

- Validate SQL in a disposable/non-production Supabase project before production.
- Test with two distinct authenticated users: user A must not read or change user B's rows, including by changing request payload IDs.
- Test unauthenticated requests to protected Edge Functions.
- Test insert/update/delete policy boundaries, not only successful reads.
- Check function logs and browser network responses for accidental sensitive data.
- Confirm no service-role key or provider secret appears in tracked files or Git history.

## Review output

Report findings by severity (critical/high/medium/low), cite the affected file and relevant policy/function, distinguish confirmed defects from questions, and list tests actually performed. Do not execute SQL, deploy functions, or alter production secrets as part of a review unless explicitly authorized.
