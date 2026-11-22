require('dotenv').config();
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const { connectDB } = require('./config/db');
const { notFound, errorHandler } = require('./middleware/errorHandler');
const { apiLimiter } = require('./middleware/rateLimit');

const app = express();
const allowedOrigins = [process.env.CLIENT_URL || 'http://localhost:5173', process.env.ADMIN_CLIENT_URL].filter(Boolean);
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');
  if (process.env.NODE_ENV === 'production') res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  next();
});
app.use(cors({ origin(origin, callback) { if (!origin || allowedOrigins.includes(origin)) return callback(null, true); return callback(new Error('Origin not allowed by CORS')); }, credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
if (process.env.NODE_ENV !== 'production') app.use(morgan('dev'));
app.get('/', (req, res) => res.json({ name: 'Aurenza API', status: 'running', version: 'v1' }));
app.get('/health', (req, res) => res.json({ status: 'ok' }));
app.use('/api/v1', apiLimiter);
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
app.use(notFound);
app.use(errorHandler);

const { validateEnv } = require('./config/validateEnv');
validateEnv();

const PORT = Number(process.env.PORT) || 5000;
if (require.main === module) {
  connectDB().then(() => app.listen(PORT, () => console.log(`Aurenza API listening on port ${PORT} (${process.env.NODE_ENV || 'development'})`))).catch((err) => { console.error('Startup failed:', err.message); process.exit(1); });
}
module.exports = app;

