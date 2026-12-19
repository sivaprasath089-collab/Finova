# FINOVA Android Companion (prototype)

This native Android project is the foundation for opt-in, near-real-time UPI notification monitoring.

## Current milestone
- Kotlin Android app scaffold and Android-controlled Notification Listener permission.
- Conservative on-device parser for amount, merchant, direction and starter category.
- No raw notification text is uploaded, persisted or logged.
- No authenticated sync or dashboard integration is enabled yet.

## Build
Open this folder in Android Studio, install Android SDK 35, sync Gradle and build. On a personal Android device, review the permission and enable FINOVA under Android Settings > Notification access.

## Privacy requirements before sync
- Explain that Notification Access may expose notifications from many apps.
- Parse locally and support user-selected payment apps only.
- Never upload raw notification bodies or collect OTPs, UPI PINs, passwords, card numbers or unrelated notifications.
- Require a signed-in FINOVA account and let users pause or disconnect.
- Sync only merchant, amount, direction, timestamp, source app package, confidence, category and a one-way deduplication key.
- Keep merchant correction rules scoped to each user; ambiguous alerts must be Needs review.

Notification formats vary by provider and Android version. Some payments may not generate a notification. This is not a guaranteed bank ledger.

## Supabase
Review and run `../supabase/live-upi-migration.sql` in Supabase SQL Editor. A GitHub commit does not apply the migration to the live database.

## Next milestones
1. Consent and supported-app selection.
2. Synthetic parser fixtures per provider.
3. Authenticated Supabase sync, offline retry and deduplication.
4. FINOVA dashboard live feed and category correction flow.
5. Real-device testing with explicit opt-in.