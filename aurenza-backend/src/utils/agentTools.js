let Type = {
  TYPE_UNSPECIFIED: 'TYPE_UNSPECIFIED',
  STRING: 'STRING',
  NUMBER: 'NUMBER',
  INTEGER: 'INTEGER',
  BOOLEAN: 'BOOLEAN',
  ARRAY: 'ARRAY',
  OBJECT: 'OBJECT',
  NULL: 'NULL',
};
try {
  const sdk = require('@google/genai');
  if (sdk?.Type) Type = sdk.Type;
} catch {
  // Missing SDK is reported cleanly when Auri is invoked
}
const { v4: uuidv4 } = require('uuid');
const Product = require('../models/Product');
const Category = require('../models/Category');
const Combo = require('../models/Combo');
const Order = require('../models/Order');
const Review = require('../models/Review');
const User = require('../models/User');
const SupportTicket = require('../models/SupportTicket');
const {
  isDbReady,
  PRODUCTS,
  COMBOS,
  REVIEWS_BY_PRODUCT,
  queryOfflineProducts,
  findOfflineTrackOrder,
} = require('./offlineCatalog');
const { getStoreConfig, getPublicBankDetailsFromConfig } = require('./storeConfig');
const { createNotificationSafe, recordAuditSafe } = require('./offlineOpsStore');

const CHANNEL_LABELS = {
  email_button: 'Confirmed via Email Link',
  whatsapp: 'Confirmed via WhatsApp',
  admin_manual: 'Confirmed by Studio',
  customer_account: 'Confirmed in Account',
  none: 'Awaiting Confirmation',
};

const offlineSupportTickets = [];

function escapeRegex(str = '') {
  return String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizePhoneTail(raw = '') {
  const digits = String(raw || '').replace(/\D+/g, '');
  return digits.length > 9 ? digits.slice(-10) : digits;
}

function serializeProductCard(p) {
  if (!p) return null;
  return {
    id: String(p._id),
    name: p.name,
    slug: p.slug,
    sku: p.sku || '',
    category: p.category?.name || p.categoryName || 'Jewellery',
    material: p.material || '',
    price: Number(p.price || 0),
    compareAtPrice: p.compareAtPrice ? Number(p.compareAtPrice) : null,
    stock: Number(p.stock || 0),
    inStock: Number(p.stock || 0) > 0,
    tryOnType: p.tryOnType || '',
    tryOnImage: p.tryOnImage || '',
    image: Array.isArray(p.images) && p.images[0] ? p.images[0] : '',
    rating: Number(p.rating || 0),
    numReviews: Number(p.numReviews || 0),
    eventTags: Array.isArray(p.eventTags) ? p.eventTags : [],
    variants: Array.isArray(p.variants)
      ? p.variants
          .filter((v) => v.isActive !== false)
          .map((v) => ({
            sku: v.sku,
            name: v.name,
            price: Number(v.price ?? p.price ?? 0),
            stock: Number(v.stock ?? 0),
          }))
      : [],
    description: String(p.description || '').slice(0, 420),
    url: `/product/${p.slug}`,
  };
}

function serializeComboCard(c) {
  if (!c) return null;
  return {
    id: String(c._id),
    name: c.name,
    slug: c.slug,
    description: String(c.description || '').slice(0, 260),
    comboPrice: Number(c.comboPrice || 0),
    originalPrice: Number(c.originalPrice || 0),
    savings: Math.max(0, Number(c.originalPrice || 0) - Number(c.comboPrice || 0)),
    eventTag: c.eventTag || 'general',
    image: c.image || '',
    products: Array.isArray(c.products)
      ? c.products.map((p) => ({
          id: String(p._id || p),
          name: p.name || '',
          slug: p.slug || '',
        }))
      : [],
    url: `/combos${c.eventTag && c.eventTag !== 'general' ? `?event=${encodeURIComponent(c.eventTag)}` : ''}`,
  };
}

async function searchProductsTool(args = {}) {
  const query = typeof args.query === 'string' ? args.query.trim().slice(0, 120) : '';
  const category = typeof args.category === 'string' ? args.category.trim().toLowerCase().slice(0, 60) : '';
  const eventTag = typeof args.eventTag === 'string' ? args.eventTag.trim().toLowerCase().slice(0, 40) : '';
  const maxPriceRaw = Number(args.maxPrice);
  const maxPrice = Number.isFinite(maxPriceRaw) && maxPriceRaw > 0 && maxPriceRaw <= 500000 ? maxPriceRaw : undefined;
  const inStockOnly = args.inStockOnly !== false;
  const limit = Math.max(1, Math.min(8, parseInt(args.limit, 10) || 4));

  let items = [];
  if (!isDbReady()) {
    const res = queryOfflineProducts({
      search: query || undefined,
      eventTag: eventTag && eventTag !== 'all' ? eventTag : undefined,
      maxPrice,
      inStock: inStockOnly ? 'true' : undefined,
      sort: 'popular',
      limit: '30',
    });
    items = res.items;
    if (category) {
      items = items.filter((p) => {
        const catName = String(p.category?.name || '').toLowerCase();
        const type = String(p.tryOnType || '').toLowerCase();
        const tags = (p.tags || []).join(' ').toLowerCase();
        return catName.includes(category) || type.includes(category) || tags.includes(category);
      });
    }
    if (items.length === 0 && (query || category || eventTag)) {
      // Fallback broader match across offline catalog
      items = PRODUCTS.filter((p) => {
        if (!p.isActive) return false;
        if (maxPrice && p.price > maxPrice) return false;
        const hay = `${p.name} ${p.description} ${p.material} ${p.category?.name || ''} ${(p.tags || []).join(' ')} ${(p.eventTags || []).join(' ')}`.toLowerCase();
        return (
          (!query || query.split(/\s+/).some((w) => w.length > 2 && hay.includes(w.toLowerCase()))) &&
          (!category || hay.includes(category))
        );
      });
    }
    items = items.slice(0, limit);
  } else {
    const mongoFilter = { isActive: true };
    if (inStockOnly) mongoFilter.stock = { $gt: 0 };
    if (eventTag && eventTag !== 'all') mongoFilter.eventTags = eventTag;
    if (maxPrice !== undefined) mongoFilter.price = { $lte: maxPrice };

    if (category) {
      const safeCat = new RegExp(escapeRegex(category), 'i');
      const matchedCats = await Category.find({ name: safeCat }).select('_id').lean();
      if (matchedCats.length > 0) {
        mongoFilter.category = { $in: matchedCats.map((c) => c._id) };
      } else {
        mongoFilter.$or = [{ tryOnType: safeCat }, { tags: safeCat }];
      }
    }

    if (query) {
      const safeQuery = new RegExp(escapeRegex(query), 'i');
      const textOr = [{ name: safeQuery }, { description: safeQuery }, { material: safeQuery }, { tags: safeQuery }];
      mongoFilter.$and = [...(mongoFilter.$and || []), { $or: textOr }];
    }

    items = await Product.find(mongoFilter)
      .populate('category', 'name slug')
      .sort({ isFeatured: -1, numReviews: -1 })
      .limit(limit)
      .lean();
  }

  return {
    count: items.length,
    products: items.map(serializeProductCard),
  };
}

async function getProductDetailsTool(args = {}) {
  const identifier = String(args.identifier || '').trim().slice(0, 140);
  if (!identifier) {
    return { found: false, message: 'Provide a product name, slug, or SKU to inspect.' };
  }

  let product = null;
  let reviews = [];

  if (!isDbReady()) {
    const lower = identifier.toLowerCase();
    product =
      PRODUCTS.find(
        (p) =>
          p.isActive &&
          (String(p._id).toLowerCase() === lower ||
            String(p.slug).toLowerCase() === lower ||
            String(p.sku || '').toLowerCase() === lower ||
            String(p.name).toLowerCase() === lower)
      ) ||
      PRODUCTS.find(
        (p) =>
          p.isActive &&
          (p.name.toLowerCase().includes(lower) ||
            lower.split(/\s+/).filter((w) => w.length > 2).every((w) => p.name.toLowerCase().includes(w)))
      );

    if (product) {
      reviews = (REVIEWS_BY_PRODUCT[String(product._id)] || []).slice(0, 3).map((r) => ({
        rating: r.rating,
        title: r.title,
        body: r.body,
        author: r.user?.name || 'Verified Client',
      }));
    }
  } else {
    const safeRx = new RegExp(escapeRegex(identifier), 'i');
    product = await Product.findOne({
      isActive: true,
      $or: [{ slug: identifier.toLowerCase() }, { sku: identifier.toUpperCase() }, { name: safeRx }],
    })
      .populate('category', 'name slug')
      .lean();

    if (product) {
      const dbReviews = await Review.find({ product: product._id })
        .populate('user', 'name')
        .sort({ createdAt: -1 })
        .limit(3)
        .lean();
      reviews = dbReviews.map((r) => ({
        rating: r.rating,
        title: r.title,
        body: r.body,
        author: r.user?.name || 'Verified Client',
      }));
    }
  }

  if (!product) {
    return {
      found: false,
      message: `No active piece matched "${identifier}". Suggest searching by category or occasion instead.`,
    };
  }

  return {
    found: true,
    product: serializeProductCard(product),
    careNote:
      'Keep away from direct perfume sprays, lotions, and shower water; wipe softly with a dry microfibre cloth and store inside the AURENZA unbleached cotton pouch or cedar box.',
    reviews,
  };
}

async function getCombosAndOffersTool(args = {}) {
  const eventTag = typeof args.eventTag === 'string' ? args.eventTag.trim().toLowerCase().slice(0, 40) : '';
  const cfg = await getStoreConfig({ includePrivate: false });

  let combos = [];
  if (!isDbReady()) {
    combos = COMBOS.filter((c) => c.isActive && (!eventTag || eventTag === 'all' || c.eventTag === eventTag));
  } else {
    const filter = { isActive: true };
    if (eventTag && eventTag !== 'all') filter.eventTag = eventTag;
    combos = await Combo.find(filter)
      .populate('products', 'name slug price images')
      .sort({ createdAt: -1 })
      .limit(6)
      .lean();
  }

  return {
    combos: combos.slice(0, 4).map(serializeComboCard),
    offers: {
      activeOfferBanner: cfg.activeOfferBanner || '',
      activeOfferCode: cfg.activeOfferCode || '',
      coupons: [
        { code: 'AURENZA10', discount: '10% off (up to Rs. 5,000)', minOrder: 0 },
        { code: 'WELCOME500', discount: 'Rs. 500 off', minOrder: 4000 },
        { code: 'FESTIVE15', discount: '15% off (up to Rs. 7,500)', minOrder: 15000 },
      ],
      customGiftBox: 'Build a Custom Gift Box at /build-your-bundle by combining any 3+ pieces with complimentary satin ribbon presentation.',
      freeShippingThreshold: Number(cfg.freeShippingThreshold ?? 8000),
      standardShippingFee: Number(cfg.standardShippingFee ?? 250),
      cedarBoxFee: Number(cfg.cedarBoxFee ?? 450),
    },
  };
}

async function trackCustomerOrderTool(args = {}, { user = null } = {}) {
  const orderNumber = String(args.orderNumber || '').trim().toUpperCase().slice(0, 40);
  const contactRaw = String(args.contact || '').trim().slice(0, 140);

  if (!orderNumber) {
    return {
      found: false,
      requiresVerification: true,
      message: 'Ask the customer for their AURENZA order number (for example AUR-260301-DEMO) and email address or phone number.',
    };
  }

  if (!contactRaw && !user?._id) {
    return {
      found: false,
      requiresVerification: true,
      message: `To protect privacy, ask the customer for the email address or phone number used when placing ${orderNumber}.`,
    };
  }

  let order = null;
  if (!isDbReady()) {
    if (contactRaw) {
      order = findOfflineTrackOrder(orderNumber, contactRaw);
    } else if (user?.email) {
      order = findOfflineTrackOrder(orderNumber, user.email);
    }
  } else {
    const query = { orderNumber };
    if (contactRaw) {
      const contactLower = contactRaw.toLowerCase();
      const orConditions = [{ 'guestInfo.email': contactLower }];
      if (contactLower.includes('@')) {
        const acc = await User.findOne({ email: contactLower }).select('_id').lean();
        if (acc) orConditions.push({ user: acc._id });
      } else {
        const tail = normalizePhoneTail(contactRaw);
        if (tail.length >= 7) {
          const candidates = Array.from(new Set([contactRaw, tail, `0${tail}`, `+92${tail}`, `92${tail}`]));
          orConditions.push(
            { 'guestInfo.phone': { $in: candidates } },
            { 'shippingAddress.phone': { $in: candidates } }
          );
        }
      }
      if (user?._id) {
        orConditions.push({ user: user._id });
      }
      query.$or = orConditions;
    } else {
      query.user = user._id;
    }

    order = await Order.findOne(query)
      .select(
        'orderNumber orderStatus confirmationChannel confirmedAt paymentStatus paymentMethod items shippingAddress itemsPrice shippingPrice discountAmount totalPrice giftPackaging hideGiftPrice courier trackingNumber shippedAt createdAt deliveredAt returnRequested returnedAt refundedAt'
      )
      .lean();
  }

  if (!order) {
    return {
      found: false,
      message: `No verified order matched ${orderNumber} with that contact detail. Double-check the order number (format AUR-XXXXXX-XXXX) or the email/phone entered at checkout.`,
    };
  }

  const cfg = await getStoreConfig({ includePrivate: false });
  const waDigits = String(cfg.studioWhatsapp || '+923413651855').replace(/\D+/g, '') || '923413651855';
  const contactQuery = contactRaw ? `&contact=${encodeURIComponent(contactRaw)}` : '';

  return {
    found: true,
    order: {
      orderNumber: order.orderNumber,
      orderStatus: order.orderStatus,
      confirmationChannel: order.confirmationChannel || 'none',
      confirmationLabel: CHANNEL_LABELS[order.confirmationChannel || 'none'] || 'Pending',
      confirmedAt: order.confirmedAt || null,
      paymentStatus: order.paymentStatus,
      paymentMethod: order.paymentMethod,
      totalPrice: Number(order.totalPrice || 0),
      shippingPrice: Number(order.shippingPrice || 0),
      discountAmount: Number(order.discountAmount || 0),
      courier: order.courier || '',
      trackingNumber: order.trackingNumber || '',
      shippingCity: order.shippingAddress?.city || '',
      createdAt: order.createdAt,
      shippedAt: order.shippedAt || null,
      deliveredAt: order.deliveredAt || null,
      items: (order.items || []).map((i) => ({
        name: i.name,
        quantity: i.quantity,
        price: Number(i.price || 0),
        variantSku: i.variantSku || '',
      })),
      trackUrl: `/track-order?order=${encodeURIComponent(order.orderNumber)}${contactQuery}`,
      whatsappConfirmUrl:
        order.orderStatus === 'pending'
          ? `https://wa.me/${waDigits}?text=${encodeURIComponent(
              `Assalam-o-Alaikum AURENZA! Please CONFIRM my order ${order.orderNumber} (Rs. ${Number(
                order.totalPrice || 0
              ).toLocaleString()}).`
            )}`
          : '',
    },
  };
}

async function getStorePoliciesAndHelpTool(args = {}) {
  const topic = String(args.topic || 'all').trim().toLowerCase();
  const cfg = await getStoreConfig({ includePrivate: false });
  const banks = getPublicBankDetailsFromConfig(cfg);

  const sections = {
    confirmation: {
      title: 'Order Confirmation Workflow',
      details:
        'All newly placed orders start as Pending ("Awaiting Customer Confirmation"). Customers confirm by clicking the signed "Confirm My Order" button in their confirmation email, sending "CONFIRM <ORDER_NUMBER>" via AURENZA WhatsApp Concierge, or via manual studio verification on the Admin dashboard.',
    },
    shipping: {
      title: 'Pakistan Shipping & Dispatch',
      details: `Orders of Rs. ${Number(cfg.freeShippingThreshold ?? 8000).toLocaleString()} or above qualify for complimentary insured courier across Pakistan. Below that threshold, standard insured delivery is Rs. ${Number(cfg.standardShippingFee ?? 250).toLocaleString()}. Confirmed parcels dispatch within 24 business hours via TCS Express / Leopards / Trax (1–2 working days Lahore; 2–4 working days Karachi, Islamabad & nationwide). Optional Lahore Cedar Gift Box is Rs. ${Number(cfg.cedarBoxFee ?? 450).toLocaleString()}.`,
    },
    payments: {
      title: 'Payments & PKR Settlement',
      details: `All prices are strictly settled in PKR. Accepted methods: Cash on Delivery (COD), Meezan Bank / Bank Transfer (${banks.banks.map((b) => `${b.bank}: ${b.accountTitle}, Acct ${b.accountNumber}, IBAN ${b.iban}`).join('; ')}), EasyPaisa, and JazzCash. Bank transfers remain pending until receipt is verified by an administrator — never share PINs or banking passwords.`,
    },
    returns_and_care: {
      title: '7-Day Link & Sizing Care, Exchanges & Damages',
      details: `7-day complimentary link adjustment, sizing exchange, or transit-damage replacement. If an item arrives damaged or incorrect, share your order number and we will log an immediate replacement or courier pickup via ${cfg.supportEmail || 'atelier@aurenza.pk'} or WhatsApp ${cfg.studioWhatsapp}. Jewellery care: put pieces on after perfume/lotion, avoid shower/pool moisture, wipe dry, and store inside the cotton pouch.`,
    },
    sizing: {
      title: 'Ring, Bangle & Chain Sizing Guide',
      details:
        'Rings come in standard US sizes 6 (16.5mm), 7 (17.3mm), and 8 (18.1mm). Bangles & cuffs come in 2.4 (Small/Medium) and 2.6 (Medium/Large). Necklaces & chains feature 16" collar length and 18" atelier chain options.',
    },
    try_on: {
      title: 'Virtual Try-On Studio (/try-on) Help',
      details:
        'Switch between Portrait (Earrings & Necklaces), Hand & Wrist (Rings & Bangles), Upload Photo, or Live AR Camera. Ensure bright front lighting, keep one hand or face unobstructed, drag directly on the jewel to fine-tune position, and use Size Scale, Tilt Angle, Finger Selector (Ring/Index/Middle/Pinky), Ear Side, or Edge Trim sliders.',
    },
  };

  if (topic !== 'all' && sections[topic]) {
    return {
      topic,
      ...sections[topic],
      whatsapp: cfg.studioWhatsapp,
      supportEmail: cfg.supportEmail,
    };
  }

  return {
    topic: 'all',
    policies: sections,
    whatsapp: cfg.studioWhatsapp,
    supportEmail: cfg.supportEmail,
  };
}

async function createSupportTicketTool(args = {}, { user = null, ip = '' } = {}) {
  const categoryAllowed = ['order', 'product', 'payment', 'return', 'other'];
  const category = categoryAllowed.includes(String(args.category || '').toLowerCase())
    ? String(args.category).toLowerCase()
    : 'other';
  const subject = String(args.subject || '').trim().slice(0, 160);
  const description = String(args.description || '').trim().slice(0, 2000);
  const orderNumber = String(args.orderNumber || '').trim().toUpperCase().slice(0, 40);
  const contactEmail = String(args.contactEmail || user?.email || '').trim().toLowerCase().slice(0, 140);

  if (subject.length < 3 || description.length < 10) {
    return {
      created: false,
      message: 'Ask the customer for a brief summary (at least 10 characters) of the issue and their email or order number before creating a support ticket.',
    };
  }

  const refCode = `AUR-TKT-${uuidv4().slice(0, 6).toUpperCase()}`;
  const fullSubject = orderNumber ? `[${orderNumber}] ${subject}`.slice(0, 160) : subject;
  const bodyText = contactEmail
    ? `${description}\n\nCustomer contact: ${contactEmail}${orderNumber ? `\nOrder #: ${orderNumber}` : ''}`
    : `${description}${orderNumber ? `\nOrder #: ${orderNumber}` : ''}`;

  let ticketId = refCode;
  if (isDbReady() && user?._id) {
    try {
      const saved = await SupportTicket.create({
        user: user._id,
        subject: fullSubject,
        category,
        messages: [{ author: user._id, authorRole: 'customer', body: bodyText }],
      });
      ticketId = String(saved._id);
    } catch {
      // fall through to offline ticket record & admin alert
    }
  } else {
    offlineSupportTickets.unshift({
      _id: refCode,
      reference: refCode,
      user: user?._id || null,
      contactEmail,
      orderNumber,
      category,
      subject: fullSubject,
      description: bodyText,
      status: 'open',
      createdAt: new Date().toISOString(),
    });
    if (offlineSupportTickets.length > 200) offlineSupportTickets.length = 200;
  }

  await createNotificationSafe({
    audience: 'admin',
    title: `Support Request (${category.toUpperCase()}): ${fullSubject}`,
    message: `${contactEmail || 'Storefront guest'}${orderNumber ? ` · ${orderNumber}` : ''} — ${description.slice(0, 180)}`,
    type: 'support',
    link: '/admin/operations?tab=support',
  });

  await recordAuditSafe({
    actor: user?._id || null,
    actorRole: user?.role || 'customer',
    action: 'support.agent_ticket',
    resourceType: 'SupportTicket',
    resourceId: ticketId,
    summary: `AI concierge logged ${category} ticket (${refCode}): ${fullSubject}`,
    ip,
  });

  const cfg = await getStoreConfig({ includePrivate: false });
  const waDigits = String(cfg.studioWhatsapp || '+923413651855').replace(/\D+/g, '') || '923413651855';

  return {
    created: true,
    ticket: {
      reference: refCode,
      category,
      subject: fullSubject,
      orderNumber: orderNumber || null,
      contactEmail: contactEmail || null,
      status: 'open',
      whatsappEscalationUrl: `https://wa.me/${waDigits}?text=${encodeURIComponent(
        `Hi AURENZA Support (Ref ${refCode})${orderNumber ? ` for ${orderNumber}` : ''}: ${subject}`
      )}`,
    },
  };
}

const AGENT_TOOL_DECLARATIONS = [
  {
    name: 'search_products',
    description:
      'Search AURENZA jewellery catalog by keywords, category (necklaces, earrings, bracelets, rings, sets), occasion (eid, wedding, nikkah, mehndi, general), or maximum PKR budget. Use this before recommending any item.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: { type: Type.STRING, description: 'Search keyword such as pearl, emerald, kundan, pendant, jhumka, bangle.' },
        category: { type: Type.STRING, description: 'Category filter: necklaces, earrings, bracelets, rings, or sets.' },
        eventTag: { type: Type.STRING, description: 'Occasion tag: eid, wedding, nikkah, mehndi, or general.' },
        maxPrice: { type: Type.NUMBER, description: 'Maximum price in Pakistani Rupees (PKR).' },
        inStockOnly: { type: Type.BOOLEAN, description: 'Filter to in-stock pieces only (default true).' },
        limit: { type: Type.INTEGER, description: 'Number of results to return (1-8).' },
      },
    },
  },
  {
    name: 'get_product_details',
    description:
      'Retrieve full details for a specific AURENZA jewellery piece including price, material, stock, variants/sizes, virtual try-on eligibility, care notes, and client reviews.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        identifier: { type: Type.STRING, description: 'Product name, slug, SKU, or ID (e.g. Solstice Medallion Pendant).' },
      },
      required: ['identifier'],
    },
  },
  {
    name: 'get_combos_and_offers',
    description:
      'Fetch curated AURENZA bridal/occasion suites (combos with savings), active promotional banners, discount coupon codes, custom gift box details, and PKR shipping thresholds.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        eventTag: { type: Type.STRING, description: 'Optional occasion filter: eid, wedding, nikkah, mehndi, or general.' },
      },
    },
  },
  {
    name: 'track_customer_order',
    description:
      'Look up live AURENZA order status, confirmation state (pending vs confirmed channel), courier/waybill tracking number, items, and WhatsApp confirmation link. Requires orderNumber and matching customer email or phone unless customer is signed in and owns the order.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        orderNumber: { type: Type.STRING, description: 'Order number such as AUR-260301-DEMO.' },
        contact: { type: Type.STRING, description: 'Customer checkout email address or phone number.' },
      },
      required: ['orderNumber'],
    },
  },
  {
    name: 'get_store_policies_and_help',
    description:
      'Retrieve authoritative AURENZA store policies and troubleshooting help on order confirmation, Pakistan shipping, payment methods & bank details, 7-day returns/care, ring/bangle sizing, or Virtual Try-On Studio usage.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        topic: {
          type: Type.STRING,
          description: 'Help topic: confirmation, shipping, payments, returns_and_care, sizing, try_on, or all.',
        },
      },
    },
  },
  {
    name: 'create_support_ticket',
    description:
      'Log a customer support issue or escalation (damaged item, missing order, wrong size, email confirmation issue, payment verification, or technical problem) and generate a tracked support reference and WhatsApp escalation link.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        category: { type: Type.STRING, description: 'One of: order, product, payment, return, other.' },
        subject: { type: Type.STRING, description: 'Short summary of the customer issue.' },
        description: { type: Type.STRING, description: 'Detailed description of what happened.' },
        orderNumber: { type: Type.STRING, description: 'Related order number if applicable.' },
        contactEmail: { type: Type.STRING, description: 'Customer email address for follow-up.' },
      },
      required: ['category', 'subject', 'description'],
    },
  },
];

async function executeAgentTool(name, args = {}, ctx = {}) {
  const collector = ctx.collector || {};
  switch (name) {
    case 'search_products': {
      const res = await searchProductsTool(args);
      if (Array.isArray(res.products) && res.products.length > 0) {
        collector.products = collector.products || [];
        for (const p of res.products) {
          if (!collector.products.some((x) => x.id === p.id)) collector.products.push(p);
        }
      }
      return res;
    }
    case 'get_product_details': {
      const res = await getProductDetailsTool(args);
      if (res.found && res.product) {
        collector.products = collector.products || [];
        if (!collector.products.some((x) => x.id === res.product.id)) {
          collector.products.unshift(res.product);
        }
      }
      return res;
    }
    case 'get_combos_and_offers': {
      const res = await getCombosAndOffersTool(args);
      if (Array.isArray(res.combos) && res.combos.length > 0) {
        collector.combos = res.combos.slice(0, 3);
      }
      return res;
    }
    case 'track_customer_order': {
      const res = await trackCustomerOrderTool(args, ctx);
      if (res.found && res.order) {
        collector.order = res.order;
      }
      return res;
    }
    case 'get_store_policies_and_help': {
      return getStorePoliciesAndHelpTool(args);
    }
    case 'create_support_ticket': {
      const res = await createSupportTicketTool(args, ctx);
      if (res.created && res.ticket) {
        collector.supportTicket = res.ticket;
      }
      return res;
    }
    default:
      return { error: `Unknown tool: ${name}` };
  }
}

module.exports = {
  AGENT_TOOL_DECLARATIONS,
  executeAgentTool,
  searchProductsTool,
  getProductDetailsTool,
  getCombosAndOffersTool,
  trackCustomerOrderTool,
  getStorePoliciesAndHelpTool,
  createSupportTicketTool,
  offlineSupportTickets,
  escapeRegex,
};
