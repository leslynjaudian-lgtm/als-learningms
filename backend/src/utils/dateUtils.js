/**
 * Date, time, and deadline utilities for ALS LMS.
 * Official application time zone: Asia/Manila (Philippine Standard Time, UTC+08:00).
 *
 * Conventions:
 * - Actual event timestamps (createdAt, updatedAt, submittedAt, scheduledAt, etc.) are stored in UTC
 *   and converted to Asia/Manila for display and Manila-day boundary comparisons.
 * - Calendar date-only values (@db.Date: schoolYear start/end, birthDate, sessionDate, dateStarted, etc.)
 *   are preserved as YYYY-MM-DD calendar dates without UTC day-shifting.
 */

export const MANILA_TZ = 'Asia/Manila';
export const MANILA_OFFSET = '+08:00';

const pad2 = (n) => String(n).padStart(2, '0');

/**
 * Returns { year, month (1-12), day, hour, minute, second } in Asia/Manila for the given instant.
 */
export function getManilaParts(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: MANILA_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const parts = {};
  for (const p of fmt.formatToParts(d)) parts[p.type] = p.value;
  return {
    year: parseInt(parts.year, 10),
    month: parseInt(parts.month, 10),
    day: parseInt(parts.day, 10),
    hour: parseInt(parts.hour, 10) % 24,
    minute: parseInt(parts.minute, 10),
    second: parseInt(parts.second, 10) % 60,
  };
}

/**
 * Returns today's date as YYYY-MM-DD in Philippine Time (Asia/Manila, UTC+8).
 */
export function getManilaTodayYmd(referenceDate = new Date()) {
  const { year, month, day } = getManilaParts(referenceDate);
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

/**
 * Returns the current calendar year in Asia/Manila.
 */
export function getManilaCalendarYear(referenceDate = new Date()) {
  return getManilaParts(referenceDate).year;
}

/**
 * Returns the current month key ("YYYY-MM") in Asia/Manila.
 */
export function getManilaMonthKey(referenceDate = new Date()) {
  const { year, month } = getManilaParts(referenceDate);
  return `${year}-${pad2(month)}`;
}

/**
 * Returns UTC Date bounds { start, end } for a YYYY-MM-DD calendar day in Asia/Manila.
 * Example: "2026-12-17" -> 2026-12-16T16:00:00.000Z .. 2026-12-17T15:59:59.999Z.
 */
export function getManilaDayBounds(ymdInput) {
  const ymd = normalizeYmd(ymdInput);
  if (!ymd) return null;
  return {
    start: new Date(`${ymd}T00:00:00.000${MANILA_OFFSET}`),
    end: new Date(`${ymd}T23:59:59.999${MANILA_OFFSET}`),
  };
}

/**
 * Parses a timestamp input into a UTC Date.
 * Naive strings without an explicit timezone offset ("YYYY-MM-DDTHH:mm", "YYYY-MM-DD HH:mm:ss", "YYYY-MM-DD")
 * are interpreted as Asia/Manila (+08:00), never server local time or UTC.
 */
export function parseManilaTimestamp(input) {
  if (!input) return null;
  if (input instanceof Date) {
    return isNaN(input.getTime()) ? null : input;
  }
  const str = String(input).trim();
  if (!str) return null;

  // Date-only "YYYY-MM-DD" -> start of day in Manila
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    const d = new Date(`${str}T00:00:00.000${MANILA_OFFSET}`);
    return isNaN(d.getTime()) ? null : d;
  }

  // Naive datetime "YYYY-MM-DDTHH:mm" or "YYYY-MM-DD HH:mm:ss(.sss)" without Z or +/-HH:MM
  const hasExplicitTz = /([zZ]|[+-]\d{2}:?\d{2})$/.test(str);
  if (!hasExplicitTz) {
    const normalized = str.replace(' ', 'T');
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(normalized)) {
      const d = new Date(`${normalized}:00${MANILA_OFFSET}`);
      return isNaN(d.getTime()) ? null : d;
    }
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?$/.test(normalized)) {
      const d = new Date(`${normalized}${MANILA_OFFSET}`);
      return isNaN(d.getTime()) ? null : d;
    }
  }

  const d = new Date(str);
  return isNaN(d.getTime()) ? null : d;
}

/**
 * Combines a Manila date ("YYYY-MM-DD") and wall-clock time ("HH:MM" or "HH:MM:SS") into a UTC Date.
 */
export function parseManilaDateTime(dateStr, timeStr = '00:00') {
  const ymd = normalizeYmd(dateStr);
  if (!ymd) return null;
  const cleanTime = String(timeStr || '00:00').trim();
  const match = cleanTime.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (!match) return null;
  const hh = pad2(parseInt(match[1], 10));
  const mm = pad2(parseInt(match[2], 10));
  const ss = pad2(parseInt(match[3] || '0', 10));
  const d = new Date(`${ymd}T${hh}:${mm}:${ss}${MANILA_OFFSET}`);
  return isNaN(d.getTime()) ? null : d;
}

/**
 * Parses a calendar date-only value into a canonical midnight-UTC Date for Prisma @db.Date columns.
 * Prevents local-timezone day shifting.
 */
export function parseCalendarDate(input) {
  const ymd = normalizeYmd(input);
  if (!ymd) return null;
  return new Date(`${ymd}T00:00:00.000Z`);
}

/**
 * Converts a timestamp or calendar date to a "YYYY-MM-DD" key in Asia/Manila.
 * Plain "YYYY-MM-DD" and midnight-UTC "@db.Date" values are preserved as-is without shifting.
 */
export function toManilaDateKey(val) {
  if (!val) return '';
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
    const midnightUtc = trimmed.match(/^(\d{4}-\d{2}-\d{2})T00:00:00(\.0+)?Z$/);
    if (midnightUtc) return midnightUtc[1];
  }
  const d = val instanceof Date ? val : new Date(val);
  if (isNaN(d.getTime())) return '';
  if (
    d.getUTCHours() === 0 &&
    d.getUTCMinutes() === 0 &&
    d.getUTCSeconds() === 0 &&
    d.getUTCMilliseconds() === 0
  ) {
    return d.toISOString().slice(0, 10);
  }
  return getManilaTodayYmd(d);
}

/**
 * Formats an actual timestamp in Asia/Manila (e.g., "Dec 17, 2026").
 */
export function formatManilaDate(val, options = { month: 'short', day: 'numeric', year: 'numeric' }) {
  if (!val) return '';
  const d = val instanceof Date ? val : new Date(val);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { ...options, timeZone: MANILA_TZ });
}

/**
 * Formats an actual timestamp's time in Asia/Manila (e.g., "2:30 PM").
 */
export function formatManilaTime(val, options = { hour: 'numeric', minute: '2-digit', hour12: true }) {
  if (!val) return '';
  const d = val instanceof Date ? val : new Date(val);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('en-US', { ...options, timeZone: MANILA_TZ });
}

/**
 * Formats an actual timestamp's date and time in Asia/Manila (e.g., "Dec 17, 2026 • 2:30 PM").
 */
export function formatManilaDateTime(val, separator = ' • ') {
  if (!val) return '';
  const d = val instanceof Date ? val : new Date(val);
  if (isNaN(d.getTime())) return '';
  return `${formatManilaDate(d)}${separator}${formatManilaTime(d)}`;
}

/**
 * Formats a calendar date-only value (YYYY-MM-DD or Prisma @db.Date) without timezone shifting.
 */
export function formatCalendarDate(val, options = { month: 'short', day: 'numeric', year: 'numeric' }) {
  const ymd = toManilaDateKey(val);
  if (!ymd) return '';
  const d = new Date(`${ymd}T12:00:00.000Z`);
  if (isNaN(d.getTime())) return ymd;
  return d.toLocaleDateString('en-US', { ...options, timeZone: 'UTC' });
}

export function parseManilaDeadline(deadlineInput) {
  if (!deadlineInput) return null;

  if (typeof deadlineInput === 'string') {
    const trimmed = deadlineInput.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      return new Date(`${trimmed}T23:59:59.999${MANILA_OFFSET}`);
    }
  }

  const d = parseManilaTimestamp(deadlineInput);
  if (!d) return null;

  // Prisma @db.Date representation in JavaScript defaults to midnight UTC
  if (
    d.getUTCHours() === 0 &&
    d.getUTCMinutes() === 0 &&
    d.getUTCSeconds() === 0 &&
    d.getUTCMilliseconds() === 0
  ) {
    const ymd = d.toISOString().split('T')[0];
    return new Date(`${ymd}T23:59:59.999${MANILA_OFFSET}`);
  }

  return d;
}

export function isSubmissionDeadlinePassed(deadlineInput, referenceDate = new Date()) {
  const deadline = parseManilaDeadline(deadlineInput);
  if (!deadline) return false;
  return referenceDate.getTime() > deadline.getTime();
}

/**
 * Normalizes a Date or YYYY-MM-DD string to a date-only YYYY-MM-DD string.
 * Returns null if invalid or empty.
 */
export function normalizeYmd(val) {
  if (!val) return null;
  if (val instanceof Date) {
    if (isNaN(val.getTime())) return null;
    return val.toISOString().slice(0, 10);
  }
  const str = String(val).trim().split('T')[0];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(str)) return null;
  const [y, m, d] = str.split('-').map(Number);
  const check = new Date(Date.UTC(y, m - 1, d));
  if (
    isNaN(check.getTime()) ||
    check.getUTCFullYear() !== y ||
    check.getUTCMonth() !== m - 1 ||
    check.getUTCDate() !== d
  ) {
    return null;
  }
  return str;
}

/**
 * Validates Date Started and Date Finished for a learning record against the active School Year.
 * Future dates within the active School Year are allowed.
 * Returns { valid: true, dateStarted, dateFinished } or { valid: false, error }.
 */
export function validateLearningRecordDates({
  dateStarted,
  dateFinished,
  schoolYear,
  requireBoth = false,
}) {
  const rawStart = dateStarted != null ? String(dateStarted).trim() : '';
  const rawEnd = dateFinished != null ? String(dateFinished).trim() : '';

  if (requireBoth) {
    if (!rawStart) return { valid: false, error: 'Date Started is required.' };
    if (!rawEnd) return { valid: false, error: 'Date Finished is required.' };
  }

  const startYmd = rawStart ? normalizeYmd(rawStart) : '';
  const endYmd = rawEnd ? normalizeYmd(rawEnd) : '';

  if (rawStart && !startYmd) {
    return { valid: false, error: 'Please enter a valid Date Started.' };
  }
  if (rawEnd && !endYmd) {
    return { valid: false, error: 'Please enter a valid Date Finished.' };
  }

  const syStartYmd = schoolYear?.startDate ? normalizeYmd(schoolYear.startDate) : null;
  const syEndYmd = schoolYear?.endDate ? normalizeYmd(schoolYear.endDate) : null;

  if (startYmd) {
    if ((syStartYmd && startYmd < syStartYmd) || (syEndYmd && startYmd > syEndYmd)) {
      return { valid: false, error: 'Date Started must be within the active school year.' };
    }
  }

  if (endYmd) {
    if ((syStartYmd && endYmd < syStartYmd) || (syEndYmd && endYmd > syEndYmd)) {
      return { valid: false, error: 'The selected date is outside the active school year.' };
    }
  }

  if (startYmd && endYmd && endYmd < startYmd) {
    return { valid: false, error: 'Date Finished cannot be earlier than Date Started.' };
  }

  return { valid: true, dateStarted: startYmd, dateFinished: endYmd };
}
