
import { processConfirmedPayment, addNotification } from '../services/firestore';

const FLW_PUBLIC_KEY = 'YOUR_FLUTTERWAVE_PUBLIC_KEY'; // Replace with your key

export function initFlutterwavePayment({
  amount, email, name, phone, memberId,
  paymentType, onSuccess, onClose
}) {
  if (!window.FlutterwaveCheckout) {
    alert('Payment module not loaded. Please refresh the page.');
    return;
  }

  const txRef = `UFT-${paymentType.toUpperCase().replace(/_/g,'-')}-${memberId.slice(-6)}-${Date.now()}`;

  window.FlutterwaveCheckout({
    public_key: FLW_PUBLIC_KEY,
    tx_ref: txRef,
    amount,
    currency: 'NGN',
    payment_options: 'card,banktransfer,ussd',
    customer: { email, phone_number: phone, name },
    customizations: {
      title: 'Unity Finance Trust',
      description: `Payment: ${paymentType.replace(/_/g, ' ')}`,
    },
    callback: async (response) => {
      if (response.status === 'successful' || response.status === 'completed') {
        try {
          // Process payment directly in Firestore — no Cloud Function needed
          await processConfirmedPayment({
            memberId,
            paymentType,
            amount,
            paymentRef: txRef,
            paymentMethod: 'flutterwave',
            confirmedBy: 'flutterwave_callback',
          });
          if (onSuccess) onSuccess({ ...response, paymentRef: txRef });
        } catch (err) {
          console.error('Payment processing error:', err);
          // Payment succeeded but write failed — log it for manual reconciliation
          await addNotification({
            targetAudience: memberId,
            title: '⚠️ Payment Sync Issue',
            message: `Your payment of ₦${amount.toLocaleString()} via Flutterwave was received but needs manual confirmation. Ref: ${txRef}. Please contact UFT admin.`,
            type: 'warning',
          }).catch(() => {});
          if (onSuccess) onSuccess({ ...response, paymentRef: txRef, syncError: true });
        }
      }
    },
    onclose: () => { if (onClose) onClose(); },
  });
}

export const PAYMENT_TYPES = {
  REGISTRATION_FEE: { label: 'Registration Fee', amount: 5000 },
  SHARE_CAPITAL:    { label: 'Share Capital Purchase' },
  MONTHLY_SAVINGS:  { label: 'Monthly Savings' },
  LOAN_REPAYMENT:   { label: 'Loan Repayment' },
  GROUP_CONTRIBUTION: { label: 'Group Daily Contribution' },
};
