const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const path = require('path');
const { createServer } = require('http');
const { Server } = require('socket.io');
const User = require('./models/User');
const SystemConfig = require('./models/SystemConfig');
const logger = require('./utils/logger');
require('dotenv').config({ path: path.join(__dirname, '.env') });
// Required after dotenv.config() — it pulls in utils/stripe.js, which reads
// STRIPE_SECRET_KEY at module-load time and would otherwise initialize with
// Stripe disabled for the whole process.
const { startResumeBillingJob } = require('./jobs/resumeBilling.job');
const { startQboTokenKeepAliveJob } = require('./jobs/qboTokenKeepAlive.job');

// Critical startup validation: refuse to start without required secrets
if (process.env.NODE_ENV !== 'test') {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 16) {
    logger.error('FATAL: JWT_SECRET must be set and at least 16 characters long.');
    process.exit(1);
  }
}

// Set timezone to Eastern Time (America/New_York)
process.env.TZ = 'America/New_York';

const app = express();

// Trust proxy - necessary for getting real IP behind reverse proxy
app.set('trust proxy', true);

// Shared CORS origin resolver — used by Express, Socket.IO, and the status
// monitor so they never disagree. Supports comma-separated APP_URL (multiple
// origins) and always allows localhost during local development.
const resolveAllowedOrigins = () => (process.env.APP_URL || 'http://localhost:4200')
  .split(',')
  .map(o => o.trim())
  .filter(Boolean);

const isOriginAllowed = (origin) => {
  // Requests with no Origin header (curl, mobile apps, server-to-server)
  if (!origin) return true;
  if (resolveAllowedOrigins().includes(origin)) return true;
  // Always allow localhost in non-production for local dev (any port)
  if (process.env.NODE_ENV !== 'production' && /^https?:\/\/localhost(:\d+)?$/.test(origin)) return true;
  return false;
};

const corsOriginFn = (origin, callback) => {
  if (isOriginAllowed(origin)) callback(null, true);
  else callback(new Error('Not allowed by CORS'));
};

// Create the HTTP server + the single Socket.IO instance up front so the status
// monitor can REUSE it (via the `websocket` option below) instead of attaching
// a SECOND socket.io server to the same HTTP server on the default '/socket.io/'
// path. Two socket.io servers sharing one path corrupt every handshake
// ("server error" / "Session ID unknown") and break ALL real-time features.
const httpServer = createServer(app);
const io = new Server(httpServer, {
  path: '/socket.io/',
  cors: {
    origin: corsOriginFn,
    methods: ['GET', 'POST'],
    credentials: true
  },
  transports: ['websocket', 'polling'],
  pingInterval: 25000,
  pingTimeout: 60000,
  allowEIO3: true
});

// Register the io instance so modules without a request object (e.g. the
// Notification model) can emit real-time events via utils/socketIO.
require('./utils/socketIO').setIO(io);

// Real-time monitoring dashboard at /status — reuse the app's Socket.IO
// instance (websocket: io) so it does not spawn a conflicting server.
const statusMonitor = require('express-status-monitor')({
  title: 'RHP Office Status',
  path: '/status',
  websocket: io,
  spans: [
    { interval: 1, retention: 60 },    // 1s for last 60s
    { interval: 5, retention: 60 },    // 5s for last 5 min
    { interval: 15, retention: 60 },   // 15s for last 15 min
    { interval: 60, retention: 60 }    // 1m for last hour
  ],
  chartVisibility: {
    cpu: true,
    mem: true,
    load: true,
    heap: true,
    responseTime: true,
    rps: true,
    statusCodes: true
  }
});
app.use(statusMonitor);

// Uploaded images (/uploads/...) are normally same-origin ('self'). Also allow the configured public
// origin and its www/apex twin so a page served from one hostname can still show images linked to the other.
const extraImgOrigins = (() => {
  try {
    const u = new URL(process.env.APP_URL || '');
    const twin = u.hostname.startsWith('www.') ? u.hostname.slice(4) : 'www.' + u.hostname;
    return [u.origin, `${u.protocol}//${twin}${u.port ? ':' + u.port : ''}`];
  } catch (e) { return []; }
})();

// Middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'", "https://js.stripe.com", "https://translate.google.com", "https://www.gstatic.com"],
      scriptSrcElem: ["'self'", "'unsafe-inline'", "https://js.stripe.com", "https://translate.google.com", "https://translate.googleapis.com", "https://translate-pa.googleapis.com", "https://www.gstatic.com"],
      scriptSrcAttr: ["'unsafe-inline'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com", "https://translate.googleapis.com", "https://www.gstatic.com"],
      styleSrcElem: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com", "https://translate.googleapis.com", "https://www.gstatic.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
      imgSrc: ["'self'", "data:", "blob:", "https://img.youtube.com", "https://i.ytimg.com", "https://translate.google.com", "https://translate.googleapis.com", "https://www.google.com", "https://fonts.gstatic.com", "https://www.gstatic.com", "https://files.cdn.printful.com", "https://*.printful.com", ...extraImgOrigins],
      connectSrc: ["'self'", process.env.APP_URL || "http://localhost:4200", "ws:", "wss:", "https://api.stripe.com", "https://js.stripe.com", "https://translate.googleapis.com", "https://translate-pa.googleapis.com"],
      // blob: is needed because document viewers (onboarding docs, carrier
      // documents, signed APA agreements) fetch protected files via an
      // authenticated request and render them from an in-memory blob: URL
      // (a plain <iframe src>/<object data> can't send an Authorization
      // header, so a same-origin URL alone isn't an option here).
      frameSrc: ["'self'", "blob:", "https://js.stripe.com", "https://hooks.stripe.com", "https://www.youtube.com", "https://www.youtube-nocookie.com", "https://player.vimeo.com", "https://www.loom.com", "https://*.ipipeline.com"],
      objectSrc: ["'self'", "blob:"],
      baseUri: ["'self'"]
    }
  },
  // Helmet defaults to "no-referrer", which strips the Referer header from the
  // YouTube/Vimeo embed iframe — YouTube then rejects playback with
  // "Error 153 / Video player configuration error". Send the origin on
  // cross-origin requests so embeds can validate the embedding domain, while
  // still not leaking full URLs/paths.
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  crossOriginEmbedderPolicy: false,
  crossOriginResourcePolicy: false
}));
// (CORS origin resolver + Socket.IO instance are defined above, before the
// status monitor, so the monitor can reuse the same io instance.)

app.use(cors({
  origin: corsOriginFn,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  exposedHeaders: ['Content-Range', 'X-Content-Range']
}));
// Stripe and Zoho Sign webhooks must receive the RAW, unparsed body for
// signature verification (each route applies express.raw itself). If the
// global JSON parser ran first it would consume the stream and every webhook
// would fail signature verification — silently breaking recurring-payment
// processing (Stripe) or e-signature completion handling (Zoho Sign).
const STRIPE_WEBHOOK_PATH = '/api/payments/webhook';
const ZOHO_SIGN_WEBHOOK_PATH = '/api/public/apa-application/docusign-webhook';
const isRawBodyWebhook = (req) => {
  const p = req.originalUrl.split('?')[0];
  return p === STRIPE_WEBHOOK_PATH || p === ZOHO_SIGN_WEBHOOK_PATH;
};
app.use((req, res, next) => {
  if (isRawBodyWebhook(req)) return next();
  express.json()(req, res, next);
});
app.use((req, res, next) => {
  if (isRawBodyWebhook(req)) return next();
  express.urlencoded({ extended: true })(req, res, next);
});
// HTTP request logging via Winston (structured JSON in production, dev format locally)
if (process.env.NODE_ENV === 'production') {
  app.use(morgan('combined', { stream: logger.stream }));
} else {
  app.use(morgan('dev', { stream: logger.stream }));
}

// Serve static files from Angular app FIRST
app.use(express.static(path.join(__dirname, '../frontend/dist/rhpoffice-frontend'), {
  maxAge: '1y',
  etag: true,
  setHeaders: (res, filePath) => {
    // index.html (and other non-hashed entry files) must always be revalidated so a
    // new deploy is picked up immediately; hashed bundles (main.<hash>.js etc.) are immutable.
    if (/\.(html|webmanifest)$/i.test(filePath) || /ngsw\.json$|manifest\.json$/i.test(filePath)) {
      res.setHeader('Cache-Control', 'no-cache');
    } else if (!/[.-][0-9a-zA-Z]{8,}\.(js|css|woff2?|ttf)$/.test(filePath)) {
      // Non-hashed assets (images, favicon, etc.): short cache
      res.setHeader('Cache-Control', 'public, max-age=3600');
    }
  }
}));

// Serve uploads folder — branding/welcome assets are public, everything else requires auth
// Public: /uploads/branding/*, /uploads/welcome/*, /uploads/broadcast-images/*
// Protected: all other /uploads/* paths (commission-statements, onboarding-docs, etc.)
// Folders any signed-in user may read (shared content). Everything else under /uploads is
// admin-only, apart from an agent's own signed APA. Ownership-sensitive files (commission
// statements, onboarding documents, document requests...) are served through API endpoints
// that check ownership. Matching uses the decoded, normalised, lower-cased path so
// %-encoding, "..", "//" and case changes cannot sidestep the rules.
const SHARED_UPLOAD_PREFIXES = ['/training-pdfs/', '/carrier-guides/', '/carrier-documents/', '/aca-sample/'];
const SIGNED_APA_PATH = /^\/apa-signed\/([0-9a-f]{24})_signed_apa(?:_v\d+)?\.pdf$/;

app.use('/uploads', async (req, res, next) => {
  res.header('Cross-Origin-Resource-Policy', 'cross-origin');
  res.header('Access-Control-Allow-Origin', process.env.APP_URL || 'http://localhost:4200');

  // Allow public access to branding, welcome, and broadcast images.
  // card-templates holds design backgrounds/fonts (not sensitive) so the
  // in-browser template designer/preview can load them without auth.
  // training-thumbnails are decorative folder/material icons (not sensitive
  // content, unlike training-pdfs) so <img> tags can load them directly.
  const publicPrefixes = ['/branding/', '/welcome/', '/broadcast-images/', '/business-card-prints/', '/card-templates/', '/training-thumbnails/'];
  const isPublicPath = publicPrefixes.some(prefix => req.path.startsWith(prefix));

  if (isPublicPath) {
    return next();
  }

  // All other uploads require a valid auth token
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer')) {
    return res.status(401).json({ message: 'Authentication required to access this file' });
  }

  const token = authHeader.split(' ')[1];
  let decoded;
  try {
    const jwt = require('jsonwebtoken');
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch (err) {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }

  try {
    // A valid token is not enough: the account must still exist and be active, like the API.
    const user = await require('./models/User').findById(decoded.id).select('role isActive deletedAt email');
    if (!user || !user.isActive || user.deletedAt) {
      return res.status(401).json({ message: 'Invalid or expired token' });
    }
    if (user.role === 'admin') return next();

    let rel;
    try {
      rel = path.posix.normalize(decodeURIComponent(req.path)).toLowerCase();
    } catch (e) {
      return res.status(400).json({ message: 'Bad request' });
    }
    if (SHARED_UPLOAD_PREFIXES.some((prefix) => rel.startsWith(prefix))) return next();

    const signedApa = rel.match(SIGNED_APA_PATH);
    if (signedApa) {
      const application = await require('./models/APAApplication')
        .findById(signedApa[1]).select('userId user personalInfo.email');
      const ownerIds = [application && application.userId, application && application.user].filter(Boolean).map(String);
      const ownsByEmail = application && application.personalInfo && user.email &&
        String(application.personalInfo.email || '').toLowerCase() === String(user.email).toLowerCase();
      if (ownerIds.includes(String(user._id)) || ownsByEmail) return next();
    }
    return res.status(403).json({ message: 'You do not have access to this file' });
  } catch (err) {
    logger.error('Upload access check failed', { message: err.message });
    return res.status(500).json({ message: 'Server error' });
  }
}, express.static(path.join(__dirname, 'uploads'), {
  setHeaders: (res, filePath) => {
    const ext = path.extname(filePath).toLowerCase();
    const mimeTypes = {
      '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
      '.gif': 'image/gif', '.svg': 'image/svg+xml', '.webp': 'image/webp',
      '.pdf': 'application/pdf', '.ico': 'image/x-icon'
    };
    if (mimeTypes[ext]) {
      res.setHeader('Content-Type', mimeTypes[ext]);
    }
  }
}));

async function connectDatabase() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  await mongoose.connect(process.env.MONGODB_URI);
  logger.info('MongoDB connected successfully');

  // Load configured timezone from database
  try {
    const SystemConfig = require('./models/SystemConfig');
    const tzConfig = await SystemConfig.findOne({ key: 'app_timezone' }).lean();
    if (tzConfig?.value) {
      process.env.TZ = tzConfig.value;
      logger.info(`Timezone set to: ${tzConfig.value}`);
    }
  } catch (e) {
    logger.info('Using default timezone: America/New_York');
  }

  return mongoose.connection;
}

// Routes
app.use('/api/auth', require('./routes/auth.routes'));
app.use('/api/public', require('./routes/public.routes'));
app.use('/api/public', require('./routes/apa.routes')); // APA application routes
app.use('/api/agent', require('./routes/agent.routes'));
app.use('/api/onboarding', require('./routes/onboarding.routes'));
app.use('/api/admin/products', require('./routes/admin-products.routes'));
app.use('/api/admin/coupons', require('./routes/coupon.routes'));
app.use('/api/admin/config', require('./routes/config.routes'));
app.use('/api/admin', require('./routes/admin.routes'));
app.use('/api/admin', require('./routes/admin-apa.routes')); // Admin APA management
app.use('/api/training', require('./routes/training.routes'));
app.use('/api/payments', require('./routes/payment.routes'));
app.use('/api/user', require('./routes/user.routes'));
app.use('/api/licensing', require('./routes/licensing.routes'));
app.use('/api/examfx', require('./routes/examfx.routes'));
app.use('/api/production', require('./routes/production.routes'));
app.use('/api/notifications', require('./routes/notification.routes'));
app.use('/api/broadcasts', require('./routes/broadcast.routes'));
app.use('/api/carriers', require('./routes/carrier.routes'));
app.use('/api/commission-statements', require('./routes/commission-statements.routes'));
app.use('/api/onboarding-hub', require('./routes/onboarding-hub.routes'));
app.use('/api/document-hub', require('./routes/document-hub.routes'));
app.use('/api', require('./routes/aca.routes'));
app.use('/api/business-cards', require('./routes/business-cards.routes'));
app.use('/api/promotion', require('./routes/promotion.routes'));
app.use('/api/quickbooks', require('./routes/quickbooks.routes'));
app.use('/api/ipipeline', require('./routes/ipipeline.routes'));

// Health check — detailed system status for monitoring
app.get('/health', async (req, res) => {
  const uptime = process.uptime();
  const memUsage = process.memoryUsage();

  // Check MongoDB connectivity
  let dbStatus = 'disconnected';
  let dbLatencyMs = null;
  try {
    const start = Date.now();
    await mongoose.connection.db.admin().ping();
    dbLatencyMs = Date.now() - start;
    dbStatus = 'connected';
  } catch (e) {
    dbStatus = 'error';
  }

  const health = {
    status: dbStatus === 'connected' ? 'healthy' : 'degraded',
    timestamp: new Date().toISOString(),
    uptime: `${Math.floor(uptime / 3600)}h ${Math.floor((uptime % 3600) / 60)}m ${Math.floor(uptime % 60)}s`,
    uptimeSeconds: Math.floor(uptime),
    version: require('./package.json').version,
    node: process.version,
    memory: {
      rss: `${Math.round(memUsage.rss / 1024 / 1024)}MB`,
      heapUsed: `${Math.round(memUsage.heapUsed / 1024 / 1024)}MB`,
      heapTotal: `${Math.round(memUsage.heapTotal / 1024 / 1024)}MB`,
      external: `${Math.round(memUsage.external / 1024 / 1024)}MB`
    },
    database: {
      status: dbStatus,
      latencyMs: dbLatencyMs
    },
    socketIO: {
      connected: io.engine ? io.engine.clientsCount : 0
    }
  };

  const statusCode = health.status === 'healthy' ? 200 : 503;
  res.status(statusCode).json(health);
});

// Minimal health probe for uptime monitors (fast, no DB check)
app.get('/health/ping', (req, res) => {
  res.status(200).send('pong');
});

// Error handling middleware
app.use((err, req, res, next) => {
  logger.error('Unhandled error', {
    message: err.message,
    stack: err.stack,
    method: req.method,
    url: req.originalUrl,
    ip: req.ip,
    statusCode: err.status || 500
  });
  const isDev = process.env.NODE_ENV === 'development';
  res.status(err.status || 500).json({
    success: false,
    message: isDev ? (err.message || 'Internal Server Error') : 'Internal Server Error',
    ...(isDev && { stack: err.stack })
  });
});

// Send all other non-API requests to Angular app (SPA fallback)
app.get('*', (req, res) => {
  // Unknown API routes and missing uploads must be real 404s: answering 200 with the SPA's
  // HTML makes a wrong URL look like success and saves an HTML page in place of a missing file.
  if (/^\/(api|uploads)(\/|$)/i.test(req.path)) {
    return res.status(404).json({ success: false, message: 'Not found' });
  }

  const indexPath = path.join(__dirname, '../frontend/dist/rhpoffice-frontend/index.html');
  
  // Check if frontend is built
  if (require('fs').existsSync(indexPath)) {
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(indexPath);
  } else {
    res.status(503).json({
      success: false,
      message: 'Frontend not built. Please run: cd frontend && npm run build',
      error: 'Frontend build not found'
    });
  }
});

const PORT = process.env.PORT || 5000;

// (httpServer + io are created near the top of this file, before the status
// monitor, so the monitor can reuse the same Socket.IO instance.)

// Middleware: Authenticate socket connections
io.use((socket, next) => {
  (async () => {
    const token = socket.handshake.auth.token;
    if (!token) {
      logger.warn('[Socket] Connection rejected: No token provided');
      return next(new Error('Authentication required'));
    }

    try {
      const jwt = require('jsonwebtoken');
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select('role isActive deletedAt').lean();

      if (!user || !user.isActive || user.deletedAt) {
        return next(new Error('User is not allowed to connect'));
      }

      if (user.role !== 'admin') {
        const enabledConfig = await SystemConfig.findOne({ key: 'site_access_enabled' }).lean();
        const siteAccessEnabled = (enabledConfig?.value || 'true').toLowerCase() !== 'false';
        if (!siteAccessEnabled) {
          return next(new Error('Maintenance mode active'));
        }
      }

      socket.user = decoded;
      socket.userId = decoded.id;
      logger.info(`[Socket] User ${socket.userId} authenticated`);
      next();
    } catch (error) {
      logger.warn(`[Socket] Authentication failed: ${error.message}`);
      next(new Error('Invalid token: ' + error.message));
    }
  })();
});

// Socket.IO connection handling
io.on('connection', (socket) => {
  logger.info(`[Socket] User ${socket.userId} connected`, { socketId: socket.id });

  // Join a user-specific room
  socket.join(`user:${socket.userId}`);

  // Listen for disconnect
  socket.on('disconnect', () => {
    logger.info(`[Socket] User ${socket.userId} disconnected`, { socketId: socket.id });
  });
});

// Make io available to routes
app.locals.io = io;

async function startServer(port = PORT) {
  await connectDatabase();

  if (process.env.NODE_ENV !== 'test') {
    startResumeBillingJob();
    startQboTokenKeepAliveJob();
  }

  if (httpServer.listening) {
    return httpServer;
  }

  await new Promise((resolve, reject) => {
    httpServer.once('error', reject);
    httpServer.listen(port, () => {
      httpServer.removeListener('error', reject);
      logger.info(`Server running on port ${port} with Socket.IO enabled`);
      resolve();
    });
  });

  return httpServer;
}

// Catch unhandled rejections and uncaught exceptions
process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled Promise Rejection', { reason: reason?.message || reason, stack: reason?.stack });
});

process.on('uncaughtException', (err) => {
  logger.error('Uncaught Exception', { message: err.message, stack: err.stack });
  // Give logger time to flush, then let PM2 restart
  setTimeout(() => process.exit(1), 1000);
});

if (require.main === module) {
  startServer().catch(err => {
    logger.error('Server startup error', { message: err.message, stack: err.stack });
    process.exit(1);
  });
}

module.exports = { app, httpServer, io, connectDatabase, startServer };
