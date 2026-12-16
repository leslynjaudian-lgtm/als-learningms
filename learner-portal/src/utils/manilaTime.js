/**
 * Date & time helpers for Learner Portal.
 * Official application time zone: Asia/Manila (Philippine Standard Time, UTC+08:00).
 */

export const MANILA_TZ = 'Asia/Manila';

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sept', 'Oct', 'Nov', 'Dec'];
const pad2 = (n) => String(n).padStart(2, '0');

export function getManilaParts(date = new Date()) {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: MANILA_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  const parts = {};
  for (const p of fmt.formatToParts(date)) parts[p.type] = p.value;
  return {
    year: parseInt(parts.year, 10),
    month: parseInt(parts.month, 10),
    day: parseInt(parts.day, 10),
    hour: parseInt(parts.hour, 10) % 24,
    minute: parseInt(parts.minute, 10),
  };
}

export function getManilaTodayKey(date = new Date()) {
  const { year, month, day } = getManilaParts(date);
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

export function toDateKey(value) {
  if (!value) return '';
  const str = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  const midnightUtc = str.match(/^(\d{4}-\d{2}-\d{2})T00:00:00(\.0+)?Z$/);
  if (midnightUtc) return midnightUtc[1];
  const d = new Date(str);
  if (isNaN(d.getTime())) return str.slice(0, 10);
  return getManilaTodayKey(d);
}

export function formatDisplayDate(dateValue) {
  const key = toDateKey(dateValue);
  if (!key) return '';
  const [y, m, d] = key.split('-');
  const monthName = MONTHS_SHORT[parseInt(m, 10) - 1] || m;
  return `${monthName} ${parseInt(d, 10)}, ${y}`;
}

export function formatTimestampDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (isNaN(d.getTime())) return String(value);
  return formatDisplayDate(getManilaTodayKey(d));
}

export function formatTimestampDateTime(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (isNaN(d.getTime())) return String(value);
  return d.toLocaleString('en-US', {
    timeZone: MANILA_TZ,
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}
