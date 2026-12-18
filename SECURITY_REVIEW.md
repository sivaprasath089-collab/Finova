# FINOVA security and privacy review

Date: 2026-12-18
Scope: read-only source review plus the privacy fix in this branch.

## Changes in this branch

- Removed the statement-specific payee correction dictionaries from the UPI import and analytics code.
- UPI imports now preserve the statement narration after whitespace cleanup. The app no longer substitutes names based on a hard-coded list derived from one person's uploaded statement.
- Analytics continues to extract recipient/sender labels from each user's own transaction descriptions; it does not apply a public list of personal-name corrections.

## Findings and remaining work

### Browser storage

The current frontend stores profile-photo data URLs, notification content, and up to 40 chatbot messages in browser localStorage. The keys for profile photos, notifications, and chat history are scoped by the signed-in user ID, which helps separate accounts in the same browser, but localStorage is still readable by same-origin JavaScript and persists after sign-out/browser restarts.

Before treating this as production-grade privacy, decide whether chat history and notifications should move to authenticated, RLS-protected server storage or become session-only. Profile photos should preferably use a private Supabase Storage bucket with per-user object policies rather than large data URLs in localStorage. Do not migrate or delete existing browser data without a deliberate migration plan.

### Supabase access controls

The checked-in SQL enables RLS and defines owner policies for transactions, budgets, savings goals, and categories. The security-hardening SQL revokes anon/public table privileges and grants authenticated access. This source review cannot establish whether these scripts were run in the live Supabase project or whether the deployed policies match the repository.

Required live verification before release:
1. In two separate authenticated test accounts, verify each account can only select, insert, update, and delete its own rows in all four tables.
2. Verify unauthenticated/anon requests cannot read or mutate any of those tables.
3. Verify a user cannot set another user's `user_id` on insert or move a row to another user's ID on update.
4. Review Supabase Storage policies separately if profile photos are migrated.

### Public repository and Git history

Removing the payee dictionaries from the current branch prevents them from appearing in the new file version. It does not erase their earlier copies from existing public Git commits, forks, caches, or clones. If those names must be treated as confidential, repository history cleanup and any applicable GitHub cache/fork remediation need a separate, carefully coordinated decision. No history rewrite is performed here.

### Client configuration

The checked-in `config.js` contains a Supabase URL and publishable key. A publishable key is designed for browser use; it is not a service-role secret. Keep service-role keys, database passwords, OAuth client secrets, and signing keys out of the repository and browser bundle.

## Verification status

- Static source checks: performed for the changed UPI file.
- Automated browser tests: not run in this environment.
- Live Supabase/RLS tests: not run; no production database changes were made.
- Deployment: not performed.
- Main branch: unchanged by this branch.
- Existing MCP draft PR: untouched and remains separate.
