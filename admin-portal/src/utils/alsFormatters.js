/**
 * Shared ALS formatting helpers for Admin Portal views.
 */

export function formatAlsLevel(rawLevel) {
  if (!rawLevel) return '—';
  const s = String(rawLevel).trim().toUpperCase();
  if (s === 'ELEMENTARY' || s.includes('ELEM')) return 'A&E Elementary';
  if (s === 'JUNIOR' || s.includes('JUN') || s.includes('JHS') || s.includes('LOWER_SEC') || s.includes('SEC')) {
    return 'A&E Junior High';
  }
  return String(rawLevel).trim();
}

export function normalizeTeacherStatus(rawStatus) {
  const norm = String(rawStatus || 'Active').trim().toLowerCase();
  return norm === 'inactive' ? 'Inactive' : 'Active';
}

export function formatShortDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', { timeZone: 'Asia/Manila', month: 'short', day: 'numeric', year: 'numeric' });
}
