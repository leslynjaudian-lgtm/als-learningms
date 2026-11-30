import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import prisma from '../src/config/prisma.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const AF2_FILE = path.join(__dirname, '../data/af2_records.json');

export async function runBackfill() {
  // 1. Ensure provisional Active School Year 2026-2027 exists
  let activeSy = await prisma.schoolYear.findFirst({
    where: { status: 'ACTIVE' },
    orderBy: { startDate: 'desc' },
  });

  if (!activeSy) {
    const existingByName = await prisma.schoolYear.findUnique({
      where: { name: '2026–2027' },
    });
    if (existingByName) {
      activeSy = await prisma.schoolYear.update({
        where: { id: existingByName.id },
        data: { status: 'ACTIVE', activatedAt: existingByName.activatedAt || new Date() },
      });
    } else {
      activeSy = await prisma.schoolYear.create({
        data: {
          name: '2026–2027',
          startDate: new Date('2026-06-01T00:00:00.000Z'),
          endDate: new Date('2027-03-31T00:00:00.000Z'),
          status: 'ACTIVE',
          activatedAt: new Date(),
        },
      });
    }
  }

  // 2. Backfill TeacherSchoolYearAssignment
  const teachers = await prisma.teacher.findMany();
  const teacherAssignmentByTeacherId = new Map();
  for (const t of teachers) {
    const tAssign = await prisma.teacherSchoolYearAssignment.upsert({
      where: {
        teacherId_schoolYearId: {
          teacherId: t.id,
          schoolYearId: activeSy.id,
        },
      },
      update: {},
      create: {
        teacherId: t.id,
        schoolYearId: activeSy.id,
        learningCenterId: t.learningCenterId,
        alsLevel: t.specialization || null,
        assignmentStartDate: activeSy.startDate,
        assignmentEndDate: activeSy.endDate,
        assignmentStatus: t.status || 'Active',
      },
    });
    teacherAssignmentByTeacherId.set(t.id, tAssign.id);
  }

  // 3. Backfill LearnerSchoolYearAssignment
  const learners = await prisma.learner.findMany();
  for (const l of learners) {
    const tAssignId = l.assignedTeacherId
      ? teacherAssignmentByTeacherId.get(l.assignedTeacherId) || null
      : null;
    await prisma.learnerSchoolYearAssignment.upsert({
      where: {
        learnerId_schoolYearId: {
          learnerId: l.id,
          schoolYearId: activeSy.id,
        },
      },
      update: {},
      create: {
        learnerId: l.id,
        schoolYearId: activeSy.id,
        learningCenterId: l.learningCenterId,
        teacherId: l.assignedTeacherId,
        teacherAssignmentId: tAssignId,
        level: l.level,
        continuationStatus: 'CONTINUING',
      },
    });
  }

  // 4. Backfill nullable school_year_id columns without overwriting any existing values
  await prisma.module.updateMany({
    where: { schoolYearId: null },
    data: { schoolYearId: activeSy.id },
  });
  await prisma.moduleAssignment.updateMany({
    where: { schoolYearId: null },
    data: { schoolYearId: activeSy.id },
  });
  await prisma.submission.updateMany({
    where: { schoolYearId: null },
    data: { schoolYearId: activeSy.id },
  });
  await prisma.assessmentAttempt.updateMany({
    where: { schoolYearId: null },
    data: { schoolYearId: activeSy.id },
  });
  await prisma.learnerProgress.updateMany({
    where: { schoolYearId: null },
    data: { schoolYearId: activeSy.id },
  });
  await prisma.learnerProgress.updateMany({
    where: { status: 'COMPLETED', completedSchoolYearId: null },
    data: { completedSchoolYearId: activeSy.id },
  });
  await prisma.attendance.updateMany({
    where: { schoolYearId: null },
    data: { schoolYearId: activeSy.id },
  });
  await prisma.schedule.updateMany({
    where: { schoolYearId: null },
    data: { schoolYearId: activeSy.id },
  });

  // 5. Backfill AF2 JSON records if missing schoolYearId
  if (fs.existsSync(AF2_FILE)) {
    try {
      const raw = fs.readFileSync(AF2_FILE, 'utf-8');
      const records = raw ? JSON.parse(raw) : [];
      let changed = false;
      const updated = records.map((r) => {
        if (!r.schoolYearId) {
          changed = true;
          return {
            ...r,
            schoolYearId: activeSy.id,
            schoolYearName: activeSy.name,
          };
        }
        return r;
      });
      if (changed) {
        fs.writeFileSync(AF2_FILE, JSON.stringify(updated, null, 2), 'utf-8');
      }
    } catch (err) {
      console.error('AF2 backfill warning:', err.message);
    }
  }

  return {
    activeSchoolYear: activeSy,
    teachersBackfilled: teachers.length,
    learnersBackfilled: learners.length,
  };
}

if (process.argv[1] && process.argv[1].endsWith('backfillSchoolYear.mjs')) {
  runBackfill()
    .then((res) => {
      console.log('Backfill complete:', {
        schoolYear: res.activeSchoolYear.name,
        id: res.activeSchoolYear.id,
        teachers: res.teachersBackfilled,
        learners: res.learnersBackfilled,
      });
    })
    .finally(() => prisma.$disconnect());
}
