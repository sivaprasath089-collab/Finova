# FINOVA — AI development instructions

These instructions apply to every AI coding agent working in this repository. ECC (Everything Claude Code) is an optional agent toolkit; these project rules remain authoritative regardless of which agent or model is used.

## Project facts

- FINOVA is a static HTML/CSS/vanilla-JavaScript personal-finance web application hosted with GitHub Pages.
- Supabase provides authentication, PostgreSQL data storage, Row Level Security (RLS), and Edge Functions.
- The browser uses the Supabase publishable/anon key. It must never receive a service-role key, database password, Gemini/OpenAI API key, or other server secret.
- There is no root package.json or declared npm test/build script. Do not invent one or claim a build passed when no build exists.
- Read `README-V5-AI-SETUP.md`, `FINOVA_AI_SETUP.md`, and `SECURITY.md` before making changes that affect setup, AI, authentication, data, or security.

## Required working loop

1. **Inspect first:** read the relevant files, callers, data flow, Supabase policies, and current Git diff. Search for existing implementations before adding another.
2. **Plan:** state the intended behavior, files likely to change, risks to user data, and how the change will be verified. Keep the plan proportional to the task.
3. **Test first where practical:** reproduce a defect or define acceptance checks before changing implementation. Prefer the smallest targeted change.
4. **Implement:** preserve the existing visual language, responsive behavior, accessibility, and backward compatibility. Avoid unrelated refactors.
5. **Review independently:** inspect the final diff for regressions, unsafe data handling, mobile layout issues, duplicate logic, and accidental secrets.
6. **Verify:** run checks that actually exist and report exact results. For JavaScript changes, use `node --check <file>` on changed JavaScript files where Node.js is available. Use `git diff --check`. For UI changes, verify desktop and narrow mobile layouts. For Edge Function or SQL changes, include the relevant Supabase validation and authenticated-user/RLS checks.
7. **Document:** update the relevant setup/security documentation when behavior or deployment steps change. Summarize what was tested and anything not verified.

## FINOVA security and privacy invariants

- Never weaken, bypass, or disable Supabase Auth, RLS, JWT verification, or least-privilege grants to make a feature work.
- Every user-owned database query and mutation must remain scoped to the authenticated user. Review both SQL policies and client query paths.
- Never trust browser-provided user IDs, amounts, categories, filenames, MIME types, or ownership claims. Validate at the trusted boundary.
- Never interpolate user input into SQL. Use Supabase query builders or parameterized SQL.
- Keep secrets in Supabase Edge Function secrets or the appropriate hosting secret store. Never commit `config.js`, credentials, tokens, private keys, or real user financial data.
- Treat transaction descriptions, uploaded statements, AI prompts, model responses, and imported files as untrusted input. Escape rendered text and avoid unsafe HTML insertion.
- Financial data must not be sent to an AI provider unless the user-facing feature explicitly requires it and the documented consent/privacy flow is respected. Minimize fields and payload size.
- Do not log passwords, OTPs, access tokens, card details, full bank identifiers, or unnecessary transaction data.
- Do not execute untrusted repository scripts, install dependencies, deploy functions, run SQL against production, or change live Supabase settings without explicit authorization.

## Frontend and mobile rules

- Keep the app usable at narrow phone widths as well as desktop widths.
- Preserve semantic HTML, keyboard access, visible focus, labels, and accessible status/error messaging.
- Avoid introducing a framework or build system without a separate architecture decision.
- Check modal, dropdown, file-picker, profile, navigation, and UPI tracker behavior at mobile widths when those areas are touched.
- Do not claim a UI fix is verified from source inspection alone; distinguish code review from browser testing.

## Supabase change rules

- Read the current schema, migrations/SQL scripts, Edge Function, and relevant client calls before changing data behavior.
- Prefer additive, reviewed SQL changes. Explain whether a script is safe to rerun and whether it affects existing rows.
- Preserve `verify_jwt = true` for authenticated finance functions unless a documented security review proves otherwise.
- Never use a service-role credential in browser code or to bypass user-scoped RLS.
- For AI changes, verify consent defaults, provider disclosure, data minimization, and error handling.

## Git and delivery

- Work on a feature branch; do not push directly to `main`.
- Keep commits focused and use descriptive conventional commit messages.
- Open a pull request with a summary, risk notes, and verification checklist. Do not merge it automatically.
- Never overwrite user work or discard unrelated changes.
- If verification cannot be run in the available environment, say so plainly and provide the exact local command/check needed.

## Task-specific playbooks

- `.claude/skills/finova-change/SKILL.md`
- `.claude/skills/finova-supabase-review/SKILL.md`
- `.claude/skills/finova-ui-review/SKILL.md`
- `docs/AI_DEVELOPMENT_WORKFLOW.md`
