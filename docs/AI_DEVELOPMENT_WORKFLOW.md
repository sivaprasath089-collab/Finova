# FINOVA AI development workflow (ECC)

FINOVA uses [Everything Claude Code (ECC)](https://github.com/affaan-m/ECC) as an optional development toolkit, with FINOVA-specific instructions and skills committed in this repository. ECC is not a runtime dependency of the FINOVA website and does not need to be bundled into the deployed app.

## What is integrated in this repository

- `CLAUDE.md`: project-wide instructions for safe, consistent AI-assisted changes.
- `.claude/skills/finova-change/`: inspect → plan → test → implement → review → verify workflow.
- `.claude/skills/finova-supabase-review/`: finance-data, Auth, RLS, SQL and Edge Function review checklist.
- `.claude/skills/finova-ui-review/`: responsive UI, accessibility and regression checklist.
- `.github/pull_request_template.md`: consistent human review and verification checklist.

These are original FINOVA-specific workflow files. They complement ECC; they do not vendor or copy the entire ECC distribution into this repository.

## Install ECC on Windows 11 + Claude Code

Install from the official maintainer repository only: [affaan-m/ECC](https://github.com/affaan-m/ECC). ECC's official Windows setup currently documents Node.js 18+, Git, and Claude Code 2.1+.

1. Open PowerShell in the local FINOVA clone.
2. Check prerequisites:
   ```powershell
   node --version
   git --version
   claude --version
   ```
3. Run the official guided Claude Code setup:
   ```powershell
   npx ecc-universal@2.2.3 setup
   ```
4. Review the installer's proposed scope and hook profile before confirming. Prefer a project/local scope if offered and appropriate. Do not enable hooks without reviewing what each hook executes and writes.
5. Start a fresh Claude Code session in the FINOVA repository and verify ECC is enabled with:
   ```text
   /plugin list
   ```
6. Confirm Claude Code sees the repository's `CLAUDE.md` and the FINOVA skills under `.claude/skills/`.

Use one official installation path. Do not stack a manual full install on top of the plugin install, and do not copy raw hook JSON into Claude settings. ECC's installer is responsible for resolving hook paths and preserving existing settings.

## Recommended task workflow

1. Start with the FINOVA instructions and relevant skill. Ask the agent to inspect the existing implementation and produce a short plan.
2. For a feature or bug, use ECC's planning/TDD workflow where suitable. Reproduce the issue or write acceptance checks before implementation.
3. Delegate focused review to the appropriate ECC specialist (security, code review, architecture, frontend) when available. Agents must read FINOVA's security invariants.
4. Ask for a fresh-context review of the final diff. Resolve findings or document accepted risks.
5. Run the repository's actual checks. This project currently has no root package manifest or declared npm test/build script; do not invent a successful build/test result.
6. Open a PR and complete the FINOVA PR checklist. Human review remains required.

## FINOVA-specific specialist selection

| Work area | Start with |
| --- | --- |
| General feature or bug | `finova-change` |
| Supabase schema, RLS, Auth, Edge Functions, AI data flow | `finova-supabase-review` plus ECC security/code-review capabilities |
| HTML, CSS, JavaScript, mobile layout, accessibility | `finova-ui-review` plus ECC frontend/code-review capabilities |
| Cross-cutting or sensitive change | Use all relevant FINOVA skills and request an independent review |

## Verification commands

Run from the repository root in PowerShell:

```powershell
git diff --check
node --check .\auth.js
node --check .\script.js
node --check .\finova-brain.js
node --check .\transaction-controls.js
node --check .\upi-tracker.js
```

Run `node --check` on each changed JavaScript file as well. These commands check syntax only; they do not prove browser behavior, database correctness, or security.

For UI changes, test desktop and a narrow mobile viewport in a browser. For Supabase changes, validate SQL in a non-production project first, test as two different authenticated users, and confirm one user cannot read or mutate the other's rows. For Edge Functions, test authenticated and unauthenticated requests and verify secrets remain server-side.

The existing CodeQL workflow runs on pushes and pull requests to `main`. Review its result in GitHub Actions; do not treat a green static scan as a substitute for manual security review.

## Safety boundaries

- No production deploy, SQL execution, secret rotation, purchases, or changes to live account settings as part of ordinary coding tasks.
- No real finance records, tokens, or credentials in prompts, test fixtures, screenshots, logs, or commits.
- No new MCP server, external connector, hook, dependency, or telemetry by default. Review its permissions, network access, data flow, and maintenance first.
- Never let an AI agent merge its own PR or silently accept a security finding.
