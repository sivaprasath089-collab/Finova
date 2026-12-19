## Summary
<!-- What changed and why? -->

## Scope
- [ ] Frontend / mobile UI
- [ ] Supabase / database / RLS
- [ ] Authentication / Edge Function
- [ ] AI data flow / privacy
- [ ] Documentation / tooling

## Risk and compatibility
<!-- User-data impact, migration/backfill needs, deployment requirements, rollback notes. -->

## Verification
- [ ] `git diff --check`
- [ ] `node --check` for changed JavaScript files (if applicable)
- [ ] Desktop browser check (if UI changed)
- [ ] Narrow mobile browser check (if UI changed)
- [ ] Supabase Auth/RLS checks (if data access changed)
- [ ] Edge Function authenticated/unauthenticated checks (if applicable)
- [ ] Existing CodeQL workflow reviewed

## Security and privacy
- [ ] No secrets, tokens, or real financial data added
- [ ] RLS/JWT/least-privilege behavior preserved
- [ ] AI data sharing and user consent behavior reviewed (if applicable)
- [ ] No unreviewed dependency, MCP server, hook, or telemetry added

## Reviewer notes
<!-- What still needs human verification? -->
