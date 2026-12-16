import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import prisma from '../config/prisma.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BACKEND_ROOT = path.join(__dirname, '../..');
const DATA_DIR = path.join(BACKEND_ROOT, 'data');
export const AF2_RECORDS_FILE = path.join(DATA_DIR, 'af2_records.json');

let tableReadyPromise = null;

function toNullableInt(val) {
  if (val === null || val === undefined || val === '') return null;
  const n = Number(val);
  return Number.isFinite(n) ? Math.trunc(n) : null;
}

function toNullableDate(val) {
  if (!val) return null;
  const d = val instanceof Date ? val : new Date(val);
  return Number.isNaN(d.getTime()) ? null : d;
}

function toDbPayload(rec) {
  const id = String(rec?.id || `rec_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`).slice(0, 80);
  const assessment = String(rec?.assessment || rec?.moduleStatus || 'Mastered').trim() || 'Mastered';
  return {
    id,
    mode: String(rec?.mode || 'manual').slice(0, 30),
    submissionId: toNullableInt(rec?.submissionId),
    schoolYearId: toNullableInt(rec?.schoolYearId),
    schoolYearName: rec?.schoolYearName != null ? String(rec.schoolYearName).slice(0, 50) : null,
    teacherId: toNullableInt(rec?.teacherId),
    recordedByTeacherId: toNullableInt(rec?.recordedByTeacherId),
    recordedByName: rec?.recordedByName != null ? String(rec.recordedByName).slice(0, 255) : null,
    recordedAt: toNullableDate(rec?.recordedAt),
    updatedByTeacherId: toNullableInt(rec?.updatedByTeacherId),
    updatedByName: rec?.updatedByName != null ? String(rec.updatedByName).slice(0, 255) : null,
    learnerId: toNullableInt(rec?.learnerId) ?? 0,
    learnerName: rec?.learnerName != null ? String(rec.learnerName).slice(0, 255) : null,
    lrn: rec?.lrn != null ? String(rec.lrn).slice(0, 50) : null,
    level: rec?.level != null ? String(rec.level).slice(0, 50) : null,
    learningCenterId: toNullableInt(rec?.learningCenterId),
    learningCenter: rec?.learningCenter != null ? String(rec.learningCenter).slice(0, 255) : null,
    centerName: rec?.centerName != null ? String(rec.centerName).slice(0, 255) : null,
    moduleId: toNullableInt(rec?.moduleId),
    learningAreaId: toNullableInt(rec?.learningAreaId),
    moduleCode: rec?.moduleCode != null ? String(rec.moduleCode).slice(0, 50) : null,
    moduleTitle: String(rec?.moduleTitle || 'Learning Module').slice(0, 255),
    strandName: rec?.strandName != null ? String(rec.strandName).slice(0, 255) : null,
    dateStarted: rec?.dateStarted != null ? String(rec.dateStarted).slice(0, 30) : '',
    dateFinished: rec?.dateFinished != null ? String(rec.dateFinished).slice(0, 30) : '',
    dateCompleted: rec?.dateCompleted != null ? String(rec.dateCompleted).slice(0, 30) : '',
    preTestScore: toNullableInt(rec?.preTestScore),
    preTestTotal: toNullableInt(rec?.preTestTotal),
    postTestScore: toNullableInt(rec?.postTestScore),
    postTestTotal: toNullableInt(rec?.postTestTotal),
    otherActivities: rec?.otherActivities != null ? String(rec.otherActivities) : '',
    selfAssessment: rec?.selfAssessment != null ? String(rec.selfAssessment) : '',
    assessment: assessment.slice(0, 50),
    moduleStatus: String(rec?.moduleStatus || assessment).slice(0, 50),
    remarks: rec?.remarks != null ? String(rec.remarks) : '',
    createdAt: toNullableDate(rec?.createdAt) || new Date(),
    updatedAt: toNullableDate(rec?.updatedAt) || new Date(),
  };
}

function fromDbRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    mode: row.mode || 'manual',
    submissionId: row.submissionId ?? null,
    schoolYearId: row.schoolYearId ?? null,
    schoolYearName: row.schoolYearName ?? '',
    teacherId: row.teacherId ?? null,
    recordedByTeacherId: row.recordedByTeacherId ?? null,
    recordedByName: row.recordedByName ?? '',
    recordedAt: row.recordedAt ? row.recordedAt.toISOString() : (row.createdAt ? row.createdAt.toISOString() : ''),
    updatedByTeacherId: row.updatedByTeacherId ?? null,
    updatedByName: row.updatedByName ?? '',
    learnerId: row.learnerId,
    learnerName: row.learnerName ?? '',
    lrn: row.lrn ?? '',
    level: row.level ?? '',
    learningCenterId: row.learningCenterId ?? null,
    learningCenter: row.learningCenter ?? '',
    centerName: row.centerName ?? '',
    moduleId: row.moduleId ?? null,
    learningAreaId: row.learningAreaId ?? null,
    moduleCode: row.moduleCode ?? null,
    moduleTitle: row.moduleTitle ?? '',
    strandName: row.strandName ?? '',
    dateStarted: row.dateStarted ?? '',
    dateFinished: row.dateFinished ?? '',
    dateCompleted: row.dateCompleted ?? '',
    preTestScore: row.preTestScore ?? null,
    preTestTotal: row.preTestTotal ?? null,
    postTestScore: row.postTestScore ?? null,
    postTestTotal: row.postTestTotal ?? null,
    otherActivities: row.otherActivities ?? '',
    selfAssessment: row.selfAssessment ?? '',
    assessment: row.assessment ?? '',
    moduleStatus: row.moduleStatus ?? row.assessment ?? '',
    remarks: row.remarks ?? '',
    createdAt: row.createdAt ? row.createdAt.toISOString() : '',
    updatedAt: row.updatedAt ? row.updatedAt.toISOString() : '',
  };
}

function readLegacyJsonRecords() {
  try {
    if (!fs.existsSync(AF2_RECORDS_FILE)) return [];
    const raw = fs.readFileSync(AF2_RECORDS_FILE, 'utf-8');
    if (!raw || !raw.trim()) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.warn('[af2RecordStore] Could not read legacy af2_records.json:', err.message);
    return [];
  }
}

/**
 * Ensures the persistent `af2_records` MySQL table exists and safely migrates
 * any legacy records from `backend/data/af2_records.json` without duplicates.
 */
export async function ensureAf2RecordsReady() {
  if (!tableReadyPromise) {
    tableReadyPromise = (async () => {
      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS \`af2_records\` (
          \`id\` VARCHAR(80) NOT NULL,
          \`mode\` VARCHAR(30) NOT NULL DEFAULT 'manual',
          \`submission_id\` INTEGER NULL,
          \`school_year_id\` INTEGER NULL,
          \`school_year_name\` VARCHAR(50) NULL,
          \`teacher_id\` INTEGER NULL,
          \`recorded_by_teacher_id\` INTEGER NULL,
          \`recorded_by_name\` VARCHAR(255) NULL,
          \`recorded_at\` DATETIME(3) NULL,
          \`updated_by_teacher_id\` INTEGER NULL,
          \`updated_by_name\` VARCHAR(255) NULL,
          \`learner_id\` INTEGER NOT NULL,
          \`learner_name\` VARCHAR(255) NULL,
          \`lrn\` VARCHAR(50) NULL,
          \`level\` VARCHAR(50) NULL,
          \`learning_center_id\` INTEGER NULL,
          \`learning_center\` VARCHAR(255) NULL,
          \`center_name\` VARCHAR(255) NULL,
          \`module_id\` INTEGER NULL,
          \`learning_area_id\` INTEGER NULL,
          \`module_code\` VARCHAR(50) NULL,
          \`module_title\` VARCHAR(255) NOT NULL,
          \`strand_name\` VARCHAR(255) NULL,
          \`date_started\` VARCHAR(30) NULL,
          \`date_finished\` VARCHAR(30) NULL,
          \`date_completed\` VARCHAR(30) NULL,
          \`pre_test_score\` INTEGER NULL,
          \`pre_test_total\` INTEGER NULL,
          \`post_test_score\` INTEGER NULL,
          \`post_test_total\` INTEGER NULL,
          \`other_activities\` TEXT NULL,
          \`self_assessment\` TEXT NULL,
          \`assessment\` VARCHAR(50) NOT NULL,
          \`module_status\` VARCHAR(50) NULL,
          \`remarks\` TEXT NULL,
          \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          \`updated_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
          INDEX \`af2_records_learner_id_idx\`(\`learner_id\`),
          INDEX \`af2_records_teacher_id_idx\`(\`teacher_id\`),
          INDEX \`af2_records_school_year_id_idx\`(\`school_year_id\`),
          INDEX \`af2_records_module_id_idx\`(\`module_id\`),
          INDEX \`af2_records_submission_id_idx\`(\`submission_id\`),
          PRIMARY KEY (\`id\`)
        ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
      `);

      const legacy = readLegacyJsonRecords();
      if (legacy.length > 0) {
        const payloads = legacy
          .filter((r) => r && r.learnerId && r.moduleTitle)
          .map(toDbPayload);
        if (payloads.length > 0) {
          await prisma.af2Record.createMany({
            data: payloads,
            skipDuplicates: true,
          });
        }
      }
    })().catch((err) => {
      tableReadyPromise = null;
      throw err;
    });
  }
  return tableReadyPromise;
}

/**
 * Reads all AF2 learning records from the persistent MySQL `af2_records` table.
 */
export async function readAf2Records() {
  try {
    await ensureAf2RecordsReady();
    const rows = await prisma.af2Record.findMany({
      orderBy: [{ createdAt: 'desc' }],
    });
    return rows.map(fromDbRow);
  } catch (err) {
    console.error('[af2RecordStore] Failed to read af2_records from MySQL:', err.message);
    throw err;
  }
}

/**
 * Inserts or updates a single AF2 learning record in MySQL.
 */
export async function upsertAf2Record(record) {
  await ensureAf2RecordsReady();
  const data = toDbPayload(record);
  const { id, createdAt, ...updateFields } = data;
  const saved = await prisma.af2Record.upsert({
    where: { id },
    create: data,
    update: updateFields,
  });
  return fromDbRow(saved);
}

/**
 * Deletes a single AF2 learning record by ID from MySQL.
 */
export async function deleteAf2RecordById(id) {
  if (!id) return false;
  await ensureAf2RecordsReady();
  const res = await prisma.af2Record.deleteMany({
    where: { id: String(id) },
  });
  return res.count > 0;
}

/**
 * Deletes AF2 learning records matching a moduleId from MySQL.
 */
export async function deleteAf2RecordsByModuleId(moduleId) {
  const mid = Number(moduleId);
  if (!mid || isNaN(mid)) return 0;
  await ensureAf2RecordsReady();
  const res = await prisma.af2Record.deleteMany({
    where: { moduleId: mid },
  });
  return res.count;
}

/**
 * Replaces the stored AF2 learning records in MySQL inside a transaction.
 * Prefer `upsertAf2Record` / `deleteAf2RecordById` for single-record changes.
 */
export async function writeAf2Records(records) {
  await ensureAf2RecordsReady();
  const safeRecords = (Array.isArray(records) ? records : []).filter((r) => r && r.learnerId);
  const payloads = safeRecords.map(toDbPayload);
  const keepIds = payloads.map((p) => p.id);

  await prisma.$transaction(async (tx) => {
    if (keepIds.length === 0) {
      await tx.af2Record.deleteMany({});
    } else {
      await tx.af2Record.deleteMany({
        where: { id: { notIn: keepIds } },
      });
      for (const data of payloads) {
        const { id, createdAt, ...updateFields } = data;
        await tx.af2Record.upsert({
          where: { id },
          create: data,
          update: updateFields,
        });
      }
    }
  });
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
