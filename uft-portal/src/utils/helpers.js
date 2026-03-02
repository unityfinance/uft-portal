import { format, formatDistanceToNow, isAfter, addMonths } from 'date-fns';

// ── Currency ───────────────────────────────────────────────────────────────
export const formatNGN = (amount) =>
  new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', minimumFractionDigits: 0 }).format(amount || 0);

export const parseNGN = (str) => parseFloat(String(str).replace(/[₦,]/g, '')) || 0;

// ── Dates ──────────────────────────────────────────────────────────────────
export const formatDate = (ts) => {
  if (!ts) return '—';
  const d = ts?.toDate ? ts.toDate() : new Date(ts);
  return format(d, 'dd MMM yyyy');
};

export const formatDateTime = (ts) => {
  if (!ts) return '—';
  const d = ts?.toDate ? ts.toDate() : new Date(ts);
  return format(d, 'dd MMM yyyy, HH:mm');
};

export const timeAgo = (ts) => {
  if (!ts) return '—';
  const d = ts?.toDate ? ts.toDate() : new Date(ts);
  return formatDistanceToNow(d, { addSuffix: true });
};

// ── Status helpers ─────────────────────────────────────────────────────────
export const statusBadge = (status) => {
  const map = {
    active:    'badge-green',
    confirmed: 'badge-green',
    approved:  'badge-green',
    settled:   'badge-green',
    pending:   'badge-gold',
    forming:   'badge-gold',
    submitted: 'badge-gold',
    suspended: 'badge-orange',
    rejected:  'badge-red',
    defaulted: 'badge-red',
    expelled:  'badge-red',
    paused:    'badge-orange',
    completed: 'badge-blue',
    paid:      'badge-blue',
    eligible:  'badge-green',
  };
  return map[status] || 'badge-gray';
};

export const statusLabel = (status) => {
  const map = {
    pending:   'Pending Review',
    active:    'Active',
    suspended: 'Suspended',
    expelled:  'Expelled',
    approved:  'Approved',
    rejected:  'Rejected',
    confirmed: 'Confirmed',
    settled:   'Settled',
    defaulted: 'Defaulted',
    forming:   'Forming',
    paused:    'Paused',
    completed: 'Completed',
    submitted: 'Submitted',
    paid:      'Paid',
    eligible:  'Eligible',
  };
  return map[status] || status;
};

// ── Member helpers ─────────────────────────────────────────────────────────
export const getInitials = (firstName, lastName) =>
  `${(firstName||'?')[0]}${(lastName||'?')[0]}`.toUpperCase();

export const getFullName = (profile) =>
  profile ? `${profile.firstName || ''} ${profile.lastName || ''}`.trim() : '—';

// ── Finance helpers ────────────────────────────────────────────────────────
export const calcShareProgress = (totalShares) => ({
  total:      totalShares,
  minimum:    50,
  maximum:    1000,
  percent:    Math.min(100, Math.round((totalShares / 50) * 100)),
  remaining:  Math.max(0, 50 - totalShares),
  value:      totalShares * 1000,
  minValue:   50000,
  complete:   totalShares >= 50,
});

export const calcLoanEligibility = (savingsBalance) => savingsBalance * 3;

export const getShareDeadline = (createdAt) => {
  if (!createdAt) return null;
  const d = createdAt?.toDate ? createdAt.toDate() : new Date(createdAt);
  return addMonths(d, 6);
};

export const isShareDeadlinePassed = (createdAt) => {
  const deadline = getShareDeadline(createdAt);
  if (!deadline) return false;
  return isAfter(new Date(), deadline);
};

// ── Nigerian States ────────────────────────────────────────────────────────
export const NIGERIAN_STATES = [
  'Abuja (FCT)','Abia','Adamawa','Akwa Ibom','Anambra','Bauchi','Bayelsa',
  'Benue','Borno','Cross River','Delta','Ebonyi','Edo','Ekiti','Enugu',
  'Gombe','Imo','Jigawa','Kaduna','Kano','Katsina','Kebbi','Kogi','Kwara',
  'Lagos','Nasarawa','Niger','Ogun','Ondo','Osun','Oyo','Plateau','Rivers',
  'Sokoto','Taraba','Yobe','Zamfara'
];

// ── Payment type labels ────────────────────────────────────────────────────
export const PAYMENT_TYPE_LABELS = {
  registration: 'Registration Fee',
  savings:      'Monthly Savings',
  shares:       'Share Capital',
  loan_repay:   'Loan Repayment',
  group:        'Group Contribution',
  welfare:      'Welfare Claim',
  referral:     'Referral Reward',
};

// ── Loan type labels ───────────────────────────────────────────────────────
export const LOAN_TYPES = [
  { value: 'standard',         label: 'Standard Member Loan (up to 3× savings)' },
  { value: 'emergency',        label: 'Emergency Micro-Loan (up to ₦50,000, zero charge)' },
  { value: 'business_starter', label: 'Business Starter Loan (Mudarabah profit-share)' },
];

// ── Validate file upload ───────────────────────────────────────────────────
export const validateFile = (file, maxSizeMB = 5, types = ['image/jpeg','image/png','image/webp','application/pdf']) => {
  if (!file) return 'No file selected';
  if (!types.includes(file.type)) return `Invalid file type. Accepted: ${types.join(', ')}`;
  if (file.size > maxSizeMB * 1024 * 1024) return `File too large. Max size: ${maxSizeMB}MB`;
  return null;
};

// ── Generate receipt number ────────────────────────────────────────────────
export const genReceiptNumber = () =>
  `${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2,6).toUpperCase()}`;
