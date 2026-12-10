const mongoose = require('mongoose');
const { v4: uuidv4 } = require('uuid');

const isDbReady = () => mongoose.connection && mongoose.connection.readyState === 1;

const CATEGORIES = [
  {
    _id: '65a000000000000000000001',
    name: 'Necklaces',
    slug: 'necklaces',
    description: 'Sculpted pendants, pearl haars, and architectural collars.',
    tryOnType: 'necklace',
    image: '/assets/jewellery_solstice_pendant_1796451477988.jpg',
    heroImage: '/assets/jewellery_solstice_pendant_1796451477988.jpg',
    showInHero: true,
    heroOrder: 0,
    isActive: true,
  },
  {
    _id: '65a000000000000000000002',
    name: 'Earrings',
    slug: 'earrings',
    description: 'Baroque pearl drops, molten gold hoops, and festive jhumkas.',
    tryOnType: 'earrings',
    image: '/assets/jewellery_pearl_earrings_1796451479609.jpg',
    heroImage: '/assets/jewellery_pearl_earrings_1796451479609.jpg',
    showInHero: true,
    heroOrder: 1,
    isActive: true,
  },
  {
    _id: '65a000000000000000000003',
    name: 'Bracelets',
    slug: 'bracelets',
    description: 'Fluted 22k gold cuffs and hand-cast stacking bangles.',
    tryOnType: 'bracelet',
    image: '/assets/jewellery_golden_bangles_1796451478836.jpg',
    heroImage: '/assets/jewellery_golden_bangles_1796451478836.jpg',
    showInHero: true,
    heroOrder: 2,
    isActive: true,
  },
  {
    _id: '65a000000000000000000004',
    name: 'Rings',
    slug: 'rings',
    description: 'Faceted emerald-cut solitaires and micro-pave heirloom bands.',
    tryOnType: 'ring',
    image: '/assets/jewellery_emerald_ring_1796451480433.jpg',
    heroImage: '/assets/jewellery_emerald_ring_1796451480433.jpg',
    showInHero: true,
    heroOrder: 3,
    isActive: true,
  },
  {
    _id: '65a000000000000000000005',
    name: 'Jewellery Sets',
    slug: 'jewellery-sets',
    description: 'Coordinated kundan polki chokers and ceremonial suites.',
    tryOnType: 'necklace',
    image: '/assets/jewellery_bridal_kundan_set_1796451479940.jpg',
    heroImage: '/assets/jewellery_bridal_kundan_set_1796451479940.jpg',
    showInHero: false,
    heroOrder: 4,
    isActive: true,
  },
];

const catById = new Map(CATEGORIES.map((c) => [c._id, { _id: c._id, name: c.name, slug: c.slug, tryOnType: c.tryOnType }]));

const PRODUCTS = [
  {
    _id: '65b000000000000000000001',
    name: 'Solstice Medallion Pendant',
    slug: 'solstice-pendant-necklace',
    sku: 'AUR-NCK-001',
    description: 'Hand-sculpted 18k champagne gold medallion featuring radiating sun-crest relief and beveled coin edge, suspended from a diamond-cut Venetian box chain. Engineered for warm everyday luminosity or layered evening drama.',
    category: catById.get('65a000000000000000000001'),
    material: '18k Champagne Gold Plated Brass',
    price: 8500,
    compareAtPrice: 10200,
    stock: 28,
    images: [
      '/assets/solstice-pendant-necklace.webp',
      '/assets/jewellery_solstice_pendant_1796451477988.jpg',
    ],
    tryOnImage: '/assets/tryon-overlay-solstice-pendant.jpg',
    tryOnType: 'necklace',
    tags: ['necklace', 'pendant', 'gold', 'medallion', 'minimal'],
    eventTags: ['general', 'eid'],
    variants: [
      { sku: 'AUR-NCK-001-16', name: '16" Collar Chain', price: 8500, stock: 14, isActive: true },
      { sku: 'AUR-NCK-001-18', name: '18" Atelier Chain', price: 8900, stock: 14, isActive: true },
    ],
    rating: 4.9,
    numReviews: 18,
    isFeatured: true,
    isActive: true,
    showInHero: true,
    heroOrder: 0,
    createdAt: '2026-02-01T10:00:00.000Z',
  },
  {
    _id: '65b000000000000000000002',
    name: 'Molten Baroque Pearl Drops',
    slug: 'pearl-drop-earrings',
    sku: 'AUR-EAR-002',
    description: 'Sculptural organically hammered 18k gold links cradling naturally iridescent baroque freshwater pearls. Lightweight architectural balance designed to catch soft candlelight from every angle.',
    category: catById.get('65a000000000000000000002'),
    material: '18k Gold Plated Alloy & Freshwater Pearl',
    price: 6400,
    compareAtPrice: 7800,
    stock: 34,
    images: [
      '/assets/pearl-drop-earrings.webp',
      '/assets/jewellery_pearl_earrings_1796451479609.jpg',
    ],
    tryOnImage: '/assets/tryon-overlay-pearl-drop-earrings.jpg',
    tryOnType: 'earrings',
    tags: ['earrings', 'pearl', 'gold', 'baroque', 'classic'],
    eventTags: ['general', 'nikkah', 'wedding'],
    variants: [],
    rating: 4.8,
    numReviews: 24,
    isFeatured: true,
    isActive: true,
    showInHero: true,
    heroOrder: 1,
    createdAt: '2026-02-03T10:00:00.000Z',
  },
  {
    _id: '65b000000000000000000003',
    name: 'Fluted Architectural Bangles',
    slug: 'golden-hour-bangles',
    sku: 'AUR-BRC-003',
    description: 'A curated trio of sculpted 22k gold-dipped cuffs uniting fine micro-fluting, faceted mirror reliefs, and brushed architectural ridges. Wear stacked for ceremonial presence or solo as a modern signature.',
    category: catById.get('65a000000000000000000003'),
    material: '22k Brushed Gold Plated Brass',
    price: 11200,
    compareAtPrice: 13500,
    stock: 20,
    images: [
      '/assets/golden-hour-bangles.webp',
      '/assets/jewellery_golden_bangles_1796451478836.jpg',
    ],
    tryOnImage: '/assets/tryon-overlay-golden-hour-bangles.jpg',
    tryOnType: 'bracelet',
    tags: ['bracelets', 'bangles', 'cuff', 'gold', 'statement'],
    eventTags: ['mehndi', 'wedding', 'eid'],
    variants: [
      { sku: 'AUR-BRC-003-SM', name: 'Small / Medium (2.4)', price: 11200, stock: 10, isActive: true },
      { sku: 'AUR-BRC-003-ML', name: 'Medium / Large (2.6)', price: 11200, stock: 10, isActive: true },
    ],
    rating: 4.9,
    numReviews: 14,
    isFeatured: true,
    isActive: true,
    showInHero: true,
    heroOrder: 2,
    createdAt: '2026-02-05T10:00:00.000Z',
  },
  {
    _id: '65b000000000000000000004',
    name: 'Nizam Kundan & Emerald Suite',
    slug: 'celebration-heritage-set',
    sku: 'AUR-SET-004',
    description: 'Heirloom-grade polki kundan choker handcrafted in 22k antique gold finish, punctuated by vivid emerald cabochon drops and hand-knotted freshwater pearls with matching chandbali earrings.',
    category: catById.get('65a000000000000000000005'),
    material: '22k Antique Gold Polish, Polki Kundan & Emeralds',
    price: 22500,
    compareAtPrice: 26800,
    stock: 12,
    images: [
      '/assets/celebration-jewellery-set.webp',
      '/assets/jewellery_bridal_kundan_set_1796451479940.jpg',
    ],
    tryOnImage: '/assets/tryon-overlay-celebration-set.jpg',
    tryOnType: 'necklace',
    tags: ['set', 'bridal', 'kundan', 'emerald', 'pearls'],
    eventTags: ['wedding', 'nikkah'],
    variants: [],
    rating: 5.0,
    numReviews: 31,
    isFeatured: true,
    isActive: true,
    showInHero: true,
    heroOrder: 3,
    createdAt: '2026-02-07T10:00:00.000Z',
  },
  {
    _id: '65b000000000000000000005',
    name: 'Emerald Atelier Solitaire Ring',
    slug: 'emerald-atelier-ring',
    sku: 'AUR-RNG-005',
    description: 'Step-cut emerald-hue crystal set within sculpted talon prongs atop an 18k champagne gold micro-pave band. Crisp architectural geometry tailored for milestone gifting and evening wear.',
    category: catById.get('65a000000000000000000004'),
    material: '18k Champagne Gold Plated Brass & AAA Zirconia',
    price: 7800,
    compareAtPrice: 9200,
    stock: 21,
    images: [
      '/assets/jewellery_emerald_ring_1796451480433.jpg',
    ],
    tryOnImage: '/assets/tryon-overlay-emerald-ring.jpg',
    tryOnType: 'ring',
    tags: ['ring', 'emerald', 'solitaire', 'gold'],
    eventTags: ['general', 'eid', 'nikkah'],
    variants: [
      { sku: 'AUR-RNG-005-6', name: 'Ring Size 6', price: 7800, stock: 7, isActive: true },
      { sku: 'AUR-RNG-005-7', name: 'Ring Size 7', price: 7800, stock: 8, isActive: true },
      { sku: 'AUR-RNG-005-8', name: 'Ring Size 8', price: 7800, stock: 6, isActive: true },
    ],
    rating: 4.9,
    numReviews: 19,
    isFeatured: true,
    isActive: true,
    showInHero: true,
    heroOrder: 4,
    createdAt: '2026-02-09T10:00:00.000Z',
  },
  {
    _id: '65b000000000000000000006',
    name: 'Gold Hoop & Pearl Drops',
    slug: 'gold-hoop-pearl-drops',
    sku: 'AUR-EAR-006',
    description: 'Plump sculptural huggie hoops finished in high-lustre 18k gold plating with removable baroque pearl charms — effortlessly convertible from minimalist day hoop to luminous evening drop.',
    category: catById.get('65a000000000000000000002'),
    material: '18k Gold Plated Alloy & Cultured Pearl',
    price: 5400,
    compareAtPrice: 6500,
    stock: 30,
    images: [
      '/assets/category-earrings-gold-pearl.webp',
      '/assets/jewellery_pearl_earrings_1796451479609.jpg',
    ],
    tryOnImage: '/assets/tryon-overlay-pearl-drop-earrings.jpg',
    tryOnType: 'earrings',
    tags: ['earrings', 'hoops', 'gold', 'pearl'],
    eventTags: ['eid', 'general'],
    variants: [],
    rating: 4.7,
    numReviews: 12,
    isFeatured: true,
    isActive: true,
    showInHero: true,
    heroOrder: 5,
    createdAt: '2026-02-11T10:00:00.000Z',
  },
  {
    _id: '65b000000000000000000007',
    name: 'Nikkah Pearl Layered Haar',
    slug: 'nikkah-pearl-haar',
    sku: 'AUR-NCK-007',
    description: 'Cascading multi-strand ivory seed-pearl collar anchored with antique gold filigree stations and luminous emerald accents for intimate ceremonies.',
    category: catById.get('65a000000000000000000001'),
    material: 'Freshwater Pearls & 24k Gold Dip',
    price: 19800,
    compareAtPrice: 23500,
    stock: 11,
    images: [
      '/assets/occasion-nikkah-jewellery.webp',
      '/assets/aurenza-hero-necklace-pearls.webp',
    ],
    tryOnImage: '/assets/tryon-overlay-celebration-set.jpg',
    tryOnType: 'necklace',
    tags: ['haar', 'nikkah', 'pearls', 'bridal'],
    eventTags: ['nikkah', 'wedding'],
    variants: [],
    rating: 4.9,
    numReviews: 9,
    isFeatured: true,
    isActive: true,
    showInHero: true,
    heroOrder: 6,
    createdAt: '2026-02-13T10:00:00.000Z',
  },
  {
    _id: '65b000000000000000000008',
    name: 'Editorial Baroque Collar',
    slug: 'editorial-pearl-suite',
    sku: 'AUR-SET-008',
    description: 'Avant-garde sculptural collar necklace crafted in satin-brushed champagne gold with organically contoured baroque pearl drops and matching ear cuffs.',
    category: catById.get('65a000000000000000000005'),
    material: '18k Champagne Gold & Baroque Pearls',
    price: 16500,
    compareAtPrice: 19500,
    stock: 14,
    images: [
      '/assets/aurenza-editorial-jewellery-styling.webp',
      '/assets/jewellery_solstice_pendant_1796451477988.jpg',
    ],
    tryOnImage: '/assets/tryon-overlay-solstice-pendant.jpg',
    tryOnType: 'necklace',
    tags: ['editorial', 'baroque', 'pearls', 'collar'],
    eventTags: ['general', 'eid'],
    variants: [],
    rating: 4.8,
    numReviews: 11,
    isFeatured: true,
    isActive: true,
    showInHero: true,
    heroOrder: 7,
    createdAt: '2026-02-15T10:00:00.000Z',
  },
  {
    _id: '65b000000000000000000009',
    name: 'Pendant Talisman Chain',
    slug: 'pendant-chain-necklace',
    sku: 'AUR-NCK-009',
    description: 'Delicate figaro chain highlighting a faceted geometric talisman with soft champagne gold sheen, designed for seamless daily layering.',
    category: catById.get('65a000000000000000000001'),
    material: '18k Gold Plated Brass',
    price: 7200,
    compareAtPrice: 8500,
    stock: 28,
    images: [
      '/assets/category-necklaces-pendant.webp',
      '/assets/jewellery_solstice_pendant_1796451477988.jpg',
    ],
    tryOnImage: '/assets/tryon-overlay-solstice-pendant.jpg',
    tryOnType: 'necklace',
    tags: ['necklaces', 'chain', 'gold'],
    eventTags: ['general'],
    variants: [],
    rating: 4.6,
    numReviews: 7,
    isFeatured: true,
    isActive: true,
    showInHero: false,
    heroOrder: 8,
    createdAt: '2026-02-17T10:00:00.000Z',
  },
  {
    _id: '65b000000000000000000010',
    name: 'Layered Ribbon Gold Bangles',
    slug: 'layered-gold-bangles',
    sku: 'AUR-BRC-010',
    description: 'Slim stackable oval bangles with micro-etched light-catching facets crafted for effortless movement.',
    category: catById.get('65a000000000000000000003'),
    material: '22k Gold Plated Brass',
    price: 8800,
    compareAtPrice: 10200,
    stock: 32,
    images: [
      '/assets/category-bracelets-gold-bangles.webp',
      '/assets/jewellery_golden_bangles_1796451478836.jpg',
    ],
    tryOnImage: '/assets/tryon-overlay-golden-hour-bangles.jpg',
    tryOnType: 'bracelet',
    tags: ['bracelets', 'bangles', 'stack'],
    eventTags: ['mehndi', 'wedding'],
    variants: [],
    rating: 4.7,
    numReviews: 10,
    isFeatured: false,
    isActive: true,
    showInHero: false,
    heroOrder: 9,
    createdAt: '2026-02-18T10:00:00.000Z',
  },
  {
    _id: '65b000000000000000000011',
    name: 'Eid Heritage Filigree Choker',
    slug: 'eid-heritage-choker',
    sku: 'AUR-NCK-011',
    description: 'Opulent carved filigree choker necklace adorned with cascading micro-pearl tassels and warm antique gold polish.',
    category: catById.get('65a000000000000000000001'),
    material: '22k Antique Gold Polish',
    price: 14500,
    compareAtPrice: 16800,
    stock: 15,
    images: [
      '/assets/occasion-eid-jewellery.webp',
      '/assets/jewellery_bridal_kundan_set_1796451479940.jpg',
    ],
    tryOnImage: '/assets/tryon-overlay-celebration-set.jpg',
    tryOnType: 'necklace',
    tags: ['choker', 'eid', 'heritage'],
    eventTags: ['eid'],
    variants: [],
    rating: 4.9,
    numReviews: 15,
    isFeatured: false,
    isActive: true,
    showInHero: false,
    heroOrder: 10,
    createdAt: '2026-02-20T10:00:00.000Z',
  },
  {
    _id: '65b000000000000000000012',
    name: 'Mehndi Floral Dome Jhumkas',
    slug: 'mehndi-floral-jhumkas',
    sku: 'AUR-EAR-012',
    description: 'Handcrafted dome jhumka earrings featuring floral petal canopies and acoustic pearl micro-bells for festive nights.',
    category: catById.get('65a000000000000000000002'),
    material: '22k Gold Plated Alloy',
    price: 6800,
    compareAtPrice: 7900,
    stock: 22,
    images: [
      '/assets/occasion-mehndi-jewellery.webp',
      '/assets/jewellery_pearl_earrings_1796451479609.jpg',
    ],
    tryOnImage: '/assets/tryon-overlay-pearl-drop-earrings.jpg',
    tryOnType: 'earrings',
    tags: ['earrings', 'jhumkas', 'mehndi'],
    eventTags: ['mehndi'],
    variants: [],
    rating: 4.8,
    numReviews: 13,
    isFeatured: false,
    isActive: true,
    showInHero: false,
    heroOrder: 11,
    createdAt: '2026-02-22T10:00:00.000Z',
  },
];

const prodById = new Map(PRODUCTS.map((p) => [p._id, p]));
const prodBySlug = new Map(PRODUCTS.map((p) => [p.slug, p]));

const COMBOS = [
  {
    _id: '65c000000000000000000001',
    name: 'The Atelier Gold Signature',
    slug: 'atelier-gold-signature',
    description: 'An architectural curation uniting our Solstice Medallion Pendant, Baroque Pearl Drops, and Fluted Gold Bangles.',
    image: '/assets/jewellery_solstice_pendant_1796451477988.jpg',
    products: [prodById.get('65b000000000000000000001'), prodById.get('65b000000000000000000002'), prodById.get('65b000000000000000000003')],
    comboPrice: 22800,
    originalPrice: 26100,
    eventTag: 'general',
    isActive: true,
  },
  {
    _id: '65c000000000000000000002',
    name: 'Nizam Royal Bridal Edit',
    slug: 'nizam-royal-bridal-edit',
    description: 'Ceremonial splendour pairing the Nizam Kundan Suite with the Emerald Atelier Ring and Fluted Gold Bangles.',
    image: '/assets/jewellery_bridal_kundan_set_1796451479940.jpg',
    products: [prodById.get('65b000000000000000000004'), prodById.get('65b000000000000000000005'), prodById.get('65b000000000000000000003')],
    comboPrice: 36500,
    originalPrice: 41500,
    eventTag: 'wedding',
    isActive: true,
  },
  {
    _id: '65c000000000000000000003',
    name: 'Eid Filigree Grandeur',
    slug: 'eid-filigree-grandeur',
    description: 'Luminous filigree choker paired with molten pearl drops and fluted cuffs crafted for golden-hour Eid gatherings.',
    image: '/assets/occasion-eid-jewellery.webp',
    products: [prodById.get('65b000000000000000000011'), prodById.get('65b000000000000000000002'), prodById.get('65b000000000000000000003')],
    comboPrice: 27900,
    originalPrice: 32100,
    eventTag: 'eid',
    isActive: true,
  },
  {
    _id: '65c000000000000000000004',
    name: 'Mehndi Jhumka Suite',
    slug: 'mehndi-jhumka-suite',
    description: 'Festive bell silhouettes, layered ribbon bangles, and the Solstice talisman chain for exuberant celebrations.',
    image: '/assets/occasion-mehndi-jewellery.webp',
    products: [prodById.get('65b000000000000000000012'), prodById.get('65b000000000000000000010'), prodById.get('65b000000000000000000001')],
    comboPrice: 20900,
    originalPrice: 24100,
    eventTag: 'mehndi',
    isActive: true,
  },
  {
    _id: '65c000000000000000000005',
    name: 'Nikkah Ivory Pearl Edit',
    slug: 'nikkah-ivory-pearl-edit',
    description: 'Delicate hand-strung pearl haar paired with baroque drops and the Emerald Solitaire Ring for timeless Nikkah elegance.',
    image: '/assets/occasion-nikkah-jewellery.webp',
    products: [prodById.get('65b000000000000000000007'), prodById.get('65b000000000000000000002'), prodById.get('65b000000000000000000005')],
    comboPrice: 29800,
    originalPrice: 34000,
    eventTag: 'nikkah',
    isActive: true,
  },
  {
    _id: '65c000000000000000000006',
    name: 'Minimalist Champagne Trio',
    slug: 'minimalist-champagne-trio',
    description: 'Clean architectural silhouettes created for gallery evenings, dinners, and refined minimalist wardrobes.',
    image: '/assets/jewellery_pearl_earrings_1796451479609.jpg',
    products: [prodById.get('65b000000000000000000008'), prodById.get('65b000000000000000000002'), prodById.get('65b000000000000000000006')],
    comboPrice: 24900,
    originalPrice: 28300,
    eventTag: 'general',
    isActive: true,
  },
];

const REVIEWS_BY_PRODUCT = {
  '65b000000000000000000001': [
    { _id: '65d000000000000000000001', rating: 5, title: 'Heirloom luster', body: 'The coin relief catches natural light so sharply. Worn daily for three weeks with zero tarnish.', user: { name: 'Zoya K.' }, createdAt: '2026-02-10T12:00:00.000Z' },
    { _id: '65d000000000000000000002', rating: 5, title: 'Perfect gift packaging', body: 'Arrived in Lahore within 24 hours in the signature ribbon box.', user: { name: 'Maham A.' }, createdAt: '2026-02-14T15:30:00.000Z' },
  ],
  '65b000000000000000000002': [
    { _id: '65d000000000000000000003', rating: 5, title: 'Organic perfection', body: 'Each baroque pearl has unique shape and a soft satin glow. Incredibly lightweight on the ear.', user: { name: 'Sana R.' }, createdAt: '2026-02-12T09:15:00.000Z' },
  ],
  '65b000000000000000000004': [
    { _id: '65d000000000000000000004', rating: 5, title: 'Looked real in photos', body: 'Styled for my sister’s Nikkah — the kundan stones and emerald drops look indistinguishable from fine atelier pieces.', user: { name: 'Hira M.' }, createdAt: '2026-02-16T18:00:00.000Z' },
  ],
};

const COUPONS = [
  { code: 'AURENZA10', type: 'percentage', value: 10, minOrderAmount: 0, maxDiscount: 5000 },
  { code: 'WELCOME500', type: 'fixed', value: 500, minOrderAmount: 4000 },
  { code: 'FESTIVE15', type: 'percentage', value: 15, minOrderAmount: 15000, maxDiscount: 7500 },
];

const offlineOrders = new Map([
  [
    'AUR-260301-DEMO',
    {
      _id: '65e000000000000000000001',
      orderNumber: 'AUR-260301-DEMO',
      isGuestOrder: true,
      guestInfo: { name: 'Ayesha Khan', email: 'demo@aurenza.pk', phone: '03001234567' },
      orderStatus: 'processing',
      confirmationChannel: 'admin_manual',
      confirmedAt: '2026-02-20T11:30:00.000Z',
      paymentStatus: 'pending',
      paymentMethod: 'cod',
      giftPackaging: 'cotton_pouch',
      courier: 'TCS Express',
      trackingNumber: 'TCS-PK-774019',
      items: [
        {
          product: '65b000000000000000000001',
          name: 'Solstice Medallion Pendant',
          image: '/assets/jewellery_solstice_pendant_1796451477988.jpg',
          quantity: 1,
          price: 8500,
        },
      ],
      shippingAddress: {
        fullName: 'Ayesha Khan',
        phone: '03001234567',
        street: '14-B Gulberg III',
        city: 'Lahore',
        province: 'Punjab',
      },
      itemsPrice: 8500,
      shippingPrice: 250,
      discountAmount: 0,
      totalPrice: 8750,
      createdAt: '2026-02-20T11:00:00.000Z',
    },
  ],
]);

const offlineRestockAlerts = [];

function getOfflineHeroPayload() {
  const heroProducts = PRODUCTS.filter((p) => p.showInHero).sort((a, b) => a.heroOrder - b.heroOrder);
  const items = heroProducts.map((p) => ({
    type: 'product',
    id: String(p._id),
    slug: p.slug,
    name: p.name,
    subtitle: p.category?.name || 'Jewellery',
    material: p.material,
    description: p.description,
    price: Number(p.price || 0),
    compareAt: p.compareAtPrice ? Number(p.compareAtPrice) : null,
    image: p.images[0],
    image1000: p.images[0],
    images: p.images,
    cutout: null,
    variants: p.variants || [],
    rating: p.rating,
    numReviews: p.numReviews,
    tryOnType: p.tryOnType,
    stock: p.stock,
    href: `/product/${p.slug}`,
    inStock: p.stock > 0,
  }));
  return { mode: 'products', autoplayMs: 5000, items };
}

function queryOfflineProducts(query = {}) {
  const { category, minPrice, maxPrice, search, eventTag, sort, featured, page = '1', limit = '24', inStock } = query;
  let list = PRODUCTS.filter((p) => p.isActive);

  if (category) {
    list = list.filter((p) => String(p.category?._id) === String(category) || p.category?.slug === String(category));
  }
  if (eventTag) {
    list = list.filter((p) => (p.eventTags || []).includes(String(eventTag)));
  }
  if (featured === 'true') {
    list = list.filter((p) => p.isFeatured);
  }
  if (inStock === 'true') {
    list = list.filter((p) => p.stock > 0);
  }
  if (minPrice !== undefined) list = list.filter((p) => p.price >= Number(minPrice));
  if (maxPrice !== undefined) list = list.filter((p) => p.price <= Number(maxPrice));
  if (search && String(search).trim()) {
    const q = String(search).trim().toLowerCase();
    list = list.filter((p) =>
      `${p.name} ${p.description} ${p.material} ${p.category?.name || ''} ${(p.tags || []).join(' ')}`.toLowerCase().includes(q)
    );
  }

  if (sort === 'price_asc') list = [...list].sort((a, b) => a.price - b.price);
  else if (sort === 'price_desc') list = [...list].sort((a, b) => b.price - a.price);
  else if (sort === 'popular') list = [...list].sort((a, b) => (b.numReviews || 0) - (a.numReviews || 0));

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const pageSize = Math.max(1, Math.min(100, parseInt(limit, 10) || 24));
  const total = list.length;
  const items = list.slice((pageNum - 1) * pageSize, pageNum * pageSize);

  return { items, total, page: pageNum, limit: pageSize, pages: Math.ceil(total / pageSize) };
}

function validateOfflineCoupon(code, items = []) {
  const normalized = String(code || '').trim().toUpperCase();
  const coupon = COUPONS.find((c) => c.code === normalized);
  if (!coupon) return { error: 'Coupon is invalid, expired, or unavailable.' };

  let subtotal = 0;
  for (const item of items) {
    const p = prodById.get(String(item.productId));
    if (!p) return { error: 'A product in your cart is unavailable.' };
    const variant = item.variantSku ? (p.variants || []).find((v) => v.sku === item.variantSku) : null;
    const price = variant?.price ?? p.price;
    subtotal += price * Number(item.quantity || 1);
  }

  if (subtotal < (coupon.minOrderAmount || 0)) {
    return { error: `Minimum order of Rs. ${coupon.minOrderAmount.toLocaleString()} required for ${coupon.code}.` };
  }

  let discount = coupon.type === 'percentage' ? (subtotal * coupon.value) / 100 : coupon.value;
  if (coupon.maxDiscount !== undefined) discount = Math.min(discount, coupon.maxDiscount);
  discount = Math.min(subtotal, Math.max(0, Math.round(discount * 100) / 100));

  return {
    code: coupon.code,
    subtotal,
    eligibleSubtotal: subtotal,
    discount,
    subtotalAfterDiscount: Math.max(0, Math.round((subtotal - discount) * 100) / 100),
  };
}

function createOfflineGuestOrder({
  items: requestedItems,
  shippingAddress,
  paymentMethod,
  guestName,
  guestEmail,
  guestPhone,
  couponCode,
  giftPackaging,
  giftNote,
  hideGiftPrice,
  freeShippingThreshold = 8000,
  standardShippingFee = 250,
  cedarBoxFee = 450,
}) {
  const resolved = [];
  for (const reqItem of requestedItems) {
    const p = prodById.get(String(reqItem.productId));
    if (!p) throw Object.assign(new Error('Selected piece is no longer available.'), { status: 404 });
    const qty = Math.max(1, Math.min(50, Number(reqItem.quantity) || 1));
    const variant = reqItem.variantSku ? (p.variants || []).find((v) => v.sku === reqItem.variantSku) : null;
    const unitPrice = variant?.price ?? p.price;
    resolved.push({
      product: p._id,
      variantSku: reqItem.variantSku,
      name: p.name,
      image: p.images[0],
      quantity: qty,
      price: unitPrice,
    });
  }

  const itemsPrice = resolved.reduce((sum, i) => sum + i.price * i.quantity, 0);
  let discountAmount = 0;
  let validCode;
  if (couponCode) {
    const c = validateOfflineCoupon(
      couponCode,
      resolved.map((r) => ({ productId: r.product, variantSku: r.variantSku, quantity: r.quantity }))
    );
    if (!c.error) {
      discountAmount = c.discount;
      validCode = c.code;
    }
  }

  const packaging = giftPackaging === 'cedar_box' ? 'cedar_box' : 'cotton_pouch';
  const packagingFee = packaging === 'cedar_box' ? Number(cedarBoxFee || 450) : 0;
  const threshold = Number(freeShippingThreshold ?? 8000);
  const fee = Number(standardShippingFee ?? 250);
  const shippingPrice = itemsPrice - discountAmount >= threshold ? 0 : fee;
  const orderNumber = `AUR-${Date.now().toString().slice(-6)}-${uuidv4().slice(0, 4).toUpperCase()}`;
  const order = {
    _id: `65e${uuidv4().replace(/-/g, '').slice(0, 21)}`,
    orderNumber,
    isGuestOrder: true,
    guestInfo: {
      name: String(guestName).trim().slice(0, 120),
      email: String(guestEmail).trim().toLowerCase(),
      phone: String(guestPhone).trim().slice(0, 40),
    },
    orderStatus: 'pending',
    confirmationChannel: 'none',
    paymentStatus: 'pending',
    paymentMethod,
    giftPackaging: packaging,
    giftNote: typeof giftNote === 'string' ? giftNote.trim().slice(0, 300) : '',
    hideGiftPrice: Boolean(hideGiftPrice),
    couponCode: validCode,
    discountAmount,
    items: resolved,
    shippingAddress,
    itemsPrice,
    shippingPrice,
    totalPrice: Math.max(0, itemsPrice - discountAmount + shippingPrice + packagingFee),
    createdAt: new Date().toISOString(),
  };

  offlineOrders.set(orderNumber, order);
  return order;
}

function normalizePhoneTail(raw = '') {
  const digits = String(raw || '').replace(/\D+/g, '');
  return digits.length > 9 ? digits.slice(-10) : digits;
}

function findOfflineTrackOrder(orderNumber, contact) {
  const order = offlineOrders.get(String(orderNumber || '').trim().toUpperCase());
  if (!order) return null;
  const q = String(contact || '').trim().toLowerCase();
  if (!q) return null;
  const emailMatch = String(order.guestInfo?.email || '').toLowerCase() === q;
  const qPhone = normalizePhoneTail(q);
  const phoneMatch =
    Boolean(qPhone && qPhone.length >= 7) &&
    (normalizePhoneTail(order.guestInfo?.phone) === qPhone ||
      normalizePhoneTail(order.shippingAddress?.phone) === qPhone);
  return emailMatch || phoneMatch ? order : null;
}

function queryOfflineOrders(query = {}) {
  const { q, orderStatus, paymentStatus, page = '1', limit = '25' } = query;
  let list = Array.from(offlineOrders.values()).sort(
    (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
  );
  if (orderStatus) list = list.filter((o) => o.orderStatus === orderStatus);
  if (paymentStatus) list = list.filter((o) => o.paymentStatus === paymentStatus);
  if (q && String(q).trim()) {
    const term = String(q).trim().toLowerCase();
    list = list.filter((o) =>
      `${o.orderNumber || ''} ${o.guestInfo?.name || ''} ${o.guestInfo?.email || ''}`
        .toLowerCase()
        .includes(term)
    );
  }
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const pageSize = Math.max(1, Math.min(100, parseInt(limit, 10) || 25));
  const total = list.length;
  const items = list.slice((pageNum - 1) * pageSize, pageNum * pageSize);
  return { items, total, page: pageNum, limit: pageSize, pages: Math.max(1, Math.ceil(total / pageSize)) };
}

function findOfflineOrderByIdOrNumber(idOrNum) {
  if (!idOrNum) return null;
  if (offlineOrders.has(idOrNum)) return offlineOrders.get(idOrNum);
  for (const order of offlineOrders.values()) {
    if (String(order._id) === String(idOrNum) || String(order.orderNumber) === String(idOrNum)) {
      return order;
    }
  }
  return null;
}

function getOfflineDashboardStats() {
  const orders = Array.from(offlineOrders.values()).sort(
    (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
  );
  const paidOrders = orders.filter(
    (o) => o.paymentStatus === 'paid' && !['cancelled', 'returned'].includes(o.orderStatus)
  );
  const totalRevenue = paidOrders.reduce((s, o) => s + Number(o.totalPrice || 0), 0);
  const pendingOrders = orders.filter((o) => o.orderStatus === 'pending').length;
  const processingOrders = orders.filter((o) => o.orderStatus === 'processing').length;
  const statusBreakdown = {};
  for (const o of orders) {
    statusBreakdown[o.orderStatus] = (statusBreakdown[o.orderStatus] || 0) + 1;
  }
  const lowStockProducts = PRODUCTS.filter((p) => p.isActive && p.stock > 0 && p.stock <= 5);
  const outOfStockProducts = PRODUCTS.filter((p) => p.isActive && p.stock <= 0).length;
  return {
    totalOrders: orders.length,
    totalCustomers: 0,
    totalProducts: PRODUCTS.filter((p) => p.isActive).length,
    totalRevenue,
    pendingOrders,
    processingOrders,
    lowStockProducts,
    outOfStockProducts,
    recentOrders: orders.slice(0, 8),
    bestSellers: [],
    statusBreakdown,
  };
}

module.exports = {
  isDbReady,
  CATEGORIES,
  PRODUCTS,
  COMBOS,
  REVIEWS_BY_PRODUCT,
  prodById,
  prodBySlug,
  offlineOrders,
  offlineRestockAlerts,
  getOfflineHeroPayload,
  queryOfflineProducts,
  validateOfflineCoupon,
  createOfflineGuestOrder,
  findOfflineTrackOrder,
  queryOfflineOrders,
  findOfflineOrderByIdOrNumber,
  getOfflineDashboardStats,
};
