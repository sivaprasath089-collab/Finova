---
name: finova-ui-review
description: Review FINOVA HTML, CSS, vanilla JavaScript, responsive layouts, accessibility, and browser regressions.
---

# FINOVA frontend and mobile review

Use this skill for changes to `index.html`, `style.css`, browser JavaScript, profile/account UI, transaction forms, statement importer, UPI tracker, dashboards, and navigation.

## Review sequence

1. Inspect the target markup, styles, scripts, event handlers, and existing responsive rules before editing.
2. Preserve FINOVA's existing charcoal-and-gold visual system and established interaction patterns.
3. Check narrow screens first when the affected feature has a mobile history; then verify desktop.
4. Verify no horizontal overflow, clipped controls, oversized file inputs, overlapping profile/navigation elements, or hidden modal actions.
5. Check loading, empty, success, validation, and error states.
6. Check semantic elements, accessible names, labels, keyboard operation, visible focus, contrast, and live status announcements.
7. Ensure dynamic user-controlled content is escaped or rendered with safe text APIs. Avoid unsafe `innerHTML`.
8. Check event listener registration, repeated initialization, stale state, duplicate submissions, and asynchronous race conditions.
9. Preserve user-entered values and avoid destructive resets during rerendering.
10. Confirm the feature remains usable with touch input and browser zoom.

## Verification

- Run `node --check <changed-file.js>` for changed JavaScript files and `git diff --check`.
- Use a real browser at a desktop viewport and a narrow mobile viewport (around 360–390 CSS px).
- Exercise the full interaction, not only the initial screenshot: open, submit, cancel, retry, navigate away/back, and reload where relevant.
- For file importers, test invalid type, oversize file, empty file, parse errors, duplicate rows, and explicit confirmation without using real financial statements.
- Report browser/device/viewport used. If no browser was available, say that visual behavior remains unverified.
