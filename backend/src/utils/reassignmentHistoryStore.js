import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BACKEND_ROOT = path.join(__dirname, '../..');
const DATA_DIR = path.join(BACKEND_ROOT, 'data');
export const REASSIGNMENT_HISTORY_FILE = path.join(DATA_DIR, 'reassignment_history.json');

export function readReassignmentHistory(learnerId = null) {
  try {
    if (!fs.existsSync(REASSIGNMENT_HISTORY_FILE)) {
      return [];
    }
    const raw = fs.readFileSync(REASSIGNMENT_HISTORY_FILE, 'utf-8');
    if (!raw || !raw.trim()) return [];
    const parsed = JSON.parse(raw);
    const list = Array.isArray(parsed) ? parsed : [];
    if (learnerId !== null && learnerId !== undefined && String(learnerId).trim() !== '') {
      const targetId = Number(learnerId);
      return list.filter((entry) => Number(entry.learnerId) === targetId);
    }
    return list;
  } catch (err) {
    console.error('[reassignmentHistoryStore] Failed to read reassignment_history.json:', err.message);
    return [];
  }
}

function writeReassignmentHistory(entries) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const safeEntries = Array.isArray(entries) ? entries : [];
  const tmpFile = `${REASSIGNMENT_HISTORY_FILE}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(safeEntries, null, 2), 'utf-8');
  try {
    fs.renameSync(tmpFile, REASSIGNMENT_HISTORY_FILE);
  } catch {
    fs.writeFileSync(REASSIGNMENT_HISTORY_FILE, JSON.stringify(safeEntries, null, 2), 'utf-8');
    try {
      if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
    } catch {
      // ignore cleanup error
    }
  }
}

/**
 * Append a new learner teacher-reassignment history entry (never overwrites prior history).
 */
export function recordLearnerReassignment({
  learnerId,
  learnerName = '',
  lrn = '',
  previousTeacherId = null,
  previousTeacherName = null,
  previousTeacherUsername = null,
  newTeacherId = null,
  newTeacherName = null,
  newTeacherUsername = null,
  schoolYearId = null,
  schoolYearName = '',
  learningCenterId = null,
  learningCenterName = '',
  reassignedByAdminId = null,
  reassignedByName = 'ALS District Coordinator',
  reassignedAt = new Date().toISOString(),
} = {}) {
  try {
    const existing = readReassignmentHistory();
    const entry = {
      id: `reassign_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      learnerId: Number(learnerId),
      learnerName: String(learnerName || '').trim(),
      lrn: String(lrn || '').trim(),
      previousTeacherId: previousTeacherId ? Number(previousTeacherId) : null,
      previousTeacherName: previousTeacherName ? String(previousTeacherName).trim() : null,
      previousTeacherUsername: previousTeacherUsername ? String(previousTeacherUsername).trim() : null,
      newTeacherId: newTeacherId ? Number(newTeacherId) : null,
      newTeacherName: newTeacherName ? String(newTeacherName).trim() : null,
      newTeacherUsername: newTeacherUsername ? String(newTeacherUsername).trim() : null,
      schoolYearId: schoolYearId ? Number(schoolYearId) : null,
      schoolYearName: String(schoolYearName || '').trim(),
      learningCenterId: learningCenterId ? Number(learningCenterId) : null,
      learningCenterName: String(learningCenterName || '').trim(),
      reassignedByAdminId: reassignedByAdminId ? Number(reassignedByAdminId) : null,
      reassignedByName: String(reassignedByName || 'ALS District Coordinator').trim(),
      reassignedAt: reassignedAt ? new Date(reassignedAt).toISOString() : new Date().toISOString(),
    };
    const next = [entry, ...existing];
    writeReassignmentHistory(next);
    return entry;
  } catch (err) {
    console.error('[reassignmentHistoryStore] Failed to record reassignment:', err.message);
    return null;
  }
}
