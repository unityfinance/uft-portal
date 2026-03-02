
import { auth, db } from '../firebase';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile
} from 'firebase/auth';
import {
  doc, setDoc, getDoc, serverTimestamp,
  collection, query, where, getDocs, addDoc, writeBatch
} from 'firebase/firestore';

export async function registerMember(data) {
  const { email, password, firstName, lastName, phone, state, referralCode, guarantorName, guarantorPhone } = data;

  // Create Firebase Auth user
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  const uid = cred.user.uid;
  await updateProfile(cred.user, { displayName: `${firstName} ${lastName}` });

  const memberNumber = `UFT-${new Date().getFullYear()}-${String(Date.now()).slice(-5)}`;
  const myReferralCode = memberNumber.replace(/-/g, '');

  // Find referrer if code provided
  let referredBy = null;
  if (referralCode?.trim()) {
    const q = query(collection(db, 'users'), where('referralCode', '==', referralCode.trim().toUpperCase()));
    const snap = await getDocs(q);
    if (!snap.empty) referredBy = snap.docs[0].id;
  }

  const batch = writeBatch(db);

  // Write user document
  const userRef = doc(db, 'users', uid);
  batch.set(userRef, {
    uid, memberNumber, firstName, lastName, email, phone, state,
    role: 'member',
    status: 'pending',
    referredBy,
    referralCode: myReferralCode,
    registrationFeePaid: false,
    orientationComplete: false,
    totalSavings: 0,
    totalShares: 0,
    totalSharesValue: 0,
    activeLoans: 0,
    referralEarnings: 0,
    guarantorName: guarantorName || '',
    guarantorPhone: guarantorPhone || '',
    idDocUrl: null,
    photoUrl: null,
    createdAt: serverTimestamp(),
    approvedAt: null,
  });

  // Write welcome notification
  const notifRef = doc(collection(db, 'notifications'));
  batch.set(notifRef, {
    targetAudience: uid,
    title: `Welcome to UFT, ${firstName}! 👋`,
    message: 'Your application has been received and is under review. We will respond within 5 working days. Explore the portal to learn about our products.',
    type: 'info',
    isRead: false,
    createdAt: serverTimestamp(),
    createdBy: 'system',
  });

  // Write referral record if applicable
  if (referredBy) {
    const referralRef = doc(collection(db, 'referrals'));
    batch.set(referralRef, {
      referrerId: referredBy,
      referredId: uid,
      status: 'pending',
      rewardAmount: 1000,
      createdAt: serverTimestamp(),
      eligibleAt: null,
      rewardPaidAt: null,
    });

    // Notify referrer
    const referrerNotif = doc(collection(db, 'notifications'));
    batch.set(referrerNotif, {
      targetAudience: referredBy,
      title: '👥 New Referral Registered!',
      message: 'Someone used your referral code and joined UFT. They need 3 months of active membership before your ₦1,000 reward is triggered.',
      type: 'info',
      isRead: false,
      createdAt: serverTimestamp(),
      createdBy: 'system',
    });
  }

  await batch.commit();
  return { uid, memberNumber };
}

export async function loginUser(email, password) {
  const cred = await signInWithEmailAndPassword(auth, email, password);
  const snap = await getDoc(doc(db, 'users', cred.user.uid));
  if (!snap.exists()) throw new Error('User profile not found. Please contact support.');
  return { user: cred.user, profile: snap.data() };
}

export async function resetPassword(email) {
  await sendPasswordResetEmail(auth, email);
}
