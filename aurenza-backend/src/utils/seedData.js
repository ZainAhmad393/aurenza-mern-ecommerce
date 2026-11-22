require('dotenv').config();
const mongoose = require('mongoose');
const { connectDB } = require('../config/db');
const User = require('../models/User');
const Category = require('../models/Category');
const Product = require('../models/Product');
const Combo = require('../models/Combo');
const StoreSettings = require('../models/StoreSettings');

const run = async () => {
  await connectDB();

  // 1. Admin
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (adminEmail && adminPassword) {
    if (adminPassword.length < 12) throw new Error('ADMIN_PASSWORD must be at least 12 characters long.');
    const existing = await User.findOne({ email: adminEmail });
    if (!existing) {
      await User.create({
        name: process.env.ADMIN_NAME || 'Aurenza Admin',
        email: adminEmail,
        password: adminPassword,
        role: 'admin',
      });
      console.log(`Admin account created for ${adminEmail}.`);
    } else {
      console.log(`Admin account ${adminEmail} already exists.`);
    }
  }

  // 2. Categories
  const categoryDefs = [
    { name: 'Rings', slug: 'rings', tryOnType: 'ring' },
    { name: 'Necklaces', slug: 'necklaces', tryOnType: 'necklace' },
    { name: 'Earrings', slug: 'earrings', tryOnType: 'earrings' },
    { name: 'Bracelets', slug: 'bracelets', tryOnType: 'bracelet' },
    { name: 'Jewellery Sets', slug: 'jewellery-sets', tryOnType: 'necklace' },
  ];

  const catMap = {};
  for (let index = 0; index < categoryDefs.length; index++) {
    const def = categoryDefs[index];
    let cat = await Category.findOne({ slug: def.slug });
    if (!cat) {
      cat = await Category.create(def);
    }
    if (index < 4) {
      cat.showInHero = true;
      cat.heroOrder = index;
      cat.heroImage = cat.heroImage || cat.image || '';
      await cat.save();
    }
    catMap[def.slug] = cat._id;
  }
  console.log('Categories ready.');

  // 3. Products (all featured or curated luxury jewellery)
  const productDefs = [
    {
      name: 'Solstice Pendant Necklace',
      slug: 'solstice-pendant-necklace',
      description: 'Sculpted in 18k gold-plated brass with an organic brushed disc pendant on an adjustable Venetian link chain.',
      category: catMap['necklaces'],
      material: '18k Gold Plated Brass',
      price: 8500,
      compareAtPrice: 9800,
      stock: 35,
      images: ['/assets/solstice-pendant-necklace.webp'],
      tryOnImage: '/assets/tryon-overlay-solstice-pendant.webp',
      tryOnType: 'necklace',
      tags: ['necklace', 'pendant', 'gold', 'minimal'],
      isFeatured: true,
      eventTags: ['general', 'eid'],
    },
    {
      name: 'Pearl Drop Earrings',
      slug: 'pearl-drop-earrings',
      description: 'Lustrous baroque freshwater pearls suspended from organic molten gold-plated studs.',
      category: catMap['earrings'],
      material: '18k Gold Plated Alloy & Freshwater Pearl',
      price: 6200,
      compareAtPrice: 7500,
      stock: 40,
      images: ['/assets/pearl-drop-earrings.webp'],
      tryOnImage: '/assets/tryon-overlay-pearl-drop-earrings.webp',
      tryOnType: 'earrings',
      tags: ['earrings', 'pearl', 'gold', 'classic'],
      isFeatured: true,
      eventTags: ['general', 'nikkah', 'wedding'],
    },
    {
      name: 'Golden Hour Bangles',
      slug: 'golden-hour-bangles',
      description: 'A trio of architectural hand-cast bangles with contrasting fluted and hammered satin gold finishes.',
      category: catMap['bracelets'],
      material: '22k Gold Plated Alloy',
      price: 9500,
      compareAtPrice: 11000,
      stock: 25,
      images: ['/assets/golden-hour-bangles.webp'],
      tryOnImage: '/assets/tryon-overlay-golden-hour-bangles.webp',
      tryOnType: 'bracelet',
      tags: ['bracelets', 'bangles', 'gold', 'statement'],
      isFeatured: true,
      eventTags: ['mehndi', 'wedding', 'eid'],
    },
    {
      name: 'Celebration Heritage Set',
      slug: 'celebration-heritage-set',
      description: 'Complete coordinated choker necklace, drop earrings, and cuff set crafted for monumental ceremonies.',
      category: catMap['jewellery-sets'],
      material: '22k Gold Plated Kundan & Pearls',
      price: 18500,
      compareAtPrice: 22000,
      stock: 18,
      images: ['/assets/celebration-jewellery-set.webp'],
      tryOnImage: '/assets/tryon-overlay-celebration-set.webp',
      tryOnType: 'necklace',
      tags: ['set', 'bridal', 'kundan', 'pearls'],
      isFeatured: true,
      eventTags: ['wedding', 'nikkah'],
    },
    {
      name: 'Gold Hoop & Pearl Drops',
      slug: 'gold-hoop-pearl-drops',
      description: 'Chunky huggie hoops finished in radiant gold with detachable teardrop freshwater pearls.',
      category: catMap['earrings'],
      material: '18k Gold Plated Alloy',
      price: 5400,
      compareAtPrice: 6500,
      stock: 30,
      images: ['/assets/category-earrings-gold-pearl.webp'],
      tryOnType: 'earrings',
      tags: ['earrings', 'hoops', 'gold'],
      isFeatured: true,
      eventTags: ['eid', 'general'],
    },
    {
      name: 'Pendant Chain Necklace',
      slug: 'pendant-chain-necklace',
      description: 'Delicate figaro chain highlighting a faceted geometric talisman with soft champange gold sheen.',
      category: catMap['necklaces'],
      material: '18k Gold Plated Brass',
      price: 7200,
      compareAtPrice: 8500,
      stock: 28,
      images: ['/assets/category-necklaces-pendant.webp'],
      tryOnType: 'necklace',
      tags: ['necklaces', 'chain', 'gold'],
      isFeatured: true,
      eventTags: ['general'],
    },
    {
      name: 'Layered Gold Bangles',
      slug: 'layered-gold-bangles',
      description: 'Slim stackable bangles with micro-etched textures designed to catch evening chandeliers.',
      category: catMap['bracelets'],
      material: '22k Gold Plated Brass',
      price: 8800,
      compareAtPrice: 10200,
      stock: 32,
      images: ['/assets/category-bracelets-gold-bangles.webp'],
      tryOnType: 'bracelet',
      tags: ['bracelets', 'bangles', 'stack'],
      isFeatured: true,
      eventTags: ['mehndi', 'wedding'],
    },
    {
      name: 'Eid Heritage Choker',
      slug: 'eid-heritage-choker',
      description: 'Opulent filigree choker necklace adorned with micro-pearl tassels and warm antique gold polish.',
      category: catMap['necklaces'],
      material: '22k Antique Gold Polish',
      price: 14500,
      compareAtPrice: 16800,
      stock: 15,
      images: ['/assets/occasion-eid-jewellery.webp'],
      tryOnType: 'necklace',
      tags: ['choker', 'eid', 'heritage'],
      isFeatured: true,
      eventTags: ['eid'],
    },
    {
      name: 'Mehndi Floral Jhumkas',
      slug: 'mehndi-floral-jhumkas',
      description: 'Intricate dome jhumka earrings featuring floral petal canopies and acoustic pearl micro-bells.',
      category: catMap['earrings'],
      material: '22k Gold Plated Alloy',
      price: 6800,
      compareAtPrice: 7900,
      stock: 22,
      images: ['/assets/occasion-mehndi-jewellery.webp'],
      tryOnType: 'earrings',
      tags: ['earrings', 'jhumkas', 'mehndi'],
      isFeatured: true,
      eventTags: ['mehndi'],
    },
    {
      name: 'Nikkah Pearl Haar',
      slug: 'nikkah-pearl-haar',
      description: 'Multi-strand royal seed-pearl necklace punctuated by emerald-green doublet kundan stations.',
      category: catMap['necklaces'],
      material: 'Freshwater Pearls & 24k Gold Dip',
      price: 19800,
      compareAtPrice: 23500,
      stock: 12,
      images: ['/assets/occasion-nikkah-jewellery.webp'],
      tryOnType: 'necklace',
      tags: ['haar', 'nikkah', 'pearls'],
      isFeatured: true,
      eventTags: ['nikkah', 'wedding'],
    },
    {
      name: 'Royal Kundan Statement Set',
      slug: 'royal-kundan-statement-set',
      description: 'Regal bridal-scale kundan necklace with matching waterfall jhumkas and maang tikka.',
      category: catMap['jewellery-sets'],
      material: 'Bespoke Kundan & Polki',
      price: 24500,
      compareAtPrice: 29000,
      stock: 10,
      images: ['/assets/occasion-wedding-guest-jewellery.webp'],
      tryOnType: 'necklace',
      tags: ['kundan', 'wedding', 'royal'],
      isFeatured: true,
      eventTags: ['wedding'],
    },
    {
      name: 'Editorial Pearl Suite',
      slug: 'editorial-pearl-suite',
      description: 'Avant-garde collar necklace styled with baroque freshwater drops and matching sculptural ear cuffs.',
      category: catMap['jewellery-sets'],
      material: '18k Champagne Gold & Baroque Pearls',
      price: 16500,
      compareAtPrice: 19500,
      stock: 14,
      images: ['/assets/aurenza-editorial-jewellery-styling.webp'],
      tryOnType: 'necklace',
      tags: ['editorial', 'baroque', 'pearls'],
      isFeatured: true,
      eventTags: ['general'],
    },
  ];

  const prodMap = {};
  for (let index = 0; index < productDefs.length; index++) {
    const def = productDefs[index];
    let prod = await Product.findOne({ slug: def.slug });
    if (!prod) {
      prod = await Product.create(def);
    } else {
      Object.assign(prod, def);
      await prod.save();
    }
    if (index < 7) {
      prod.showInHero = true;
      prod.heroOrder = index;
      await prod.save();
    }
    prodMap[def.slug] = prod;
  }
  console.log('Products seeded/updated.');

  // 4. Combos (Authentic jewellery sets)
  const comboDefs = [
    {
      name: 'The Royal Kundan Edit',
      slug: 'the-royal-kundan-edit',
      description: 'An ethereal ensemble uniting our signature Solstice pendant, baroque pearl drops, and sculptural bangles.',
      image: '/assets/category-jewellery-sets-celebration.webp',
      foot: 0.0501,
      products: [
        prodMap['solstice-pendant-necklace']._id,
        prodMap['pearl-drop-earrings']._id,
        prodMap['golden-hour-bangles']._id,
      ],
      comboPrice: 21500,
      originalPrice: 24200,
      eventTag: 'general',
      hotspots: [
        { product: prodMap['solstice-pendant-necklace']._id, x: 52, y: 44 },
        { product: prodMap['pearl-drop-earrings']._id, x: 80, y: 40 },
        { product: prodMap['golden-hour-bangles']._id, x: 44, y: 57 },
      ],
    },
    {
      name: 'Solstice & Baroque Radiance',
      slug: 'solstice-baroque-radiance',
      description: 'A radiant metallic dialogue between layered micro-etched bangles, drop pearls, and talisman chain.',
      image: '/assets/golden-hour-bangles.webp',
      foot: 0.0501,
      products: [
        prodMap['pendant-chain-necklace']._id,
        prodMap['layered-gold-bangles']._id,
        prodMap['gold-hoop-pearl-drops']._id,
      ],
      comboPrice: 19000,
      originalPrice: 21400,
      eventTag: 'general',
      hotspots: [
        { product: prodMap['pendant-chain-necklace']._id, x: 76, y: 45 },
        { product: prodMap['layered-gold-bangles']._id, x: 54, y: 68 },
        { product: prodMap['gold-hoop-pearl-drops']._id, x: 45, y: 87 },
      ],
    },
    {
      name: 'Golden Hour Celestial Set',
      slug: 'golden-hour-celestial-set',
      description: 'Soft sunlight caught in polished warm gold. Designed for festive afternoons and elegant transitions.',
      image: '/assets/category-earrings-gold-pearl.webp',
      foot: 0.0656,
      products: [
        prodMap['solstice-pendant-necklace']._id,
        prodMap['gold-hoop-pearl-drops']._id,
        prodMap['golden-hour-bangles']._id,
      ],
      comboPrice: 20500,
      originalPrice: 23400,
      eventTag: 'general',
      hotspots: [
        { product: prodMap['solstice-pendant-necklace']._id, x: 66, y: 47 },
        { product: prodMap['gold-hoop-pearl-drops']._id, x: 51, y: 64 },
        { product: prodMap['golden-hour-bangles']._id, x: 48, y: 87 },
      ],
    },
    {
      name: 'Baroque Pearl Elegance',
      slug: 'baroque-pearl-elegance',
      description: 'Serene freshwater pearls and architectural curves crafted for timeless sophistication.',
      image: '/assets/pearl-drop-earrings.webp',
      foot: 0.0582,
      products: [
        prodMap['pearl-drop-earrings']._id,
        prodMap['pendant-chain-necklace']._id,
        prodMap['layered-gold-bangles']._id,
      ],
      comboPrice: 19800,
      originalPrice: 22200,
      eventTag: 'general',
      hotspots: [
        { product: prodMap['pearl-drop-earrings']._id, x: 76, y: 47 },
        { product: prodMap['pendant-chain-necklace']._id, x: 43, y: 70 },
        { product: prodMap['layered-gold-bangles']._id, x: 54, y: 88 },
      ],
    },
    {
      name: 'Eid Heritage Grandeur',
      slug: 'eid-heritage-grandeur',
      description: 'An uncompromising celebration of heritage filigree choker and molten baroque drops.',
      image: '/assets/occasion-eid-jewellery.webp',
      foot: 0.065,
      products: [
        prodMap['eid-heritage-choker']._id,
        prodMap['pearl-drop-earrings']._id,
        prodMap['golden-hour-bangles']._id,
      ],
      comboPrice: 26800,
      originalPrice: 30200,
      eventTag: 'eid',
      hotspots: [
        { product: prodMap['eid-heritage-choker']._id, x: 72, y: 41 },
        { product: prodMap['pearl-drop-earrings']._id, x: 51, y: 68 },
        { product: prodMap['golden-hour-bangles']._id, x: 45, y: 89 },
      ],
    },
    {
      name: 'Mehndi Jhumka Suite',
      slug: 'mehndi-jhumka-suite',
      description: 'Traditional bell silhouettes and rhythmic textures crafted for celebratory evenings.',
      image: '/assets/occasion-mehndi-jewellery.webp',
      foot: 0.047,
      products: [
        prodMap['mehndi-floral-jhumkas']._id,
        prodMap['layered-gold-bangles']._id,
        prodMap['solstice-pendant-necklace']._id,
      ],
      comboPrice: 21500,
      originalPrice: 24100,
      eventTag: 'mehndi',
      hotspots: [
        { product: prodMap['mehndi-floral-jhumkas']._id, x: 75, y: 45 },
        { product: prodMap['layered-gold-bangles']._id, x: 51, y: 70 },
        { product: prodMap['solstice-pendant-necklace']._id, x: 46, y: 88 },
      ],
    },
    {
      name: 'Nikkah Polki Romance',
      slug: 'nikkah-polki-romance',
      description: 'Heritage kundan brilliance paired with delicate pearl tassels that capture timeless romance.',
      image: '/assets/occasion-nikkah-jewellery.webp',
      foot: 0.0377,
      products: [
        prodMap['nikkah-pearl-haar']._id,
        prodMap['pearl-drop-earrings']._id,
        prodMap['golden-hour-bangles']._id,
      ],
      comboPrice: 31500,
      originalPrice: 35500,
      eventTag: 'nikkah',
      hotspots: [
        { product: prodMap['nikkah-pearl-haar']._id, x: 69, y: 43 },
        { product: prodMap['pearl-drop-earrings']._id, x: 51, y: 72 },
        { product: prodMap['golden-hour-bangles']._id, x: 56, y: 92 },
      ],
    },
    {
      name: 'Festive Celebration Set',
      slug: 'festive-celebration-set',
      description: 'Substantial, unapologetic grandeur with royal polki and multi-layered gold bangles for wedding guests.',
      image: '/assets/occasion-wedding-guest-jewellery.webp',
      foot: 0.0891,
      products: [
        prodMap['royal-kundan-statement-set']._id,
        prodMap['gold-hoop-pearl-drops']._id,
        prodMap['layered-gold-bangles']._id,
      ],
      comboPrice: 34500,
      originalPrice: 38700,
      eventTag: 'wedding',
      hotspots: [
        { product: prodMap['royal-kundan-statement-set']._id, x: 65, y: 47 },
        { product: prodMap['gold-hoop-pearl-drops']._id, x: 43, y: 68 },
        { product: prodMap['layered-gold-bangles']._id, x: 60, y: 86 },
      ],
    },
    {
      name: 'Minimalist Champagne Suite',
      slug: 'minimalist-champagne-suite',
      description: 'Modern, architectural, clean. The editorial suite created for gallery openings and intimate dinners.',
      image: '/assets/aurenza-editorial-jewellery-styling.webp',
      foot: 0.0588,
      products: [
        prodMap['editorial-pearl-suite']._id,
        prodMap['pearl-drop-earrings']._id,
        prodMap['golden-hour-bangles']._id,
      ],
      comboPrice: 28500,
      originalPrice: 32200,
      eventTag: 'general',
      hotspots: [
        { product: prodMap['editorial-pearl-suite']._id, x: 66, y: 41 },
        { product: prodMap['pearl-drop-earrings']._id, x: 48, y: 72 },
        { product: prodMap['golden-hour-bangles']._id, x: 56, y: 88 },
      ],
    },
  ];

  // Clear previous combos if any to avoid old slugs
  await Combo.deleteMany({});
  for (const def of comboDefs) {
    await Combo.create(def);
  }
  console.log(`Combos seeded successfully: ${comboDefs.length} combos.`);

  await StoreSettings.setHeroSettings({ mode: 'products', autoplayMs: 5000, maxItems: 9 });
  console.log('Hero settings set to 7 products and a 5000ms timer.');
  console.log('Seed complete.');
  await mongoose.connection.close();
};

run().catch(async (err) => {
  console.error('Seed failed:', err.message);
  await mongoose.connection.close().catch(() => {});
  process.exit(1);
});
