# FINOVA Android Companion (prototype)

**Compatibility target:** Android 8.0 Oreo (API 26) and newer. The project uses `minSdk = 26`, `targetSdk = 35` and `compileSdk = 35`.

This native Android project is an opt-in foundation for near-real-time UPI notification monitoring.

## Implemented in this branch
- Kotlin Android app scaffold.
- Android-controlled Notification Listener permission flow.
- Separate in-app opt-in switch; monitoring is off by default.
- Initial allowlist for Google Pay, PhonePe and Paytm package IDs.
- Local-only parser for amount, merchant and direction with conservative category suggestions.
- Parser unit tests and a GitHub Actions build/test workflow.
- Raw notification text is not logged, persisted or transmitted.

## Not implemented yet
- Android sign-in / secure Supabase session pairing.
- Authenticated transaction sync, offline retry and deduplication at runtime.
- Live dashboard updates and category correction UI.
- User-selectable payment app list.
- Provider/device fixture coverage and real-device validation.

## Build
Open this folder in Android Studio with JDK 17 and Android SDK 35 installed. Sync Gradle, then run the app unit tests and build the debug APK. Minimum target is Android 8.0 (API 26). Device compatibility has not yet been verified on physical Android 8 or newer devices.

## Privacy requirements
- Notification Access is sensitive and can expose notifications from many apps.
- The app requires a separate in-app opt-in before parsing the allowlisted apps.
- Never upload raw notification bodies or collect OTPs, UPI PINs, passwords, card numbers or unrelated notifications.
- Require a signed-in FINOVA account before enabling any future cloud sync.
- Sync only minimum parsed fields; provide pause and disconnect controls.
- Keep merchant correction rules scoped to each user; ambiguous alerts must be Needs review.

Notification formats vary by provider and Android version. Some payments may not generate a notification. This is not a guaranteed bank ledger.

## Supabase migration
Review `../supabase/live-upi-migration.sql` before applying it. It adds nullable source/deduplication fields to the existing FINOVA transactions table and creates per-user merchant category rules. A GitHub commit does not apply SQL to the live database.

## Next milestones
1. Authenticated Android sign-in / secure session pairing.
2. Authenticated inserts into the existing `transactions` table.
3. Offline retry, idempotency and dashboard refresh/realtime updates.
4. User-specific category correction flow.
5. Provider-specific fixtures and physical-device testing.
