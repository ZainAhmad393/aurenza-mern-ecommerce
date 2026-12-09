const STORAGE_KEY = 'aurenza_guest_orders';

export function getGuestOrderReceipts() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveGuestOrderReceipt(order, contact) {
  if (!order?.orderNumber) return [];
  try {
    const entry = {
      orderNumber: String(order.orderNumber).toUpperCase(),
      contact: String(contact || order.guestInfo?.email || order.guestInfo?.phone || '').trim(),
      totalPrice: Number(order.totalPrice || 0),
      orderStatus: order.orderStatus || 'confirmed',
      itemsCount: Array.isArray(order.items)
        ? order.items.reduce((sum, it) => sum + Number(it.quantity || 1), 0)
        : 1,
      createdAt: order.createdAt || new Date().toISOString(),
    };
    const prev = getGuestOrderReceipts().filter((r) => r.orderNumber !== entry.orderNumber);
    const next = [entry, ...prev].slice(0, 8);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    return next;
  } catch {
    return [];
  }
}
