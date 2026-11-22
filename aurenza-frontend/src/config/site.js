// One place for store-wide settings. Edit here instead of hunting through components.

// WhatsApp number with country code, no "+" or spaces. (Was hard-coded in WhatsAppButton.jsx)
export const WHATSAPP_NUMBER = '+923413651855';

// Payment methods that exist in Checkout.jsx. Shown in the footer and promo bar.
export const PAYMENT_METHODS = ['Cash on Delivery', 'EasyPaisa', 'JazzCash'];

// Add your real profile links. Icons only appear in the footer when href is not empty.
export const SOCIALS = [
  { key: 'instagram', label: 'Instagram', href: '' },
  { key: 'facebook', label: 'Facebook', href: '' },
  { key: 'tiktok', label: 'TikTok', href: '' },
];

// Optional photos for the occasion tiles on the home page (Eid, Mehndi...).
// Paste an image URL (or /images/eid.jpg from /public). Empty = elegant tonal tile.
export const OCCASION_IMAGES = {
  eid: '',
  mehndi: '',
  nikkah: '',
  wedding: '',
};
