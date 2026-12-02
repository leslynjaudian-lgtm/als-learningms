import { Router } from 'express';
import { optionalAuth } from '../middleware/authMiddleware.js';
import { lookupWordDefinition } from '../services/dictionaryService.js';

const router = Router();

// Sliding-window rate limiter (45 lookups per 60 seconds per user/IP)
const RATE_WINDOW_MS = 60 * 1000;
const RATE_MAX_REQUESTS = 45;
const rateBucket = new Map();

function checkDictionaryRateLimit(req, res, next) {
  const key = String(req.user?.userId || req.ip || 'anon');
  const now = Date.now();
  const timestamps = (rateBucket.get(key) || []).filter((ts) => now - ts < RATE_WINDOW_MS);

  if (timestamps.length >= RATE_MAX_REQUESTS) {
    return res.status(429).json({
      error: 'Too many word lookups. Please wait a moment and try again.',
      code: 'RATE_LIMITED',
    });
  }

  timestamps.push(now);
  rateBucket.set(key, timestamps);

  // Periodic lightweight cleanup to avoid unbounded memory growth
  if (rateBucket.size > 500) {
    for (const [k, list] of rateBucket.entries()) {
      if (list.every((ts) => now - ts >= RATE_WINDOW_MS)) {
        rateBucket.delete(k);
      }
    }
  }

  next();
}

async function handleLookup(req, res) {
  try {
    const isGet = req.method === 'GET';
    const rawWord = isGet ? req.query.word : req.body?.word;
    const rawContext = isGet ? req.query.context : req.body?.context;
    const preferredLanguage = isGet ? req.query.language : req.body?.language;

    const result = await lookupWordDefinition(rawWord, rawContext, preferredLanguage);
    return res.json(result);
  } catch (err) {
    const status = err.statusCode || 500;
    if (process.env.NODE_ENV !== 'production') {
      console.error(`[DictionaryRoute] ${req.method} /api/dictionary/lookup failed (${status}):`, err.message);
    }
    return res.status(status).json({
      error:
        status === 400
          ? err.message
          : status === 503
          ? 'Check imong internet connection and try again.'
          : 'Check imong internet connection and try again.',
      code: err.code || (status === 400 ? 'INVALID_WORD' : 'LOOKUP_FAILED'),
    });
  }
}

/**
 * POST /api/dictionary/lookup
 * Body: { word: string, context?: string, language?: 'en' | 'fil' }
 */
router.post('/lookup', optionalAuth, checkDictionaryRateLimit, handleLookup);

/**
 * GET /api/dictionary/lookup?word=...&context=...
 */
router.get('/lookup', optionalAuth, checkDictionaryRateLimit, handleLookup);

export default router;
