const { escapeHtml, isSafeUrl } = require('./securityHelpers');

function formatPkr(amount) {
  const num = Math.round(Number(amount || 0));
  return `Rs. ${num.toLocaleString('en-PK')}`;
}

function wrapAtelierEmail({ eyebrow = 'AURENZA ATELIER · PK', title, bodyHtml, ctaLabel, ctaUrl, footerNote }) {
  const safeUrl = ctaUrl && isSafeUrl(ctaUrl, { allowRelative: true, blockPrivateHosts: false })
    ? escapeHtml(ctaUrl)
    : '';
  const ctaBlock = ctaLabel && safeUrl
    ? `<div style="margin:26px 0 10px;"><a href="${safeUrl}" style="display:inline-block;padding:13px 26px;background-color:#0F3D33;color:#FBF7F2;text-decoration:none;font-family:'Jost',Arial,sans-serif;font-size:12px;font-weight:600;letter-spacing:0.16em;text-transform:uppercase;border-radius:4px;">${escapeHtml(ctaLabel)}</a></div>`
    : '';

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:24px 12px;background-color:#F4E4DE;font-family:'Jost',Helvetica,Arial,sans-serif;color:#231B17;">
  <div style="max-width:600px;margin:0 auto;background-color:#FBF7F2;border:1px solid #E8D5B0;border-radius:10px;overflow:hidden;">
    <div style="background:linear-gradient(135deg,#092821 0%,#0F3D33 100%);padding:26px 28px;border-bottom:1px solid #C98B7B;">
      <div style="font-size:11px;letter-spacing:0.22em;text-transform:uppercase;color:#E8D5B0;margin-bottom:6px;">${escapeHtml(eyebrow)}</div>
      <div style="font-family:Georgia,'Times New Roman',serif;font-size:28px;letter-spacing:0.14em;color:#FBF7F2;">AURENZA &#10024;</div>
    </div>
    <div style="padding:28px;">
      <h1 style="margin:0 0 14px;font-family:Georgia,'Times New Roman',serif;font-size:26px;line-height:1.22;color:#0F3D33;font-weight:500;">${escapeHtml(title)}</h1>
      <div style="font-size:14.5px;line-height:1.68;color:#3E322C;">
        ${bodyHtml}
      </div>
      ${ctaBlock}
    </div>
    <div style="padding:18px 28px;background-color:#F4E4DE;border-top:1px solid #E8D5B0;font-size:12px;color:#5C4D44;line-height:1.5;">
      <div>${escapeHtml(footerNote || 'AURENZA Fine Jewellery Atelier · Lahore, Pakistan · Strict PKR Settlement')}</div>
    </div>
  </div>
</body>
</html>`;
}

function buildOrderConfirmationEmail({ order, customerName, storeConfig = {}, confirmUrl = '' }) {
  const safeName = escapeHtml(customerName || order.guestInfo?.name || order.shippingAddress?.fullName || 'Client');
  const orderNumber = escapeHtml(order.orderNumber);
  const clientBase = String(process.env.CLIENT_URL || 'http://localhost:3000').replace(/\/$/, '');
  const contactParam = encodeURIComponent(order.guestInfo?.email || order.guestInfo?.phone || '');
  const trackUrl = `${clientBase}/track-order?order=${encodeURIComponent(order.orderNumber)}${contactParam ? `&contact=${contactParam}` : ''}`;
  const validConfirmUrl =
    confirmUrl && isSafeUrl(confirmUrl, { allowRelative: true, blockPrivateHosts: false })
      ? confirmUrl
      : trackUrl;

  const itemRows = (order.items || [])
    .map(
      (item) =>
        `<tr>
          <td style="padding:10px 0;border-bottom:1px solid #E8D5B0;color:#231B17;">
            <strong>${escapeHtml(item.name)}</strong>${item.variantSku ? ` <span style="color:#6F5F56;font-size:12px;">(${escapeHtml(item.variantSku)})</span>` : ''}
            <div style="font-size:12px;color:#6F5F56;">Qty: ${Number(item.quantity || 1)}</div>
          </td>
          <td style="padding:10px 0;border-bottom:1px solid #E8D5B0;text-align:right;font-weight:600;color:#0F3D33;">
            ${formatPkr(Number(item.price || 0) * Number(item.quantity || 1))}
          </td>
        </tr>`
    )
    .join('');

  const paymentLabel =
    order.paymentMethod === 'bank_transfer'
      ? 'Bank Transfer (PKR)'
      : 'Cash on Delivery (PKR)';

  const whatsappRaw = String(storeConfig?.studioWhatsapp || '+923413651855').trim();
  const whatsappDigits = whatsappRaw.replace(/\D+/g, '');
  const whatsappLink = whatsappDigits
    ? `https://wa.me/${whatsappDigits}?text=${encodeURIComponent(`CONFIRM ORDER ${order.orderNumber} (${formatPkr(order.totalPrice)})`)}`
    : '';

  const bodyHtml = `
    <p>Dear ${safeName},</p>
    <p>Thank you for placing order <strong>${orderNumber}</strong> with AURENZA. Your order is currently <strong>Awaiting Confirmation</strong>.</p>
    <div style="margin:16px 0;padding:14px 16px;background-color:#F4E4DE;border-left:3px solid #C98B7B;border-radius:4px;">
      <strong style="color:#0F3D33;">Is your order confirmed?</strong>
      <div style="font-size:13px;margin-top:4px;color:#3E322C;">Press the confirmation button below so our Lahore workbench can prepare your pieces, or reply <strong>CONFIRM ${orderNumber}</strong> on WhatsApp.</div>
      ${whatsappLink && isSafeUrl(whatsappLink) ? `<div style="margin-top:8px;"><a href="${escapeHtml(whatsappLink)}" style="color:#0F3D33;font-weight:600;font-size:13px;text-decoration:underline;">Confirm via WhatsApp (${escapeHtml(whatsappRaw)}) &rarr;</a></div>` : ''}
    </div>
    <table style="width:100%;border-collapse:collapse;margin:18px 0;">
      <tbody>${itemRows}</tbody>
    </table>
    <div style="background-color:#F4E4DE;padding:14px 16px;border-radius:6px;border:1px solid #E8D5B0;font-size:13.5px;">
      <div><strong>Payment Method:</strong> ${escapeHtml(paymentLabel)}</div>
      <div><strong>Presentation:</strong> ${order.giftPackaging === 'cedar_box' ? 'Lahore Cedar Gift Box' : 'Cotton Pouch'}</div>
      <div><strong>Shipping:</strong> ${Number(order.shippingPrice || 0) === 0 ? 'Complimentary Insured Courier' : formatPkr(order.shippingPrice)}</div>
      ${Number(order.discountAmount || 0) > 0 ? `<div style="color:#0F3D33;"><strong>Discount (${escapeHtml(order.couponCode || '')}):</strong> -${formatPkr(order.discountAmount)}</div>` : ''}
      <div style="margin-top:8px;font-size:16px;font-weight:700;color:#0F3D33;">Total Payable: ${formatPkr(order.totalPrice)}</div>
    </div>
    <p style="margin-top:16px;font-size:12.5px;color:#6F5F56;">You can also inspect your live parcel ledger anytime at <a href="${escapeHtml(trackUrl)}" style="color:#0F3D33;">Track Order</a>.</p>
  `;

  return wrapAtelierEmail({
    eyebrow: 'ACTION REQUIRED · CONFIRM YOUR ORDER',
    title: `Please Confirm Order — ${order.orderNumber}`,
    bodyHtml,
    ctaLabel: 'Confirm My Order',
    ctaUrl: validConfirmUrl,
  });
}

function formatChannelNotice(channel) {
  switch (channel) {
    case 'email_button':
      return 'via Email Verification';
    case 'whatsapp':
      return 'via WhatsApp';
    case 'admin_manual':
      return 'by AURENZA Concierge';
    case 'customer_account':
      return 'via Client Account';
    default:
      return '';
  }
}

function buildOrderStatusEmail({ order, customerName }) {
  const safeName = escapeHtml(customerName || order.guestInfo?.name || 'Valued Client');
  const statusLabel = String(order.orderStatus || 'updated').toUpperCase();
  const channelNotice = order.orderStatus === 'confirmed' ? formatChannelNotice(order.confirmationChannel) : '';
  const clientBase = String(process.env.CLIENT_URL || 'http://localhost:3000').replace(/\/$/, '');
  const trackUrl = `${clientBase}/track-order?order=${encodeURIComponent(order.orderNumber)}`;

  const dispatchBlock =
    order.courier || order.trackingNumber
      ? `<div style="margin:14px 0;padding:14px 16px;background-color:#F4E4DE;border:1px solid #E8D5B0;border-radius:6px;">
           <div><strong>Courier:</strong> ${escapeHtml(order.courier || 'Designated Express')}</div>
           ${order.trackingNumber ? `<div><strong>Waybill / Tracking #:</strong> ${escapeHtml(order.trackingNumber)}</div>` : ''}
         </div>`
      : '';

  const bodyHtml = `
    <p>Dear ${safeName},</p>
    <p>Your AURENZA parcel <strong>${escapeHtml(order.orderNumber)}</strong> status has been updated to <strong style="color:#0F3D33;">${escapeHtml(statusLabel)}${channelNotice ? ` (${escapeHtml(channelNotice)})` : ''}</strong>.</p>
    ${dispatchBlock}
    <p>Total value: <strong>${formatPkr(order.totalPrice)}</strong></p>
  `;

  return wrapAtelierEmail({
    eyebrow: 'PARCEL DISPATCH UPDATE',
    title: `Order ${order.orderNumber} is ${statusLabel}`,
    bodyHtml,
    ctaLabel: 'View Live Tracking',
    ctaUrl: trackUrl,
  });
}

function buildPaymentVerifiedEmail({ order, customerName }) {
  const safeName = escapeHtml(customerName || order.guestInfo?.name || 'Valued Client');
  const bodyHtml = `
    <p>Dear ${safeName},</p>
    <p>We have verified your payment of <strong>${formatPkr(order.totalPrice)}</strong> for order <strong>${escapeHtml(order.orderNumber)}</strong>.</p>
    ${order.paymentReference ? `<p><strong>Reference ID:</strong> ${escapeHtml(order.paymentReference)}</p>` : ''}
    <p>Your pieces are now queued for final hand-inspection and presentation wrapping.</p>
  `;
  return wrapAtelierEmail({
    eyebrow: 'PAYMENT VERIFIED · PKR',
    title: `Payment Confirmed — ${order.orderNumber}`,
    bodyHtml,
  });
}

function buildRefundConfirmationEmail({ order, customerName, amount }) {
  const safeName = escapeHtml(customerName || order.guestInfo?.name || 'Valued Client');
  const bodyHtml = `
    <p>Dear ${safeName},</p>
    <p>A refund of <strong>${formatPkr(amount ?? order.totalPrice)}</strong> has been processed for order <strong>${escapeHtml(order.orderNumber)}</strong>.</p>
    <p>Please allow 3–5 working days for bank settlement to reflect in your PKR statement.</p>
  `;
  return wrapAtelierEmail({
    eyebrow: 'REFUND CONFIRMATION',
    title: `Refund Processed — ${order.orderNumber}`,
    bodyHtml,
  });
}

function buildOfferBroadcastEmail({
  subject,
  headline,
  message,
  couponCode,
  ctaUrl = '/collections',
  ctaLabel = 'Shop Curated Pieces',
  offerBadge = 'PRIVATE ATELIER OFFER',
}) {
  const safeMessage = escapeHtml(message).replace(/\n/g, '<br>');
  const couponBlock = couponCode
    ? `<div style="margin:20px 0;padding:16px;text-align:center;background-color:#F4E4DE;border:1px dashed #C98B7B;border-radius:6px;">
         <div style="font-size:11px;letter-spacing:0.18em;text-transform:uppercase;color:#6F5F56;margin-bottom:4px;">Present Code At Checkout</div>
         <div style="font-family:Georgia,serif;font-size:24px;letter-spacing:0.2em;color:#0F3D33;font-weight:700;">${escapeHtml(couponCode)}</div>
       </div>`
    : '';

  const clientBase = String(process.env.CLIENT_URL || 'http://localhost:3000').replace(/\/$/, '');
  const resolvedCtaUrl = ctaUrl.startsWith('/') ? `${clientBase}${ctaUrl}` : ctaUrl;

  const bodyHtml = `
    <p>${safeMessage}</p>
    ${couponBlock}
  `;

  return wrapAtelierEmail({
    eyebrow: offerBadge,
    title: headline || subject || 'Aurenza Exclusive Offer',
    bodyHtml,
    ctaLabel,
    ctaUrl: resolvedCtaUrl,
    footerNote: 'You are receiving this private dispatch as a member of the AURENZA Aura Circle.',
  });
}

function buildNewsletterWelcomeEmail({ storeConfig = {} }) {
  const clientBase = String(process.env.CLIENT_URL || 'http://localhost:3000').replace(/\/$/, '');
  const bodyHtml = `
    <p>Welcome to the <strong>Aura Circle</strong>.</p>
    <p>You will now receive early notice when small-batch 18k &amp; 22k gold-dipped brass, baroque pearl drops, and polki kundan suites leave our Lahore bench, along with private PKR studio offers.</p>
    ${storeConfig?.announcementText ? `<p style="padding:12px 14px;background-color:#F4E4DE;border-left:3px solid #C98B7B;margin:16px 0;"><strong>Current Atelier Note:</strong> ${escapeHtml(storeConfig.announcementText)}</p>` : ''}
  `;
  return wrapAtelierEmail({
    eyebrow: 'AURA CIRCLE · WELCOME',
    title: 'Welcome to the Aura Circle',
    bodyHtml,
    ctaLabel: 'Explore Collections',
    ctaUrl: `${clientBase}/collections`,
  });
}

function buildRestockAlertEmail({ productName, variantSku }) {
  const clientBase = String(process.env.CLIENT_URL || 'http://localhost:3000').replace(/\/$/, '');
  const bodyHtml = `
    <p>Good news from our Lahore bench!</p>
    <p><strong>${escapeHtml(productName || 'Your requested piece')}</strong>${variantSku ? ` (${escapeHtml(variantSku)})` : ''} is back in limited bench stock in PKR.</p>
  `;
  return wrapAtelierEmail({
    eyebrow: 'KILN BATCH RESTOCK',
    title: `${productName || 'Piece'} is back in stock`,
    bodyHtml,
    ctaLabel: 'View Piece Now',
    ctaUrl: `${clientBase}/collections`,
  });
}

function buildAdminAlertEmail({ title, message, orderNumber, totalPrice, customerName }) {
  const clientBase = String(process.env.CLIENT_URL || 'http://localhost:3000').replace(/\/$/, '');
  const bodyHtml = `
    <p>${escapeHtml(message)}</p>
    ${orderNumber ? `<p><strong>Order #:</strong> ${escapeHtml(orderNumber)}</p>` : ''}
    ${customerName ? `<p><strong>Customer:</strong> ${escapeHtml(customerName)}</p>` : ''}
    ${totalPrice !== undefined ? `<p><strong>Amount:</strong> ${formatPkr(totalPrice)}</p>` : ''}
  `;
  return wrapAtelierEmail({
    eyebrow: 'ADMIN ALERT · AURENZA',
    title,
    bodyHtml,
    ctaLabel: 'Open Admin Dashboard',
    ctaUrl: `${clientBase}/admin/orders`,
  });
}

module.exports = {
  formatPkr,
  wrapAtelierEmail,
  buildOrderConfirmationEmail,
  buildOrderStatusEmail,
  buildPaymentVerifiedEmail,
  buildRefundConfirmationEmail,
  buildOfferBroadcastEmail,
  buildNewsletterWelcomeEmail,
  buildRestockAlertEmail,
  buildAdminAlertEmail,
};
