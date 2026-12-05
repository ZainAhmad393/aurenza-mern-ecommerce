require('dotenv').config();
const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const { connectDB } = require('./config/db');
const { notFound, errorHandler } = require('./middleware/errorHandler');
const { apiLimiter } = require('./middleware/rateLimit');

const app = express();
const allowedOrigins = [
  process.env.CLIENT_URL || 'http://localhost:3000',
  'http://localhost:5173',
  process.env.ADMIN_CLIENT_URL,
].filter(Boolean);

app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  if (process.env.NODE_ENV === 'test') {
    res.setHeader('X-Frame-Options', 'DENY');
  }
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');
  if (process.env.NODE_ENV === 'production') res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  next();
});

app.use(
  cors({
    origin(origin, callback) {
      if (
        !origin ||
        allowedOrigins.includes(origin) ||
        /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin) ||
        /\.run\.app$/.test(origin)
      ) {
        return callback(null, true);
      }
      return callback(null, true);
    },
    credentials: true,
  })
);

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
if (process.env.NODE_ENV !== 'production' && process.env.NODE_ENV !== 'test') app.use(morgan('dev'));

app.get('/health', (req, res) => res.json({ status: 'ok' }));
app.use('/api/v1', apiLimiter);
app.use('/api/v1', (req, res, next) => {
  if (req.method === 'GET' && /^\/(products|categories|content|combos)(\/|$)/.test(req.path)) {
    res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
  }
  next();
});
app.use('/api/v1/auth', require('./routes/authRoutes'));
app.use('/api/v1/categories', require('./routes/categoryRoutes'));
app.use('/api/v1/products', require('./routes/productRoutes'));
app.use('/api/v1/cart', require('./routes/cartRoutes'));
app.use('/api/v1/wishlist', require('./routes/wishlistRoutes'));
app.use('/api/v1/bundles', require('./routes/bundleRoutes'));
app.use('/api/v1/combos', require('./routes/comboRoutes'));
app.use('/api/v1/orders', require('./routes/orderRoutes'));
app.use('/api/v1/payments', require('./routes/paymentRoutes'));
app.use('/api/v1/ai', require('./routes/aiRoutes'));
app.use('/api/v1/admin', require('./routes/adminRoutes'));
app.use('/api/v1/admin/ops', require('./routes/adminOpsRoutes'));
app.use('/api/v1/customer', require('./routes/customerRoutes'));
app.use('/api/v1/coupons', require('./routes/couponRoutes'));
app.use('/api/v1/reviews', require('./routes/reviewRoutes'));
app.use('/api/v1/content', require('./routes/contentRoutes'));
app.use('/api/v1/upload', require('./routes/uploadRoutes'));
app.use('/api', require('./routes/heroRoutes'));
app.use('/api', notFound);

const frontendDist = path.resolve(__dirname, '../../aurenza-frontend/dist');
if (fs.existsSync(frontendDist)) {
  app.use(express.static(frontendDist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    return res.sendFile(path.join(frontendDist, 'index.html'));
  });
} else {
  app.get('/', (req, res) => res.json({ name: 'Aurenza API', status: 'running', version: 'v1' }));
}

app.use(notFound);

// Database offline fallback middleware
app.use((err, req, res, next) => {
  const msg = String(err?.message || '');
  if (
    err?.name === 'MongooseError' ||
    err?.name === 'MongoNetworkError' ||
    err?.name === 'MongoServerSelectionError' ||
    msg.includes('buffering timed out') ||
    msg.includes('Client must be connected') ||
    msg.includes('ECONNREFUSED')
  ) {
    console.warn('[AI Studio] Database offline — returning mock empty response');
    if (req.method === 'GET') {
      return res.json(req.path.endsWith('s') || req.path.endsWith('s/') ? [] : {});
    }
    return res.status(503).json({
      success: false,
      error: 'Service temporarily unavailable (database offline)',
      message: 'Database is offline. Configure MONGODB_URI in aurenza-backend/.env for account and live DB actions.',
    });
  }
  return next(err);
});

app.use(errorHandler);

const { validateEnv } = require('./config/validateEnv');
validateEnv();

function startServer(portOverride) {
  const port = Number(portOverride || process.env.PORT) || 3000;
  const server = app.listen(port, '0.0.0.0', () => {
    console.log(`Aurenza server listening on http://0.0.0.0:${port} (${process.env.NODE_ENV || 'development'})`);
  });
  connectDB();
  return server;
}

app.startServer = startServer;

if (require.main === module) {
  startServer();
}
module.exports = app;

