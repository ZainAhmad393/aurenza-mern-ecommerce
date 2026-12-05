const asyncHandler = require('express-async-handler');
const Anthropic = require('@anthropic-ai/sdk');
const Product = require('../models/Product');
const Category = require('../models/Category');

const { isDbReady, queryOfflineProducts } = require('../utils/offlineCatalog');

const anthropic = process.env.ANTHROPIC_API_KEY
  ? new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })
  : null;

// Intelligent catalog recommendation fallback engine when Anthropic API is uncredited or fails
const generateFallbackReply = async (userMessage) => {
  const lowerMsg = userMessage.toLowerCase();

  // Detect category keywords
  let categorySearch = null;
  if (lowerMsg.includes('ring')) categorySearch = 'ring';
  else if (lowerMsg.includes('necklace') || lowerMsg.includes('pendant') || lowerMsg.includes('haar') || lowerMsg.includes('mala')) categorySearch = 'necklace';
  else if (lowerMsg.includes('earring') || lowerMsg.includes('jhumka') || lowerMsg.includes('stud') || lowerMsg.includes('bali')) categorySearch = 'earring';
  else if (lowerMsg.includes('bracelet') || lowerMsg.includes('bangle') || lowerMsg.includes('kara')) categorySearch = 'bracelet';

  // Detect event/occasion keywords
  let eventTag = null;
  if (lowerMsg.includes('wedding') || lowerMsg.includes('shaadi') || lowerMsg.includes('bridal')) eventTag = 'wedding';
  else if (lowerMsg.includes('eid')) eventTag = 'eid';
  else if (lowerMsg.includes('nikkah') || lowerMsg.includes('nikah')) eventTag = 'nikkah';
  else if (lowerMsg.includes('mehndi') || lowerMsg.includes('mayun')) eventTag = 'mehndi';
  else if (lowerMsg.includes('party')) eventTag = 'party';

  // Extract budget if mentioned (e.g. "under 3000", "below 5000", "2000")
  let maxPrice = null;
  const budgetMatch = lowerMsg.match(/(?:under|below|max|around|rs\.?|pkr)?\s*(\d{3,6})/i);
  if (budgetMatch) {
    const val = parseInt(budgetMatch[1], 10);
    if (val >= 500 && val <= 100000) {
      maxPrice = val;
    }
  }

  let products = [];
  if (!isDbReady()) {
    const offline = queryOfflineProducts({ eventTag, maxPrice, limit: '24' }).items;
    products = offline.slice(0, 4);
    if (categorySearch) {
      const catFiltered = offline.filter(
        (p) => p.name.toLowerCase().includes(categorySearch) || p.category?.name?.toLowerCase().includes(categorySearch)
      );
      if (catFiltered.length) products = catFiltered.slice(0, 4);
    }
  } else {
    // Build Mongo query
    const query = { isActive: true };
    if (eventTag) query.eventTags = eventTag;
    if (maxPrice) query.price = { $lte: maxPrice };

    products = await Product.find(query).populate('category', 'name').limit(4);

    // If no products match strict query, filter by category
    if (products.length === 0 && categorySearch) {
      const allActive = await Product.find({ isActive: true }).populate('category', 'name').limit(10);
      products = allActive.filter(
        (p) => p.name.toLowerCase().includes(categorySearch) || p.category?.name?.toLowerCase().includes(categorySearch)
      ).slice(0, 4);
    }

    if (products.length === 0) {
      products = await Product.find({ isActive: true }).populate('category', 'name').limit(3);
    }
  }

  if (products.length > 0) {
    const productListText = products
      .map((p) => `• ${p.name} (PKR ${p.price.toLocaleString()})`)
      .join('\n');

    let prefix = '✨ Here are some exquisite pieces from our Aurenza collection:';
    if (categorySearch && eventTag) {
      prefix = `✨ Here are top recommended ${categorySearch}s perfect for ${eventTag}:`;
    } else if (categorySearch) {
      prefix = `✨ Check out these stunning ${categorySearch}s:`;
    } else if (eventTag) {
      prefix = `✨ Here are beautiful picks curated for ${eventTag}:`;
    }

    return `${prefix}\n\n${productListText}\n\nYou can also try our Virtual Try-On page to see how they look on you!`;
  }

  return "Welcome to Aurenza Luxury Jewellery ✨ Tell me your preferred occasion (Eid, Wedding, Party) or item (Necklace, Rings, Earrings) and budget, and I'll find the perfect match for you!";
};

// @desc AI Shopping Assistant - "Aurenza AI" helps pick products based on conversation
const chatWithAssistant = asyncHandler(async (req, res) => {
  const { message, history = [] } = req.body;

  if (!message || !message.trim()) {
    return res.status(400).json({ reply: 'Please enter a message.' });
  }

  if (anthropic && isDbReady()) {
    try {
      const products = await Product.find({ isActive: true })
        .select('name price category tryOnType tags eventTags')
        .populate('category', 'name')
        .limit(40);

      const catalogSummary = products
        .map((p) => `- ${p.name} | Rs.${p.price} | ${p.category?.name} | tags: ${p.tags?.join(', ')} | events: ${p.eventTags?.join(', ')}`)
        .join('\n');

      const systemPrompt = `You are "Aurenza AI", the friendly in-house jewellery shopping assistant for Aurenza, a Pakistani artificial/imitation jewellery brand. 
Help customers pick jewellery based on their occasion, outfit, budget, and style preference. Be warm, concise, and a little elegant in tone. 
When relevant, recommend specific items from this live catalog:
${catalogSummary}
Keep responses under 120 words unless the user asks for detail. If asked about try-on, mention they can use the Virtual Try-On page by uploading a photo.`;

      const validHistory = (history || [])
        .filter((h) => (h.role === 'user' || h.role === 'assistant') && typeof h.content === 'string' && h.content.trim())
        .map((h) => ({ role: h.role, content: h.content }));

      const response = await anthropic.messages.create({
        model: 'claude-3-5-sonnet-latest',
        max_tokens: 400,
        system: systemPrompt,
        messages: [...validHistory, { role: 'user', content: message }],
      });

      const reply = response.content.find((c) => c.type === 'text')?.text || '';
      if (reply) {
        return res.json({ reply });
      }
    } catch (err) {
      console.warn('[AURENZA AI] Anthropic API notice, using catalog recommendation engine:', err.message);
    }
  }

  const fallbackReply = await generateFallbackReply(message);
  res.json({ reply: fallbackReply });
});

module.exports = { chatWithAssistant };
