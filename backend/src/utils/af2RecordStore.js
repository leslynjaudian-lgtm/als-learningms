import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BACKEND_ROOT = path.join(__dirname, '../..');
const DATA_DIR = path.join(BACKEND_ROOT, 'data');
export const AF2_RECORDS_FILE = path.join(DATA_DIR, 'af2_records.json');

/**
 * Safely reads all AF2 learning records from backend/data/af2_records.json.
 * Always returns an Array (empty array if missing or unreadable).
 */
export function readAf2Records() {
  try {
    if (!fs.existsSync(AF2_RECORDS_FILE)) {
      return [];
    }
    const raw = fs.readFileSync(AF2_RECORDS_FILE, 'utf-8');
    if (!raw || !raw.trim()) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.error('[af2RecordStore] Failed to read af2_records.json:', err.message);
    return [];
  }
}

/**
 * Atomically writes AF2 learning records to backend/data/af2_records.json
 * via temp file + rename to prevent partial writes during concurrent requests.
 */
export function writeAf2Records(records) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const safeRecords = Array.isArray(records) ? records : [];
  const tmpFile = `${AF2_RECORDS_FILE}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(safeRecords, null, 2), 'utf-8');
  try {
    fs.renameSync(tmpFile, AF2_RECORDS_FILE);
  } catch {
    // Fallback on Windows if rename collides with a concurrent reader
    fs.writeFileSync(AF2_RECORDS_FILE, JSON.stringify(safeRecords, null, 2), 'utf-8');
    try {
      if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
    } catch {
      // ignore cleanup error
    }
  }
}

/**
 * Finds a saved AF2 record corresponding to a learner's submission/module,
 * optionally scoped by schoolYearId and excluding manual records without a submissionId.
 */
export function findSavedRecordForSubmission(
  af2Records,
  {
    learnerId,
    moduleId,
    moduleTitle,
    submissionIds = [],
    schoolYearId = null,
    excludeManualWithoutSubmission = false,
  }
) {
  const lid = Number(learnerId);
  if (!lid || isNaN(lid)) return null;
  const mid = moduleId != null ? Number(moduleId) : null;
  const syId = schoolYearId != null ? Number(schoolYearId) : null;
  const normTitle = moduleTitle ? String(moduleTitle).trim().toLowerCase() : '';
  const subIdSet = new Set(
    (Array.isArray(submissionIds) ? submissionIds : [submissionIds])
      .map((id) => Number(id))
      .filter((n) => !isNaN(n) && n > 0)
  );

  return (
    (af2Records || []).find((r) => {
      if (Number(r.learnerId) !== lid) return false;
      if (excludeManualWithoutSubmission && r.mode === 'manual' && !r.submissionId) {
        return false;
      }
      if (r.submissionId && subIdSet.has(Number(r.submissionId))) return true;
      if (syId && r.schoolYearId && Number(r.schoolYearId) !== syId) {
        return false;
      }
      if (mid && r.moduleId && Number(r.moduleId) === mid) return true;
      if (
        normTitle &&
        r.moduleTitle &&
        String(r.moduleTitle).trim().toLowerCase() === normTitle
      ) {
        return true;
      }
      return false;
    }) || null
  );
}
