
import './config/env.js';
import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { pool } from './config/db.js';
import { uploadsDirectory } from './middleware/uploadMiddleware.js';
import authRoutes from './routes/authRoutes.js';
import postRoutes from './routes/postRoutes.js';
import commentRoutes from './routes/commentRoutes.js';
import messageRoutes from './routes/messageRoutes.js';
import adminRoutes from './routes/adminRoutes.js';

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  throw new Error(
    'JWT_SECRET must be set to a random value of at least 32 characters.'
  );
}

const app = express();

const PORT = Number(process.env.PORT) || 5000;
const HOST = '0.0.0.0';

app.disable('x-powered-by');

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

app.use(
  cors({
    origin: (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
      .split(',')
      .map((origin) => origin.trim()),
  })
);

app.use(express.json({ limit: '1mb' }));

app.use(
  '/uploads',
  express.static(uploadsDirectory, {
    fallthrough: false,
    maxAge: '1d',
  })
);

app.get('/api/health', async (_req, res, next) => {
  try {
    await pool.query('SELECT 1');
    return res.json({
      status: 'ok',
      database: 'connected',
    });
  } catch (error) {
    return next(error);
  }
});

app.use(
  '/api/auth/login',
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: {
      message: 'Too many login attempts. Please try again later.',
    },
  })
);

app.use('/api/auth', authRoutes);
app.use('/api/posts', postRoutes);
app.use('/api', commentRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/admin', adminRoutes);

app.use((_req, res) => {
  res.status(404).json({
    message: 'API route not found.',
  });
});

app.use((error, _req, res, _next) => {
  if (error.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({
      message: 'Image must be 5 MB or smaller.',
    });
  }

  if (error.code === 'LIMIT_UNEXPECTED_FILE') {
    return res.status(400).json({
      message: 'Upload one image using the image field.',
    });
  }

  const status = Number.isInteger(error.status)
    ? error.status
    : 500;

  if (status >= 500) {
    console.error(error);
  }

  return res.status(status).json({
    message:
      status >= 500
        ? 'A server error occurred. Please try again.'
        : error.message,
  });
});

// IMPORTANT: Bind to 0.0.0.0 for Render deployment
const server = app.listen(PORT, HOST, () => {
  console.log(`CampusCare 360 API running on ${HOST}:${PORT}`);
});

async function shutdown(signal) {
  console.log(`${signal} received; closing API server.`);

  server.close(async () => {
    try {
      await pool.end();
      process.exit(0);
    } catch (error) {
      console.error('Error closing database connection:', error);
      process.exit(1);
    }
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
