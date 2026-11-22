/**
 * Formats a numeric value into Pakistani Rupee (PKR) currency format.
 * Example: 1500 -> "Rs. 1,500"
 */
export const formatPKR = (amount) => {
  if (amount === null || amount === undefined || isNaN(amount)) {
    return 'Rs. 0';
  }
  const numericAmount = Number(amount);
  return `Rs. ${numericAmount.toLocaleString('en-PK')}`;
};

/**
 * Generates a clean URL slug preview from arbitrary text.
 * Example: "Gold Plated Earrings!" -> "gold-plated-earrings"
 */
export const slugPreview = (text) => {
  if (!text) return '';
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/[\s_]+/g, '-') // Replace spaces and underscores with hyphens
    .replace(/[^\w\-]+/g, '') // Remove all non-word characters except hyphens
    .replace(/\-\-+/g, '-'); // Replace multiple hyphens with single hyphen
};

export default {
  formatPKR,
  slugPreview,
};
