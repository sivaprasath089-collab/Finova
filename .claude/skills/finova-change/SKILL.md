---
name: finova-change
description: Safely plan, implement, and verify a FINOVA feature or bug fix in the existing vanilla JavaScript and Supabase application.
---

# FINOVA change workflow

Use this skill for any FINOVA feature, defect, refactor, or maintenance task.

## 1. Understand the change

- Read the root `CLAUDE.md` and the relevant setup/security documentation.
- Inspect the current implementation, all callers, related styles, event handlers, and data flow.
- Identify the user-visible acceptance criteria and any persisted-data or privacy impact.
- Check the current branch and diff; never overwrite unrelated work.

## 2. Plan before editing

Give a concise plan naming files, behavior, risks, and verification. For non-trivial work, separate frontend, backend, SQL, and deployment concerns. Ask before irreversible or production-affecting operations.

## 3. Establish a test

- Reproduce the defect where possible.
- Define a small acceptance checklist before implementation.
- Use a failing test when a test harness exists; this repository currently has no declared root test runner, so do not invent test commands.
- For small vanilla-JS changes, identify a deterministic manual test and use `node --check` for syntax.

## 4. Implement narrowly

- Make the smallest coherent change.
- Reuse existing helpers, design tokens, component patterns, and validation.
- Preserve desktop/mobile behavior and accessibility.
- Do not add dependencies, frameworks, APIs, telemetry, or new permissions without explaining why and obtaining approval where needed.

## 5. Review

Inspect the complete diff. Check for:
- broken selectors, event listeners, imports, or script load order;
- duplicate or stale state and race conditions;
- unsafe HTML rendering or unvalidated user input;
- missing loading, empty, error, and success states;
- responsive overflow, tap targets, keyboard access, and focus handling;
- secrets, personal financial data, or unrelated file changes.

## 6. Verify and report

Run checks that exist, including `git diff --check` and `node --check <changed-file.js>`. Test browser behavior at desktop and mobile sizes when UI changes are involved. State exactly what ran, what passed, and what could not be tested. Update docs when setup, privacy, security, or behavior changes.
