import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { spawn, execFileSync } from 'child_process';
import { fileURLToPath } from 'url';
import prisma from '../config/prisma.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../../..');
const TRANSLATION_SERVICE_DIR = path.join(REPO_ROOT, 'translation-service');
const SERVICE_LOG_PATH = path.join(TRANSLATION_SERVICE_DIR, 'service.log');
const SERVICE_PID_PATH = path.join(TRANSLATION_SERVICE_DIR, '.nllb.pid');
const IS_NODEMON =
  process.env.npm_lifecycle_event === 'dev' ||
  Boolean(process.env.NODEMON) ||
  process.argv.some((arg) => arg.toLowerCase().includes('nodemon'));

const DEFAULT_TRANSLATION_SERVICE_URL = 'http://127.0.0.1:8001';
const TRANSLATION_TIMEOUT_MS = Number(process.env.TRANSLATION_TIMEOUT_MS) || 30000;
const CLOUD_REQUEST_TIMEOUT_MS = 6000;
const CLOUD_CONCURRENCY_LIMIT = 5;
const MAX_CACHE_ENTRIES = 5000;
const MAX_TEXTS_PER_REQUEST = 100;
const MAX_CHARS_PER_TEXT = 5000;
const MAX_TOTAL_CHARS = 50000;

// In-memory LRU-like cache: key -> { translatedText, detectedSourceLanguage, alreadyTargetLanguage }
const translationCache = new Map();
// In-flight deduplication map: key -> Promise<{ translatedText, detectedSourceLanguage, alreadyTargetLanguage }>
const inFlightTranslations = new Map();
// Track active background pre-translation jobs per moduleId
const activeModulePretranslations = new Set();
let cacheTableEnsured = false;
let ensureTablePromise = null;

// Singleton child process state (prevents duplicate processes and avoids detached console windows)
let pythonProcess = null;
let startupPromise = null;
let lastStartupError = null;

function getServiceUrl() {
  return String(
    process.env.TRANSLATION_SERVICE_URL || DEFAULT_TRANSLATION_SERVICE_URL
  )
    .trim()
    .replace(/\/+$/, '');
}

function getLocalPythonExecutable() {
  const winBin = path.join(TRANSLATION_SERVICE_DIR, '.venv', 'Scripts', 'python.exe');
  if (fs.existsSync(winBin)) return winBin;
  const posixBin = path.join(TRANSLATION_SERVICE_DIR, '.venv', 'bin', 'python');
  if (fs.existsSync(posixBin)) return posixBin;
  return null;
}

function appendServiceLog(prefix, chunk) {
  const text = String(chunk || '').trim();
  if (!text) return;
  for (const line of text.split(/\r?\n/)) {
    if (line.trim()) {
      console.log(`[NLLB Python ${prefix}] ${line}`);
    }
  }
  try {
    fs.appendFileSync(
      SERVICE_LOG_PATH,
      `[${new Date().toISOString()}] [${prefix}] ${text}\n`,
      'utf8'
    );
  } catch {
    // ignore file logging errors
  }
}

export async function isTranslationServiceAlive(serviceUrl = getServiceUrl()) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2000);
  try {
    const res = await fetch(`${serviceUrl}/health`, { signal: controller.signal });
    if (!res.ok) return { alive: false, ready: false };
    const data = await res.json();
    return { alive: true, ready: Boolean(data?.ready) };
  } catch {
    return { alive: false, ready: false };
  } finally {
    clearTimeout(timer);
  }
}

function readTrackedPid() {
  try {
    if (!fs.existsSync(SERVICE_PID_PATH)) return null;
    const pid = Number(fs.readFileSync(SERVICE_PID_PATH, 'utf8').trim());
    return pid && !Number.isNaN(pid) ? pid : null;
  } catch {
    return null;
  }
}

function isPidAlive(pid) {
  if (!pid) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function writeTrackedPid(pid) {
  try {
    fs.writeFileSync(SERVICE_PID_PATH, String(pid), 'utf8');
  } catch {
    // ignore pid write errors
  }
}

function clearTrackedPid(expectedPid = null) {
  try {
    if (!fs.existsSync(SERVICE_PID_PATH)) return;
    if (expectedPid !== null) {
      const current = readTrackedPid();
      if (current !== null && current !== expectedPid) return;
    }
    fs.unlinkSync(SERVICE_PID_PATH);
  } catch {
    // ignore pid cleanup errors
  }
}

/**
 * Starts the local Python FastAPI + Meta NLLB-200 service as a hidden background
 * child process (windowsHide: true so Windows never opens a console window).
 * In Nodemon dev mode, the process is detached and tracked via .nllb.pid so
 * backend restarts reuse the already-loaded model instead of reloading it.
 */
export async function ensureLocalTranslationServiceStarted() {
  const serviceUrl = getServiceUrl();
  const isDefaultLocalUrl = /^https?:\/\/(127\.0\.0\.1|localhost):8001(\/|$)/i.test(serviceUrl);
  if (!isDefaultLocalUrl) {
    return isTranslationServiceAlive(serviceUrl);
  }

  const status = await isTranslationServiceAlive(serviceUrl);
  if (status.alive) {
    console.log(
      `[TranslationService] Reusing running NLLB-200 service on 127.0.0.1:8001 (ready=${status.ready}).`
    );
    return status;
  }

  if (pythonProcess && pythonProcess.exitCode === null && !pythonProcess.killed) {
    return { alive: false, ready: false };
  }

  const trackedPid = readTrackedPid();
  if (trackedPid && isPidAlive(trackedPid)) {
    return { alive: false, ready: false };
  }
  if (trackedPid) {
    clearTrackedPid(trackedPid);
  }

  if (startupPromise) {
    return startupPromise;
  }

  startupPromise = (async () => {
    try {
      const recheck = await isTranslationServiceAlive(serviceUrl);
      if (recheck.alive) {
        console.log(
          `[TranslationService] Reusing running NLLB-200 service on 127.0.0.1:8001 (ready=${recheck.ready}).`
        );
        return recheck;
      }

      const pythonBin = getLocalPythonExecutable();
      const appPy = path.join(TRANSLATION_SERVICE_DIR, 'app.py');
      if (!pythonBin || !fs.existsSync(appPy)) {
        lastStartupError = 'Local Python virtual environment or translation-service/app.py not found.';
        console.warn(`[TranslationService] ${lastStartupError} Using cloud fallback.`);
        return { alive: false, ready: false };
      }

      lastStartupError = null;
      console.log('[TranslationService] Starting hidden background NLLB-200 service on 127.0.0.1:8001...');

      if (IS_NODEMON && process.platform === 'win32') {
        // On Windows, Nodemon restarts using taskkill /T which kills direct children of node.
        // Launching via a short-lived PowerShell Start-Process detaches the Python process tree
        // so Nodemon file-change restarts keep the model warm, while nodemon.json "quit" cleans it up on Ctrl+C.
        const argsList = [
          '-u',
          '-m',
          'uvicorn',
          'app:app',
          '--app-dir',
          TRANSLATION_SERVICE_DIR,
          '--host',
          '127.0.0.1',
          '--port',
          '8001',
        ]
          .map((a) => `'${a.replace(/'/g, "''")}'`)
          .join(', ');
        const psCmd = `$p = Start-Process -FilePath '${pythonBin.replace(/'/g, "''")}' -ArgumentList @(${argsList}) -WorkingDirectory '${REPO_ROOT.replace(/'/g, "''")}' -WindowStyle Hidden -RedirectStandardOutput '${SERVICE_LOG_PATH.replace(/'/g, "''")}' -RedirectStandardError '${path.join(TRANSLATION_SERVICE_DIR, 'service.err.log').replace(/'/g, "''")}' -PassThru; $p.Id`;
        const out = execFileSync('powershell.exe', ['-NoProfile', '-WindowStyle', 'Hidden', '-Command', psCmd], {
          encoding: 'utf8',
          windowsHide: true,
        });
        const spawnedPid = Number(String(out || '').trim().split(/\r?\n/).pop());
        if (spawnedPid && !Number.isNaN(spawnedPid)) {
          writeTrackedPid(spawnedPid);
        }
        return { alive: true, ready: false };
      }

      let logFd = null;
      const stdio = IS_NODEMON
        ? (() => {
            logFd = fs.openSync(SERVICE_LOG_PATH, 'a');
            return ['ignore', logFd, logFd];
          })()
        : ['ignore', 'pipe', 'pipe'];

      const child = spawn(
        pythonBin,
        [
          '-u',
          '-m',
          'uvicorn',
          'app:app',
          '--app-dir',
          TRANSLATION_SERVICE_DIR,
          '--host',
          '127.0.0.1',
          '--port',
          '8001',
        ],
        {
          cwd: REPO_ROOT,
          detached: IS_NODEMON,
          windowsHide: true,
          stdio,
          env: {
            ...process.env,
            PYTHONUNBUFFERED: '1',
            HF_HUB_DISABLE_SYMLINKS_WARNING: '1',
          },
        }
      );

      if (logFd !== null) {
        try {
          fs.closeSync(logFd);
        } catch {}
      }

      pythonProcess = child;
      if (child.pid) {
        writeTrackedPid(child.pid);
      }

      if (IS_NODEMON) {
        child.unref();
      } else {
        if (child.stdout) {
          child.stdout.on('data', (chunk) => appendServiceLog('OUT', chunk));
        }
        if (child.stderr) {
          child.stderr.on('data', (chunk) => appendServiceLog('ERR', chunk));
        }
      }

      child.on('error', (err) => {
        lastStartupError = err.message;
        console.error('[TranslationService] Python process error:', err.message);
        if (pythonProcess === child) {
          pythonProcess = null;
        }
        if (child.pid) clearTrackedPid(child.pid);
      });

      child.on('exit', (code, signal) => {
        if (code !== 0 && code !== null) {
          lastStartupError = `Python service exited with code ${code}`;
          console.error(`[TranslationService] Python service exited (code=${code}, signal=${signal})`);
        }
        if (pythonProcess === child) {
          pythonProcess = null;
        }
        if (child.pid) clearTrackedPid(child.pid);
      });

      return { alive: true, ready: false };
    } finally {
      startupPromise = null;
    }
  })();

  return startupPromise;
}

export function stopLocalTranslationService() {
  if (pythonProcess && pythonProcess.exitCode === null && !pythonProcess.killed) {
    try {
      pythonProcess.kill();
    } catch {
      // ignore kill error on shutdown
    }
    pythonProcess = null;
  }
  const trackedPid = readTrackedPid();
  if (trackedPid && isPidAlive(trackedPid)) {
    try {
      process.kill(trackedPid, 'SIGTERM');
    } catch {
      // ignore kill error
    }
  }
  clearTrackedPid();
}

if (!IS_NODEMON) {
  process.on('exit', () => {
    stopLocalTranslationService();
  });
}

async function waitForTranslationServiceReady(serviceUrl, maxWaitMs = 90000) {
  let status = await isTranslationServiceAlive(serviceUrl);
  if (status.ready) return true;

  // If serviceUrl points to a non-default URL (or no local Python venv exists on Railway),
  // do not attempt to spawn local Python on port 8001 or wait 90s; immediately return false
  // so the cloud fallback handles the request without delay.
  const isDefaultLocalUrl = /^https?:\/\/(127\.0\.0\.1|localhost):8001(\/|$)/i.test(serviceUrl);
  if (!isDefaultLocalUrl || (!status.alive && !getLocalPythonExecutable())) {
    return false;
  }

  // Only start if not alive and no process is currently running
  if (!status.alive && (!pythonProcess || pythonProcess.exitCode !== null)) {
    await ensureLocalTranslationServiceStarted();
  }

  const deadline = Date.now() + maxWaitMs;
  while (Date.now() < deadline) {
    if (lastStartupError && (!pythonProcess || pythonProcess.exitCode !== null)) {
      const checkAfterExit = await isTranslationServiceAlive(serviceUrl);
      if (!checkAfterExit.alive) {
        return false;
      }
    }
    await new Promise((r) => setTimeout(r, 1500));
    status = await isTranslationServiceAlive(serviceUrl);
    if (status.ready) return true;
  }
  return false;
}

const TAGALOG_MARKERS = new Set([
  'ang', 'ng', 'mga', 'sa', 'na', 'ay', 'at', 'o', 'kung', 'para',
  'ito', 'iyan', 'iyon', 'bawat', 'tanong', 'sagot', 'piliin', 'basahin',
  'basahing', 'mabuti', 'tamang', 'mali', 'tama', 'hindi', 'oo', 'wala',
  'may', 'mayroon', 'dahil', 'upang', 'nang', 'paano', 'bakit', 'ano',
  'sino', 'saan', 'kailan', 'alin', 'ilan', 'isulat', 'ibigay', 'tukuyin',
  'sumusunod', 'alinman', 'gawin', 'aralin', 'modyul', 'pagsusulit',
  'pagkatapos', 'bago', 'iyong', 'inyong', 'natin', 'nila', 'niya', 'siya',
  'ako', 'ikaw', 'kayo', 'tayo', 'sila', 'dapat', 'huwag', 'gamitin',
]);

const ENGLISH_MARKERS = new Set([
  'the', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has',
  'had', 'do', 'does', 'did', 'will', 'would', 'shall', 'should', 'can',
  'could', 'may', 'might', 'must', 'and', 'or', 'but', 'if', 'then',
  'which', 'what', 'who', 'whom', 'whose', 'where', 'when', 'why', 'how',
  'this', 'that', 'these', 'those', 'each', 'every', 'choose', 'select',
  'read', 'question', 'answer', 'correct', 'incorrect', 'following',
  'carefully', 'true', 'false', 'write', 'your', 'you', 'with', 'from',
  'for', 'about', 'into', 'after', 'before', 'between', 'under', 'above',
]);

function detectSourceLangIso(text, requestedSource = 'auto') {
  const req = String(requestedSource || 'auto').trim().toLowerCase();
  if (req === 'tl' || req === 'fil' || req === 'tgl' || req === 'tgl_latn') {
    return { iso: 'tl', nllb: 'tgl_Latn' };
  }
  if (req === 'en' || req === 'eng' || req === 'eng_latn') {
    return { iso: 'en', nllb: 'eng_Latn' };
  }

  const tokens = String(text || '').toLowerCase().match(/[a-z]+/g) || [];
  let tlScore = 0;
  let enScore = 0;
  for (const tok of tokens) {
    if (TAGALOG_MARKERS.has(tok)) tlScore++;
    if (ENGLISH_MARKERS.has(tok)) enScore++;
  }
  if (tlScore > enScore) {
    return { iso: 'tl', nllb: 'tgl_Latn' };
  }
  return { iso: 'en', nllb: 'eng_Latn' };
}

/**
 * Free, keyless cloud translation fallback for deployed environments (Railway)
 * where the local Python NLLB-200 virtual environment is not present.
 * Primary: Google Translate public GTX endpoint (supports Cebuano `ceb` natively).
 * Secondary backup: MyMemory free translation endpoint.
 */
async function translateSingleViaFreeCloud(text, sourceLanguage = 'auto') {
  const { iso, nllb } = detectSourceLangIso(text, sourceLanguage);

  // Provider 1: Google Translate free GTX endpoint
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), CLOUD_REQUEST_TIMEOUT_MS);
    try {
      const slParam = sourceLanguage && sourceLanguage !== 'auto' ? iso : 'auto';
      const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(slParam)}&tl=ceb&dt=t&q=${encodeURIComponent(text)}`;
      const res = await fetch(url, {
        method: 'GET',
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; ALS-LMS/1.0)',
          Accept: 'application/json',
        },
        signal: controller.signal,
      });

      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && Array.isArray(data[0])) {
          const joined = data[0]
            .map((segment) => (Array.isArray(segment) && segment[0] ? String(segment[0]) : ''))
            .join('')
            .trim();
          if (joined) {
            const detectedIso = typeof data[2] === 'string' ? data[2].toLowerCase() : iso;
            const detectedNllb =
              detectedIso === 'tl' || detectedIso === 'fil'
                ? 'tgl_Latn'
                : detectedIso === 'ceb'
                  ? 'ceb_Latn'
                  : nllb;
            return {
              originalText: text,
              translatedText: joined,
              detectedSourceLanguage: detectedNllb,
              alreadyTargetLanguage: detectedIso === 'ceb',
            };
          }
        }
      }
    } finally {
      clearTimeout(timer);
    }
  } catch (err) {
    console.warn('[TranslationService] Primary cloud fallback warning:', err.message);
  }

  // Provider 2: MyMemory free keyless API backup
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), CLOUD_REQUEST_TIMEOUT_MS);
    try {
      const langPair = `${iso}|ceb`;
      const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${encodeURIComponent(langPair)}`;
      const res = await fetch(url, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      if (res.ok) {
        const data = await res.json();
        const translated = String(data?.responseData?.translatedText || '').trim();
        if (translated && Number(data?.responseStatus || 200) === 200) {
          return {
            originalText: text,
            translatedText: translated,
            detectedSourceLanguage: nllb,
            alreadyTargetLanguage: false,
          };
        }
      }
    } finally {
      clearTimeout(timer);
    }
  } catch (err) {
    console.warn('[TranslationService] Secondary cloud fallback warning:', err.message);
  }

  return null;
}

async function translateBatchViaFreeCloud(texts, sourceLanguage = 'auto') {
  const results = new Array(texts.length).fill(null);
  let cursor = 0;

  async function worker() {
    while (cursor < texts.length) {
      const i = cursor++;
      results[i] = await translateSingleViaFreeCloud(texts[i], sourceLanguage);
    }
  }

  const workerCount = Math.min(CLOUD_CONCURRENCY_LIMIT, texts.length);
  await Promise.all(Array.from({ length: workerCount }, () => worker()));
  return results;
}

function stripHtmlForModel(html) {
  return String(html ?? '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h[1-6])>/gi, '\n')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

function getCacheKey(text, sourceLanguage) {
  return crypto
    .createHash('sha256')
    .update(`${sourceLanguage || 'auto'}::ceb_Latn::${text}`)
    .digest('hex');
}

function getSourceHash(text) {
  return crypto.createHash('sha256').update(String(text || '')).digest('hex');
}

function setCacheEntry(key, value) {
  if (translationCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = translationCache.keys().next().value;
    if (oldestKey !== undefined) {
      translationCache.delete(oldestKey);
    }
  }
  translationCache.set(key, value);
}

async function ensureTranslationCacheTable() {
  if (cacheTableEnsured) return;
  if (ensureTablePromise) return ensureTablePromise;

  ensureTablePromise = (async () => {
    try {
      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS translation_cache (
          id INT NOT NULL AUTO_INCREMENT,
          cache_key VARCHAR(64) NOT NULL,
          source_hash VARCHAR(64) NOT NULL,
          source_language VARCHAR(20) NOT NULL DEFAULT 'auto',
          target_language VARCHAR(20) NOT NULL DEFAULT 'ceb_Latn',
          original_text TEXT NOT NULL,
          translated_text TEXT NOT NULL,
          detected_source_language VARCHAR(20) NULL,
          already_target_language TINYINT(1) NOT NULL DEFAULT 0,
          module_id INT NULL,
          created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
          PRIMARY KEY (id),
          UNIQUE INDEX translation_cache_cache_key_key (cache_key),
          INDEX translation_cache_module_id_idx (module_id),
          INDEX translation_cache_source_hash_idx (source_hash)
        ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
      `);
      cacheTableEnsured = true;
    } catch (err) {
      console.warn('[TranslationService] Could not ensure translation_cache table:', err.message);
    } finally {
      ensureTablePromise = null;
    }
  })();

  return ensureTablePromise;
}

async function fetchDbCachedTranslations(keys) {
  const hits = new Map();
  if (!Array.isArray(keys) || keys.length === 0) return hits;

  try {
    await ensureTranslationCacheTable();
    const placeholders = keys.map(() => '?').join(', ');
    const rows = await prisma.$queryRawUnsafe(
      `SELECT cache_key, translated_text, detected_source_language, already_target_language
       FROM translation_cache
       WHERE cache_key IN (${placeholders})`,
      ...keys
    );
    for (const row of rows || []) {
      hits.set(row.cache_key, {
        translatedText: String(row.translated_text || ''),
        detectedSourceLanguage: row.detected_source_language || null,
        alreadyTargetLanguage: Boolean(row.already_target_language),
      });
    }
  } catch (err) {
    console.warn('[TranslationService] DB cache read warning:', err.message);
  }
  return hits;
}

async function persistDbCachedTranslations(records) {
  if (!Array.isArray(records) || records.length === 0) return;

  try {
    await ensureTranslationCacheTable();
    for (const rec of records) {
      await prisma.$executeRawUnsafe(
        `INSERT INTO translation_cache
          (cache_key, source_hash, source_language, target_language, original_text, translated_text, detected_source_language, already_target_language, module_id, created_at, updated_at)
         VALUES (?, ?, ?, 'ceb_Latn', ?, ?, ?, ?, ?, NOW(3), NOW(3))
         ON DUPLICATE KEY UPDATE
           translated_text = VALUES(translated_text),
           detected_source_language = VALUES(detected_source_language),
           already_target_language = VALUES(already_target_language),
           module_id = COALESCE(VALUES(module_id), module_id),
           updated_at = NOW(3)`,
        rec.cacheKey,
        rec.sourceHash,
        rec.sourceLanguage,
        rec.originalText,
        rec.translatedText,
        rec.detectedSourceLanguage,
        rec.alreadyTargetLanguage ? 1 : 0,
        rec.moduleId ?? null
      );
    }
  } catch (err) {
    console.warn('[TranslationService] DB cache write warning:', err.message);
  }
}

async function runProviderBatchTranslation(textsToTranslate, sourceLanguage) {
  const serviceUrl = getServiceUrl();
  // Wait briefly (max 4s) if local NLLB is finishing startup; otherwise fall back fast to cloud
  const isReady = await waitForTranslationServiceReady(serviceUrl, 4000);
  let modelTranslations = null;

  if (isReady) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), TRANSLATION_TIMEOUT_MS);

    try {
      const response = await fetch(`${serviceUrl}/translate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          texts: textsToTranslate,
          source_language: sourceLanguage,
          target_language: 'ceb_Latn',
        }),
        signal: controller.signal,
      });

      if (response.ok) {
        const serviceData = await response.json();
        if (
          Array.isArray(serviceData?.translations) &&
          serviceData.translations.length === textsToTranslate.length
        ) {
          modelTranslations = serviceData.translations;
        }
      } else if (response.status === 400) {
        const err = new Error('Translation unavailable. Please try again.');
        err.statusCode = 400;
        throw err;
      }
    } catch (err) {
      if (err.statusCode === 400) throw err;
      console.warn(
        `[TranslationService] Local NLLB service at ${serviceUrl} unreachable (${err.message}); using cloud fallback.`
      );
    } finally {
      clearTimeout(timeoutId);
    }
  }

  // Fallback to free keyless cloud translation when running on Railway or if local NLLB is unavailable
  if (!modelTranslations) {
    modelTranslations = await translateBatchViaFreeCloud(textsToTranslate, sourceLanguage);
  }

  return modelTranslations;
}

/**
 * Translates an array of texts into Cebuano/Bisaya (ceb_Latn) using:
 * 1) In-memory LRU cache
 * 2) Persistent MySQL translation_cache
 * 3) Local Python NLLB-200 service or free cloud fallback (batch + deduplicated)
 */
export async function translateToBisaya(texts, options = {}) {
  if (!Array.isArray(texts) || texts.length === 0) {
    const err = new Error('At least one text string is required.');
    err.statusCode = 400;
    throw err;
  }

  if (texts.length > MAX_TEXTS_PER_REQUEST) {
    const err = new Error(`Too many text items (max ${MAX_TEXTS_PER_REQUEST}).`);
    err.statusCode = 400;
    throw err;
  }

  const format = options.format === 'html' ? 'html' : 'text';
  const sourceLanguage = options.sourceLanguage ? String(options.sourceLanguage).trim() : 'auto';
  const moduleId = options.moduleId ? Number(options.moduleId) : null;
  const normalized = texts.map((t) =>
    format === 'html' ? stripHtmlForModel(t) : String(t ?? '').trim()
  );

  let totalChars = 0;
  for (const t of normalized) {
    if (t.length > MAX_CHARS_PER_TEXT) {
      const err = new Error(`Text exceeds maximum length of ${MAX_CHARS_PER_TEXT} characters.`);
      err.statusCode = 400;
      throw err;
    }
    totalChars += t.length;
  }
  if (totalChars > MAX_TOTAL_CHARS) {
    const err = new Error(`Total payload exceeds maximum of ${MAX_TOTAL_CHARS} characters.`);
    err.statusCode = 400;
    throw err;
  }

  const results = new Array(normalized.length);
  const missingByKey = new Map(); // cacheKey -> { text, indices: number[] }

  for (let i = 0; i < normalized.length; i++) {
    const text = normalized[i];
    if (!text) {
      results[i] = {
        originalText: text,
        translatedText: '',
        detectedSourceLanguage: null,
        alreadyTargetLanguage: false,
        cached: false,
      };
      continue;
    }

    const key = getCacheKey(text, sourceLanguage);
    if (translationCache.has(key)) {
      const hit = translationCache.get(key);
      translationCache.delete(key);
      translationCache.set(key, hit);
      results[i] = {
        originalText: text,
        ...hit,
        cached: true,
      };
    } else {
      if (!missingByKey.has(key)) {
        missingByKey.set(key, { text, indices: [] });
      }
      missingByKey.get(key).indices.push(i);
    }
  }

  if (missingByKey.size === 0) {
    return { translations: results };
  }

  // Step 2: Check persistent MySQL cache for missing keys
  const missingKeys = Array.from(missingByKey.keys());
  const dbHits = await fetchDbCachedTranslations(missingKeys);
  for (const [key, hit] of dbHits.entries()) {
    const group = missingByKey.get(key);
    if (!group) continue;
    setCacheEntry(key, hit);
    for (const idx of group.indices) {
      results[idx] = {
        originalText: group.text,
        ...hit,
        cached: true,
      };
    }
    missingByKey.delete(key);
  }

  if (missingByKey.size === 0) {
    return { translations: results };
  }

  // Step 3: Deduplicate against any in-flight translations for the same keys
  const keysToFetch = [];
  const textsToFetch = [];
  const awaitedPromises = [];

  for (const [key, group] of missingByKey.entries()) {
    if (inFlightTranslations.has(key)) {
      awaitedPromises.push({ key, group, promise: inFlightTranslations.get(key) });
    } else {
      keysToFetch.push(key);
      textsToFetch.push(group.text);
    }
  }

  if (textsToFetch.length > 0) {
    const batchPromise = runProviderBatchTranslation(textsToFetch, sourceLanguage);

    // Register per-key resolvers so concurrent callers share this batch
    const resolvers = new Map();
    for (let j = 0; j < keysToFetch.length; j++) {
      const key = keysToFetch[j];
      const text = textsToFetch[j];
      const itemPromise = batchPromise.then((modelTranslations) => {
        const item = Array.isArray(modelTranslations) ? modelTranslations[j] : null;
        if (!item || !String(item.translatedText || '').trim()) {
          throw new Error('Translation unavailable. Please try again.');
        }
        return {
          translatedText: String(item.translatedText).trim(),
          detectedSourceLanguage: item.detectedSourceLanguage || null,
          alreadyTargetLanguage: Boolean(item.alreadyTargetLanguage),
        };
      });
      inFlightTranslations.set(key, itemPromise);
      resolvers.set(key, { text, itemPromise });
    }

    try {
      const settled = await Promise.allSettled(
        keysToFetch.map((key) => resolvers.get(key).itemPromise)
      );

      const recordsToPersist = [];
      let successCount = 0;

      for (let j = 0; j < keysToFetch.length; j++) {
        const key = keysToFetch[j];
        const group = missingByKey.get(key);
        const outcome = settled[j];

        if (outcome.status === 'fulfilled') {
          successCount++;
          const entry = outcome.value;
          setCacheEntry(key, entry);
          recordsToPersist.push({
            cacheKey: key,
            sourceHash: getSourceHash(group.text),
            sourceLanguage,
            originalText: group.text,
            translatedText: entry.translatedText,
            detectedSourceLanguage: entry.detectedSourceLanguage,
            alreadyTargetLanguage: entry.alreadyTargetLanguage,
            moduleId,
          });
          for (const idx of group.indices) {
            results[idx] = {
              originalText: group.text,
              ...entry,
              cached: false,
            };
          }
        }
      }

      if (recordsToPersist.length > 0) {
        // Persist successful translations asynchronously (or await quick insert) so partial retries hit cache
        await persistDbCachedTranslations(recordsToPersist);
      }

      if (successCount < keysToFetch.length) {
        const err = new Error('Translation unavailable. Please try again.');
        err.statusCode = 503;
        throw err;
      }
    } finally {
      for (const key of keysToFetch) {
        inFlightTranslations.delete(key);
      }
    }
  }

  // Await any keys that were already in-flight from another request
  if (awaitedPromises.length > 0) {
    const settled = await Promise.allSettled(awaitedPromises.map((a) => a.promise));
    for (let j = 0; j < awaitedPromises.length; j++) {
      const { group } = awaitedPromises[j];
      const outcome = settled[j];
      if (outcome.status !== 'fulfilled') {
        const err = new Error('Translation unavailable. Please try again.');
        err.statusCode = 503;
        throw err;
      }
      const entry = outcome.value;
      for (const idx of group.indices) {
        results[idx] = {
          originalText: group.text,
          ...entry,
          cached: true,
        };
      }
    }
  }

  return { translations: results };
}

/**
 * Returns all persisted Bisaya translations associated with a module.
 */
export async function getCachedModuleTranslations(moduleId) {
  const id = Number(moduleId);
  if (!id || Number.isNaN(id)) return {};

  try {
    await ensureTranslationCacheTable();
    const rows = await prisma.$queryRawUnsafe(
      `SELECT original_text, translated_text, detected_source_language, already_target_language
       FROM translation_cache
       WHERE module_id = ?`,
      id
    );
    const map = {};
    for (const row of rows || []) {
      const orig = String(row.original_text || '').trim();
      const trans = String(row.translated_text || '').trim();
      if (orig && trans) {
        map[orig] = {
          translatedText: trans,
          detectedSourceLanguage: row.detected_source_language || null,
          alreadyTargetLanguage: Boolean(row.already_target_language),
        };
      }
    }
    return map;
  } catch (err) {
    console.warn('[TranslationService] getCachedModuleTranslations warning:', err.message);
    return {};
  }
}

/**
 * Removes cached module-scoped translations when a teacher modifies a module.
 */
export async function invalidateModuleTranslationCache(moduleId) {
  const id = Number(moduleId);
  if (!id || Number.isNaN(id)) return;

  try {
    await ensureTranslationCacheTable();
    const rows = await prisma.$queryRawUnsafe(
      `SELECT cache_key FROM translation_cache WHERE module_id = ?`,
      id
    );
    for (const row of rows || []) {
      translationCache.delete(row.cache_key);
    }
    await prisma.$executeRawUnsafe(
      `DELETE FROM translation_cache WHERE module_id = ?`,
      id
    );
  } catch (err) {
    console.warn('[TranslationService] invalidateModuleTranslationCache warning:', err.message);
  }
}

/**
 * Background pre-translation for a published module:
 * Prepares Bisaya translations for module instructions, Pre-Test/Post-Test instructions,
 * questions, answer choices, and answer feedback without blocking module publishing.
 */
export async function pretranslateModuleToBisaya(moduleId) {
  const id = Number(moduleId);
  if (!id || Number.isNaN(id)) return;
  if (activeModulePretranslations.has(id)) return;

  activeModulePretranslations.add(id);
  try {
    const mod = await prisma.module.findUnique({
      where: { id },
      include: {
        assessments: {
          include: {
            questions: {
              include: {
                options: true,
              },
            },
          },
        },
      },
    });

    if (!mod || mod.status !== 'PUBLISHED') {
      return;
    }

    const uniqueTexts = new Set();
    const addPlain = (val) => {
      const s = String(val ?? '').trim();
      if (s && s.length <= MAX_CHARS_PER_TEXT) {
        uniqueTexts.add(s);
      }
    };
    const addHtml = (val) => {
      const s = stripHtmlForModel(val);
      if (s && s.length <= MAX_CHARS_PER_TEXT) {
        uniqueTexts.add(s);
      }
    };

    addHtml(mod.instructions || mod.description || '');

    for (const ass of mod.assessments || []) {
      const rawDesc = String(ass.description || '').trim();
      const isLegacyPlaceholder =
        rawDesc === `Pre-Test (Assessment) for ${mod.title}` ||
        rawDesc === `Post-Test for ${mod.title}`;
      if (rawDesc && !isLegacyPlaceholder) {
        addHtml(rawDesc);
      }

      for (const q of ass.questions || []) {
        addPlain(q.questionText);
        addPlain(q.correctFeedback);
        addPlain(q.incorrectFeedback);
        addPlain(q.explanation);
        for (const opt of q.options || []) {
          addPlain(opt.optionText);
        }
      }
    }

    const allTexts = Array.from(uniqueTexts);
    if (allTexts.length === 0) return;

    const BATCH_SIZE = 25;
    for (let i = 0; i < allTexts.length; i += BATCH_SIZE) {
      const chunk = allTexts.slice(i, i + BATCH_SIZE);
      try {
        await translateToBisaya(chunk, { format: 'text', moduleId: id });
      } catch (err) {
        console.warn(`[TranslationService] Background pre-translation batch warning (module ${id}):`, err.message);
      }
    }
  } catch (err) {
    console.warn(`[TranslationService] Background pre-translation error (module ${id}):`, err.message);
  } finally {
    activeModulePretranslations.delete(id);
  }
}

export function scheduleModulePretranslation(moduleId) {
  const id = Number(moduleId);
  if (!id || Number.isNaN(id)) return;
  setImmediate(() => {
    pretranslateModuleToBisaya(id).catch((err) => {
      console.warn(`[TranslationService] Scheduled pre-translation failed (module ${id}):`, err.message);
    });
  });
}
