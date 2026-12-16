import prisma from '../config/prisma.js';
import { toManilaDateKey } from './dateUtils.js';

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
 * Strictly uses TeacherSchoolYearAssignment (no fallback to Teacher.learningCenterId).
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
  return assign || null;
}

/**
 * Checks whether a TeacherSchoolYearAssignment.assignmentStatus represents an active/continuing
 * assignment (rejecting Inactive and Not Continuing).
 */
export function isTeacherAssignmentStatusActive(rawStatus) {
  const status = String(rawStatus || 'Active').trim().toLowerCase();
  return status === 'active' || status === 'continuing' || status === 'retained';
}

/**
 * Checks whether a teacher has an active assignment (with a learning center) for the given schoolYear.
 */
export function isTeacherAssignmentActive(assign) {
  if (!assign) return false;
  return isTeacherAssignmentStatusActive(assign.assignmentStatus) && Boolean(assign.learningCenterId);
}

/**
 * Returns the learner's assignment record for a given schoolYear.
 * Strictly uses LearnerSchoolYearAssignment (no fallback to Learner.learningCenterId).
 */
export async function getLearnerSchoolYearAssignment(learnerId, schoolYear) {
  if (!learnerId || !schoolYear) return null;
  const assign = await prisma.learnerSchoolYearAssignment.findUnique({
    where: {
      learnerId_schoolYearId: {
        learnerId: Number(learnerId),
        schoolYearId: Number(schoolYear.id),
      },
    },
    include: { learningCenter: true, teacher: true },
  });
  return assign || null;
}

/**
 * Checks whether a learner has an active assignment (learning center + teacher) for the given schoolYear.
 */
export function isLearnerAssignmentActive(assign) {
  if (!assign) return false;
  const status = String(assign.enrollmentStatus || 'Active').trim().toLowerCase();
  return status === 'active' && Boolean(assign.learningCenterId) && Boolean(assign.teacherId);
}

/**
 * Finds a LearnerProgress row scoped to (learnerId, moduleId, schoolYearId).
 */
export async function findLearnerProgressForSchoolYear(learnerId, moduleId, schoolYearId = null, client = prisma) {
  const lid = Number(learnerId);
  const mid = Number(moduleId);
  const syId = schoolYearId != null && schoolYearId !== '' ? Number(schoolYearId) : null;

  if (syId != null && !isNaN(syId)) {
    const exact = await client.learnerProgress.findFirst({
      where: {
        learnerId: lid,
        moduleId: mid,
        OR: [{ schoolYearId: syId }, { completedSchoolYearId: syId }],
      },
      orderBy: { id: 'desc' },
    });
    if (exact) return exact;
    return null;
  }

  return client.learnerProgress.findFirst({
    where: { learnerId: lid, moduleId: mid },
    orderBy: { id: 'desc' },
  });
}

/**
 * Upserts a LearnerProgress row scoped to (learnerId, moduleId, schoolYearId)
 * without overwriting historical school year progress records.
 */
export async function upsertLearnerProgressForSchoolYear(
  learnerId,
  moduleId,
  schoolYearId,
  { createData, updateData },
  client = prisma
) {
  const lid = Number(learnerId);
  const mid = Number(moduleId);
  const syId = schoolYearId != null && schoolYearId !== '' ? Number(schoolYearId) : null;

  const existing = await client.learnerProgress.findFirst({
    where: {
      learnerId: lid,
      moduleId: mid,
      schoolYearId: syId,
    },
  });

  if (existing) {
    return client.learnerProgress.update({
      where: { id: existing.id },
      data: updateData,
    });
  }

  return client.learnerProgress.create({
    data: {
      learnerId: lid,
      moduleId: mid,
      schoolYearId: syId,
      ...createData,
    },
  });
}

/**
 * Returns learner IDs assigned to a teacher for a specific schoolYear.
 * Returns [] if the teacher has no active assignment for an ACTIVE school year.
 */
export async function getTeacherLearnerIdsForSchoolYear(teacherId, schoolYear) {
  if (!teacherId || !schoolYear) return [];

  if (schoolYear.status === 'ACTIVE') {
    const tAssign = await getTeacherSchoolYearAssignment(teacherId, schoolYear);
    if (!isTeacherAssignmentActive(tAssign)) {
      return [];
    }
  }

  const rows = await prisma.learnerSchoolYearAssignment.findMany({
    where: {
      schoolYearId: schoolYear.id,
      teacherId: Number(teacherId),
      ...(schoolYear.status === 'ACTIVE'
        ? {
            enrollmentStatus: 'Active',
            learner: { isArchived: false },
          }
        : {}),
    },
    select: { learnerId: true },
  });
  const ids = new Set(rows.map((r) => r.learnerId));

  // For ACTIVE school year, also include legacy learners directly assigned on Learner table who do not yet have any SY assignment row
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
    const tAssign = await getTeacherSchoolYearAssignment(tid, activeSy);
    if (isTeacherAssignmentActive(tAssign)) {
      const inActive = await prisma.learnerSchoolYearAssignment.findFirst({
        where: {
          learnerId: lid,
          schoolYearId: activeSy.id,
          teacherId: tid,
        },
        select: { id: true },
      });
      if (inActive) return true;

      const direct = await prisma.learner.findFirst({
        where: {
          id: lid,
          assignedTeacherId: tid,
          isArchived: false,
          yearAssignments: { none: {} },
        },
        select: { id: true },
      });
      if (direct) return true;
    }
  }

  return false;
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
  if (record && record.schoolYearName && schoolYear.name) {
    const recName = String(record.schoolYearName).replace(/[–—]/g, '-').trim().toLowerCase();
    const syName = String(schoolYear.name).replace(/[–—]/g, '-').trim().toLowerCase();
    if (recName && syName && recName !== syName) {
      return false;
    }
  }
  if (record && record.schoolYearId != null && record.schoolYearId !== '') {
    return Number(record.schoolYearId) === Number(schoolYear.id);
  }
  if (!dateValue) {
    return !hasArchivedSchoolYears;
  }
  const dateYmd = toManilaDateKey(dateValue);
  if (!dateYmd) return !hasArchivedSchoolYears;

  const startYmd = schoolYear.startDate ? toManilaDateKey(schoolYear.startDate) : null;
  const endYmd = schoolYear.endDate ? toManilaDateKey(schoolYear.endDate) : null;

  if (startYmd && dateYmd < startYmd) return false;
  if (endYmd && dateYmd > endYmd) return false;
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
