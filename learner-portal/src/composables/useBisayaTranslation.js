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
        feedbackText: '',
        feedbackSource: '',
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
        feedbackText: '',
        feedbackSource: '',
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

  function shouldKeepUntranslatedOption(text) {
    const clean = String(text ?? '').trim();
    if (!clean) return true;
    // Preserve pure numbers, percentages, math formulas, or standalone numeric+unit tokens (e.g. "42", "3.14", "15 kg", "2x + 5 = 11")
    return /^[\d\s.,+\-*/=^%()<>≤≥×÷√π°]+(?:\s*(?:kg|g|mg|lb|lbs|km|m|cm|mm|ml|l|hr|hrs|min|sec|s|%|°C|°F))?$/i.test(
      clean
    );
  }

  async function ensureQuestionFeedbackTranslated(key, feedbackText) {
    const entry = ensureEntry(key);
    const cleanFeedback = String(feedbackText ?? '').trim();
    if (!cleanFeedback || !entry.visible) return;
    if (entry.feedbackSource === cleanFeedback && entry.feedbackText) return;

    const cached = getCachedTranslation(cleanFeedback, 'text');
    if (cached && cached.translatedText) {
      entry.feedbackText = cached.translatedText;
      entry.feedbackSource = cleanFeedback;
      return;
    }

    try {
      const [res] = await requestTranslations([cleanFeedback], 'text');
      entry.feedbackText = res?.translatedText || cleanFeedback;
      entry.feedbackSource = cleanFeedback;
    } catch {
      // Keep original feedback fallback silently if feedback translation fails
    }
  }

  async function toggleQuestionTranslation(key, questionText, optionsList = [], extra = null) {
    const entry = ensureEntry(key);
    if (entry.loading) return;

    const approved = extra && typeof extra === 'object' && extra.question ? extra : extra?.approved || null;
    const feedbackText =
      typeof extra === 'string'
        ? extra.trim()
        : extra && typeof extra === 'object' && extra.feedbackText
        ? String(extra.feedbackText).trim()
        : '';

    if (entry.visible) {
      entry.visible = false;
      entry.error = '';
      return;
    }

    // Use approved local translation if provided
    if (approved && approved.question) {
      entry.questionText = String(approved.question).trim();
      entry.optionsMap = approved.optionsMap && typeof approved.optionsMap === 'object' ? { ...approved.optionsMap } : {};
      if (feedbackText) {
        await ensureQuestionFeedbackTranslated(key, feedbackText);
      }
      entry.alreadyBisaya = false;
      entry.error = '';
      entry.visible = true;
      return;
    }

    const qText = String(questionText ?? '').trim();
    if (!qText) return;

    const normalizedOptions = Array.isArray(optionsList) ? optionsList : [];
    const optionsAlreadyMapped =
      normalizedOptions.length === 0 ||
      normalizedOptions.every((opt, idx) => {
        const optKey = opt?.id ?? idx;
        return Boolean(entry.optionsMap && entry.optionsMap[optKey]);
      });

    if (entry.questionText && optionsAlreadyMapped) {
      entry.error = '';
      entry.visible = true;
      if (feedbackText && entry.feedbackSource !== feedbackText) {
        await ensureQuestionFeedbackTranslated(key, feedbackText);
      }
      return;
    }

    // Build a single batch of missing texts: question + translatable options + (optional, post-submission) feedback
    const textsToTranslate = [];
    const targets = [];

    const cachedQ = getCachedTranslation(qText, 'text');
    let nextQuestionText = cachedQ?.translatedText || '';
    let nextAlreadyBisaya = Boolean(cachedQ?.alreadyTargetLanguage);
    if (!nextQuestionText) {
      textsToTranslate.push(qText);
      targets.push({ type: 'question' });
    }

    const nextOptionsMap = { ...(entry.optionsMap || {}) };
    normalizedOptions.forEach((opt, idx) => {
      const optKey = opt?.id ?? idx;
      const optText = String(opt?.text ?? opt?.optionText ?? '').trim();
      if (!optText || shouldKeepUntranslatedOption(optText)) {
        nextOptionsMap[optKey] = optText;
        return;
      }
      const cachedOpt = getCachedTranslation(optText, 'text');
      if (cachedOpt?.translatedText) {
        nextOptionsMap[optKey] = cachedOpt.translatedText;
      } else {
        textsToTranslate.push(optText);
        targets.push({ type: 'option', optKey, orig: optText });
      }
    });

    let nextFeedbackText = '';
    if (feedbackText) {
      const cachedFb = getCachedTranslation(feedbackText, 'text');
      if (cachedFb?.translatedText) {
        nextFeedbackText = cachedFb.translatedText;
      } else {
        textsToTranslate.push(feedbackText);
        targets.push({ type: 'feedback', orig: feedbackText });
      }
    }

    // Immediate hit if everything was already cached
    if (textsToTranslate.length === 0) {
      entry.questionText = nextQuestionText || qText;
      entry.optionsMap = nextOptionsMap;
      if (feedbackText) {
        entry.feedbackText = nextFeedbackText || feedbackText;
        entry.feedbackSource = feedbackText;
      }
      entry.alreadyBisaya = nextAlreadyBisaya;
      entry.error = '';
      entry.visible = true;
      return;
    }

    entry.loading = true;
    entry.error = '';
    try {
      const translatedList = await requestTranslations(textsToTranslate, 'text');
      targets.forEach((target, idx) => {
        const res = translatedList[idx];
        if (target.type === 'question') {
          nextQuestionText = res?.translatedText || qText;
          nextAlreadyBisaya = Boolean(res?.alreadyTargetLanguage);
        } else if (target.type === 'option') {
          nextOptionsMap[target.optKey] = res?.translatedText || target.orig;
        } else if (target.type === 'feedback') {
          nextFeedbackText = res?.translatedText || target.orig;
        }
      });

      entry.questionText = nextQuestionText || qText;
      entry.optionsMap = nextOptionsMap;
      if (feedbackText) {
        entry.feedbackText = nextFeedbackText || feedbackText;
        entry.feedbackSource = feedbackText;
      }
      entry.alreadyBisaya = nextAlreadyBisaya;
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
    ensureQuestionFeedbackTranslated,
  };
}
