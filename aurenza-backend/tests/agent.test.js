process.env.NODE_ENV = 'test';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

const {
  AGENT_TOOL_DECLARATIONS,
  executeAgentTool,
  searchProductsTool,
  getProductDetailsTool,
  getCombosAndOffersTool,
  trackCustomerOrderTool,
  getStorePoliciesAndHelpTool,
  createSupportTicketTool,
  escapeRegex,
} = require('../src/utils/agentTools');
const {
  GEMINI_MODEL,
  getGeminiClient,
  classifyGeminiError,
} = require('../src/utils/geminiClient');
const { listAdminNotificationsSafe } = require('../src/utils/offlineOpsStore');

test('agentTools searches products safely, retrieves detailed specs, and suggests suites & offers', async () => {
  assert.equal(escapeRegex('kundan.*(set)?'), 'kundan\\.\\*\\(set\\)\\?');
  assert.equal(AGENT_TOOL_DECLARATIONS.length >= 6, true);
  assert.equal(GEMINI_MODEL, 'gemini-4-hydrogen');

  const searchRes = await searchProductsTool({
    category: 'earrings',
    maxPrice: 7000,
    limit: 4,
  });
  assert.equal(searchRes.count > 0, true);
  assert.equal(searchRes.products.every((p) => p.price <= 7000), true);

  const detailRes = await getProductDetailsTool({ identifier: 'Solstice Medallion Pendant' });
  assert.equal(detailRes.found, true);
  assert.equal(detailRes.product.slug, 'solstice-pendant-necklace');
  assert.equal(detailRes.product.variants.length > 0, true);
  assert.equal(Boolean(detailRes.careNote), true);

  const offersRes = await getCombosAndOffersTool({ eventTag: 'wedding' });
  assert.equal(offersRes.combos.length > 0, true);
  assert.equal(offersRes.offers.freeShippingThreshold >= 0, true);
  assert.equal(offersRes.offers.coupons.some((c) => c.code === 'AURENZA10'), true);
});

test('trackCustomerOrderTool enforces contact verification and returns verified parcel state', async () => {
  const unverified = await trackCustomerOrderTool({ orderNumber: 'AUR-260301-DEMO' }, { user: null });
  assert.equal(unverified.found, false);
  assert.equal(unverified.requiresVerification, true);

  const wrongContact = await trackCustomerOrderTool(
    { orderNumber: 'AUR-260301-DEMO', contact: 'attacker@example.com' },
    { user: null }
  );
  assert.equal(wrongContact.found, false);

  const verifiedEmail = await trackCustomerOrderTool(
    { orderNumber: 'AUR-260301-DEMO', contact: 'demo@aurenza.pk' },
    { user: null }
  );
  assert.equal(verifiedEmail.found, true);
  assert.equal(verifiedEmail.order.orderNumber, 'AUR-260301-DEMO');
  assert.equal(verifiedEmail.order.trackingNumber, 'TCS-PK-774019');

  const verifiedPhone = await trackCustomerOrderTool(
    { orderNumber: 'AUR-260301-DEMO', contact: '03001234567' },
    { user: null }
  );
  assert.equal(verifiedPhone.found, true);
});

test('createSupportTicketTool & policies handle customer issues and notify admin feed', async () => {
  const policies = await getStorePoliciesAndHelpTool({ topic: 'confirmation' });
  assert.equal(policies.title.includes('Confirmation'), true);
  assert.equal(policies.details.includes('WhatsApp'), true);

  const collector = { products: [], combos: [], order: null, supportTicket: null };
  const ticketRes = await executeAgentTool(
    'create_support_ticket',
    {
      category: 'order',
      subject: 'Need resizing on Emerald Solitaire Ring',
      description: 'Customer ordered size 7 and would like exchange instructions for size 6.',
      orderNumber: 'AUR-260301-DEMO',
      contactEmail: 'ayesha@example.com',
    },
    { collector, ip: '127.0.0.1' }
  );

  assert.equal(ticketRes.created, true);
  assert.equal(ticketRes.ticket.reference.startsWith('AUR-TKT-'), true);
  assert.equal(collector.supportTicket?.reference, ticketRes.ticket.reference);

  const adminNotifs = await listAdminNotificationsSafe({ page: 1, limit: 10 });
  assert.equal(
    adminNotifs.items.some((n) => n.title.includes('Need resizing on Emerald Solitaire Ring')),
    true
  );

  const incomplete = await createSupportTicketTool({ category: 'order', subject: 'Hi', description: 'short' });
  assert.equal(incomplete.created, false);
});

test('geminiClient classifies API errors honestly and /api/v1/ai/chat propagates missing key instead of faking responses', async () => {
  const prevKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;

  assert.throws(() => getGeminiClient(), (err) => err.code === 'GEMINI_KEY_MISSING');
  assert.equal(classifyGeminiError({ status: 403, message: 'PERMISSION_DENIED' }).code, 'GEMINI_AUTH_ERROR');
  assert.equal(classifyGeminiError({ status: 429, message: 'RESOURCE_EXHAUSTED' }).status, 429);

  const app = require('../src/server');
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  try {
    const emptyRes = await fetch(`http://127.0.0.1:${port}/api/v1/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: '   ' }),
    });
    assert.equal(emptyRes.status, 400);

    const noKeyRes = await fetch(`http://127.0.0.1:${port}/api/v1/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Suggest emerald rings under 10000' }),
    });
    assert.equal(noKeyRes.status, 503);
    const body = await noKeyRes.json();
    assert.equal(body.code, 'GEMINI_KEY_MISSING');
    assert.equal(body.message.includes('Settings > Secrets'), true);
  } finally {
    if (prevKey !== undefined) process.env.GEMINI_API_KEY = prevKey;
    await new Promise((resolve) => server.close(resolve));
  }
});
