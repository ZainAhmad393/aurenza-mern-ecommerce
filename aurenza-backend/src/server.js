require('dotenv').config();
const http = require('http');
const path = require('path');
const fs = require('fs');
const zlib = require('zlib');
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const { connectDB } = require('./config/db');
const { notFound, errorHandler } = require('./middleware/errorHandler');
const { apiLimiter } = require('./middleware/rateLimit');
const { isTrustedOrigin, sanitizeRequestMiddleware, originCsrfGuard } = require('./middleware/security');

const app = express();

app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  if (process.env.NODE_ENV === 'test') {
    res.setHeader('X-Frame-Options', 'DENY');
  }
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');
  if (process.env.NODE_ENV === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
});

// Lightweight zero-dependency gzip compression for API JSON & text bundles
app.use((req, res, next) => {
  const accept = String(req.headers['accept-encoding'] || '');
  if (!/\bgzip\b/i.test(accept) || req.method === 'HEAD') return next();
  const origJson = res.json.bind(res);
  res.json = (body) => {
    const json = JSON.stringify(body);
    if (!json || json.length < 1024 || res.headersSent) {
      return origJson(body);
    }
    return zlib.gzip(Buffer.from(json), (err, compressed) => {
      if (err || res.headersSent) return origJson(body);
      res.setHeader('Content-Encoding', 'gzip');
      res.setHeader('Vary', 'Accept-Encoding');
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      return res.send(compressed);
    });
  };
  return next();
});

app.use(
  cors((req, callback) => {
    const origin = req.headers.origin;
    const hostHeader = req.headers['x-forwarded-host'] || req.headers.host || '';
    if (isTrustedOrigin(origin, hostHeader)) {
      return callback(null, { origin: true, credentials: true });
    }
    return callback(null, { origin: false, credentials: false });
  })
);

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(sanitizeRequestMiddleware);
app.use(originCsrfGuard);
if (process.env.NODE_ENV !== 'production' && process.env.NODE_ENV !== 'test') app.use(morgan('dev'));

app.get('/health', (req, res) => res.json({ status: 'ok' }));
app.use('/api/v1', apiLimiter);
app.use('/api/v1', (req, res, next) => {
  if (req.method === 'GET' && /^\/(products|categories|combos)(\/|$)/.test(req.path)) {
    res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=180');
  } else if (req.method === 'GET' && /^\/content(\/|$)/.test(req.path)) {
    res.setHeader('Cache-Control', 'no-store');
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
app.use('/api/v1/newsletter', require('./routes/newsletterRoutes'));
app.use('/api/v1/upload', require('./routes/uploadRoutes'));
app.use('/api', require('./routes/heroRoutes'));
app.use('/api', notFound);

const frontendDist = path.resolve(__dirname, '../../aurenza-frontend/dist');
if (fs.existsSync(frontendDist)) {
  const sendIndexHtml = (res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    return res.sendFile(path.join(frontendDist, 'index.html'));
  };

  const STATIC_MIME_TYPES = {
    '.js': 'application/javascript; charset=utf-8',
    '.mjs': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.svg': 'image/svg+xml; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.txt': 'text/plain; charset=utf-8',
    '.xml': 'application/xml; charset=utf-8',
  };
  const gzipAssetCache = new Map();

  const applyStaticCacheHeaders = (res, filePath) => {
    if (/\.html$/i.test(filePath)) {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
    } else if (/[\\/]assets[\\/].*-[A-Za-z0-9_-]{6,}\.(?:js|css)$/i.test(filePath)) {
      res.setHeader('Cache-Control', 'public, max-age=604800, immutable');
    } else if (/[\\/](?:assets|virtual-tryon)[\\/].*\.(?:webp|jpg|jpeg|png|svg|woff2?)$/i.test(filePath)) {
      res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
    }
  };

  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api')) return next();
    const accept = String(req.headers['accept-encoding'] || '');
    if (!/\bgzip\b/i.test(accept)) return next();

    const ext = path.extname(req.path).toLowerCase();
    const contentType = STATIC_MIME_TYPES[ext];
    if (!contentType) return next();

    const relPath = decodeURIComponent(req.path).replace(/^\/+/, '');
    const resolved = path.resolve(frontendDist, relPath);
    if (!resolved.startsWith(frontendDist + path.sep)) return next();

    let stat;
    try {
      stat = fs.statSync(resolved);
    } catch {
      return next();
    }
    if (!stat.isFile() || stat.size < 1024 || stat.size > 4 * 1024 * 1024) return next();

    const cacheKey = `${resolved}:${stat.mtimeMs}:${stat.size}`;
    let entry = gzipAssetCache.get(cacheKey);
    if (!entry) {
      try {
        const raw = fs.readFileSync(resolved);
        const gz = zlib.gzipSync(raw, { level: zlib.constants.Z_BEST_SPEED });
        entry = { gz, etag: `W/"${stat.size.toString(16)}-${Math.floor(stat.mtimeMs).toString(16)}-gz"` };
        if (gzipAssetCache.size > 120) gzipAssetCache.clear();
        gzipAssetCache.set(cacheKey, entry);
      } catch {
        return next();
      }
    }

    applyStaticCacheHeaders(res, resolved);
    res.setHeader('Vary', 'Accept-Encoding');
    res.setHeader('ETag', entry.etag);
    if (req.headers['if-none-match'] === entry.etag) {
      return res.status(304).end();
    }
    res.setHeader('Content-Encoding', 'gzip');
    res.setHeader('Content-Type', contentType);
    return res.send(entry.gz);
  });

  app.use(
    express.static(frontendDist, {
      etag: true,
      index: false,
      setHeaders: (res, filePath) => {
        applyStaticCacheHeaders(res, filePath);
      },
    })
  );
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    if (
      req.path.startsWith('/assets/') ||
      /\.(?:css|js|mjs|map|png|jpe?g|webp|gif|svg|ico|woff2?|ttf|eot|json|txt|xml|wasm)$/i.test(req.path)
    ) {
      return next();
    }
    return sendIndexHtml(res);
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
      message: 'Database is offline. Configure MONGODB_URI in aurenza-backend/.env for live persistence.',
    });
  }
  return next(err);
});

app.use(errorHandler);

const { validateEnv } = require('./config/validateEnv');
validateEnv();

function probeExistingAurenzaHealth(port) {
  return new Promise((resolve) => {
    const req = http.get({ hostname: '127.0.0.1', port, path: '/health', timeout: 700 }, (res) => {
      let body = '';
      res.on('data', (chunk) => {
        body += chunk;
      });
      res.on('end', () => {
        try {
          const parsed = JSON.parse(body);
          resolve(res.statusCode === 200 && parsed?.status === 'ok');
        } catch {
          resolve(false);
        }
      });
    });
    req.on('timeout', () => {
      req.destroy();
      resolve(false);
    });
    req.on('error', () => resolve(false));
  });
}

function startServer(portOverride) {
  const port = Number(portOverride || process.env.PORT) || 3000;
  const server = app.listen(port, '0.0.0.0', () => {
    console.log(`Aurenza server listening on http://0.0.0.0:${port} (${process.env.NODE_ENV || 'development'})`);
    connectDB();
  });

  server.on('error', async (err) => {
    if (err && err.code === 'EADDRINUSE') {
      const isAurenzaRunning = await probeExistingAurenzaHealth(port);
      if (isAurenzaRunning) {
        console.error(
          `[SERVER] Port ${port} is already serving the Aurenza backend (likely auto-started by aurenza-frontend or another terminal).`
        );
      } else {
        console.error(`[SERVER] Port ${port} is already in use by another process.`);
      }
      console.error(
        `[SERVER] Free port ${port} in PowerShell: Get-NetTCPConnection -LocalPort ${port} | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }`
      );
      console.error(`[SERVER] Or run with a different port (e.g. PORT=5001 in aurenza-backend/.env).`);
      process.exit(1);
    }
    console.error(`[SERVER] Failed to start on port ${port}:`, err?.message || err);
    process.exit(1);
  });

  const shutdown = () => {
    server.closeAllConnections?.();
    server.close(() => process.exit(0));
  };
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);

  return server;
}

app.startServer = startServer;

if (require.main === module) {
  startServer();
}
module.exports = app;
