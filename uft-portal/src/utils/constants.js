export const SHARE_PRICE = 1000
export const MIN_SHARES = 50
export const MAX_SHARES = 1000
export const REGISTRATION_FEE = 5000
export const REFERRAL_REWARD = 1000
export const REFERRAL_MONTHS = 3
export const SHARE_DEADLINE_MONTHS = 6

export const NIGERIAN_STATES = ['Abuja (FCT)','Abia','Adamawa','Akwa Ibom','Anambra','Bauchi','Bayelsa','Benue','Borno','Cross River','Delta','Ebonyi','Edo','Ekiti','Enugu','Gombe','Imo','Jigawa','Kaduna','Kano','Katsina','Kebbi','Kogi','Kwara','Lagos','Nasarawa','Niger','Ogun','Ondo','Osun','Oyo','Plateau','Rivers','Sokoto','Taraba','Yobe','Zamfara']

export const LOAN_TYPES = {
  standard: { label: 'Standard Loan', multiplier: 3, maxMonths: 12, feePercent: 0 },
  emergency: { label: 'Emergency Micro-Loan', maxAmount: 50000, maxMonths: 3, feePercent: 0 },
  business_starter: { label: 'Business Starter Loan', multiplier: 5, maxMonths: 12, feePercent: 0 },
}

export const PAYMENT_METHODS = {
  flutterwave: 'Flutterwave',
  manual: 'Bank Transfer',
}

export const UFT_BANK = {
  bankName: 'First Bank of Nigeria',
  accountName: 'Unity Finance Trust Cooperative',
  accountNumber: '0000000000', // Replace with actual
}
