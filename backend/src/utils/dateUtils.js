/**
 * Date and deadline utilities for ALS LMS.
 * Server time validation follows Asia/Manila (UTC+8).
 */

export function parseManilaDeadline(deadlineInput) {
  if (!deadlineInput) return null;

  if (typeof deadlineInput === 'string') {
    const trimmed = deadlineInput.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      return new Date(`${trimmed}T23:59:59.999+08:00`);
    }
  }

  const d = new Date(deadlineInput);
  if (isNaN(d.getTime())) return null;

  // Prisma @db.Date representation in JavaScript defaults to midnight UTC
  if (
    d.getUTCHours() === 0 &&
    d.getUTCMinutes() === 0 &&
    d.getUTCSeconds() === 0 &&
    d.getUTCMilliseconds() === 0
  ) {
    const ymd = d.toISOString().split('T')[0];
    return new Date(`${ymd}T23:59:59.999+08:00`);
  }

  return d;
}

export function isSubmissionDeadlinePassed(deadlineInput, referenceDate = new Date()) {
  const deadline = parseManilaDeadline(deadlineInput);
  if (!deadline) return false;
  return referenceDate.getTime() > deadline.getTime();
}

/**
 * Returns today's date as YYYY-MM-DD in Philippine Time (Asia/Manila, UTC+8).
 */
export function getManilaTodayYmd(referenceDate = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(referenceDate);
  const y = parts.find((p) => p.type === 'year')?.value;
  const m = parts.find((p) => p.type === 'month')?.value;
  const d = parts.find((p) => p.type === 'day')?.value;
  return `${y}-${m}-${d}`;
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

