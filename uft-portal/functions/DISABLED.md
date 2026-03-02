# Cloud Functions — Not Required

This portal runs entirely on Firebase Spark (free) plan.

All payment processing, balance updates, and notifications
are handled client-side using Firestore transactions.

No Cloud Functions, no Blaze plan, no billing required.

If you later upgrade to Blaze and want to add scheduled
reminders or the Flutterwave webhook, the complete
Cloud Functions code is in functions/src/index.js.
