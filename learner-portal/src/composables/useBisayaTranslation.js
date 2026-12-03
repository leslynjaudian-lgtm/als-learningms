import { reactive } from 'vue';
import api from '../api/axios.js';
import { sanitizeRichText } from '../utils/sanitizeRichText.js';

const STORAGE_KEY = 'als_bisaya_cache_v1';
const MAX_CLIENT_CACHE_ENTRIES = 500;
const TRANSLATION_REQUEST_TIMEOUT_MS = 35000;

// Client-side session cache so toggling "Show Original" / "Translate to Bisaya" is instant
const clientTranslationCache = new Map();
// In-flight request deduplication so concurrent or repeated triggers share one request
const inFlightRequests = new Map();

function loadPersistedCache() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      for (const [k, v] of parsed) {
        if (k && v && v.translatedText) {
          clientTranslationCache.set(k, v);
        }
      }
    }
  } catch {
    // ignore storage errors
  }
}

function savePersistedCache() {
  try {
    while (clientTranslationCache.size > MAX_CLIENT_CACHE_ENTRIES) {
      const oldestKey = clientTranslationCache.keys().next().value;
      if (oldestKey === undefined) break;
      clientTranslationCache.delete(oldestKey);
    }
    sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(Array.from(clientTranslationCache.entries()).slice(-MAX_CLIENT_CACHE_ENTRIES))
    );
  } catch {
    // ignore storage quota errors
  }
}

function stripHtmlForCacheKey(html) {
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

loadPersistedCache();

export function useBisayaTranslation() {
  const entries = reactive({});
  let currentModuleId = null;

  function ensureEntry(key) {
    if (!entries[key]) {
      entries[key] = {
        visible: false,
        loading: false,
        error: '',
        text: '',
        questionText: '',
        optionsMap: {},
        alreadyBisaya: false,
      };
    }
    return entries[key];
  }

  function getEntry(key) {
    return (
      entries[key] || {
        visible: false,
        loading: false,
        error: '',
        text: '',
        questionText: '',
        optionsMap: {},
        alreadyBisaya: false,
      }
    );
  }

  function getCachedTranslation(text, format = 'text') {
    const clean = String(text ?? '').trim();
    if (!clean) return null;

    const directKey = `${format}::${clean}`;
    if (clientTranslationCache.has(directKey)) {
      return clientTranslationCache.get(directKey);
    }

    if (format === 'html') {
      const plain = stripHtmlForCacheKey(clean);
      const plainKey = `text::${plain}`;
      if (plain && clientTranslationCache.has(plainKey)) {
        const hit = clientTranslationCache.get(plainKey);
        return {
          translatedText: sanitizeRichText(hit.translatedText),
          alreadyTargetLanguage: hit.alreadyTargetLanguage,
        };
      }
    }

    return null;
  }

  function setCachedTranslation(orig, format, payload) {
    clientTranslationCache.set(`${format}::${orig}`, payload);
    if (format === 'html') {
      const plain = stripHtmlForCacheKey(orig);
      if (plain) {
        clientTranslationCache.set(`text::${plain}`, {
          translatedText: stripHtmlForCacheKey(payload.translatedText),
          alreadyTargetLanguage: payload.alreadyTargetLanguage,
        });
      }
    }
    savePersistedCache();
  }

  async function prefetchModuleTranslations(moduleId) {
    const id = Number(moduleId);
    if (!id || Number.isNaN(id)) return;
    currentModuleId = id;

    try {
      const { data } = await api.get(`/translations/bisaya/module/${id}`, {
        timeout: 8000,
      });
      const map = data?.translations;
      if (!map || typeof map !== 'object') return;

      let added = false;
      for (const [origText, item] of Object.entries(map)) {
        const cleanOrig = String(origText || '').trim();
        const trans = String(item?.translatedText || '').trim();
        if (!cleanOrig || !trans) continue;

        const key = `text::${cleanOrig}`;
        if (!clientTranslationCache.has(key)) {
          clientTranslationCache.set(key, {
            translatedText: trans,
            alreadyTargetLanguage: Boolean(item.alreadyTargetLanguage),
          });
          added = true;
        }
      }
      if (added) {
        savePersistedCache();
      }
    } catch {
      // Non-blocking warm-up; ignore errors so module reading is unaffected
    }
  }

  async function requestTranslations(texts, format = 'text') {
    const cleanTexts = texts.map((t) => String(t ?? '').trim());
    const results = new Array(cleanTexts.length);
    const missingIndices = [];
    const missingTexts = [];
    const awaitedInFlight = [];

    for (let i = 0; i < cleanTexts.length; i++) {
      const t = cleanTexts[i];
      if (!t) {
        results[i] = { translatedText: '', alreadyTargetLanguage: false };
        continue;
      }

      const cached = getCachedTranslation(t, format);
      if (cached) {
        results[i] = cached;
        continue;
      }

      const flightKey = `${format}::${t}`;
      if (inFlightRequests.has(flightKey)) {
        awaitedInFlight.push({ index: i, promise: inFlightRequests.get(flightKey) });
      } else {
        missingIndices.push(i);
        missingTexts.push(t);
      }
    }

    if (missingTexts.length > 0) {
      const batchPromise = api.post(
        '/translations/bisaya',
        {
          texts: missingTexts,
          format,
          ...(currentModuleId ? { moduleId: currentModuleId } : {}),
        },
        {
          timeout: TRANSLATION_REQUEST_TIMEOUT_MS,
        }
      );

      for (let j = 0; j < missingTexts.length; j++) {
        const orig = missingTexts[j];
        const flightKey = `${format}::${orig}`;
        const itemPromise = batchPromise.then(({ data }) => {
          const returned = data?.translations;
          if (!Array.isArray(returned) || returned.length !== missingTexts.length) {
            throw new Error('Translation unavailable. Please try again.');
          }
          const item = returned[j] || {};
          const translatedText =
            format === 'html'
              ? sanitizeRichText(item.translatedText || orig)
              : String(item.translatedText || orig);
          const payload = {
            translatedText,
            alreadyTargetLanguage: Boolean(item.alreadyTargetLanguage),
          };
          setCachedTranslation(orig, format, payload);
          return payload;
        });
        inFlightRequests.set(flightKey, itemPromise);
        awaitedInFlight.push({ index: missingIndices[j], promise: itemPromise });
      }

      try {
        const settled = await Promise.all(awaitedInFlight.map((a) => a.promise));
        for (let k = 0; k < awaitedInFlight.length; k++) {
          results[awaitedInFlight[k].index] = settled[k];
        }
      } finally {
        for (const orig of missingTexts) {
          inFlightRequests.delete(`${format}::${orig}`);
        }
      }
    } else if (awaitedInFlight.length > 0) {
      const settled = await Promise.all(awaitedInFlight.map((a) => a.promise));
      for (let k = 0; k < awaitedInFlight.length; k++) {
        results[awaitedInFlight[k].index] = settled[k];
      }
    }

    return results;
  }

  async function toggleTextTranslation(key, originalText, options = {}) {
    const entry = ensureEntry(key);
    if (entry.loading) return;

    if (entry.visible) {
      entry.visible = false;
      entry.error = '';
      return;
    }

    const raw = String(originalText ?? '').trim();
    if (!raw) return;

    // Use approved local translation if available
    if (options.approvedText && String(options.approvedText).trim()) {
      entry.text =
        options.format === 'html'
          ? sanitizeRichText(options.approvedText)
          : String(options.approvedText).trim();
      entry.alreadyBisaya = false;
      entry.error = '';
      entry.visible = true;
      return;
    }

    if (entry.text) {
      entry.error = '';
      entry.visible = true;
      return;
    }

    // Immediate hit from pre-fetched / session cache
    const format = options.format || 'text';
    const instant = getCachedTranslation(raw, format);
    if (instant && instant.translatedText) {
      entry.text = instant.translatedText;
      entry.alreadyBisaya = Boolean(instant.alreadyTargetLanguage);
      entry.error = '';
      entry.visible = true;
      return;
    }

    entry.loading = true;
    entry.error = '';
    try {
      const [res] = await requestTranslations([raw], format);
      entry.text = res.translatedText || raw;
      entry.alreadyBisaya = Boolean(res.alreadyTargetLanguage);
      entry.visible = true;
    } catch (_err) {
      entry.error = 'Dili pa ma-translate karon. Palihug sulayi pag-usab.';
      entry.visible = false;
    } finally {
      entry.loading = false;
    }
  }

  async function toggleQuestionTranslation(key, questionText, _optionsList = [], approved = null) {
    const entry = ensureEntry(key);
    if (entry.loading) return;

    if (entry.visible) {
      entry.visible = false;
      entry.error = '';
      return;
    }

    // Use approved local translation if provided
    if (approved && approved.question) {
      entry.questionText = String(approved.question).trim();
      entry.optionsMap = {};
      entry.alreadyBisaya = false;
      entry.error = '';
      entry.visible = true;
      return;
    }

    if (entry.questionText) {
      entry.error = '';
      entry.visible = true;
      return;
    }

    const qText = String(questionText ?? '').trim();
    if (!qText) return;

    // Immediate hit from pre-fetched / session cache
    const instant = getCachedTranslation(qText, 'text');
    if (instant && instant.translatedText) {
      entry.questionText = instant.translatedText;
      entry.optionsMap = {};
      entry.alreadyBisaya = Boolean(instant.alreadyTargetLanguage);
      entry.error = '';
      entry.visible = true;
      return;
    }

    entry.loading = true;
    entry.error = '';
    try {
      const [res] = await requestTranslations([qText], 'text');
      entry.questionText = res?.translatedText || qText;
      entry.optionsMap = {};
      entry.alreadyBisaya = Boolean(res?.alreadyTargetLanguage);
      entry.visible = true;
    } catch (_err) {
      entry.error = 'Dili pa ma-translate karon. Palihug sulayi pag-usab.';
      entry.visible = false;
    } finally {
      entry.loading = false;
    }
  }

  function getButtonLabel(key) {
    const entry = getEntry(key);
    if (entry.loading) return 'Translating...';
    if (entry.visible) return 'Show Original';
    return 'Translate to Bisaya';
  }

  return {
    getEntry,
    getButtonLabel,
    prefetchModuleTranslations,
    toggleTextTranslation,
    toggleQuestionTranslation,
  };
}
