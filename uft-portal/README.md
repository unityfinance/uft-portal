# Unity Finance Trust — Portal System

Full-stack cooperative management portal built with React.js + Firebase + Flutterwave + Cloudinary.

## 🚀 Quick Start

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment
Edit `.env` with your actual values:
```
VITE_FIREBASE_API_KEY=AIzaSyBQZlUxQXywoM2TY0OQiKBBHHuG2e-CHws
VITE_FIREBASE_AUTH_DOMAIN=unityfinance-trust.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=unityfinance-trust
VITE_FIREBASE_STORAGE_BUCKET=unityfinance-trust.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=785660306395
VITE_FIREBASE_APP_ID=1:785660306395:web:6fc63f9bb3201ee8133dfe
VITE_FIREBASE_MEASUREMENT_ID=G-F61SWELMHS
VITE_FLUTTERWAVE_PUBLIC_KEY=your_flutterwave_public_key
VITE_CLOUDINARY_CLOUD_NAME=your_cloudinary_cloud_name
VITE_CLOUDINARY_UPLOAD_PRESET=uft_unsigned_uploads
```

### 3. Firebase setup
In your Firebase console:
1. Enable **Authentication → Email/Password**
2. Enable **Firestore Database** (start in test mode, then apply rules below)
3. Enable **Hosting**

### 4. Deploy security rules
```bash
npm install -g firebase-tools
firebase login
firebase use unityfinance-trust
firebase deploy --only firestore:rules,firestore:indexes
```

### 5. Run locally
```bash
npm run dev
```

### 6. Create your first admin
After registering through the portal, manually update your user document in Firestore:
```
Collection: users → your UID → Edit → role: "super_admin" → status: "active"
```

### 7. Deploy to Firebase Hosting
```bash
npm run deploy
```

## 📁 Project Structure
```
src/
├── components/
│   ├── auth/          # Auth guards
│   ├── layout/        # MemberLayout, AdminLayout
│   └── shared/        # Modal, FileUpload, StatusBadge, etc.
├── context/
│   └── AuthContext.jsx        # Firebase Auth + user profile
├── pages/
│   ├── auth/          # Login, Register, ForgotPassword
│   ├── member/        # All 12 member portal pages
│   └── admin/         # All 11 admin portal pages
├── services/
│   ├── firestoreService.js    # All Firestore queries
│   ├── paymentService.js      # Flutterwave + manual payments
│   └── pdfService.js          # Receipt + statement generation
├── styles/
│   └── globals.css            # UFT design system
└── utils/
    ├── formatters.js           # Currency, date, number formatters
    └── constants.js            # Share limits, fees, bank details
```

## 💳 Payment Flow
- **Flutterwave**: Member pays → Flutterwave processes → Webhook confirms → Firestore updated automatically
- **Manual Transfer**: Member pays bank → uploads proof → Admin verifies → Firestore updated manually

## 🔐 Security
- All Firestore writes to financial collections require admin role or Cloud Function
- Members can only read their own data
- Audit log is write-protected (Cloud Functions only)

## 📄 Document Generation
jsPDF generates PDFs client-side. To upload to Cloudinary, configure your cloud name and unsigned upload preset.

## 🗺 Roadmap
- **Batch 1** (this): Foundation, auth, layouts, dashboard, savings ✅
- **Batch 2**: All remaining member modules fully functional
- **Batch 3**: All admin modules fully functional  
- **Batch 4**: Cloud Functions, webhooks, email notifications

---
*"Together, We Prosper." — Unity Finance Trust*
