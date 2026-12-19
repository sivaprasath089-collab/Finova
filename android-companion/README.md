# FINOVA Android Companion

**Compatibility target:** Android 8.0 Oreo (API 26) and newer. Uses compile / target SDK 35.

## Current implementation
- Native Android companion with FINOVA email/password sign-in through Supabase Auth.
- Session tokens stored using AndroidX EncryptedSharedPreferences.
- Android Notification Listener permission remains controlled by Android Settings; a separate in-app monitoring opt-in is required.
- Initial provider allowlist: Google Pay, PhonePe and Paytm package IDs.
- On-device parser extracts amount, merchant, direction and UPI reference / UTR when present.
- Parsed transaction fields are queued locally in encrypted preferences and uploaded with WorkManager when network is available.
- Authenticated PostgREST inserts target the existing `transactions` table and use per-user deduplication.
- No service-role key is included in the app. The publishable/anon key is public client configuration.
- Raw notification text is never persisted, logged or transmitted.

## Important limitations
- Notification formats and app package IDs vary. Verify supported providers on the target device.
- Some providers do not expose a UPI reference or merchant in notifications; FINOVA cannot infer missing identifiers.
- Notification access can technically expose notifications from other apps; FINOVA filters only its initial allowlist after access is granted.
- This is not a guaranteed bank ledger. Some payments may not create notifications.
- Real-device validation and live Supabase schema application are still required.

## Setup
1. Open this folder in Android Studio with JDK 17 and Android SDK 35.
2. Build and install the debug app.
3. Sign in with the same FINOVA Supabase account used on the web dashboard.
4. Grant Android notification access in system Settings.
5. Enable UPI monitoring in the companion app.
6. Keep the phone online for queued transactions to sync; WorkManager retries when connectivity returns.

## Supabase
Review and run `../supabase/live-upi-migration.sql` in Supabase SQL Editor before testing cloud sync. It adds nullable columns to `transactions` and creates owner-scoped merchant category rules. A GitHub commit does not apply this migration to the live database.

## Privacy
- Never collect OTPs, UPI PINs, passwords from notifications, card numbers or unrelated notification contents.
- Only parsed merchant, amount, direction, category, timestamp, provider package and optional UPI reference are synced.
- Pause monitoring in-app or disconnect the account to stop new syncs.
