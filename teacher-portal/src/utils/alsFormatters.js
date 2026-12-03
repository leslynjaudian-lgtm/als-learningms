/**
 * Shared ALS formatting and validation helpers for Teacher Portal views.
 */

export const DEFAULT_LEARNING_STRAND_OPTIONS = [
  'Communication Skills (English)',
  'Communication Skills (Filipino)',
  'Scientific & Critical Thinking Skills',
  'Mathematical & Problem Solving Skills',
  'Life and Career Skills',
  'Understanding Self & Society',
  'Digital Citizenship',
];

export function formatAlsLevel(rawLevel) {
  if (!rawLevel) return '—';
  const s = String(rawLevel).trim().toUpperCase();
  if (s === 'ELEMENTARY' || s.includes('ELEM')) return 'A&E Elementary';
  if (s === 'JUNIOR' || s.includes('JUN') || s.includes('JHS') || s.includes('LOWER_SEC') || s.includes('SEC')) {
    return 'A&E Junior High';
  }
  return String(rawLevel).trim();
}

export function deriveModuleCodeFromStrand(strandName) {
  const lower = String(strandName || '').trim().toLowerCase();
  if (!lower) return '';
  if (lower.includes('communication') || lower.includes('english') || lower.includes('filipino')) return 'LS1';
  if (lower.includes('scientific') || lower.includes('science') || lower.includes('critical thinking')) return 'LS2';
  if (lower.includes('math') || lower.includes('problem solving')) return 'LS3';
  if (lower.includes('life') && lower.includes('career')) return 'LS4';
  if (lower.includes('understanding') || lower.includes('self') || lower.includes('society')) return 'LS5';
  if (lower.includes('digital')) return 'LS6';
  return '';
}

export function validateScorePair(label, scoreVal, totalVal) {
  const hasScore = scoreVal !== null && scoreVal !== undefined && String(scoreVal).trim() !== '';
  const hasTotal = totalVal !== null && totalVal !== undefined && String(totalVal).trim() !== '';

  if (!hasScore) {
    if (hasTotal) {
      const totalNum = Number(totalVal);
      if (isNaN(totalNum) || totalNum < 1) {
        return `${label} total items must be at least 1.`;
      }
    }
    return '';
  }

  const scoreNum = Number(scoreVal);
  if (isNaN(scoreNum) || scoreNum < 0) {
    return `${label} score cannot be negative.`;
  }
  if (hasTotal) {
    const totalNum = Number(totalVal);
    if (isNaN(totalNum) || totalNum < 1) {
      return `${label} total items must be at least 1.`;
    }
    if (scoreNum > totalNum) {
      return `${label} score cannot exceed total items (${totalNum}).`;
    }
  }
  return '';
}
