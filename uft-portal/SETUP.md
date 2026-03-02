# UFT Portal — Setup Guide (Free Tier / No Cloud Functions)
# Unity Finance Trust — Firebase Spark Plan Compatible

---

## ✅ No Cloud Functions Required

This portal runs 100% on Firebase's **free Spark plan**.
No billing, no credit card, no Blaze upgrade needed.

All payment processing, balance updates, referral tracking,
and notifications happen directly in the browser using
Firestore transactions and client-side logic.

---

## How It Works (No Backend)

| What happens | How it's done |
|---|---|
| Flutterwave payment confirmed | Callback in browser → Firestore transaction |
| Admin approves manual payment | Browser transaction updates all balances atomically |
| Member balance updates | `runTransaction()` — all-or-nothing, consistent |
| Referral eligibility check | Admin clicks "Check Eligibility" button |
| Loan overdue detection | Dashboard calculates client-side on page load |
| Share deadline warnings | Dashboard counts days from `approvedAt` in real time |
| Monthly savings reminders | Dashboard shows banner if current month not paid |
| Welcome notifications | Written during `registerMember()` in one batch |
| Audit trail | Written inline with every admin action |

---

## Step 1 — Prerequisites

```bash
node --version     # v18 or higher
npm --version      # v9 or higher
npm install -g firebase-tools
```

---

## Step 2 — Install Dependencies

```bash
npm install
```

That's it — no `functions/` folder to install.

---

## Step 3 — Configure Cloudinary (file uploads)

1. Sign up free at **cloudinary.com**
2. Copy your **Cloud Name** from the dashboard
3. Settings → Upload → Add upload preset
   - Name: `uft_uploads`
   - Signing mode: **Unsigned**
4. Edit `src/utils/cloudinary.js`:
   ```js
   const CLOUD_NAME = 'your_cloud_name_here';
   ```

---

## Step 4 — Configure Flutterwave (online payments)

1. Sign up at **flutterwave.com**
2. Copy your **Public Key** (test or live)
3. Edit `src/utils/flutterwave.js`:
   ```js
   const FLW_PUBLIC_KEY = 'FLWPUBK_TEST-...';
   ```
4. Add the Flutterwave SDK to `index.html` before `</body>`:
   ```html
   <script src="https://checkout.flutterwave.com/v3.js"></script>
   ```

> **Note:** No webhook setup needed. The payment callback
> runs in the browser and writes directly to Firestore.

---

## Step 5 — Enable Firebase Services

In **console.firebase.google.com** → Project: **unityfinance-trust**

1. **Authentication** → Sign-in Methods → Enable **Email/Password**
2. **Firestore Database** → Create database → **Production mode**
   - Choose region closest to Nigeria (e.g. `europe-west1`)
3. That's all — no Functions, no Storage (using Cloudinary)

---

## Step 6 — Deploy Firestore Rules & Indexes

```bash
firebase login
firebase use unityfinance-trust
firebase deploy --only firestore:rules,firestore:indexes
```

---

## Step 7 — Run Locally

```bash
npm run dev
# Open: http://localhost:5173
```

---

## Step 8 — Create First Super Admin

1. Register a new account at `/register`
2. Go to Firebase Console → Firestore → `users` collection
3. Find your document, click Edit, update these fields:
   ```
   role: "super_admin"
   status: "active"
   registrationFeePaid: true
   orientationComplete: true
   ```
4. Create the Takaful fund document:
   - Collection: `takafulFund`
   - Document ID: `balance`
   - Field: `totalBalance` → Number → `0`

---

## Step 9 — Deploy to Firebase Hosting (Free)

```bash
npm run build
firebase deploy --only hosting
```

Live at: **https://unityfinance-trust.web.app**

Firebase Hosting is **free forever** on the Spark plan
with 10GB storage and 360MB/day transfer.

---

## Step 10 — Custom Domain (Optional)

1. Firebase Console → Hosting → Add custom domain
2. Enter: `portal.unityfinancetrust.ng`
3. Add the CNAME records to your domain registrar
4. SSL provisioned automatically — free

---

## Firestore Collections

| Collection | Purpose |
|---|---|
| `users` | Members and admins |
| `savings` | Monthly savings records |
| `shares` | Share purchase records |
| `loans` | Loan applications & repayments |
| `payments` | All payment records |
| `referrals` | Referral relationships & rewards |
| `groupContributions` | Asset acquisition groups |
| `investments` | Mudarabah proposals |
| `housingApplications` | Housing finance |
| `businessFinance` | Qard Hasan / Murabaha |
| `welfareApplications` | Takaful welfare claims |
| `takafulFund` | Fund balance document |
| `notifications` | In-portal alerts |
| `auditLog` | Immutable admin action log |

---

## UFT Bank Details (update before going live)

Edit `src/components/shared/PaymentModal.jsx` — find:

```
Bank: First Bank Nigeria
Account Name: Unity Finance Trust
Account Number: 0123456789
```

Replace with your actual cooperative bank details.

---

## Firebase Spark Plan Limits (Free)

| Resource | Free Limit | UFT Usage |
|---|---|---|
| Firestore reads | 50,000/day | ~200 active members → safe |
| Firestore writes | 20,000/day | Payments + actions → safe |
| Firestore storage | 1 GB | Text data only → safe |
| Hosting bandwidth | 360 MB/day | Static files → safe |
| Authentication | Unlimited | ✅ |

For 200–500 members, the free tier is completely sufficient.
Upgrade to Blaze (pay-as-you-go) only when you exceed these.

---

## UFT Branding

| Token | Value |
|---|---|
| Primary green | `#1B6B3A` |
| Gold accent | `#C9A84C` |
| Heading font | Playfair Display |
| Body font | DM Sans |

---

*"Together, We Prosper." — Unity Finance Trust*
