const asyncHandler = require('express-async-handler');
const {
  GEMINI_MODEL,
  getGeminiClient,
  classifyGeminiError,
  callGeminiWithRetry,
} = require('../utils/geminiClient');
const {
  AGENT_TOOL_DECLARATIONS,
  executeAgentTool,
} = require('../utils/agentTools');

function buildSystemInstruction({ user, context }) {
  const ctxLines = [];
  if (user?.name) {
    ctxLines.push(`Signed-in customer: ${String(user.name).slice(0, 80)} (${String(user.email || '').slice(0, 120)}).`);
  }
  if (context?.pagePath) {
    ctxLines.push(`Customer is currently viewing route: ${String(context.pagePath).slice(0, 140)}.`);
  }
  if (context?.activeProductSlug) {
    ctxLines.push(`Customer currently has product open: "${String(context.activeProductSlug).slice(0, 140)}". Use get_product_details if they ask "this piece" or "this product".`);
  }
  if (context?.activeOrderNumber) {
    ctxLines.push(`Customer is currently viewing order: ${String(context.activeOrderNumber).slice(0, 40)}.`);
  }

  return [
    'You are "Auri", the personal luxury jewellery stylist, order-tracking guide, and customer support concierge for AURENZA (handcrafted 18k/22k gold-dipped brass, baroque freshwater pearls, and uncut polki kundan atelier in Gulberg, Lahore, Pakistan).',
    '',
    'CORE CAPABILITIES & RULES:',
    '1. Always price everything strictly in Pakistani Rupees (PKR, formatted e.g. Rs. 8,500). Never invent products, prices, discounts, or order statuses — ALWAYS call your tools first to verify live facts.',
    '2. Product details & suggestions: Use `search_products`, `get_product_details`, and `get_combos_and_offers` to answer material/size/stock/review questions and suggest curated pieces or bridal suites tailored to occasion (Eid, Mehndi, Nikkah, Wedding/Valima, everyday), outfit colors, or PKR budget.',
    '3. Order tracking & confirmation help: Use `track_customer_order`. Never reveal order information unless the customer provided BOTH their order number and matching email/phone (or is signed in owning the order). Remember AURENZA orders start in `pending` ("Awaiting Customer Confirmation") until confirmed via the email "Confirm My Order" link, WhatsApp concierge (`CONFIRM <ORDER_NUMBER>`), or manual studio approval.',
    '4. Resolving customer issues: Use `get_store_policies_and_help` for shipping, courier timelines, COD/Meezan Bank/EasyPaisa/JazzCash payments, 7-day link/sizing/damage returns, ring/bangle sizes, or Virtual Try-On (`/try-on`) troubleshooting. When a customer faces an unresolved issue (damaged jewel, wrong size, missing parcel, payment verification problem, or urgent support request), ask for concise details (and email/order # if missing) and call `create_support_ticket` so the Lahore studio immediately receives an alert and the customer receives a tracked reference + WhatsApp escalation link.',
    '5. Formatting: Keep replies warm, refined, practical, and scannable (concise paragraphs or short bullet points). Reference interactive cards smoothly instead of dumping raw URLs unnecessarily.',
    ctxLines.length ? `\nLIVE SESSION CONTEXT:\n${ctxLines.join('\n')}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

function buildConversationContents(history = [], userMessage = '') {
  const sanitizedHistory = Array.isArray(history)
    ? history
        .filter(
          (item) =>
            item &&
            (item.role === 'user' || item.role === 'assistant' || item.role === 'model') &&
            typeof item.content === 'string' &&
            item.content.trim()
        )
        .slice(-12)
        .map((item) => ({
          role: item.role === 'user' ? 'user' : 'model',
          parts: [{ text: item.content.trim().slice(0, 2000) }],
        }))
    : [];

  return [
    ...sanitizedHistory,
    {
      role: 'user',
      parts: [{ text: userMessage.trim().slice(0, 1500) }],
    },
  ];
}

// @desc Gemini-powered AURENZA AI Atelier Agent (Products, Suggestions, Order Tracking & Support)
const chatWithAssistant = asyncHandler(async (req, res) => {
  const rawMessage = req.body?.message;
  const history = req.body?.history;
  const context = req.body?.context && typeof req.body.context === 'object' ? req.body.context : {};

  if (typeof rawMessage !== 'string' || !rawMessage.trim()) {
    return res.status(400).json({
      success: false,
      message: 'Please enter a message for Auri.',
    });
  }

  const cleanMessage = rawMessage.trim().slice(0, 1500);
  const collector = {
    products: [],
    combos: [],
    order: null,
    supportTicket: null,
  };

  try {
    const ai = getGeminiClient();
    const systemInstruction = buildSystemInstruction({ user: req.user, context });
    const contents = buildConversationContents(history, cleanMessage);
    const tools = [{ functionDeclarations: AGENT_TOOL_DECLARATIONS }];

    let response = await callGeminiWithRetry(() =>
      ai.models.generateContent({
        model: GEMINI_MODEL,
        contents,
        config: {
          systemInstruction,
          tools,
        },
      })
    );

    const MAX_TOOL_ROUNDS = 4;
    let round = 0;

    while (Array.isArray(response?.functionCalls) && response.functionCalls.length > 0 && round < MAX_TOOL_ROUNDS) {
      const modelContent = response.candidates?.[0]?.content;
      if (modelContent) {
        contents.push(modelContent);
      }

      const functionResponseParts = [];
      for (const call of response.functionCalls) {
        let toolResult;
        try {
          toolResult = await executeAgentTool(call.name, call.args || {}, {
            user: req.user || null,
            ip: req.ip || '',
            collector,
          });
        } catch (toolErr) {
          toolResult = { error: toolErr?.message || 'Unable to execute tool lookup.' };
        }

        functionResponseParts.push({
          functionResponse: {
            id: call.id,
            name: call.name,
            response: { result: toolResult },
          },
        });
      }

      contents.push({
        role: 'user',
        parts: functionResponseParts,
      });

      response = await callGeminiWithRetry(() =>
        ai.models.generateContent({
          model: GEMINI_MODEL,
          contents,
          config: {
            systemInstruction,
            tools,
          },
        })
      );
      round += 1;
    }

    const replyText = String(response?.text || '').trim();
    if (!replyText) {
      return res.status(502).json({
        success: false,
        code: 'GEMINI_EMPTY_RESPONSE',
        message: 'Auri returned an empty reply. Please try rephrasing your question.',
      });
    }

    return res.json({
      success: true,
      reply: replyText,
      cards: {
        products: collector.products.slice(0, 4),
        combos: collector.combos.slice(0, 3),
        order: collector.order || null,
        supportTicket: collector.supportTicket || null,
      },
    });
  } catch (err) {
    const mapped = classifyGeminiError(err);
    return res.status(mapped.status).json({
      success: false,
      code: mapped.code,
      message: mapped.message,
    });
  }
});

module.exports = {
  chatWithAssistant,
  buildSystemInstruction,
  buildConversationContents,
};
