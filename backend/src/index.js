import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import dotenv from 'dotenv';
import prisma from './config/prisma.js';
import routes from './routes/index.js';
import { errorHandler } from './middleware/errorHandler.js';
import { startNotificationScheduler } from './services/notificationService.js';
import {
  ensureLocalTranslationServiceStarted,
  stopLocalTranslationService,
} from './services/translationService.js';
import { resolveOrRestoreUploadFile } from './utils/fileStore.js';
import { ensureAf2RecordsReady } from './utils/af2RecordStore.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BACKEND_ROOT = path.resolve(__dirname, '..');

dotenv.config({ path: path.join(BACKEND_ROOT, '.env') });

const app = express();
const PORT = Number(process.env.PORT) || 3000;

// ---------------------
// Middleware
// ---------------------
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);
app.use(morgan('dev'));
app.use(
  cors({
    origin: true,
    credentials: true,
  })
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve uploaded static files (profile photos, module PDFs, submissions)
const backendUploadsDir = path.join(BACKEND_ROOT, 'uploads');
const cwdUploadsDir = path.resolve(process.cwd(), 'uploads');
const bundledModulesDir = path.join(BACKEND_ROOT, 'bundled-modules');
app.use('/uploads', express.static(backendUploadsDir));
if (cwdUploadsDir !== backendUploadsDir && fs.existsSync(cwdUploadsDir)) {
  app.use('/uploads', express.static(cwdUploadsDir));
}
if (fs.existsSync(bundledModulesDir)) {
  app.use('/uploads/modules', express.static(bundledModulesDir));
}
app.use('/uploads', async (req, res) => {
  try {
    const resolvedPath = await resolveOrRestoreUploadFile(req.path);
    if (resolvedPath && fs.existsSync(resolvedPath)) {
      return res.sendFile(resolvedPath);
    }
  } catch (err) {
    console.warn('[Uploads Fallback] Could not resolve uploaded file:', err.message);
  }
  return res.status(404).json({ error: 'Uploaded file not found' });
});

// ---------------------
// Routes
// ---------------------
app.get('/', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'ALS LMS Backend API',
    health: '/api/health',
  });
});

app.use('/api', routes);

// ---------------------
// Error Handling
// ---------------------
app.use(errorHandler);

// ---------------------
// Start Server with EADDRINUSE Recovery & Graceful Shutdown
// ---------------------
let activeServer = null;
let backgroundServicesStarted = false;
const IS_NODEMON =
  process.env.npm_lifecycle_event === 'dev' ||
  Boolean(process.env.NODEMON) ||
  process.argv.some((arg) => arg.toLowerCase().includes('nodemon'));

function startBackgroundServices() {
  if (backgroundServicesStarted) return;
  backgroundServicesStarted = true;
  ensureAf2RecordsReady().catch((err) => {
    console.warn('[af2RecordStore] Startup initialization warning:', err.message);
  });
  startNotificationScheduler();
  ensureLocalTranslationServiceStarted().catch((err) => {
    console.warn('[TranslationService] Background startup warning:', err.message);
  });
}

function startServer(port, retriesLeft = 5) {
  const srv = app.listen(port, '0.0.0.0', () => {
    activeServer = srv;
    srv.keepAliveTimeout = 5000;
    srv.headersTimeout = 10000;
    srv.requestTimeout = 30000;
    console.log(`[ALS Backend] Server running on port ${port}`);
    startBackgroundServices();
  });

  srv.on('error', async (err) => {
    if (err.code === 'EADDRINUSE' && retriesLeft > 0) {
      console.warn(
        `[ALS Backend] Port ${port} temporarily in use, retrying in 400ms (${retriesLeft} attempts left)...`
      );
      setTimeout(() => {
        startServer(port, retriesLeft - 1);
      }, 400);
    } else if (err.code === 'EADDRINUSE') {
      console.error(
        `[ALS Backend] Port ${port} is already in use. Another backend instance may already be running. Exiting without starting duplicate services.`
      );
      try {
        await prisma.$disconnect();
      } catch {}
      process.exit(1);
    } else {
      console.error('[ALS Backend] Server listen error:', err);
      try {
        await prisma.$disconnect();
      } catch {}
      process.exit(1);
    }
  });
}

startServer(PORT);

async function gracefulShutdown(signal) {
  try {
    // Keep the local NLLB-200 process warm across Nodemon restarts;
    // nodemon.json "quit" hook cleans it up on Ctrl+C.
    if (!IS_NODEMON && signal !== 'SIGUSR2') {
      stopLocalTranslationService();
    }
    if (activeServer) {
      activeServer.closeAllConnections?.();
      await Promise.race([
        new Promise((resolve) => activeServer.close(() => resolve())),
        new Promise((resolve) => setTimeout(resolve, 1500)),
      ]);
    }
    await prisma.$disconnect();
  } catch (_err) {
    // ignore shutdown cleanup errors
  } finally {
    if (signal === 'SIGUSR2') {
      process.kill(process.pid, 'SIGUSR2');
    } else {
      process.exit(0);
    }
  }
}

process.once('SIGINT', () => gracefulShutdown('SIGINT'));
process.once('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.once('SIGUSR2', () => gracefulShutdown('SIGUSR2'));

process.on('unhandledRejection', (reason) => {
  console.error('[ALS Backend] Unhandled Promise Rejection:', reason);
});

process.on('uncaughtException', (err) => {
  console.error('[ALS Backend] Uncaught Exception:', err);
});

export default app;
