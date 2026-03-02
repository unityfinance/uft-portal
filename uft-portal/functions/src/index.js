
const { onRequest } = require('firebase-functions/v2/https');
const { onDocumentCreated, onDocumentUpdated } = require('firebase-functions/v2/firestore');
const { onSchedule } = require('firebase-functions/v2/scheduler');
const admin = require('firebase-admin');

admin.initializeApp();
const db = admin.firestore();

// ── HELPER: Generate member number ──────────────────────────────────
function generateMemberNumber() {
  const year = new Date().getFullYear();
  const seq = String(Date.now()).slice(-5);
  return `UFT-${year}-${seq}`;
}

// ── HELPER: Send in-portal notification ────────────────────────────
async function sendNotification(targetAudience, title, message, type = 'info') {
  await db.collection('notifications').add({
    targetAudience, title, message, type,
    isRead: false, createdAt: admin.firestore.FieldValue.serverTimestamp(),
    createdBy: 'system',
  });
}

// ── HELPER: Write audit log ─────────────────────────────────────────
async function writeAuditLog(adminId, action, target, before, after) {
  await db.collection('auditLog').add({
    adminId, action, target, before: before || null, after: after || null,
    timestamp: admin.firestore.FieldValue.serverTimestamp(),
  });
}

// ════════════════════════════════════════════════════════════════════
// WEBHOOK: Flutterwave Payment Confirmation
// Called by Flutterwave when a payment completes
// ════════════════════════════════════════════════════════════════════
exports.flutterwaveWebhook = onRequest({ cors: true }, async (req, res) => {
  if (req.method !== 'POST') return res.status(405).send('Method not allowed');

  // Verify Flutterwave webhook signature
  const FLW_SECRET_HASH = process.env.FLW_SECRET_HASH || '';
  const signature = req.headers['verif-hash'];
  if (FLW_SECRET_HASH && signature !== FLW_SECRET_HASH) {
    console.error('Invalid webhook signature');
    return res.status(401).send('Unauthorized');
  }

  const payload = req.body;
  if (payload.status !== 'successful') return res.status(200).send('Not a successful payment');

  const { tx_ref, amount, currency, customer } = payload.data || {};
  if (!tx_ref) return res.status(400).send('Missing tx_ref');

  try {
    // Parse payment type and member ID from tx_ref
    // Format: UFT-{PAYMENTTYPE}-{MEMBERID_SLICE}-{TIMESTAMP}
    const parts = tx_ref.split('-');
    const paymentType = parts[1]?.toLowerCase();

    // Find or create payment record
    const existing = await db.collection('payments').where('paymentRef', '==', tx_ref).get();
    if (!existing.empty) {
      // Already processed
      return res.status(200).send('Already processed');
    }

    // Find member by email
    const usersSnap = await db.collection('users').where('email', '==', customer?.email).get();
    if (usersSnap.empty) return res.status(404).send('Member not found');

    const memberDoc = usersSnap.docs[0];
    const memberId = memberDoc.id;
    const member = memberDoc.data();

    // Create payment record
    const paymentRef = await db.collection('payments').add({
      memberId,
      paymentType,
      amount,
      currency,
      paymentMethod: 'flutterwave',
      paymentRef: tx_ref,
      flwRef: payload.data?.flw_ref,
      status: 'confirmed',
      confirmedAt: admin.firestore.FieldValue.serverTimestamp(),
      confirmedBy: 'webhook',
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    // Update member balances based on payment type
    const updates = {};

    if (paymentType === 'registration_fee') {
      updates.registrationFeePaid = true;
      await sendNotification(memberId, '✅ Registration Fee Confirmed', 'Your ₦5,000 registration fee has been received. Welcome to Unity Finance Trust!', 'success');
    }

    if (paymentType === 'share_capital') {
      const shares = Math.floor(amount / 1000);
      const current = member.totalShares || 0;
      updates.totalShares = current + shares;
      updates.totalSharesValue = (current + shares) * 1000;

      // Create share record
      await db.collection('shares').add({
        memberId, amount, sharesAcquired: shares,
        totalSharesToDate: current + shares,
        paymentMethod: 'flutterwave', paymentRef: tx_ref,
        status: 'confirmed',
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        confirmedAt: admin.firestore.FieldValue.serverTimestamp(),
      });

      await sendNotification(memberId, `📊 ${shares} Shares Purchased`, `You now hold ${current + shares} shares (₦${((current + shares) * 1000).toLocaleString()}) in Unity Finance Trust.`, 'success');
    }

    if (paymentType === 'monthly_savings') {
      const currentSavings = member.totalSavings || 0;
      updates.totalSavings = currentSavings + amount;

      const now = new Date();
      await db.collection('savings').add({
        memberId, amount,
        month: `${now.toLocaleString('default', { month: 'long' })} ${now.getFullYear()}`,
        runningBalance: currentSavings + amount,
        paymentMethod: 'flutterwave', paymentRef: tx_ref,
        status: 'confirmed',
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        confirmedAt: admin.firestore.FieldValue.serverTimestamp(),
      });

      await sendNotification(memberId, '💰 Savings Confirmed', `₦${amount.toLocaleString()} savings contribution confirmed. Running balance: ₦${(currentSavings + amount).toLocaleString()}`, 'success');
    }

    if (paymentType === 'loan_repayment') {
      // Find active loan and update
      const loansSnap = await db.collection('loans').where('memberId', '==', memberId).where('status', '==', 'active').get();
      if (!loansSnap.empty) {
        const loanDoc = loansSnap.docs[0];
        const loan = loanDoc.data();
        const newRepaid = (loan.amountRepaid || 0) + amount;
        const newOutstanding = Math.max(0, (loan.outstandingBalance || 0) - amount);
        const newStatus = newOutstanding === 0 ? 'settled' : 'active';

        await loanDoc.ref.update({
          amountRepaid: newRepaid,
          outstandingBalance: newOutstanding,
          status: newStatus,
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        });

        if (newStatus === 'settled') {
          await sendNotification(memberId, '🎉 Loan Fully Settled!', 'Congratulations! Your loan has been fully repaid. You are now eligible for future loan applications.', 'success');
        } else {
          await sendNotification(memberId, '✅ Loan Repayment Confirmed', `₦${amount.toLocaleString()} repayment confirmed. Outstanding: ₦${newOutstanding.toLocaleString()}`, 'success');
        }
      }
    }

    if (paymentType === 'group_contribution') {
      await sendNotification(memberId, '🚲 Group Contribution Confirmed', `₦${amount.toLocaleString()} group contribution received.`, 'success');
    }

    // Apply member balance updates
    if (Object.keys(updates).length > 0) {
      await memberDoc.ref.update(updates);
    }

    console.log(`Webhook processed: ${tx_ref} — ${paymentType} — ₦${amount}`);
    return res.status(200).send('OK');

  } catch (err) {
    console.error('Webhook error:', err);
    return res.status(500).send('Internal error');
  }
});

// ════════════════════════════════════════════════════════════════════
// TRIGGER: New Member Registration
// Auto-creates referral record and sends welcome notification
// ════════════════════════════════════════════════════════════════════
exports.onMemberCreated = onDocumentCreated('users/{uid}', async (event) => {
  const member = event.data.data();
  const uid = event.params.uid;

  // Welcome notification
  await sendNotification(uid,
    `Welcome to UFT, ${member.firstName}! 👋`,
    'Your membership application has been received. Our team will review and respond within 5 working days. Meanwhile, explore the portal to understand our products.',
    'info'
  );

  // Create referral record if referred
  if (member.referredBy) {
    await db.collection('referrals').add({
      referrerId: member.referredBy,
      referredId: uid,
      status: 'pending',
      rewardAmount: 1000,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      eligibleAt: null,
      rewardPaidAt: null,
    });

    // Notify referrer
    await sendNotification(member.referredBy,
      '👥 Someone joined using your referral!',
      `A new member registered using your referral code. They need to complete 3 months of active membership before your ₦1,000 reward is triggered.`,
      'info'
    );
  }
});

// ════════════════════════════════════════════════════════════════════
// TRIGGER: Member Status Change
// Handle approve/suspend/expel events
// ════════════════════════════════════════════════════════════════════
exports.onMemberStatusChange = onDocumentUpdated('users/{uid}', async (event) => {
  const before = event.data.before.data();
  const after = event.data.after.data();
  const uid = event.params.uid;

  if (before.status === after.status) return; // No status change

  await writeAuditLog('system', `auto_status_log_${after.status}`, `users/${uid}`, { status: before.status }, { status: after.status });

  if (after.status === 'active' && before.status === 'pending') {
    await sendNotification(uid, '🎉 Membership Approved!',
      `Welcome ${after.firstName}! Your UFT membership is now active. Next step: pay your ₦5,000 registration fee to unlock all products, then complete your orientation session.`,
      'success'
    );
  }

  if (after.status === 'suspended') {
    await sendNotification(uid, '⚠️ Account Suspended',
      'Your account has been temporarily suspended. Please contact the UFT office to resolve this. You will not be able to access products until reinstated.',
      'warning'
    );
  }
});

// ════════════════════════════════════════════════════════════════════
// TRIGGER: Loan Status Change
// Auto-notify on approval, disbursement, default flags
// ════════════════════════════════════════════════════════════════════
exports.onLoanStatusChange = onDocumentUpdated('loans/{loanId}', async (event) => {
  const before = event.data.before.data();
  const after = event.data.after.data();
  const loanId = event.params.loanId;

  if (before.status === after.status) return;

  if (after.status === 'active' && before.status === 'approved') {
    await sendNotification(after.memberId, '💰 Loan Disbursed',
      `Your loan of ₦${after.amountApproved?.toLocaleString()} has been disbursed. First installment of ₦${after.monthlyInstallment?.toLocaleString()} is due in 30 days. Manage repayments in your portal.`,
      'success'
    );
    // Update member's active loan count
    await db.collection('users').doc(after.memberId).update({
      activeLoans: admin.firestore.FieldValue.increment(1),
    });
  }

  if (after.status === 'settled') {
    await db.collection('users').doc(after.memberId).update({
      activeLoans: admin.firestore.FieldValue.increment(-1),
    });
  }
});

// ════════════════════════════════════════════════════════════════════
// TRIGGER: Payment Confirmed by Admin
// When admin manually approves a payment, update member balances
// ════════════════════════════════════════════════════════════════════
exports.onPaymentConfirmed = onDocumentUpdated('payments/{paymentId}', async (event) => {
  const before = event.data.before.data();
  const after = event.data.after.data();

  // Only act when status changes from pending to confirmed
  if (before.status !== 'pending' || after.status !== 'confirmed') return;

  const memberId = after.memberId;
  const amount = after.amount;
  const paymentType = after.paymentType;

  const memberRef = db.collection('users').doc(memberId);
  const member = (await memberRef.get()).data();

  const updates = {};

  if (paymentType === 'registration_fee') {
    updates.registrationFeePaid = true;
  }

  if (paymentType === 'monthly_savings') {
    updates.totalSavings = (member.totalSavings || 0) + amount;

    const now = new Date();
    await db.collection('savings').add({
      memberId, amount,
      month: `${now.toLocaleString('default', { month: 'long' })} ${now.getFullYear()}`,
      runningBalance: (member.totalSavings || 0) + amount,
      paymentMethod: after.paymentMethod,
      paymentRef: after.paymentRef,
      status: 'confirmed',
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      confirmedAt: admin.firestore.FieldValue.serverTimestamp(),
      confirmedBy: after.confirmedBy,
    });
  }

  if (paymentType === 'share_capital') {
    const shares = Math.floor(amount / 1000);
    const current = member.totalShares || 0;
    updates.totalShares = current + shares;
    updates.totalSharesValue = (current + shares) * 1000;

    await db.collection('shares').add({
      memberId, amount, sharesAcquired: shares,
      totalSharesToDate: current + shares,
      paymentMethod: after.paymentMethod,
      paymentRef: after.paymentRef,
      status: 'confirmed',
      createdAt: after.createdAt,
      confirmedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
  }

  if (paymentType === 'loan_repayment') {
    const loansSnap = await db.collection('loans').where('memberId', '==', memberId).where('status', '==', 'active').get();
    if (!loansSnap.empty) {
      const loanDoc = loansSnap.docs[0];
      const loan = loanDoc.data();
      const newRepaid = (loan.amountRepaid || 0) + amount;
      const newOutstanding = Math.max(0, (loan.outstandingBalance || 0) - amount);
      await loanDoc.ref.update({
        amountRepaid: newRepaid,
        outstandingBalance: newOutstanding,
        status: newOutstanding === 0 ? 'settled' : 'active',
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      });
    }
  }

  if (Object.keys(updates).length > 0) {
    await memberRef.update(updates);
  }

  await writeAuditLog(after.confirmedBy || 'system', 'payment_auto_processed', `payments/${event.params.paymentId}`, { status: 'pending' }, { status: 'confirmed', paymentType, amount });
});

// ════════════════════════════════════════════════════════════════════
// SCHEDULED: Daily Referral Eligibility Check
// Runs every day at 7am — marks referrals that hit 3-month mark
// ════════════════════════════════════════════════════════════════════
exports.checkReferralEligibility = onSchedule('every day 07:00', async () => {
  const now = new Date();
  const threeMonthsAgo = new Date(now.getTime() - (90 * 24 * 60 * 60 * 1000));

  const snap = await db.collection('referrals')
    .where('status', '==', 'pending')
    .get();

  let count = 0;
  for (const ref of snap.docs) {
    const data = ref.data();
    const created = data.createdAt?.toDate();
    if (!created) continue;

    // Check if referred member is active
    const memberSnap = await db.collection('users').doc(data.referredId).get();
    const member = memberSnap.data();

    if (member?.status === 'active' && created <= threeMonthsAgo) {
      await ref.ref.update({
        status: 'eligible',
        eligibleAt: admin.firestore.FieldValue.serverTimestamp(),
      });

      await sendNotification(data.referrerId,
        '🎉 Referral Reward Eligible!',
        `Your referral has now completed 3 months of active membership. Your ₦1,000 reward is ready to be claimed. Contact the UFT office or wait for the next reward disbursement cycle.`,
        'success'
      );
      count++;
    }
  }

  console.log(`Referral eligibility check: ${count} referrals marked eligible`);
});

// ════════════════════════════════════════════════════════════════════
// SCHEDULED: Monthly Savings Reminder
// Runs 1st of every month at 8am
// ════════════════════════════════════════════════════════════════════
exports.monthlySavingsReminder = onSchedule('0 8 1 * *', async () => {
  const membersSnap = await db.collection('users')
    .where('status', '==', 'active')
    .get();

  const now = new Date();
  const monthName = now.toLocaleString('default', { month: 'long' });
  const year = now.getFullYear();

  for (const memberDoc of membersSnap.docs) {
    const member = memberDoc.data();

    // Check if already contributed this month
    const savingsSnap = await db.collection('savings')
      .where('memberId', '==', memberDoc.id)
      .where('month', '==', `${monthName} ${year}`)
      .get();

    if (savingsSnap.empty) {
      await sendNotification(memberDoc.id,
        `📅 ${monthName} Savings Due`,
        `Your monthly savings contribution is due for ${monthName} ${year}. Log in to your portal to make a payment via Flutterwave or bank transfer. Consistent saving builds your loan eligibility.`,
        'warning'
      );
    }
  }

  console.log(`Monthly savings reminders sent to ${membersSnap.size} active members`);
});

// ════════════════════════════════════════════════════════════════════
// SCHEDULED: Loan Repayment Reminder (3 days before due date)
// Runs daily at 9am
// ════════════════════════════════════════════════════════════════════
exports.loanRepaymentReminder = onSchedule('every day 09:00', async () => {
  const now = new Date();
  const threeDaysFromNow = new Date(now.getTime() + (3 * 24 * 60 * 60 * 1000));

  const loansSnap = await db.collection('loans')
    .where('status', '==', 'active')
    .get();

  let reminded = 0;
  for (const loanDoc of loansSnap.docs) {
    const loan = loanDoc.data();
    if (!loan.dueDate) continue;

    const dueDate = loan.dueDate?.toDate ? loan.dueDate.toDate() : new Date(loan.dueDate);

    // Remind if due date is within 3 days
    if (dueDate <= threeDaysFromNow && dueDate >= now) {
      await sendNotification(loan.memberId,
        '⚠️ Loan Repayment Due Soon',
        `Your next loan installment of ₦${loan.monthlyInstallment?.toLocaleString()} is due on ${dueDate.toDateString()}. Log in to make your payment and avoid any penalties.`,
        'warning'
      );
      reminded++;
    }

    // Flag overdue loans
    if (dueDate < now) {
      await loanDoc.ref.update({ isOverdue: true, updatedAt: admin.firestore.FieldValue.serverTimestamp() });
    }
  }

  console.log(`Loan repayment reminders sent: ${reminded}`);
});

// ════════════════════════════════════════════════════════════════════
// SCHEDULED: Share Capital Deadline Warning
// Runs weekly — warns members approaching 6-month deadline
// ════════════════════════════════════════════════════════════════════
exports.shareCapitalDeadlineCheck = onSchedule('every monday 08:00', async () => {
  const membersSnap = await db.collection('users')
    .where('status', '==', 'active')
    .where('registrationFeePaid', '==', true)
    .get();

  const now = new Date();
  let warned = 0;

  for (const memberDoc of membersSnap.docs) {
    const member = memberDoc.data();
    if ((member.totalShares || 0) >= 50) continue; // Already met minimum

    const approvedAt = member.approvedAt?.toDate ? member.approvedAt.toDate() : null;
    if (!approvedAt) continue;

    const sixMonthDeadline = new Date(approvedAt.getTime() + (180 * 24 * 60 * 60 * 1000));
    const daysLeft = Math.ceil((sixMonthDeadline - now) / (1000 * 60 * 60 * 24));

    if (daysLeft <= 30 && daysLeft > 0) {
      const sharesNeeded = 50 - (member.totalShares || 0);
      await sendNotification(memberDoc.id,
        `⏰ Share Capital Deadline: ${daysLeft} days left`,
        `You still need ${sharesNeeded} more shares (₦${(sharesNeeded * 1000).toLocaleString()}) to meet the 50-share minimum. Deadline: ${sixMonthDeadline.toDateString()}. Purchase shares now in your portal.`,
        daysLeft <= 7 ? 'urgent' : 'warning'
      );
      warned++;
    }
  }

  console.log(`Share capital deadline warnings sent: ${warned}`);
});

// ════════════════════════════════════════════════════════════════════
// HTTP: Admin — Create First Super Admin
// One-time setup endpoint (disable after use)
// ════════════════════════════════════════════════════════════════════
exports.setupSuperAdmin = onRequest({ cors: true }, async (req, res) => {
  const { uid, secretKey } = req.body;
  const SETUP_KEY = process.env.SETUP_SECRET_KEY || 'uft-setup-2025';

  if (secretKey !== SETUP_KEY) return res.status(403).json({ error: 'Invalid setup key' });
  if (!uid) return res.status(400).json({ error: 'uid required' });

  try {
    await db.collection('users').doc(uid).update({
      role: 'super_admin',
      status: 'active',
      registrationFeePaid: true,
      orientationComplete: true,
    });

    // Initialize Takaful Fund balance document
    await db.collection('takafulFund').doc('balance').set({
      totalBalance: 0,
      lastUpdated: admin.firestore.FieldValue.serverTimestamp(),
    }, { merge: true });

    return res.status(200).json({ success: true, message: `User ${uid} is now super_admin` });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});
