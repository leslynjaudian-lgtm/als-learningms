import prisma from '../config/prisma.js';

export async function getActiveSchoolYear() {
  return prisma.schoolYear.findFirst({
    where: { status: 'ACTIVE' },
    orderBy: { startDate: 'desc' },
  });
}

export async function resolveSchoolYear(requestedSchoolYearId) {
  if (requestedSchoolYearId !== undefined && requestedSchoolYearId !== null && requestedSchoolYearId !== '') {
    const parsed = parseInt(String(requestedSchoolYearId), 10);
    if (!isNaN(parsed)) {
      const found = await prisma.schoolYear.findUnique({ where: { id: parsed } });
      if (found) return found;
    }
  }
  return getActiveSchoolYear();
}

/**
 * Strictly validates an explicit schoolYearId query/body parameter.
 * - If omitted/empty, falls back to the currently ACTIVE school year.
 * - If provided, parses and verifies it exists in the database; returns { error, status } if invalid/missing.
 */
export async function validateSchoolYearParam(requestedSchoolYearId) {
  if (requestedSchoolYearId !== undefined && requestedSchoolYearId !== null && String(requestedSchoolYearId).trim() !== '') {
    const raw = String(requestedSchoolYearId).trim();
    if (!/^\d+$/.test(raw)) {
      return { schoolYear: null, error: 'Invalid school year ID.', status: 400 };
    }
    const parsed = parseInt(raw, 10);
    const found = await prisma.schoolYear.findUnique({ where: { id: parsed } });
    if (!found) {
      return { schoolYear: null, error: 'Selected school year not found.', status: 404 };
    }
    return { schoolYear: found, error: null, status: 200 };
  }
  const active = await getActiveSchoolYear();
  return { schoolYear: active, error: null, status: 200 };
}

/**
 * Resolves the actual SchoolYear record associated with an AF2 or LearnerProgress record.
 * Used for server-side mutation protection so archived records can never be modified or deleted.
 */
export async function resolveActualRecordSchoolYear(record) {
  if (!record) return null;
  const candidateId = record.completedSchoolYearId ?? record.schoolYearId ?? record.module?.schoolYearId ?? null;
  if (candidateId != null && candidateId !== '') {
    const parsed = parseInt(String(candidateId), 10);
    if (!isNaN(parsed)) {
      const sy = await prisma.schoolYear.findUnique({ where: { id: parsed } });
      if (sy) return sy;
    }
  }

  // Fallback for legacy records without schoolYearId: match by date against all school years
  const dateVal = record.dateFinished || record.dateCompleted || record.dateStarted || record.completedAt || record.createdAt || null;
  if (dateVal) {
    const ts = new Date(dateVal).getTime();
    if (!isNaN(ts)) {
      const allSys = await prisma.schoolYear.findMany({ orderBy: { startDate: 'desc' } });
      for (const sy of allSys) {
        const startTs = sy.startDate ? new Date(sy.startDate).getTime() : null;
        const endTs = sy.endDate ? new Date(sy.endDate).getTime() + 86400000 - 1 : null;
        if ((startTs == null || ts >= startTs) && (endTs == null || ts <= endTs)) {
          return sy;
        }
      }
    }
  }

  return null;
}

export function isArchivedSchoolYear(schoolYear) {
  return schoolYear?.status === 'ARCHIVED';
}

/**
 * Returns the teacher's authorized LearningCenter ID(s) and assignment record for a given schoolYear.
 * For ARCHIVED school years, strictly uses TeacherSchoolYearAssignment (no fallback to current Teacher row).
 */
export async function getTeacherSchoolYearAssignment(teacherId, schoolYear) {
  if (!teacherId || !schoolYear) return null;
  const assign = await prisma.teacherSchoolYearAssignment.findUnique({
    where: {
      teacherId_schoolYearId: {
        teacherId: Number(teacherId),
        schoolYearId: Number(schoolYear.id),
      },
    },
    include: { learningCenter: true },
  });
  if (assign) return assign;

  if (schoolYear.status === 'ACTIVE') {
    const teacher = await prisma.teacher.findUnique({
      where: { id: Number(teacherId) },
      include: { learningCenter: true },
    });
    if (!teacher) return null;
    return {
      teacherId: teacher.id,
      schoolYearId: schoolYear.id,
      learningCenterId: teacher.learningCenterId,
      learningCenter: teacher.learningCenter,
      alsLevel: teacher.specialization || null,
      assignmentStatus: teacher.status || 'Active',
    };
  }
  return null;
}

/**
 * Returns learner IDs assigned to a teacher for a specific schoolYear.
 */
export async function getTeacherLearnerIdsForSchoolYear(teacherId, schoolYear) {
  if (!teacherId || !schoolYear) return [];
  const rows = await prisma.learnerSchoolYearAssignment.findMany({
    where: {
      schoolYearId: schoolYear.id,
      teacherId: Number(teacherId),
    },
    select: { learnerId: true },
  });
  const ids = new Set(rows.map((r) => r.learnerId));

  // For ACTIVE school year, also include learners directly assigned on Learner table who do not yet have any SY assignment row
  if (schoolYear.status === 'ACTIVE') {
    const direct = await prisma.learner.findMany({
      where: {
        assignedTeacherId: Number(teacherId),
        isArchived: false,
        yearAssignments: { none: {} },
      },
      select: { id: true, status: true },
    });
    for (const l of direct) {
      if ((l.status || 'Active').toLowerCase() === 'active') {
        ids.add(l.id);
      }
    }
  }
  return [...ids];
}

/**
 * Checks whether a teacher is authorized to view a learner's records in a given schoolYear.
 * Policy: Teacher can view learners assigned to them in that schoolYear, OR prior history of
 * continuing learners currently assigned to them in the ACTIVE schoolYear.
 */
export async function canTeacherAccessLearnerInSchoolYear(teacherId, learnerId, schoolYear) {
  if (!teacherId || !learnerId) return false;
  const tid = Number(teacherId);
  const lid = Number(learnerId);

  if (schoolYear) {
    const inYear = await prisma.learnerSchoolYearAssignment.findFirst({
      where: {
        learnerId: lid,
        schoolYearId: schoolYear.id,
        teacherId: tid,
      },
      select: { id: true },
    });
    if (inYear) return true;
  }

  // Also check if learner is currently assigned to this teacher in the ACTIVE school year
  const activeSy = await getActiveSchoolYear();
  if (activeSy) {
    const inActive = await prisma.learnerSchoolYearAssignment.findFirst({
      where: {
        learnerId: lid,
        schoolYearId: activeSy.id,
        teacherId: tid,
      },
      select: { id: true },
    });
    if (inActive) return true;
  }

  const direct = await prisma.learner.findFirst({
    where: { id: lid, assignedTeacherId: tid },
    select: { id: true },
  });
  return Boolean(direct);
}

/**
 * Checks whether a record belongs to the target schoolYear.
 * - If record.schoolYearId is set: strictly requires exact ID match.
 * - If record.schoolYearId is null (legacy record): only matches if dateValue falls
 *   within [schoolYear.startDate, schoolYear.endDate] (and when an archived school year
 *   exists, never matches dates before schoolYear.startDate).
 */
export function belongsToSchoolYear(record, schoolYear, dateValue = null, hasArchivedSchoolYears = false) {
  if (!schoolYear) return true;
  if (record && record.schoolYearId != null && record.schoolYearId !== '') {
    return Number(record.schoolYearId) === Number(schoolYear.id);
  }
  if (!dateValue) {
    return !hasArchivedSchoolYears;
  }
  const ts = new Date(dateValue).getTime();
  if (isNaN(ts)) return !hasArchivedSchoolYears;

  const startTs = schoolYear.startDate ? new Date(schoolYear.startDate).getTime() : null;
  const endTs = schoolYear.endDate ? new Date(schoolYear.endDate).getTime() + 86400000 - 1 : null;

  if (startTs != null && ts < startTs) return false;
  if (endTs != null && ts > endTs) return false;
  return true;
}

/**
 * Returns the earliest timestamp (ms) for activity/announcement logs belonging to schoolYear.
 * When archived school years exist, uses activatedAt (if available) or startDate so historical
 * registrations and announcements from prior school years do not appear as new SY activities.
 */
export function getSchoolYearActivityBoundary(schoolYear, hasArchivedSchoolYears = false) {
  if (!schoolYear) return 0;
  const startTs = schoolYear.startDate ? new Date(schoolYear.startDate).getTime() : 0;
  const activatedTs = schoolYear.activatedAt ? new Date(schoolYear.activatedAt).getTime() : 0;
  if (hasArchivedSchoolYears && activatedTs > 0) {
    return activatedTs;
  }
  return startTs || activatedTs || 0;
}
