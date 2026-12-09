import prisma from '../config/prisma.js';

let tableInitialized = false;
let initPromise = null;

/**
 * Ensures the `assessment_attempt_snapshots` table exists in MySQL so each
 * learner's submitted assessment questions, options, correct answers, feedback,
 * and selected responses remain preserved even if the teacher edits the module later.
 */
export async function ensureAttemptSnapshotsTable() {
  if (tableInitialized) return true;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    try {
      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS assessment_attempt_snapshots (
          attempt_id INT NOT NULL PRIMARY KEY,
          snapshot_json LONGTEXT NOT NULL,
          created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
      `);
      tableInitialized = true;
      return true;
    } catch (err) {
      console.warn('[AttemptSnapshotStore] Could not initialize table:', err.message);
      return false;
    } finally {
      initPromise = null;
    }
  })();

  return initPromise;
}

/**
 * Persists an immutable snapshot for a submitted assessment attempt.
 * Uses INSERT IGNORE so existing snapshots are never overwritten.
 */
export async function saveAttemptSnapshot(attemptId, snapshot) {
  const id = Number(attemptId);
  if (!id || Number.isNaN(id) || !snapshot) return false;
  try {
    const ready = await ensureAttemptSnapshotsTable();
    if (!ready) return false;
    const payload = JSON.stringify(snapshot);
    await prisma.$executeRawUnsafe(
      `INSERT IGNORE INTO assessment_attempt_snapshots (attempt_id, snapshot_json) VALUES (?, ?)`,
      id,
      payload
    );
    return true;
  } catch (err) {
    console.warn(`[AttemptSnapshotStore] Failed to save snapshot for attempt ${id}:`, err.message);
    return false;
  }
}

/**
 * Retrieves the immutable snapshot for a submitted assessment attempt, or null if absent.
 */
export async function getAttemptSnapshot(attemptId) {
  const id = Number(attemptId);
  if (!id || Number.isNaN(id)) return null;
  try {
    const ready = await ensureAttemptSnapshotsTable();
    if (!ready) return null;
    const rows = await prisma.$queryRawUnsafe(
      `SELECT snapshot_json FROM assessment_attempt_snapshots WHERE attempt_id = ? LIMIT 1`,
      id
    );
    if (!Array.isArray(rows) || rows.length === 0 || !rows[0]?.snapshot_json) {
      return null;
    }
    return JSON.parse(rows[0].snapshot_json);
  } catch (err) {
    console.warn(`[AttemptSnapshotStore] Failed to read snapshot for attempt ${id}:`, err.message);
    return null;
  }
}
