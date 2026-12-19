# FINOVA Companion — Privacy Policy

**Last updated: 19 December 2026**

FINOVA Companion is an optional Android companion for the FINOVA personal-finance workspace. It can capture supported payment notifications only after the device owner grants Android Notification Access and separately enables monitoring inside the app.

## Information the app can access

When Android Notification Access is enabled, Android may deliver notification content from apps on the device to FINOVA Companion. This is a broad, system-level capability. The app's current implementation checks the source package first and only parses notifications from:

- Google Pay (`com.google.android.apps.nbu.paisa.user`)
- PhonePe (`com.phonepe.app`)
- Paytm (`net.one97.paytm`)
- Google Messages (`com.google.android.apps.messaging`)
- Samsung Messages (`com.samsung.android.messaging`)

The messaging-app sources are only a notification-based fallback for bank alerts; FINOVA does not request the Android `READ_SMS` permission.

## What is processed and synced

Supported notification text is parsed locally on the device. If the parser recognises a payment, the app may sync these fields to the signed-in user's FINOVA account:

- Amount and income/expense direction
- Merchant or payment description, when recognised
- Category
- Notification timestamp
- Source app/package
- UPI transaction reference, when present

The app does not intentionally save or upload the original raw notification text or notifications from unsupported apps. Detection depends on the notification format and is best-effort; it is not a complete bank statement or guaranteed transaction record. Users should review uncertain transactions.

FINOVA is not designed to collect UPI PINs, OTPs, passwords, card numbers, CVVs, or authentication codes. The parser rejects common OTP/PIN/password alert patterns, but users should never share these secrets with FINOVA or anyone else.

## Account and security

- Sign-in is performed using the user's FINOVA/Supabase account.
- Session tokens are stored using Android encrypted shared preferences.
- Pending parsed transaction fields are kept in encrypted app storage until sync succeeds or the user disconnects the account.
- Data is sent to the FINOVA Supabase backend over HTTPS and associated with the authenticated account. Backend access controls are intended to restrict records to their owner.
- The Android companion does not contain a Supabase service-role key.
- Disconnecting the account clears the local session and pending unsent queue. It does not automatically delete transaction records that have already synced to the FINOVA account.

## User controls

Notification Access can be revoked at any time in Android Settings under **Notification access**. UPI monitoring can be paused in FINOVA Companion. Users can disconnect their FINOVA account from the companion; this stops future sync and clears locally queued, unsent events.

To request deletion of FINOVA account data or ask a privacy question, use the FINOVA repository's issue/contact channel at <https://github.com/sivaprasath089-collab/Finova>. Do not include passwords, OTPs, UPI PINs, bank details, or other sensitive personal information in a public issue. Account deletion and associated server-side data removal must be handled separately from disconnecting this Android companion.

## Sharing

Parsed transaction fields are sent to the FINOVA backend provider (Supabase) to provide account sync. FINOVA does not intentionally sell personal or financial data. The app does not include advertising functionality in the Android companion code reviewed for this release.

## Children's privacy

FINOVA Companion is a personal-finance utility and is not designed for children.

## Changes and contact

This policy may be updated when app functionality or data handling changes. The current version is published in the FINOVA repository. For privacy questions, use the repository contact channel above without posting sensitive information.
