require('dotenv').config();

const fs = require('fs');
const path = require('path');
const http = require('http');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const cron = require('node-cron');
const { Server } = require('socket.io');

const db = require('./src/config/database');
const { connectRedis } = require('./src/config/redis');
const { notFoundHandler, errorHandler } = require('./src/middleware/errorHandler');
const riskEngine = require('./src/services/riskEngine');

const PORT = parseInt(process.env.PORT || '3001', 10);
const UPLOAD_DIR = path.resolve(process.cwd(), process.env.UPLOAD_DIR || './uploads');

// Ensure uploads directory exists on startup
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const allowedOrigins = Array.from(
  new Set(
    [
      'http://localhost:5173',
      ...(process.env.FRONTEND_URL
        ? process.env.FRONTEND_URL.split(',').map((s) => s.trim()).filter(Boolean)
        : []),
    ]
  )
);

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    credentials: true,
  },
});

io.on('connection', (socket) => {
  console.log(`[Socket.io] Client connected: ${socket.id}`);

  const initialUserId = socket.handshake.auth?.userId || socket.handshake.query?.userId;
  if (initialUserId) {
    socket.join(`user:${initialUserId}`);
  }

  socket.on('join', (userId) => {
    if (userId) {
      socket.join(`user:${userId}`);
    }
  });

  socket.on('disconnect', (reason) => {
    console.log(`[Socket.io] Client disconnected: ${socket.id} (${reason})`);
  });
});

app.set('io', io);

// Export app, server, and io before mounting routes
module.exports = { app, server, io };

// Security, logging, CORS, and body parsing middleware
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`Origin ${origin} not allowed by CORS`));
    },
    credentials: true,
  })
);
app.use(morgan('dev'));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Attach Socket.io instance onto every request
app.use((req, _res, next) => {
  req.io = io;
  next();
});

// Rate limiter for API endpoints
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 500,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: 'Too many requests, please try again later.' },
});
app.use('/api', apiLimiter);

// Serve uploaded files statically
app.use('/uploads', express.static(UPLOAD_DIR));

// Health check endpoints
app.get('/health', async (_req, res) => {
  let dbConnected = false;
  try {
    await db.testConnection();
    dbConnected = true;
  } catch (_err) {
    dbConnected = false;
  }

  res.status(dbConnected ? 200 : 503).json({
    success: true,
    service: 'civiceye-backend',
    status: dbConnected ? 'ok' : 'degraded',
    database: dbConnected ? 'connected' : 'disconnected',
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/health', (req, res) => res.redirect(307, '/health'));

// Mount API routes
app.use('/api/auth', require('./src/routes/auth'));
app.use('/api/reports', require('./src/routes/reports'));
app.use('/api/admin', require('./src/routes/admin'));
app.use('/api/analytics', require('./src/routes/analytics'));
app.use('/api/notifications', require('./src/routes/notifications'));
app.use('/api/ai-reports', require('./src/routes/aiReports'));

// 404 & global error handling
app.use(notFoundHandler);
app.use(errorHandler);

/**
 * Scheduled job: Daily recalculation of risk scores for aging unresolved reports.
 */
function startScheduledJobs() {
  cron.schedule('0 2 * * *', async () => {
    try {
      const openRes = await db.query(
        `SELECT id, category, description, ai_detections,
                EXTRACT(EPOCH FROM (NOW() - created_at)) / 3600.0 AS age_hours
         FROM reports
         WHERE status NOT IN ('resolved', 'rejected')
           AND created_at < NOW() - INTERVAL '7 days'`
      );

      for (const row of openRes.rows) {
        const dupRes = await db.query(
          `SELECT COUNT(*)::int AS cnt FROM reports WHERE duplicate_of = $1`,
          [row.id]
        );
        const updatedRisk = riskEngine.calculateRisk({
          category: row.category,
          description: row.description,
          duplicateCount: dupRes.rows[0]?.cnt || 0,
          reportAgeHours: Number(row.age_hours) || 0,
          ai_detections: Array.isArray(row.ai_detections) ? row.ai_detections : [],
        });

        await db.query(
          `UPDATE reports
           SET risk_score = $1,
               risk_category = $2,
               risk_factors = $3::jsonb,
               recommended_action = $4,
               updated_at = NOW()
           WHERE id = $5`,
          [
            updatedRisk.score,
            updatedRisk.category,
            JSON.stringify(updatedRisk.factors),
            updatedRisk.recommendedAction,
            row.id,
          ]
        );
      }

      if (openRes.rows.length > 0) {
        console.log(`[Cron] Re-evaluated risk scores for ${openRes.rows.length} aging report(s).`);
      }
    } catch (err) {
      console.warn('[Cron] Daily risk escalation skipped:', err.message);
    }
  });
}

if (require.main === module) {
  if (process.env.REDIS_URL) {
    connectRedis().catch(() => {});
  }
  startScheduledJobs();

  server.listen(PORT, () => {
    console.log(`CivicEye AI backend listening on http://localhost:${PORT}`);
  });
}
