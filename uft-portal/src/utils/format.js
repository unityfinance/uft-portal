
export const formatCurrency = (amount) => {
  if (amount === null || amount === undefined) return '₦0.00';
  return '₦' + Number(amount).toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

export const formatDate = (ts) => {
  if (!ts) return '—';
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' });
};

export const formatDateShort = (ts) => {
  if (!ts) return '—';
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleDateString('en-NG', { day: 'numeric', month: 'short' });
};

export const formatDateTime = (ts) => {
  if (!ts) return '—';
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleString('en-NG', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

export const getInitials = (name) => {
  if (!name) return 'M';
  return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
};

export const getStatusBadge = (status) => {
  const map = {
    active: 'badge-green', approved: 'badge-green', confirmed: 'badge-green', paid: 'badge-green', settled: 'badge-green', completed: 'badge-green',
    pending: 'badge-gold', under_review: 'badge-gold', forming: 'badge-gold', eligible: 'badge-gold',
    rejected: 'badge-red', defaulted: 'badge-red', expelled: 'badge-red', failed: 'badge-red',
    suspended: 'badge-gray', inactive: 'badge-gray',
  };
  return map[status] || 'badge-gray';
};

export const generateReceiptNumber = () => {
  const year = new Date().getFullYear();
  const seq = String(Date.now()).slice(-6);
  return `UFT-RCP-${year}-${seq}`;
};
