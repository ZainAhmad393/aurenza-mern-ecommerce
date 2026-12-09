const express = require('express');
const asyncHandler = require('express-async-handler');
const { newsletterLimiter } = require('../middleware/rateLimit');
const { subscribeNewsletterSafe, createNotificationSafe } = require('../utils/offlineOpsStore');
const { sendEmail } = require('../utils/sendEmail');
const { buildNewsletterWelcomeEmail } = require('../utils/emailTemplates');
const { getStoreConfig } = require('../utils/storeConfig');

const router = express.Router();

router.post(
  '/subscribe',
  newsletterLimiter,
  asyncHandler(async (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const name = String(req.body?.name || '').trim().slice(0, 120);
    const source = ['footer', 'checkout', 'admin'].includes(req.body?.source) ? req.body.source : 'footer';

    if (!/^\S+@\S+\.\S+$/.test(email)) {
      return res.status(400).json({ success: false, message: 'Please enter a valid email address.' });
    }

    const subscriber = await subscribeNewsletterSafe({ email, name, source });
    const storeConfig = await getStoreConfig({ includePrivate: false });

    Promise.resolve(
      sendEmail({
        to: email,
        subject: 'Welcome to the AURENZA Aura Circle',
        type: 'newsletter_welcome',
        html: buildNewsletterWelcomeEmail({ storeConfig }),
      })
    ).catch(() => {});

    await createNotificationSafe({
      audience: 'admin',
      title: 'New Aura Circle Member',
      message: `${email} joined the newsletter dispatch list.`,
      type: 'promotion',
      link: '/admin/customers',
    });

    res.status(201).json({
      success: true,
      message: 'Welcome to the Aura Circle! Check your inbox for atelier updates.',
      subscriber,
    });
  })
);

module.exports = router;
