import sanitizeHtml from 'sanitize-html';
import prisma from '../config/prisma.js';
import {
  ENGLISH_BISAYA_GLOSSARY,
  FILIPINO_BISAYA_GLOSSARY,
} from '../data/bisayaGlossary.js';

const USER_AGENT = 'ALS-LMS-Dictionary/1.0 (Educational LMS; Naawan District)';
const API_TIMEOUT_MS = 6000;
const CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

// Common function words for lightweight local language detection (never sent externally)
const FILIPINO_MARKERS = new Set([
  'ang', 'ng', 'mga', 'sa', 'na', 'ay', 'ito', 'iyon', 'iyan', 'atin', 'ating',
  'natin', 'nila', 'kanila', 'kanyang', 'niya', 'siya', 'tayo', 'kami', 'kayo',
  'sila', 'ako', 'ikaw', 'para', 'dahil', 'kung', 'upang', 'habang', 'hindi',
  'wala', 'walang', 'may', 'mayroon', 'isang', 'bilang', 'mula', 'tungkol',
  'ayon', 'lamang', 'lang', 'dapat', 'maaari', 'mahalaga', 'mahalagang',
  'bawat', 'lahat', 'nang', 'din', 'rin', 'daw', 'raw', 'po', 'opo', 'bakit',
  'paano', 'kailan', 'saan', 'sino', 'ano', 'alin', 'tulad', 'kagaya', 'kapag',
  'subalit', 'ngunit', 'datapwat', 'kailangan', 'panatilihing', 'malinis',
  'paligid', 'bagay', 'nasa', 'aming', 'inyong', 'kanilang', 'aralin', 'modyul',
]);

const ENGLISH_MARKERS = new Set([
  'the', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'of', 'to', 'in',
  'for', 'with', 'on', 'at', 'by', 'from', 'that', 'this', 'these', 'those',
  'have', 'has', 'had', 'can', 'could', 'will', 'would', 'should', 'may',
  'might', 'must', 'about', 'into', 'which', 'their', 'your', 'our', 'they',
  'them', 'there', 'where', 'when', 'what', 'who', 'how', 'why', 'not', 'but',
  'and', 'or', 'because', 'while', 'during', 'between', 'through', 'before',
  'after', 'above', 'below', 'under', 'over', 'each', 'every', 'all', 'some',
  'many', 'much', 'more', 'most', 'very', 'also', 'than', 'then', 'only',
  'used', 'using', 'called', 'known', 'made', 'measure', 'measuring', 'object',
]);

const STOP_WORDS = new Set([
  ...FILIPINO_MARKERS,
  ...ENGLISH_MARKERS,
  'a', 'an', 'as', 'it', 'its', 'we', 'us', 'he', 'him', 'his', 'she', 'her',
  'you', 'me', 'my', 'do', 'does', 'did', 'so', 'if', 'no', 'yes', 'up', 'out',
]);

/**
 * Strip all HTML tags, decode common HTML entities, and normalize whitespace.
 */
export function cleanExternalText(raw, maxLen = 500) {
  if (!raw || typeof raw !== 'string') return '';
  let text = sanitizeHtml(raw, {
    allowedTags: [],
    allowedAttributes: {},
  });
  text = text
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\[\d+\]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (text.length > maxLen) {
    text = `${text.slice(0, maxLen - 1).trimEnd()}…`;
  }
  return text;
}

/**
 * Validate and sanitize a single selected word from the learner.
 */
export function sanitizeWord(rawWord) {
  if (!rawWord || typeof rawWord !== 'string') return null;

  let cleaned = cleanExternalText(rawWord, 120);
  // Strip surrounding quotes, parentheses, punctuation, bullets, and smart quotes
  cleaned = cleaned
    .replace(/^[^a-zA-Z\u00C0-\u024F\u1E00-\u1EFF]+/, '')
    .replace(/[^a-zA-Z\u00C0-\u024F\u1E00-\u1EFF]+$/, '')
    .trim();

  if (!cleaned) return null;

  // If accidentally passed multiple space-separated tokens, keep only the first valid word
  const firstToken = cleaned.split(/\s+/)[0] || '';
  const word = firstToken
    .replace(/^[^a-zA-Z\u00C0-\u024F\u1E00-\u1EFF]+/, '')
    .replace(/[^a-zA-Z\u00C0-\u024F\u1E00-\u1EFF]+$/, '')
    .trim();

  // Reject too short, too long, or invalid characters
  if (word.length < 2 || word.length > 50) return null;
  if (!/^[a-zA-Z\u00C0-\u024F\u1E00-\u1EFF][a-zA-Z\u00C0-\u024F\u1E00-\u1EFF'-]*$/.test(word)) {
    return null;
  }
  // Reject pure Roman numerals or single repeated letter noise
  if (/^(.)\1{2,}$/i.test(word)) return null;

  return {
    normalized: word.toLowerCase(),
    display: word.charAt(0).toUpperCase() + word.slice(1).toLowerCase(),
  };
}

/**
 * Sanitize surrounding sentence context (used strictly locally; never sent to external APIs).
 */
export function sanitizeContext(rawContext) {
  if (!rawContext || typeof rawContext !== 'string') return '';
  return cleanExternalText(rawContext, 320);
}

/**
 * Detect whether the selected word is likely English or Filipino based on
 * the word itself, local glossaries, and surrounding sentence context.
 */
export function detectLanguage(normalizedWord, context = '') {
  const inEnGlossary = Object.prototype.hasOwnProperty.call(ENGLISH_BISAYA_GLOSSARY, normalizedWord);
  const inFilGlossary = Object.prototype.hasOwnProperty.call(FILIPINO_BISAYA_GLOSSARY, normalizedWord);

  if (inFilGlossary && !inEnGlossary) {
    return { primary: 'fil', uncertain: false };
  }
  if (inEnGlossary && !inFilGlossary) {
    return { primary: 'en', uncertain: false };
  }

  let filScore = 0;
  let enScore = 0;

  // Word-level Filipino morphological clues
  if (/[ñÑ]/.test(normalizedWord)) filScore += 2;
  if (/^(pag|nag|mag|pinag|nakaka|makaka|ipinag|pina|naka|maka|ka)[a-z]{3,}/.test(normalizedWord)) {
    filScore += 2;
  }
  if (/^(ka|pa)[a-z]{3,}(an|han|in|hin)$/.test(normalizedWord)) {
    filScore += 2.5;
  }
  if (/ng/.test(normalizedWord) && !/(ing|ang|ong|ung|eng|ange|enge|inge|onge|unge|length|strength|among|along|bring|thing|young|strong|wrong|song|long|king|ring|sing|wing|hang|bang|gang|fang|rang|sang|language|single|angle|orange|change|strange|danger|finger|hunger|anger|longer|stronger)$/.test(normalizedWord)) {
    filScore += 1;
  }

  // Word-level English morphological clues
  if (/(tion|sion|ment|ness|able|ible|ous|ive|ity|ance|ence|ship|logy|graph|phy|ize|ise|ful|less)$/.test(normalizedWord)) {
    enScore += 2.5;
  }
  if (/[qvxzc]/.test(normalizedWord) && !/^(badyet|ekonomiya|teknolohiya)/.test(normalizedWord)) {
    enScore += 1.5;
  }

  // Context sentence clues
  const tokens = context
    .toLowerCase()
    .split(/[^a-zA-Z\u00C0-\u024F\u1E00-\u1EFF]+/)
    .filter((t) => t.length >= 2);

  for (const tok of tokens) {
    if (FILIPINO_MARKERS.has(tok)) filScore += 1.2;
    if (ENGLISH_MARKERS.has(tok)) enScore += 1.2;
  }

  const diff = Math.abs(filScore - enScore);
  // If mixed language sentence (both have strong presence) or close scores -> mark uncertain so we can fallback
  const isMixed = filScore >= 2.4 && enScore >= 2.4;
  const uncertain = isMixed || diff < 1.8;

  if (filScore > enScore) {
    return { primary: 'fil', uncertain };
  }
  return { primary: 'en', uncertain };
}

/**
 * Fetch JSON with strict timeout and polite User-Agent header.
 */
async function fetchJsonWithTimeout(url, timeoutMs = API_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'User-Agent': USER_AGENT,
      },
      signal: controller.signal,
    });

    if (res.status === 404) {
      return { ok: false, status: 404, networkError: false, data: null };
    }
    if (!res.ok) {
      return { ok: false, status: res.status, networkError: res.status >= 500, data: null };
    }
    const data = await res.json();
    return { ok: true, status: res.status, networkError: false, data };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      networkError: true,
      error: err?.name === 'AbortError' ? 'timeout' : err?.message || 'network_error',
      data: null,
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Generate safe English base-form candidates when exact lookup misses (e.g., plural or -ing/-ed).
 */
function getEnglishLemmaCandidates(word) {
  const candidates = [];
  if (word.length < 4) return candidates;
  if (word.endsWith('ies') && word.length > 4) {
    candidates.push(`${word.slice(0, -3)}y`);
  }
  if (word.endsWith('es') && word.length > 4) {
    candidates.push(word.slice(0, -2));
    candidates.push(word.slice(0, -1));
  } else if (word.endsWith('s') && !word.endsWith('ss') && word.length > 3) {
    candidates.push(word.slice(0, -1));
  }
  if (word.endsWith('ing') && word.length > 5) {
    candidates.push(word.slice(0, -3));
    candidates.push(`${word.slice(0, -3)}e`);
  }
  if (word.endsWith('ed') && word.length > 4) {
    candidates.push(word.slice(0, -2));
    candidates.push(word.slice(0, -1));
  }
  return [...new Set(candidates)].filter((c) => c.length >= 3 && c !== word);
}

/**
 * Lookup English word via Free Dictionary API, with English Wiktionary REST API fallback.
 */
async function fetchExternalEnglish(word) {
  let sawNetworkError = false;

  // 1. Free Dictionary API
  const fdRes = await fetchJsonWithTimeout(
    `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`
  );
  if (fdRes.networkError) sawNetworkError = true;

  if (fdRes.ok && Array.isArray(fdRes.data) && fdRes.data.length > 0) {
    const senses = [];
    for (const entry of fdRes.data) {
      if (!Array.isArray(entry.meanings)) continue;
      for (const meaning of entry.meanings) {
        const pos = cleanExternalText(meaning.partOfSpeech || '', 40);
        if (!Array.isArray(meaning.definitions)) continue;
        for (const defObj of meaning.definitions) {
          const defText = cleanExternalText(defObj.definition || '', 360);
          if (!defText || defText.length < 4) continue;
          const exText = cleanExternalText(defObj.example || '', 240);
          senses.push({
            partOfSpeech: pos || null,
            definition: defText,
            example: exText || null,
            bisayaMeaning: null,
            englishEquivalent: null,
          });
          if (senses.length >= 12) break;
        }
        if (senses.length >= 12) break;
      }
      if (senses.length >= 12) break;
    }

    if (senses.length > 0) {
      return {
        found: true,
        networkError: false,
        senses,
        source: 'Free Dictionary API',
      };
    }
  }

  // 2. Fallback: English Wiktionary REST API
  const wkRes = await fetchJsonWithTimeout(
    `https://en.wiktionary.org/api/rest_v1/page/definition/${encodeURIComponent(word)}`
  );
  if (wkRes.networkError) sawNetworkError = true;

  if (wkRes.ok && wkRes.data && Array.isArray(wkRes.data.en)) {
    const senses = [];
    for (const section of wkRes.data.en) {
      const pos = cleanExternalText(section.partOfSpeech || '', 40).toLowerCase();
      if (!Array.isArray(section.definitions)) continue;
      for (const defObj of section.definitions) {
        const defText = cleanExternalText(defObj.definition || '', 360);
        if (!defText || defText.length < 4) continue;
        const firstExample =
          Array.isArray(defObj.examples) && defObj.examples.length > 0
            ? cleanExternalText(defObj.examples[0], 240)
            : null;
        senses.push({
          partOfSpeech: pos || null,
          definition: defText,
          example: firstExample || null,
          bisayaMeaning: null,
          englishEquivalent: null,
        });
        if (senses.length >= 10) break;
      }
      if (senses.length >= 10) break;
    }

    if (senses.length > 0) {
      return {
        found: true,
        networkError: false,
        senses,
        source: 'Wiktionary API',
      };
    }
  }

  return { found: false, networkError: sawNetworkError, senses: [], source: '' };
}

/**
 * Extract a clean Filipino/Tagalog definition from tl.wiktionary.org plain text extract.
 */
function parseTagalogWiktionaryExtract(extract, word) {
  if (!extract || typeof extract !== 'string') return null;

  const lines = extract
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) return null;

  // If the extract has no section headings, the first meaningful line is often the direct definition
  const hasHeadings = lines.some((l) => l.startsWith('=='));
  if (!hasHeadings) {
    const direct = cleanExternalText(lines[0], 340);
    if (direct.length >= 8 && direct.toLowerCase() !== word.toLowerCase()) {
      return { definition: direct, partOfSpeech: null };
    }
  }

  const skipSections = /etimolohiya|pagbigkas|mga salin|salin|singkahulugan|kasalungat|tingnan din|sanggunian|talasanggunian|baybay|deribasyon/i;
  const posMap = [
    [/pangngalan/i, 'pangngalan'],
    [/pandiwa/i, 'pandiwa'],
    [/pang-uri/i, 'pang-uri'],
    [/pang-abay/i, 'pang-abay'],
    [/panghalip/i, 'panghalip'],
    [/pangatnig/i, 'pangatnig'],
    [/pang-ukol/i, 'pang-ukol'],
  ];

  let inTagalog = !lines.some((l) => /^==\s*[^=]/.test(l));
  let inSkippedSubsection = false;
  let currentPos = null;

  for (const line of lines) {
    // Top-level language section == Tagalog == or == Filipino ==
    const langMatch = line.match(/^==\s*([^=]+?)\s*==$/);
    if (langMatch) {
      const langTitle = langMatch[1].trim().toLowerCase();
      inTagalog = langTitle.includes('tagalog') || langTitle.includes('filipino');
      inSkippedSubsection = false;
      currentPos = null;
      continue;
    }

    if (!inTagalog) continue;

    // Subheading === Pangngalan ===, === Etimolohiya ===, etc.
    const subMatch = line.match(/^={3,5}\s*([^=]+?)\s*={3,5}$/);
    if (subMatch) {
      const heading = subMatch[1].trim();
      inSkippedSubsection = skipSections.test(heading);
      const matchedPos = posMap.find(([re]) => re.test(heading));
      if (matchedPos) {
        currentPos = matchedPos[1];
        inSkippedSubsection = false;
      }
      continue;
    }

    if (inSkippedSubsection) continue;

    // Skip pronunciation / IPA / word-only header lines
    if (/^(IPA|API|Pagbigkas|Bigkas)\s*:/i.test(line)) continue;
    if (/^\/[^/]+\/$/.test(line)) continue;
    if (line.toLowerCase() === word.toLowerCase()) continue;
    if (/^[a-zA-Z\u00C0-\u024F·‧-]+$/.test(line) && line.length < 30) continue;

    const cleaned = cleanExternalText(line.replace(/^\d+\.\s*/, ''), 340);
    if (cleaned.length >= 10) {
      return {
        definition: cleaned,
        partOfSpeech: currentPos,
      };
    }
  }

  return null;
}

/**
 * Lookup Filipino/Tagalog word via Tagalog Wiktionary API & English Wiktionary REST API (tl section).
 */
async function fetchExternalFilipino(word) {
  let sawNetworkError = false;

  const [tlRes, enWkRes] = await Promise.all([
    fetchJsonWithTimeout(
      `https://tl.wiktionary.org/w/api.php?action=query&prop=extracts&explaintext=1&titles=${encodeURIComponent(word)}&format=json&origin=*`
    ),
    fetchJsonWithTimeout(
      `https://en.wiktionary.org/api/rest_v1/page/definition/${encodeURIComponent(word)}`
    ),
  ]);

  if (tlRes.networkError) sawNetworkError = true;
  if (enWkRes.networkError) sawNetworkError = true;

  let tlDefinition = null;
  let tlPos = null;
  const sources = [];

  if (tlRes.ok && tlRes.data?.query?.pages) {
    const pages = Object.values(tlRes.data.query.pages);
    const page = pages[0];
    if (page && !Object.prototype.hasOwnProperty.call(page, 'missing') && page.extract) {
      const parsed = parseTagalogWiktionaryExtract(page.extract, word);
      if (parsed?.definition) {
        tlDefinition = parsed.definition;
        tlPos = parsed.partOfSpeech;
        sources.push('Tagalog Wiktionary');
      }
    }
  }

  const enWkSenses = [];
  let englishEquivalent = null;

  if (enWkRes.ok && enWkRes.data && Array.isArray(enWkRes.data.tl)) {
    for (const section of enWkRes.data.tl) {
      const pos = cleanExternalText(section.partOfSpeech || '', 40).toLowerCase();
      if (!Array.isArray(section.definitions)) continue;
      for (const defObj of section.definitions) {
        const defText = cleanExternalText(defObj.definition || '', 300);
        if (!defText || defText.length < 2) continue;
        if (!englishEquivalent) {
          englishEquivalent = defText.split(/[;.]/)[0].trim();
          if (englishEquivalent) {
            englishEquivalent =
              englishEquivalent.charAt(0).toUpperCase() + englishEquivalent.slice(1);
          }
        }
        const firstExample =
          Array.isArray(defObj.examples) && defObj.examples.length > 0
            ? cleanExternalText(defObj.examples[0], 240)
            : null;
        enWkSenses.push({
          partOfSpeech: pos || tlPos || null,
          definition: tlDefinition || defText,
          example: firstExample || null,
          bisayaMeaning: null,
          englishEquivalent: defText.charAt(0).toUpperCase() + defText.slice(1),
        });
        if (enWkSenses.length >= 6) break;
      }
      if (enWkSenses.length >= 6) break;
    }
    if (enWkSenses.length > 0) {
      sources.push('Wiktionary API');
    }
  }

  if (tlDefinition) {
    const primarySense = {
      partOfSpeech: tlPos || enWkSenses[0]?.partOfSpeech || null,
      definition: tlDefinition,
      example: enWkSenses[0]?.example || null,
      bisayaMeaning: null,
      englishEquivalent: englishEquivalent || null,
    };
    return {
      found: true,
      networkError: false,
      senses: [primarySense, ...enWkSenses.slice(1)],
      source: sources.join(' + ') || 'Tagalog Wiktionary',
    };
  }

  if (enWkSenses.length > 0) {
    return {
      found: true,
      networkError: false,
      senses: enWkSenses,
      source: 'Wiktionary API',
    };
  }

  return { found: false, networkError: sawNetworkError, senses: [], source: '' };
}

/**
 * Build senses array from local verified Bisaya glossary entry.
 */
function getGlossarySenses(word, language) {
  const glossary = language === 'fil' ? FILIPINO_BISAYA_GLOSSARY : ENGLISH_BISAYA_GLOSSARY;
  const entry = glossary[word];
  if (!entry) return [];

  if (Array.isArray(entry.senses) && entry.senses.length > 0) {
    return entry.senses.map((s) => ({
      partOfSpeech: s.partOfSpeech || entry.partOfSpeech || null,
      definition: s.definition,
      bisayaMeaning: s.bisayaMeaning || null,
      englishEquivalent: s.englishEquivalent || null,
      example: s.example || null,
      keywords: Array.isArray(s.keywords) ? s.keywords : [],
      fromGlossary: true,
    }));
  }

  return [
    {
      partOfSpeech: entry.partOfSpeech || null,
      definition: entry.definition,
      bisayaMeaning: entry.bisayaMeaning || null,
      englishEquivalent: entry.englishEquivalent || null,
      example: entry.example || null,
      keywords: [],
      fromGlossary: true,
    },
  ];
}

/**
 * Select the most relevant sense given the surrounding sentence context.
 */
export function selectBestSense(senses, context = '', word = '') {
  if (!Array.isArray(senses) || senses.length === 0) return null;
  if (senses.length === 1) return senses[0];

  const contextTokens = new Set(
    context
      .toLowerCase()
      .split(/[^a-zA-Z\u00C0-\u024F\u1E00-\u1EFF]+/)
      .filter((t) => t.length >= 3 && !STOP_WORDS.has(t) && t !== word.toLowerCase())
  );

  if (contextTokens.size === 0) {
    return senses[0];
  }

  let bestSense = senses[0];
  let bestScore = -1;

  for (let i = 0; i < senses.length; i++) {
    const s = senses[i];
    let score = 0;

    // 1. Explicit domain keywords (highest weight)
    if (Array.isArray(s.keywords) && s.keywords.length > 0) {
      for (const kw of s.keywords) {
        if (contextTokens.has(kw.toLowerCase())) {
          score += 5;
        }
      }
    }

    // 2. Overlap with definition + example text
    const haystack = `${s.definition || ''} ${s.example || ''} ${s.englishEquivalent || ''}`
      .toLowerCase()
      .split(/[^a-zA-Z\u00C0-\u024F\u1E00-\u1EFF]+/)
      .filter((t) => t.length >= 3 && !STOP_WORDS.has(t));

    const uniqueHaystack = new Set(haystack);
    for (const tok of contextTokens) {
      if (uniqueHaystack.has(tok)) {
        score += 2;
      } else {
        // Partial stem prefix match (e.g., measure / measuring)
        for (const h of uniqueHaystack) {
          if (tok.length >= 5 && h.length >= 5 && (h.startsWith(tok.slice(0, 5)) || tok.startsWith(h.slice(0, 5)))) {
            score += 1;
            break;
          }
        }
      }
    }

    // Small preference for earlier/verified senses when tied
    if (s.fromGlossary) score += 0.5;
    score -= i * 0.01;

    if (score > bestScore) {
      bestScore = score;
      bestSense = s;
    }
  }

  return bestSense;
}

/**
 * Safe DB Cache Read (uses Prisma model when generated, falls back to parameterized $queryRaw)
 */
async function readCacheRecord(word, language) {
  try {
    if (prisma.wordDefinitionCache?.findUnique) {
      return await prisma.wordDefinitionCache.findUnique({
        where: { word_language: { word, language } },
      });
    }
    const rows = await prisma.$queryRaw`
      SELECT
        id,
        word,
        display_word AS displayWord,
        language,
        part_of_speech AS partOfSpeech,
        definition,
        bisaya_meaning AS bisayaMeaning,
        english_equivalent AS englishEquivalent,
        example,
        senses_json AS sensesJson,
        source,
        retrieved_at AS retrievedAt
      FROM word_definition_cache
      WHERE word = ${word} AND language = ${language}
      LIMIT 1
    `;
    return Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
  } catch (err) {
    console.warn('[DictionaryService] Cache read warning:', err.message);
    return null;
  }
}

/**
 * Safe DB Cache Upsert (prevents duplicate records via UNIQUE(word, language))
 */
async function writeCacheRecord(record) {
  try {
    const sensesJson = record.senses ? JSON.stringify(record.senses) : null;
    const now = new Date();

    if (prisma.wordDefinitionCache?.upsert) {
      await prisma.wordDefinitionCache.upsert({
        where: { word_language: { word: record.word, language: record.language } },
        create: {
          word: record.word,
          displayWord: record.displayWord,
          language: record.language,
          partOfSpeech: record.partOfSpeech || null,
          definition: record.definition,
          bisayaMeaning: record.bisayaMeaning || null,
          englishEquivalent: record.englishEquivalent || null,
          example: record.example || null,
          sensesJson,
          source: record.source,
          retrievedAt: now,
        },
        update: {
          displayWord: record.displayWord,
          partOfSpeech: record.partOfSpeech || null,
          definition: record.definition,
          bisayaMeaning: record.bisayaMeaning || null,
          englishEquivalent: record.englishEquivalent || null,
          example: record.example || null,
          sensesJson,
          source: record.source,
          retrievedAt: now,
        },
      });
      return;
    }

    await prisma.$executeRaw`
      INSERT INTO word_definition_cache (
        word, display_word, language, part_of_speech, definition,
        bisaya_meaning, english_equivalent, example, senses_json,
        source, retrieved_at, created_at, updated_at
      ) VALUES (
        ${record.word}, ${record.displayWord}, ${record.language},
        ${record.partOfSpeech || null}, ${record.definition},
        ${record.bisayaMeaning || null}, ${record.englishEquivalent || null},
        ${record.example || null}, ${sensesJson},
        ${record.source}, ${now}, ${now}, ${now}
      )
      ON DUPLICATE KEY UPDATE
        display_word = VALUES(display_word),
        part_of_speech = VALUES(part_of_speech),
        definition = VALUES(definition),
        bisaya_meaning = VALUES(bisaya_meaning),
        english_equivalent = VALUES(english_equivalent),
        example = VALUES(example),
        senses_json = VALUES(senses_json),
        source = VALUES(source),
        retrieved_at = VALUES(retrieved_at),
        updated_at = VALUES(updated_at)
    `;
  } catch (err) {
    console.warn('[DictionaryService] Cache write warning:', err.message);
  }
}

/**
 * Resolve a word in a specific language ('en' or 'fil'):
 * 1. Check MySQL cache
 * 2. Check Local Bisaya Glossary + Free External Dictionary APIs
 * 3. Merge verified Bisaya meaning & cache result
 */
async function resolveInLanguage(normalizedWord, displayWord, language, context) {
  // 1. Check MySQL cache first
  const cached = await readCacheRecord(normalizedWord, language);
  if (cached && cached.retrievedAt) {
    const age = Date.now() - new Date(cached.retrievedAt).getTime();
    if (age < CACHE_TTL_MS && cached.definition) {
      let senses = [];
      try {
        if (cached.sensesJson) {
          const parsed = JSON.parse(cached.sensesJson);
          if (Array.isArray(parsed) && parsed.length > 0) {
            senses = parsed;
          }
        }
      } catch {}

      if (senses.length === 0) {
        senses = [
          {
            partOfSpeech: cached.partOfSpeech || null,
            definition: cached.definition,
            bisayaMeaning: cached.bisayaMeaning || null,
            englishEquivalent: cached.englishEquivalent || null,
            example: cached.example || null,
          },
        ];
      }

      // Enrich with local glossary if newly available
      const glossarySenses = getGlossarySenses(normalizedWord, language);
      const mergedSenses = glossarySenses.length > 0
        ? [...glossarySenses, ...senses.filter((s) => !s.fromGlossary)]
        : senses;

      const best = selectBestSense(mergedSenses, context, normalizedWord);
      return {
        found: true,
        networkError: false,
        cached: true,
        word: normalizedWord,
        displayWord: cached.displayWord || displayWord,
        language,
        partOfSpeech: best.partOfSpeech || null,
        definition: best.definition,
        bisayaMeaning: best.bisayaMeaning || cached.bisayaMeaning || null,
        englishEquivalent: best.englishEquivalent || cached.englishEquivalent || null,
        example: best.example || null,
        source: cached.source,
        retrievedAt: cached.retrievedAt,
      };
    }
  }

  // 2. Check Local Bisaya Glossary
  const glossarySenses = getGlossarySenses(normalizedWord, language);

  // 3. Query free external dictionary APIs
  const external =
    language === 'fil'
      ? await fetchExternalFilipino(normalizedWord)
      : await fetchExternalEnglish(normalizedWord);

  // Combine verified glossary senses + external dictionary senses
  let combinedSenses = [];
  const sources = [];

  if (glossarySenses.length > 0) {
    combinedSenses.push(...glossarySenses);
    sources.push('Local Bisaya Glossary');
  }

  if (external.found && external.senses.length > 0) {
    // Attach default Bisaya meaning from glossary if single-sense glossary exists
    const defaultBisaya = glossarySenses.length === 1 ? glossarySenses[0].bisayaMeaning : null;
    for (const s of external.senses) {
      combinedSenses.push({
        ...s,
        bisayaMeaning: s.bisayaMeaning || defaultBisaya || null,
      });
    }
    if (external.source) {
      sources.unshift(external.source);
    }
  }

  if (combinedSenses.length === 0) {
    return {
      found: false,
      networkError: external.networkError,
    };
  }

  const best = selectBestSense(combinedSenses, context, normalizedWord);
  const sourceLabel = [...new Set(sources)].join(' + ');
  const retrievedAt = new Date();

  // Persist to MySQL cache (non-blocking error handling)
  await writeCacheRecord({
    word: normalizedWord,
    displayWord,
    language,
    partOfSpeech: best.partOfSpeech,
    definition: best.definition,
    bisayaMeaning: best.bisayaMeaning,
    englishEquivalent: best.englishEquivalent,
    example: best.example,
    senses: combinedSenses.slice(0, 12),
    source: sourceLabel,
  });

  return {
    found: true,
    networkError: false,
    cached: false,
    word: normalizedWord,
    displayWord,
    language,
    partOfSpeech: best.partOfSpeech || null,
    definition: best.definition,
    bisayaMeaning: best.bisayaMeaning || null,
    englishEquivalent: best.englishEquivalent || null,
    example: best.example || null,
    source: sourceLabel,
    retrievedAt: retrievedAt.toISOString(),
  };
}

/**
 * Main entry point: lookup word definition with automatic language detection,
 * context-aware sense selection, multilingual fallback, and MySQL caching.
 */
export async function lookupWordDefinition(rawWord, rawContext = '', preferredLanguage = null) {
  const sanitized = sanitizeWord(rawWord);
  if (!sanitized) {
    const err = new Error('Please select a valid word.');
    err.statusCode = 400;
    throw err;
  }

  const context = sanitizeContext(rawContext);
  const { normalized, display } = sanitized;

  let primaryLang;
  let shouldCheckBoth = true;

  if (preferredLanguage === 'en' || preferredLanguage === 'fil') {
    primaryLang = preferredLanguage;
  } else {
    const detected = detectLanguage(normalized, context);
    primaryLang = detected.primary;
    shouldCheckBoth = true; // Always allow secondary dictionary check if primary misses
  }

  const secondaryLang = primaryLang === 'en' ? 'fil' : 'en';
  let sawNetworkError = false;

  // 1. Primary language lookup
  const primaryRes = await resolveInLanguage(normalized, display, primaryLang, context);
  if (primaryRes.found) {
    return primaryRes;
  }
  if (primaryRes.networkError) sawNetworkError = true;

  // 2. Secondary language lookup (supports mixed-language modules & uncertain detection)
  if (shouldCheckBoth) {
    const secondaryRes = await resolveInLanguage(normalized, display, secondaryLang, context);
    if (secondaryRes.found) {
      return secondaryRes;
    }
    if (secondaryRes.networkError) sawNetworkError = true;
  }

  // 3. English lemma fallback (e.g., plural "animals" -> "animal", "measuring" -> "measure")
  const lemmaCandidates = getEnglishLemmaCandidates(normalized);
  for (const lemma of lemmaCandidates) {
    const lemmaDisplay = lemma.charAt(0).toUpperCase() + lemma.slice(1);
    const lemmaRes = await resolveInLanguage(lemma, lemmaDisplay, 'en', context);
    if (lemmaRes.found) {
      return {
        ...lemmaRes,
        displayWord: display,
        baseWord: lemma,
      };
    }
    if (lemmaRes.networkError) sawNetworkError = true;
  }

  // If external APIs failed due to connectivity/timeout, surface network error cleanly
  if (sawNetworkError) {
    const err = new Error('Check imong internet connection and try again.');
    err.statusCode = 503;
    err.code = 'NETWORK_UNAVAILABLE';
    throw err;
  }

  return {
    found: false,
    word: normalized,
    displayWord: display,
    language: primaryLang,
    message: 'Wala pay meaning available ani nga word.',
  };
}
