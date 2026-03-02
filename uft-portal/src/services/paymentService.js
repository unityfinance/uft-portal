import { addDocument, updateDocument } from './firestoreService'
import { serverTimestamp } from 'firebase/firestore'

// ── Flutterwave Inline ─────────────────────────────────────────────────────
export function initFlutterwave({ amount, email, name, phone, memberId, paymentType, ref, onSuccess, onClose }) {
  const publicKey = import.meta.env.VITE_FLUTTERWAVE_PUBLIC_KEY

  // If Flutterwave not configured, simulate for dev
  if (!publicKey || publicKey === 'your_flutterwave_public_key_here') {
    const simulateSuccess = window.confirm(
      `[DEV MODE] Simulating ₦${amount.toLocaleString()} Flutterwave payment for ${paymentType}.\n\nClick OK to simulate success.`
    )
    if (simulateSuccess) {
      onSuccess({ transaction_id: `sim_${Date.now()}`, tx_ref: ref, status: 'successful', amount })
    } else { onClose() }
    return
  }

  if (!window.FlutterwaveCheckout) {
    // Load SDK dynamically
    const script = document.createElement('script')
    script.src = 'https://checkout.flutterwave.com/v3.js'
    script.onload = () => launchPayment()
    document.head.appendChild(script)
  } else { launchPayment() }

  function launchPayment() {
    window.FlutterwaveCheckout({
      public_key: publicKey,
      tx_ref: ref,
      amount,
      currency: 'NGN',
      payment_options: 'card,banktransfer,ussd,mobilemoney',
      customer: { email, phone_number: phone, name },
      customizations: {
        title: 'Unity Finance Trust',
        description: paymentType,
        logo: 'https://res.cloudinary.com/demo/image/upload/sample.jpg',
      },
      meta: { memberId, paymentType },
      callback: onSuccess,
      onclose: onClose,
    })
  }
}

// ── Create pending payment record ─────────────────────────────────────────
export async function createPaymentRecord({ memberId, paymentType, amount, method, ref, proofUrl }) {
  return addDocument('payments', {
    memberId, paymentType, amount, method,
    ref: ref || `UFT-${Date.now()}`,
    proofUrl: proofUrl || null,
    status: method === 'flutterwave' ? 'pending_webhook' : 'pending',
    createdAt: serverTimestamp(),
  })
}

// ── Record confirmed Flutterwave payment (called from webhook / verify) ────
export async function confirmFlutterwavePayment(paymentId, transactionData) {
  await updateDocument('payments', paymentId, {
    status: 'confirmed',
    flutterwaveRef: transactionData.transaction_id,
    confirmedAt: serverTimestamp(),
    confirmedBy: 'flutterwave',
  })
}

// ── Generate payment reference ─────────────────────────────────────────────
export function generateRef(type) {
  const codes = { savings: 'SAV', shares: 'SHR', loan_repayment: 'LRP', registration: 'REG', group: 'GRP' }
  const code = codes[type] || 'PAY'
  return `UFT-${code}-${Date.now()}`
}
