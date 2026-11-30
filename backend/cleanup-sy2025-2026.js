import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { PrismaClient } from '@prisma/client';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.join(__dirname, 'data');
const AF2_FILE = path.join(DATA_DIR, 'af2_records.json');
const READING_PAGES_FILE = path.join(DATA_DIR, 'reading_pages.json');
const MANIFEST_FILE = path.join(DATA_DIR, 'seed_sy2025_2026_manifest.json');

const prisma = new PrismaClient();

function assertLocalDevDatabase() {
  const dbUrl = process.env.DATABASE_URL || '';
  if (!dbUrl) {
    throw new Error('DATABASE_URL is not set. Aborting.');
  }
  const lower = dbUrl.toLowerCase();
  if (
    lower.includes('railway') ||
    lower.includes('rlwy.net') ||
    lower.includes('amazonaws') ||
    (!lower.includes('localhost') && !lower.includes('127.0.0.1'))
  ) {
    throw new Error(`Refusing to run against non-local database: ${dbUrl}`);
  }
}

async function main() {
  assertLocalDevDatabase();

  if (!fs.existsSync(MANIFEST_FILE)) {
    console.log('ℹ️ No seed manifest found (seed_sy2025_2026_manifest.json). Nothing to clean up.');
    return;
  }

  const manifest = JSON.parse(fs.readFileSync(MANIFEST_FILE, 'utf-8'));

  await prisma.$transaction(async (tx) => {
    if (manifest.attendanceIds?.length) {
      await tx.attendance.deleteMany({ where: { id: { in: manifest.attendanceIds } } });
    }
    if (manifest.attemptIds?.length) {
      await tx.assessmentAttempt.deleteMany({ where: { id: { in: manifest.attemptIds } } });
    }
    if (manifest.submissionIds?.length) {
      await tx.submission.deleteMany({ where: { id: { in: manifest.submissionIds } } });
    }
    if (manifest.learnerProgressIds?.length) {
      await tx.learnerProgress.deleteMany({ where: { id: { in: manifest.learnerProgressIds } } });
    }
    if (manifest.moduleAssignmentIds?.length) {
      await tx.moduleAssignment.deleteMany({ where: { id: { in: manifest.moduleAssignmentIds } } });
    }
    if (manifest.moduleIds?.length) {
      await tx.module.deleteMany({ where: { id: { in: manifest.moduleIds } } });
    }
    if (manifest.learnerAssignmentIds?.length) {
      await tx.learnerSchoolYearAssignment.deleteMany({ where: { id: { in: manifest.learnerAssignmentIds } } });
    }
    if (manifest.teacherAssignmentIds?.length) {
      await tx.teacherSchoolYearAssignment.deleteMany({ where: { id: { in: manifest.teacherAssignmentIds } } });
    }
    if (manifest.learnerIds?.length) {
      await tx.learner.deleteMany({ where: { id: { in: manifest.learnerIds } } });
    }
    if (manifest.learnerUserIds?.length) {
      await tx.user.deleteMany({ where: { id: { in: manifest.learnerUserIds } } });
    }
    if (manifest.schoolYearId) {
      await tx.schoolYear.deleteMany({ where: { id: manifest.schoolYearId } });
    }
  });

  // Clean up AF2 records added by seed
  if (fs.existsSync(AF2_FILE) && manifest.af2RecordIds?.length) {
    const af2Set = new Set(manifest.af2RecordIds);
    const currentAf2 = JSON.parse(fs.readFileSync(AF2_FILE, 'utf-8') || '[]');
    const filteredAf2 = currentAf2.filter((r) => !af2Set.has(r.id));
    fs.writeFileSync(AF2_FILE, JSON.stringify(filteredAf2, null, 2), 'utf-8');
  }

  // Clean up reading_pages keys added by seed
  if (fs.existsSync(READING_PAGES_FILE) && manifest.readingPageKeys?.length) {
    const currentReading = JSON.parse(fs.readFileSync(READING_PAGES_FILE, 'utf-8') || '{}');
    for (const key of manifest.readingPageKeys) {
      delete currentReading[key];
    }
    fs.writeFileSync(READING_PAGES_FILE, JSON.stringify(currentReading, null, 2), 'utf-8');
  }

  fs.unlinkSync(MANIFEST_FILE);
  console.log('✅ Cleaned up School Year 2025–2026 development seed data cleanly.');
}

main()
  .catch((err) => {
    console.error('❌ Cleanup failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
