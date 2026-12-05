export const CURRENCIES = {
  PKR: { code: 'PKR', symbol: 'Rs. ', label: 'PKR · Rs.', rate: 1, decimals: 0 },
};

export const CURRENCY_CODES = ['PKR'];

export function normalizeCurrencyCode() {
  return 'PKR';
}

export function convertFromPkr(amountPkr) {
  const num = Number(amountPkr || 0);
  if (!Number.isFinite(num)) return 0;
  return num;
}

export function formatCurrency(amountPkr) {
  const converted = convertFromPkr(amountPkr);
  return `${CURRENCIES.PKR.symbol}${Math.round(converted).toLocaleString('en-PK')}`;
}
