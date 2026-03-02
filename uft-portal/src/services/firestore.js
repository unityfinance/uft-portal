
import { db } from '../firebase';
import {
  collection, doc, getDoc, getDocs, addDoc, updateDoc,
  query, where, orderBy, limit, serverTimestamp,
  increment, writeBatch, runTransaction
} from 'firebase/firestore';

// ── Users ──
export const getUser = (uid) => getDoc(doc(db, 'users', uid));
export const updateUser = (uid, data) => updateDoc(doc(db, 'users', uid), { ...data, updatedAt: serverTimestamp() });
export const getAllMembers = () => getDocs(query(collection(db, 'users'), where('role', '==', 'member'), orderBy('createdAt', 'desc')));
export const getPendingMembers = () => getDocs(query(collection(db, 'users'), where('status', '==', 'pending')));

// ── Savings ──
export const getMemberSavings = (uid) => getDocs(query(collection(db, 'savings'), where('memberId', '==', uid), orderBy('createdAt', 'desc')));
export const addSavingsRecord = (data) => addDoc(collection(db, 'savings'), { ...data, createdAt: serverTimestamp() });

// ── Shares ──
export const getMemberShares = (uid) => getDocs(query(collection(db, 'shares'), where('memberId', '==', uid), orderBy('createdAt', 'desc')));
export const addShareRecord = (data) => addDoc(collection(db, 'shares'), { ...data, createdAt: serverTimestamp() });

// ── Loans ──
export const getMemberLoans = (uid) => getDocs(query(collection(db, 'loans'), where('memberId', '==', uid), orderBy('appliedAt', 'desc')));
export const getAllLoans = () => getDocs(query(collection(db, 'loans'), orderBy('appliedAt', 'desc')));
export const addLoan = (data) => addDoc(collection(db, 'loans'), { ...data, appliedAt: serverTimestamp() });
export const updateLoan = (id, data) => updateDoc(doc(db, 'loans', id), { ...data, updatedAt: serverTimestamp() });

// ── Payments ──
export const getPendingPayments = () => getDocs(query(collection(db, 'payments'), where('status', '==', 'pending'), orderBy('createdAt', 'desc')));
export const getAllPayments = () => getDocs(query(collection(db, 'payments'), where('status', '==', 'confirmed'), orderBy('createdAt', 'desc')));
export const addPayment = (data) => addDoc(collection(db, 'payments'), { ...data, createdAt: serverTimestamp() });
export const updatePayment = (id, data) => updateDoc(doc(db, 'payments', id), { ...data, updatedAt: serverTimestamp() });

// ── Group Contributions ──
export const getGroups = () => getDocs(query(collection(db, 'groupContributions'), orderBy('createdAt', 'desc')));

// ── Notifications ──
export const getMemberNotifications = (uid) =>
  getDocs(query(collection(db, 'notifications'),
    where('targetAudience', 'in', ['all', uid]),
    orderBy('createdAt', 'desc'), limit(30)));
export const addNotification = (data) => addDoc(collection(db, 'notifications'), { ...data, isRead: false, createdAt: serverTimestamp() });

// ── Referrals ──
export const getMemberReferrals = (uid) => getDocs(query(collection(db, 'referrals'), where('referrerId', '==', uid), orderBy('createdAt', 'desc')));

// ── Audit Log ──
export const addAuditLog = (adminId, action, target, before, after) =>
  addDoc(collection(db, 'auditLog'), { adminId, action, target, before: before || null, after: after || null, timestamp: serverTimestamp() });

// ── Welfare ──
export const getMemberWelfare = (uid) => getDocs(query(collection(db, 'welfareApplications'), where('memberId', '==', uid), orderBy('createdAt', 'desc')));
export const addWelfareClaim = (data) => addDoc(collection(db, 'welfareApplications'), { ...data, createdAt: serverTimestamp() });

// ── Investments ──
export const getInvestments = () => getDocs(query(collection(db, 'investments'), orderBy('createdAt', 'desc')));
export const getMemberInvestments = (uid) => getDocs(query(collection(db, 'investments'), where('proposerId', '==', uid), orderBy('createdAt', 'desc')));

// ── Housing ──
export const getMemberHousing = (uid) => getDocs(query(collection(db, 'housingApplications'), where('memberId', '==', uid), orderBy('createdAt', 'desc')));
export const addHousingApp = (data) => addDoc(collection(db, 'housingApplications'), { ...data, createdAt: serverTimestamp() });

// ── Business Finance ──
export const getMemberBusinessFinance = (uid) => getDocs(query(collection(db, 'businessFinance'), where('memberId', '==', uid), orderBy('createdAt', 'desc')));
export const addBusinessFinance = (data) => addDoc(collection(db, 'businessFinance'), { ...data, createdAt: serverTimestamp() });

// ── Takaful ──
export const getTakafulBalance = () => getDoc(doc(db, 'takafulFund', 'balance'));

// ════════════════════════════════════════════════════════════════════
// PAYMENT PROCESSOR — replaces Cloud Functions
// Call this after any payment (Flutterwave or manual approval)
// Updates all balances in a single Firestore transaction
// ════════════════════════════════════════════════════════════════════
export async function processConfirmedPayment({ memberId, paymentType, amount, paymentRef, paymentMethod, proofUrl = null, confirmedBy = 'member' }) {
  const now = new Date();
  const monthName = `${now.toLocaleString('default', { month: 'long' })} ${now.getFullYear()}`;

  await runTransaction(db, async (tx) => {
    const memberRef = doc(db, 'users', memberId);
    const memberSnap = await tx.get(memberRef);
    if (!memberSnap.exists()) throw new Error('Member not found');
    const member = memberSnap.data();

    // 1. Write payment record
    const paymentRef_ = doc(collection(db, 'payments'));
    tx.set(paymentRef_, {
      memberId, paymentType, amount, paymentMethod,
      paymentRef: paymentRef || `MANUAL-${Date.now()}`,
      proofUrl: proofUrl || null,
      status: 'confirmed',
      confirmedBy,
      confirmedAt: serverTimestamp(),
      createdAt: serverTimestamp(),
    });

    // 2. Update member based on payment type
    if (paymentType === 'registration_fee') {
      tx.update(memberRef, { registrationFeePaid: true });
    }

    if (paymentType === 'monthly_savings') {
      const newBalance = (member.totalSavings || 0) + amount;
      tx.update(memberRef, { totalSavings: newBalance });

      const savingsRef = doc(collection(db, 'savings'));
      tx.set(savingsRef, {
        memberId, amount, month: monthName,
        runningBalance: newBalance,
        paymentMethod, paymentRef: paymentRef || '',
        proofUrl: proofUrl || null,
        status: 'confirmed',
        createdAt: serverTimestamp(),
        confirmedAt: serverTimestamp(),
        confirmedBy,
      });
    }

    if (paymentType === 'share_capital') {
      const sharesBought = Math.floor(amount / 1000);
      const newShares = (member.totalShares || 0) + sharesBought;
      const newValue = newShares * 1000;
      tx.update(memberRef, { totalShares: newShares, totalSharesValue: newValue });

      const shareRef = doc(collection(db, 'shares'));
      tx.set(shareRef, {
        memberId, amount, sharesAcquired: sharesBought,
        totalSharesToDate: newShares,
        paymentMethod, paymentRef: paymentRef || '',
        proofUrl: proofUrl || null,
        status: 'confirmed',
        createdAt: serverTimestamp(),
        confirmedAt: serverTimestamp(),
        confirmedBy,
      });
    }

    if (paymentType === 'loan_repayment') {
      // Caller must pass loanId separately — handled in AdminPayments
    }

    if (paymentType === 'group_contribution') {
      // Group contribution totals updated separately by admin
    }
  });
}

// ════════════════════════════════════════════════════════════════════
// ADMIN PAYMENT APPROVAL — full approval flow in one call
// Replaces the Cloud Function trigger onPaymentConfirmed
// ════════════════════════════════════════════════════════════════════
export async function adminApprovePayment(payment, adminId, loanId = null) {
  const { id: paymentId, memberId, paymentType, amount } = payment;

  await runTransaction(db, async (tx) => {
    const memberRef = doc(db, 'users', memberId);
    const memberSnap = await tx.get(memberRef);
    const member = memberSnap.data();
    const monthName = (() => { const d = new Date(); return `${d.toLocaleString('default',{month:'long'})} ${d.getFullYear()}`; })();

    // Mark payment confirmed
    tx.update(doc(db, 'payments', paymentId), {
      status: 'confirmed', confirmedBy: adminId, confirmedAt: serverTimestamp(), updatedAt: serverTimestamp(),
    });

    // Update member balances
    if (paymentType === 'registration_fee') {
      tx.update(memberRef, { registrationFeePaid: true });
    }

    if (paymentType === 'monthly_savings') {
      const newBalance = (member.totalSavings || 0) + amount;
      tx.update(memberRef, { totalSavings: newBalance });
      const savRef = doc(collection(db, 'savings'));
      tx.set(savRef, {
        memberId, amount, month: monthName,
        runningBalance: newBalance,
        paymentMethod: payment.paymentMethod,
        paymentRef: payment.paymentRef,
        proofUrl: payment.proofUrl || null,
        status: 'confirmed',
        createdAt: payment.createdAt || serverTimestamp(),
        confirmedAt: serverTimestamp(),
        confirmedBy: adminId,
      });
    }

    if (paymentType === 'share_capital') {
      const sharesBought = Math.floor(amount / 1000);
      const newShares = (member.totalShares || 0) + sharesBought;
      tx.update(memberRef, { totalShares: newShares, totalSharesValue: newShares * 1000 });
      const shrRef = doc(collection(db, 'shares'));
      tx.set(shrRef, {
        memberId, amount, sharesAcquired: sharesBought,
        totalSharesToDate: newShares,
        paymentMethod: payment.paymentMethod,
        paymentRef: payment.paymentRef,
        proofUrl: payment.proofUrl || null,
        status: 'confirmed',
        createdAt: payment.createdAt || serverTimestamp(),
        confirmedAt: serverTimestamp(),
        confirmedBy: adminId,
      });
    }

    if (paymentType === 'loan_repayment' && loanId) {
      const loanRef = doc(db, 'loans', loanId);
      const loanSnap = await tx.get(loanRef);
      if (loanSnap.exists()) {
        const loan = loanSnap.data();
        const newRepaid = (loan.amountRepaid || 0) + amount;
        const newOutstanding = Math.max(0, (loan.outstandingBalance || 0) - amount);
        tx.update(loanRef, {
          amountRepaid: newRepaid,
          outstandingBalance: newOutstanding,
          status: newOutstanding === 0 ? 'settled' : 'active',
          updatedAt: serverTimestamp(),
        });
        if (newOutstanding === 0) {
          tx.update(memberRef, { activeLoans: Math.max(0, (member.activeLoans || 1) - 1) });
        }
      }
    }
  });

  // Write notification (outside transaction — non-critical)
  const messages = {
    registration_fee: ['✅ Registration Fee Confirmed', 'Your ₦5,000 registration fee has been received. Welcome to Unity Finance Trust!'],
    monthly_savings:  ['💰 Savings Confirmed', `₦${amount.toLocaleString()} savings contribution confirmed.`],
    share_capital:    ['📊 Shares Confirmed', `₦${amount.toLocaleString()} share purchase confirmed.`],
    loan_repayment:   ['✅ Loan Repayment Confirmed', `₦${amount.toLocaleString()} repayment recorded.`],
  };
  const [title, message] = messages[paymentType] || ['✅ Payment Confirmed', `₦${amount.toLocaleString()} confirmed.`];
  await addNotification({ targetAudience: memberId, title, message, type: 'success' });
  await addAuditLog(adminId, 'payment_approved', `payments/${paymentId}`, { status: 'pending' }, { status: 'confirmed', paymentType, amount });
}
