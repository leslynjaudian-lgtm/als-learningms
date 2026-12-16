import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { Router } from 'express';
import prisma from '../config/prisma.js';
import { authenticate, requireRole } from '../middleware/authMiddleware.js';
import {
  getActiveSchoolYear,
  getTeacherSchoolYearAssignment,
  isTeacherAssignmentActive,
  isTeacherAssignmentStatusActive,
} from '../utils/schoolYearHelper.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const AF2_FILE = path.join(__dirname, '../../data/af2_records.json');

const router = Router();

function normalizeSchoolYearLabel(name) {
  return String(name || '').replace(/[–—]/g, '-').trim().toLowerCase();
}

function countAf2RecordsForSchoolYear(sy) {
  if (!sy) return 0;
  const targetId = Number(typeof sy === 'object' ? sy.id : sy);
  const targetName = typeof sy === 'object' ? normalizeSchoolYearLabel(sy.name) : '';
  const startTs = typeof sy === 'object' && sy.startDate ? new Date(sy.startDate).getTime() : null;
  const endTs = typeof sy === 'object' && sy.endDate ? new Date(sy.endDate).getTime() + 86400000 - 1 : null;

  try {
    if (!fs.existsSync(AF2_FILE)) return 0;
    const raw = fs.readFileSync(AF2_FILE, 'utf-8');
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return 0;
    return parsed.filter((rec) => {
      if (!rec) return false;
      const recName = normalizeSchoolYearLabel(rec.schoolYearName);
      if (recName && targetName && recName !== targetName) {
        return false;
      }
      if (rec.schoolYearId != null && rec.schoolYearId !== '') {
        if (Number(rec.schoolYearId) !== targetId) return false;
      } else if (!recName || !targetName) {
        return false;
      }
      // Guard against stale numeric schoolYearId collisions across environments by checking record dates
      const recDate = rec.dateFinished || rec.dateCompleted || rec.dateStarted;
      if (recDate && startTs != null && endTs != null) {
        const ts = new Date(recDate).getTime();
        if (!isNaN(ts) && (ts < startTs || ts > endTs)) {
          return false;
        }
      }
      return true;
    }).length;
  } catch {
    return 0;
  }
}

/**
 * Inspect all database relations and AF2/learning records for a school year
 * to determine whether it can be safely deleted without affecting historical data.
 *
 * Rules:
 * - Requires an active school year to safely evaluate date eligibility.
 * - Active school years are never eligible.
 * - Archived school years are eligible ONLY when:
 *   1. Their startDate is strictly later than the currently active school year's startDate.
 *   2. They have zero protected historical/learning records (learner assignments, attendance,
 *      modules, module assignments, progress, assessments, submissions, schedules, AF2 records).
 * - Teacher assignments and disposable transition settings on an otherwise eligible school year
 *   do NOT block deletion and are explicitly removed inside the delete transaction without
 *   touching teacher accounts or other school years.
 */
async function evaluateSchoolYearDeletion(client, sy, activeSy = null) {
  const id = sy.id;

  const [
    resolvedActiveSy,
    teacherAssignments,
    learnerAssignments,
    modules,
    moduleAssignments,
    learnerProgress,
    attendance,
    assessmentAttempts,
    submissions,
    schedules,
    learnerAchievements,
    transitionSetting,
  ] = await Promise.all([
    activeSy !== undefined && activeSy !== null
      ? Promise.resolve(activeSy)
      : client.schoolYear.findFirst({ where: { status: 'ACTIVE' } }),
    client.teacherSchoolYearAssignment.count({ where: { schoolYearId: id } }),
    client.learnerSchoolYearAssignment.count({ where: { schoolYearId: id } }),
    client.module.count({ where: { schoolYearId: id } }),
    client.moduleAssignment.count({ where: { schoolYearId: id } }),
    client.learnerProgress.count({
      where: { OR: [{ schoolYearId: id }, { completedSchoolYearId: id }] },
    }),
    client.attendance.count({ where: { schoolYearId: id } }),
    client.assessmentAttempt.count({ where: { schoolYearId: id } }),
    client.submission.count({ where: { schoolYearId: id } }),
    client.schedule.count({ where: { schoolYearId: id } }),
    client.learnerAchievement.count({ where: { schoolYearId: id } }),
    client.systemSetting.findUnique({ where: { key: `school_year_transition_${id}` } }),
  ]);

  const af2LearningRecords = countAf2RecordsForSchoolYear(sy);

  const counts = {
    teacherAssignments,
    learnerAssignments,
    modules,
    moduleAssignments,
    learnerProgress,
    attendance,
    assessmentAttempts,
    submissions,
    schedules,
    learnerAchievements,
    af2LearningRecords,
  };

  // Note: TeacherSchoolYearAssignment & LearnerSchoolYearAssignment rows created during
  // a transition are disposable join rows for that school year when no protected educational
  // records (modules, progress, attendance, assessments, submissions, schedules, achievements, AF2) exist.
  const totalProtectedRecords =
    modules +
    moduleAssignments +
    learnerProgress +
    attendance +
    assessmentAttempts +
    submissions +
    schedules +
    learnerAchievements +
    af2LearningRecords;

  const hasTransitionSetting = Boolean(transitionSetting);

  if (!resolvedActiveSy && sy.status !== 'UPCOMING') {
    return {
      canDelete: false,
      hasHistoricalRecords: totalProtectedRecords > 0,
      isFutureArchived: false,
      code: 'NO_ACTIVE_SCHOOL_YEAR',
      reason: 'No active school year exists. Deletion is disabled until an active school year is set.',
      counts,
      hasTransitionSetting,
    };
  }

  if (sy.status === 'ACTIVE') {
    return {
      canDelete: false,
      hasHistoricalRecords: totalProtectedRecords > 0,
      isFutureArchived: false,
      code: 'ACTIVE_SCHOOL_YEAR',
      reason: 'The active school year cannot be deleted.',
      counts,
      hasTransitionSetting,
    };
  }

  if (sy.status !== 'UPCOMING' && sy.status !== 'ARCHIVED') {
    return {
      canDelete: false,
      hasHistoricalRecords: totalProtectedRecords > 0,
      isFutureArchived: false,
      code: 'INVALID_STATUS',
      reason: 'Only eligible upcoming or future archived school years can be deleted.',
      counts,
      hasTransitionSetting,
    };
  }

  const syStartMs = new Date(sy.startDate).getTime();
  const activeStartMs = resolvedActiveSy ? new Date(resolvedActiveSy.startDate).getTime() : NaN;
  const isFutureArchived =
    sy.status === 'ARCHIVED' &&
    Boolean(resolvedActiveSy) &&
    !isNaN(syStartMs) &&
    !isNaN(activeStartMs) &&
    syStartMs > activeStartMs;

  if (sy.status === 'ARCHIVED' && !isFutureArchived) {
    return {
      canDelete: false,
      hasHistoricalRecords: true,
      isFutureArchived: false,
      code: 'PREVIOUS_ARCHIVED_SCHOOL_YEAR',
      reason: 'Previous archived school years cannot be deleted. Keep them archived to preserve historical records.',
      counts,
      hasTransitionSetting,
    };
  }

  if (totalProtectedRecords > 0) {
    const reasons = [];
    if (modules > 0 || moduleAssignments > 0) reasons.push('learning modules');
    if (attendance > 0) reasons.push('attendance records');
    if (assessmentAttempts > 0) reasons.push('assessment results');
    if (submissions > 0) reasons.push('activity submissions');
    if (learnerProgress > 0 || learnerAchievements > 0 || af2LearningRecords > 0) {
      reasons.push('learning progress / AF2 records');
    }
    if (schedules > 0) reasons.push('schedules');

    return {
      canDelete: false,
      hasHistoricalRecords: true,
      isFutureArchived,
      code: 'HAS_HISTORICAL_RECORDS',
      reason: `Unable to delete this school year because it contains existing records (${reasons.join(', ')}).`,
      counts,
      hasTransitionSetting,
    };
  }

  return {
    canDelete: true,
    hasHistoricalRecords: false,
    isFutureArchived,
    code: 'ELIGIBLE',
    reason: null,
    counts,
    hasTransitionSetting,
  };
}

const CONTINUATION_LABELS = {
  CONTINUING: 'Continuing',
  PROGRAM_COMPLETER: 'Program Completer',
  INACTIVE_DROPPED: 'Not Continuing',
};

const ALLOWED_NEW_CONTINUATION_STATUSES = new Set([
  'CONTINUING',
  'PROGRAM_COMPLETER',
  'INACTIVE_DROPPED',
]);

function normalizeTeacherStatus(rawStatus) {
  const norm = String(rawStatus || 'Active').trim().toLowerCase();
  return norm === 'inactive' ? 'Inactive' : 'Active';
}

function normalizeCurrentLearnerStatus(learnerStatus, enrollmentStatus = 'Active') {
  const raw = learnerStatus !== undefined && learnerStatus !== null && String(learnerStatus).trim() !== ''
    ? learnerStatus
    : enrollmentStatus;
  const norm = String(raw || 'Active').trim().toLowerCase();
  return norm === 'active' ? 'Active' : 'Inactive';
}

function formatArchivedContinuationLabel(continuationStatus) {
  const code = String(continuationStatus || '').trim().toUpperCase();
  if (code === 'CONTINUING') return 'Continuing';
  if (code === 'PROGRAM_COMPLETER') return 'Program Completer';
  return 'Not Continuing';
}

function normalizeEnrollmentStatus(status) {
  const norm = String(status || 'Active').trim().toLowerCase();
  if (norm === 'completed' || norm === 'program_completer' || norm === 'program completer') {
    return 'Completed';
  }
  if (norm === 'inactive' || norm === 'inactive_dropped' || norm === 'dropped' || norm === 'transferred') {
    return 'Inactive';
  }
  return 'Active';
}

function enrollmentStatusToContinuation(status) {
  const norm = normalizeEnrollmentStatus(status);
  if (norm === 'Completed') return 'PROGRAM_COMPLETER';
  if (norm === 'Inactive') return 'INACTIVE_DROPPED';
  return 'CONTINUING';
}

function formatLevelLabel(level) {
  if (level === 'ELEMENTARY' || level === 'A&E Elementary') return 'A&E Elementary';
  return 'A&E Junior High';
}

function parseLevelEnum(val) {
  if (!val) return 'JUNIOR';
  const norm = String(val).trim().toUpperCase();
  if (norm.includes('ELEM')) return 'ELEMENTARY';
  return 'JUNIOR';
}

function formatDateIso(d) {
  if (!d) return null;
  const dt = new Date(d);
  if (isNaN(dt.getTime())) return null;
  return dt.toISOString().slice(0, 10);
}

function formatSchoolYear(sy, extra = {}) {
  return {
    id: sy.id,
    name: sy.name,
    startDate: formatDateIso(sy.startDate),
    endDate: formatDateIso(sy.endDate),
    status: sy.status,
    statusLabel:
      sy.status === 'ACTIVE' ? 'Active' : sy.status === 'ARCHIVED' ? 'Archived' : 'Upcoming',
    isActive: sy.status === 'ACTIVE',
    isArchived: sy.status === 'ARCHIVED',
    isUpcoming: sy.status === 'UPCOMING',
    activatedAt: sy.activatedAt,
    archivedAt: sy.archivedAt,
    createdAt: sy.createdAt,
    updatedAt: sy.updatedAt,
    ...extra,
  };
}

// ---------------------
// GET /api/school-years
// List all school years (authenticated users)
// ---------------------
router.get('/', authenticate, async (req, res, next) => {
  try {
    const schoolYears = await prisma.schoolYear.findMany({
      orderBy: [{ startDate: 'desc' }, { id: 'desc' }],
      include: {
        _count: {
          select: {
            teacherAssignments: true,
            learnerAssignments: true,
            modules: true,
          },
        },
      },
    });

    let teacherAssignmentsMap = new Map();
    if (req.user.role === 'TEACHER' && req.user.profileId) {
      const tAssigns = await prisma.teacherSchoolYearAssignment.findMany({
        where: { teacherId: req.user.profileId },
        include: { learningCenter: true },
      });
      for (const ta of tAssigns) {
        teacherAssignmentsMap.set(ta.schoolYearId, {
          id: ta.id,
          learningCenterId: ta.learningCenterId,
          learningCenterName: ta.learningCenter?.name || null,
          alsLevel: ta.alsLevel,
          assignmentStatus: ta.assignmentStatus,
        });
      }
    }

    const activeSy = schoolYears.find((sy) => sy.status === 'ACTIVE') || null;
    const formattedList = await Promise.all(
      schoolYears.map(async (sy) => {
        const eligibility = await evaluateSchoolYearDeletion(prisma, sy, activeSy);
        return formatSchoolYear(sy, {
          teacherCount: sy._count.teacherAssignments,
          learnerCount: sy._count.learnerAssignments,
          moduleCount: sy._count.modules,
          canDelete: eligibility.canDelete,
          hasHistoricalRecords: eligibility.hasHistoricalRecords,
          isFutureArchived: eligibility.isFutureArchived,
          deleteBlockedReason: eligibility.reason,
          dependencyCounts: eligibility.counts,
          teacherAssignment: teacherAssignmentsMap.get(sy.id) || null,
        });
      })
    );

    res.json(formattedList);
  } catch (err) {
    next(err);
  }
});

// ---------------------
// GET /api/school-years/active
// Get current active school year
// ---------------------
router.get('/active', authenticate, async (_req, res, next) => {
  try {
    const active = await getActiveSchoolYear();
    if (!active) {
      return res.json(null);
    }
    res.json(formatSchoolYear(active));
  } catch (err) {
    next(err);
  }
});

// ---------------------
// GET /api/school-years/teacher/archive
// Teacher: list archived school years associated with teacher's authorized assignments
// ---------------------
router.get('/teacher/archive', authenticate, requireRole('TEACHER'), async (req, res, next) => {
  try {
    const teacherId = req.user.profileId;
    if (!teacherId) {
      return res.status(403).json({ error: 'Teacher profile not found.' });
    }

    const archivedYears = await prisma.schoolYear.findMany({
      where: { status: 'ARCHIVED' },
      orderBy: [{ startDate: 'desc' }, { id: 'desc' }],
    });

    const results = [];
    for (const sy of archivedYears) {
      const tAssign = await prisma.teacherSchoolYearAssignment.findUnique({
        where: {
          teacherId_schoolYearId: { teacherId, schoolYearId: sy.id },
        },
        include: { learningCenter: true },
      });

      const learnerCount = await prisma.learnerSchoolYearAssignment.count({
        where: { schoolYearId: sy.id, teacherId },
      });
      const materialCount = await prisma.module.count({
        where: { schoolYearId: sy.id, teacherId },
      });

      if (!tAssign && learnerCount === 0 && materialCount === 0) {
        continue;
      }

      results.push(
        formatSchoolYear(sy, {
          learningCenterId: tAssign?.learningCenterId || null,
          learningCenterName: tAssign?.learningCenter?.name || 'Unassigned CLC',
          alsLevel: tAssign?.alsLevel || null,
          assignmentStatus: normalizeTeacherStatus(tAssign?.assignmentStatus),
          totalLearners: learnerCount,
          totalMaterials: materialCount,
        })
      );
    }

    res.json(results);
  } catch (err) {
    next(err);
  }
});

// ---------------------
// GET /api/school-years/teacher/learning-centers
// Teacher: list current (active SY) and previous (archived SY) learning center assignments
// ---------------------
router.get('/teacher/learning-centers', authenticate, requireRole('TEACHER'), async (req, res, next) => {
  try {
    const teacherId = req.user.profileId;
    if (!teacherId) {
      return res.status(403).json({ error: 'Teacher profile not found.' });
    }

    const formatAddress = (lc) => {
      if (!lc) return '—';
      if (lc.locationAddress && lc.locationAddress.trim()) return lc.locationAddress.trim();
      const parts = [lc.barangay, lc.municipality || 'Naawan', lc.province || 'Misamis Oriental'].filter(Boolean);
      return parts.join(', ') || '—';
    };

    const [activeSy, teacherRow, teacherAssigns, learnerCountsRaw] = await Promise.all([
      getActiveSchoolYear(),
      prisma.teacher.findUnique({
        where: { id: teacherId },
        include: { learningCenter: true },
      }),
      prisma.teacherSchoolYearAssignment.findMany({
        where: { teacherId },
        include: {
          schoolYear: true,
          learningCenter: true,
        },
        orderBy: [{ schoolYear: { startDate: 'desc' } }, { id: 'desc' }],
      }),
      prisma.learnerSchoolYearAssignment.groupBy({
        by: ['schoolYearId', 'learningCenterId'],
        where: { teacherId },
        _count: { id: true },
      }),
    ]);

    const learnerCountMap = new Map();
    for (const row of learnerCountsRaw) {
      learnerCountMap.set(`${row.schoolYearId}_${row.learningCenterId || 0}`, row._count.id);
    }

    const currentAssignments = [];
    const previousAssignments = [];

    if (activeSy) {
      const activeRows = teacherAssigns.filter(
        (ta) =>
          ta.schoolYearId === activeSy.id &&
          String(ta.assignmentStatus || 'Active').trim().toLowerCase() === 'active'
      );
      for (const ta of activeRows) {
        if (!ta.learningCenter) continue;
        const count = learnerCountMap.get(`${activeSy.id}_${ta.learningCenterId || 0}`) || 0;
        currentAssignments.push({
          assignmentId: ta.id,
          schoolYearId: activeSy.id,
          schoolYearName: activeSy.name,
          learningCenterId: ta.learningCenter.id,
          name: ta.learningCenter.name,
          code: ta.learningCenter.code || '',
          address: formatAddress(ta.learningCenter),
          programLevel: formatLevelLabel(ta.alsLevel || teacherRow?.specialization),
          totalLearners: count,
        });
      }
    }

    const archivedRows = teacherAssigns
      .filter((ta) => ta.schoolYear?.status === 'ARCHIVED' && ta.learningCenter)
      .sort((a, b) => new Date(b.schoolYear.startDate) - new Date(a.schoolYear.startDate));

    for (const ta of archivedRows) {
      const count = learnerCountMap.get(`${ta.schoolYearId}_${ta.learningCenterId || 0}`) || 0;
      previousAssignments.push({
        assignmentId: ta.id,
        schoolYearId: ta.schoolYearId,
        schoolYearName: ta.schoolYear.name,
        learningCenterId: ta.learningCenter.id,
        name: ta.learningCenter.name,
        code: ta.learningCenter.code || '',
        address: formatAddress(ta.learningCenter),
        programLevel: formatLevelLabel(ta.alsLevel || teacherRow?.specialization),
        totalLearners: count,
      });
    }

    res.json({
      activeSchoolYear: activeSy ? formatSchoolYear(activeSy) : null,
      currentAssignments,
      previousAssignments,
    });
  } catch (err) {
    next(err);
  }
});

// ---------------------
// GET /api/school-years/teacher/archive/:id
// Teacher: get authorized learners and learning materials for an archived school year
// ---------------------
router.get('/teacher/archive/:id', authenticate, requireRole('TEACHER'), async (req, res, next) => {
  try {
    const teacherId = req.user.profileId;
    const schoolYearId = parseInt(req.params.id, 10);
    if (!teacherId || isNaN(schoolYearId)) {
      return res.status(400).json({ error: 'Invalid school year or teacher.' });
    }

    const sy = await prisma.schoolYear.findUnique({ where: { id: schoolYearId } });
    if (!sy || sy.status !== 'ARCHIVED') {
      return res.status(404).json({ error: 'Archived school year not found.' });
    }

    const tAssign = await prisma.teacherSchoolYearAssignment.findUnique({
      where: { teacherId_schoolYearId: { teacherId, schoolYearId } },
      include: { learningCenter: true },
    });

    const learnerAssignments = await prisma.learnerSchoolYearAssignment.findMany({
      where: { schoolYearId, teacherId },
      include: {
        learner: true,
        learningCenter: true,
        teacher: true,
      },
      orderBy: { learner: { fullName: 'asc' } },
    });

    const materials = await prisma.module.findMany({
      where: { schoolYearId, teacherId },
      include: {
        learningArea: true,
        learningCenter: true,
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });

    if (!tAssign && learnerAssignments.length === 0 && materials.length === 0) {
      return res.status(403).json({
        error: 'Access denied. You have no authorized records for this archived school year.',
      });
    }

    res.json({
      schoolYear: formatSchoolYear(sy, {
        learningCenterName: tAssign?.learningCenter?.name || 'Unassigned CLC',
        alsLevel: tAssign?.alsLevel || null,
      }),
      learners: learnerAssignments.map((la) => ({
        id: la.learner.id,
        assignmentId: la.id,
        lrn: la.learner.lrn || '—',
        fullName: la.learner.fullName,
        firstName: la.learner.firstName,
        middleName: la.learner.middleName,
        lastName: la.learner.lastName,
        gender: la.learner.gender || '—',
        birthDate: formatDateIso(la.learner.birthDate),
        address: la.learner.address || '—',
        contactNo: la.learner.contactNo || '—',
        level: formatLevelLabel(la.level),
        learningCenterId: la.learningCenterId,
        learningCenter: la.learningCenter?.name || '—',
        teacherId: la.teacherId,
        assignedTeacher: la.teacher?.fullName || '—',
        continuationStatus: la.continuationStatus === 'TRANSFERRED' ? 'INACTIVE_DROPPED' : la.continuationStatus,
        continuationLabel: formatArchivedContinuationLabel(la.continuationStatus),
      })),
      materials: materials.map((m) => ({
        id: m.id,
        code: m.code || m.learningArea?.code || '—',
        title: m.title,
        description: m.description,
        learningAreaId: m.learningAreaId,
        strandName: m.learningArea?.name || '—',
        strandCode: m.learningArea?.code || '—',
        targetLevel: formatLevelLabel(m.targetLevel),
        learningCenterId: m.learningCenterId,
        learningCenter: m.learningCenter?.name || tAssign?.learningCenter?.name || '—',
        fileUrl: m.fileUrl,
        datePublished: formatDateIso(m.dateStarted || m.createdAt),
        status: m.status,
      })),
    });
  } catch (err) {
    next(err);
  }
});

// ---------------------
// GET /api/school-years/learner/archive
// Learner: list archived school years with summary of their historical learning records
// ---------------------
router.get('/learner/archive', authenticate, requireRole('LEARNER'), async (req, res, next) => {
  try {
    const learnerId = req.user.profileId;
    if (!learnerId) {
      return res.status(403).json({ error: 'Learner profile not found.' });
    }

    const archivedYears = await prisma.schoolYear.findMany({
      where: { status: 'ARCHIVED' },
      orderBy: [{ startDate: 'desc' }, { id: 'desc' }],
    });

    const results = [];
    for (const sy of archivedYears) {
      const [lAssign, completedCount, progressCount, attemptCount, submissionCount, attendanceCount, achievementCount] =
        await Promise.all([
          prisma.learnerSchoolYearAssignment.findUnique({
            where: { learnerId_schoolYearId: { learnerId, schoolYearId: sy.id } },
            include: { learningCenter: true, teacher: true },
          }),
          prisma.learnerProgress.count({
            where: {
              learnerId,
              status: 'COMPLETED',
              OR: [{ completedSchoolYearId: sy.id }, { schoolYearId: sy.id }],
            },
          }),
          prisma.learnerProgress.count({
            where: {
              learnerId,
              OR: [{ schoolYearId: sy.id }, { completedSchoolYearId: sy.id }],
            },
          }),
          prisma.assessmentAttempt.count({
            where: { learnerId, schoolYearId: sy.id, status: 'SUBMITTED' },
          }),
          prisma.submission.count({
            where: { learnerId, schoolYearId: sy.id },
          }),
          prisma.attendance.count({
            where: { learnerId, schoolYearId: sy.id },
          }),
          prisma.learnerAchievement.count({
            where: { learnerId, schoolYearId: sy.id },
          }),
        ]);

      const hasAnyRecord =
        Boolean(lAssign) ||
        progressCount > 0 ||
        attemptCount > 0 ||
        submissionCount > 0 ||
        attendanceCount > 0 ||
        achievementCount > 0;

      if (!hasAnyRecord) continue;

      results.push({
        id: sy.id,
        name: sy.name,
        startDate: formatDateIso(sy.startDate),
        endDate: formatDateIso(sy.endDate),
        status: sy.status,
        learningCenterName: lAssign?.learningCenter?.name || '—',
        teacherName: lAssign?.teacher?.fullName || '—',
        level: lAssign?.level ? formatLevelLabel(lAssign.level) : '—',
        enrollmentStatus: lAssign?.enrollmentStatus || '—',
        summary: {
          completedModules: completedCount,
          progressRecords: progressCount,
          assessmentResults: attemptCount,
          submittedActivities: submissionCount,
          attendanceRecords: attendanceCount,
          accomplishments: achievementCount,
        },
      });
    }

    res.json(results);
  } catch (err) {
    next(err);
  }
});

// ---------------------
// GET /api/school-years/learner/archive/:id
// Learner: view full historical learning records for a specific archived school year (read-only)
// ---------------------
router.get('/learner/archive/:id', authenticate, requireRole('LEARNER'), async (req, res, next) => {
  try {
    const learnerId = req.user.profileId;
    const schoolYearId = parseInt(req.params.id, 10);
    if (!learnerId || isNaN(schoolYearId)) {
      return res.status(400).json({ error: 'Invalid school year or learner.' });
    }

    const sy = await prisma.schoolYear.findUnique({ where: { id: schoolYearId } });
    if (!sy || sy.status !== 'ARCHIVED') {
      return res.status(404).json({ error: 'Archived school year not found.' });
    }

    const [lAssign, progressRows, attemptRows, submissionRows, attendanceRows, achievementRows] = await Promise.all([
      prisma.learnerSchoolYearAssignment.findUnique({
        where: { learnerId_schoolYearId: { learnerId, schoolYearId } },
        include: { learningCenter: true, teacher: true },
      }),
      prisma.learnerProgress.findMany({
        where: {
          learnerId,
          OR: [{ schoolYearId }, { completedSchoolYearId: schoolYearId }],
        },
        include: {
          module: {
            select: {
              id: true,
              code: true,
              title: true,
              targetLevel: true,
              learningArea: { select: { code: true, name: true } },
            },
          },
        },
        orderBy: { updatedAt: 'desc' },
      }),
      prisma.assessmentAttempt.findMany({
        where: { learnerId, schoolYearId, status: 'SUBMITTED' },
        include: {
          assessment: {
            select: {
              id: true,
              title: true,
              type: true,
              module: { select: { id: true, title: true, code: true } },
            },
          },
        },
        orderBy: { submittedAt: 'desc' },
      }),
      prisma.submission.findMany({
        where: { learnerId, schoolYearId },
        include: {
          module: { select: { id: true, title: true, code: true } },
        },
        orderBy: { submittedAt: 'desc' },
      }),
      prisma.attendance.findMany({
        where: { learnerId, schoolYearId },
        include: {
          learningCenter: { select: { id: true, name: true } },
        },
        orderBy: { sessionDate: 'desc' },
      }),
      prisma.learnerAchievement.findMany({
        where: { learnerId, schoolYearId },
        orderBy: { earnedAt: 'desc' },
      }),
    ]);

    res.json({
      schoolYear: formatSchoolYear(sy),
      assignment: lAssign
        ? {
            learningCenterName: lAssign.learningCenter?.name || '—',
            teacherName: lAssign.teacher?.fullName || '—',
            level: formatLevelLabel(lAssign.level),
            enrollmentStatus: lAssign.enrollmentStatus,
          }
        : null,
      learningProgress: progressRows.map((p) => ({
        id: p.id,
        moduleId: p.moduleId,
        moduleTitle: p.module?.title || 'Learning Module',
        moduleCode: p.module?.code || p.module?.learningArea?.code || '—',
        strandName: p.module?.learningArea?.name || '—',
        status: p.status,
        completedPages: p.completedPages,
        totalPages: p.totalPages,
        preTestScore: p.preTestScore != null ? Number(p.preTestScore) : null,
        postTestScore: p.postTestScore != null ? Number(p.postTestScore) : null,
        masteryStatus: p.masteryStatus,
        completedAt: p.completedAt ? p.completedAt.toISOString() : null,
      })),
      assessmentResults: attemptRows.map((a) => ({
        id: a.id,
        assessmentId: a.assessmentId,
        assessmentTitle: a.assessment?.title || 'Assessment',
        assessmentType: a.assessment?.type || 'POST_TEST',
        moduleTitle: a.assessment?.module?.title || 'Learning Module',
        score: Number(a.score),
        maxScore: Number(a.maxScore),
        percentage: Number(a.percentage),
        isPassed: Boolean(a.isPassed),
        submittedAt: a.submittedAt ? a.submittedAt.toISOString() : null,
      })),
      submittedActivities: submissionRows.map((s) => ({
        id: s.id,
        moduleId: s.moduleId,
        moduleTitle: s.module?.title || 'Learning Module',
        title: s.title || s.fileName || 'Activity Submission',
        fileName: s.fileName || null,
        grade: s.grade != null ? Number(s.grade) : null,
        feedback: s.feedback || null,
        status: s.status,
        submittedAt: s.submittedAt ? s.submittedAt.toISOString() : null,
      })),
      attendanceRecords: attendanceRows.map((att) => ({
        id: att.id,
        sessionDate: formatDateIso(att.sessionDate),
        status: att.status,
        remarks: att.remarks || null,
        learningCenterName: att.learningCenter?.name || '—',
      })),
      accomplishments: achievementRows.map((ach) => ({
        id: ach.id,
        code: ach.achievementCode,
        earnedAt: ach.earnedAt ? ach.earnedAt.toISOString() : null,
        moduleId: ach.moduleId,
      })),
    });
  } catch (err) {
    next(err);
  }
});

// ---------------------
// POST /api/school-years
// Admin: create an UPCOMING school year
// ---------------------
router.post('/', authenticate, requireRole('ADMIN'), async (req, res, next) => {
  try {
    const { name, startDate, endDate } = req.body;
    const trimmedName = String(name || '').trim();
    if (!trimmedName) {
      return res.status(400).json({ error: 'Please enter a School Year name (e.g., 2027–2028).' });
    }
    if (!startDate || !endDate) {
      return res.status(400).json({ error: 'Please select both Start Date and End Date.' });
    }

    const start = new Date(startDate);
    const end = new Date(endDate);
    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      return res.status(400).json({ error: 'Invalid date format.' });
    }
    if (end <= start) {
      return res.status(400).json({ error: 'End Date must be later than Start Date.' });
    }

    const existingName = await prisma.schoolYear.findUnique({ where: { name: trimmedName } });
    if (existingName) {
      return res.status(409).json({ error: `School Year "${trimmedName}" already exists.` });
    }

    const overlapping = await prisma.schoolYear.findFirst({
      where: {
        AND: [{ startDate: { lte: end } }, { endDate: { gte: start } }],
      },
    });
    if (overlapping) {
      return res.status(409).json({
        error: `Date range overlaps with existing School Year "${overlapping.name}" (${formatDateIso(overlapping.startDate)} to ${formatDateIso(overlapping.endDate)}).`,
      });
    }

    const created = await prisma.schoolYear.create({
      data: {
        name: trimmedName,
        startDate: start,
        endDate: end,
        status: 'UPCOMING',
      },
    });

    res.status(201).json(formatSchoolYear(created));
  } catch (err) {
    next(err);
  }
});

// ---------------------
// PUT /api/school-years/:id
// Admin: update school year name/dates (editable, validates no duplicates/overlaps)
// ---------------------
router.put('/:id', authenticate, requireRole('ADMIN'), async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: 'Invalid school year ID.' });

    const existing = await prisma.schoolYear.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ error: 'School year not found.' });
    if (existing.status === 'ARCHIVED') {
      return res.status(403).json({ error: 'Archived school years cannot be modified.' });
    }

    const { name, startDate, endDate } = req.body;
    const trimmedName = String(name ?? existing.name).trim();
    const start = startDate ? new Date(startDate) : existing.startDate;
    const end = endDate ? new Date(endDate) : existing.endDate;

    if (!trimmedName) {
      return res.status(400).json({ error: 'School Year name is required.' });
    }
    if (isNaN(start.getTime()) || isNaN(end.getTime()) || end <= start) {
      return res.status(400).json({ error: 'End Date must be later than Start Date.' });
    }

    const dupName = await prisma.schoolYear.findFirst({
      where: { name: trimmedName, id: { not: id } },
    });
    if (dupName) {
      return res.status(409).json({ error: `School Year "${trimmedName}" already exists.` });
    }

    const overlapping = await prisma.schoolYear.findFirst({
      where: {
        id: { not: id },
        AND: [{ startDate: { lte: end } }, { endDate: { gte: start } }],
      },
    });
    if (overlapping) {
      return res.status(409).json({
        error: `Date range overlaps with "${overlapping.name}".`,
      });
    }

    const updated = await prisma.schoolYear.update({
      where: { id },
      data: {
        name: trimmedName,
        startDate: start,
        endDate: end,
      },
    });

    res.json(formatSchoolYear(updated));
  } catch (err) {
    next(err);
  }
});

// ---------------------
// DELETE /api/school-years/:id
// Admin: Transactionally delete an eligible UPCOMING or ARCHIVED school year
// that has zero protected historical records or dependencies.
// Never deletes ACTIVE school years or school years with historical data.
// ---------------------
router.delete('/:id', authenticate, requireRole('ADMIN'), async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid school year ID.' });
    }

    const result = await prisma.$transaction(async (tx) => {
      // Acquire row-level locks on target and active school years to prevent concurrent activate/restore/delete races
      await tx.$queryRaw`SELECT id, status FROM school_years WHERE id = ${id} OR status = 'ACTIVE' FOR UPDATE`;

      const sy = await tx.schoolYear.findUnique({ where: { id } });
      if (!sy) {
        const err = new Error('School year not found.');
        err.statusCode = 404;
        err.code = 'NOT_FOUND';
        throw err;
      }

      const activeSy = await tx.schoolYear.findFirst({ where: { status: 'ACTIVE' } });
      if (!activeSy && sy.status !== 'UPCOMING') {
        const err = new Error(
          'No active school year exists. Deletion is disabled until an active school year is set.'
        );
        err.statusCode = 409;
        err.code = 'NO_ACTIVE_SCHOOL_YEAR';
        throw err;
      }

      if (sy.status === 'ACTIVE') {
        const err = new Error('The active school year cannot be deleted.');
        err.statusCode = 403;
        err.code = 'ACTIVE_SCHOOL_YEAR';
        throw err;
      }

      const eligibility = await evaluateSchoolYearDeletion(tx, sy, activeSy);
      if (!eligibility.canDelete) {
        const err = new Error(eligibility.reason);
        err.statusCode = eligibility.code === 'PREVIOUS_ARCHIVED_SCHOOL_YEAR' ? 403 : 409;
        err.code = eligibility.code || 'HAS_HISTORICAL_RECORDS';
        err.dependencies = eligibility.counts;
        throw err;
      }

      // Explicitly remove ONLY permitted disposable setup dependencies belonging strictly to this school year:
      // 1. Learner & Teacher school year assignment join rows (never touches user/teacher/learner accounts or other school years)
      const removedLearnerAssignments = await tx.learnerSchoolYearAssignment.deleteMany({
        where: { schoolYearId: id },
      });
      const removedTeacherAssignments = await tx.teacherSchoolYearAssignment.deleteMany({
        where: { schoolYearId: id },
      });

      // 2. Disposable transition configuration snapshot for this deleted school year (if any)
      if (eligibility.hasTransitionSetting) {
        await tx.systemSetting.deleteMany({
          where: { key: `school_year_transition_${id}` },
        });
      }

      // 3. Delete the selected school year record itself
      await tx.schoolYear.delete({ where: { id } });

      // Record deletion in audit history
      const auditKey = 'school_year_audit_log';
      const existingSetting = await tx.systemSetting.findUnique({ where: { key: auditKey } });
      let auditEntries = [];
      if (existingSetting?.value) {
        try {
          const parsed = JSON.parse(existingSetting.value);
          if (Array.isArray(parsed)) auditEntries = parsed;
        } catch {
          auditEntries = [];
        }
      }
      auditEntries.unshift({
        action: 'DELETE_SCHOOL_YEAR',
        deletedSchoolYearId: sy.id,
        deletedSchoolYearName: sy.name,
        previousStatus: sy.status,
        removedTeacherAssignments: removedTeacherAssignments.count,
        removedLearnerAssignments: removedLearnerAssignments.count,
        performedByUserId: req.user.id,
        performedByUsername: req.user.username,
        timestamp: new Date().toISOString(),
      });
      await tx.systemSetting.upsert({
        where: { key: auditKey },
        update: { value: JSON.stringify(auditEntries.slice(0, 100)) },
        create: {
          key: auditKey,
          value: JSON.stringify(auditEntries.slice(0, 100)),
          description: 'Audit history for School Year transitions, restorations, and deletions',
        },
      });

      return {
        message: 'School year deleted successfully.',
        id: sy.id,
        name: sy.name,
        removedTeacherAssignments: removedTeacherAssignments.count,
      };
    });

    res.json(result);
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({
        error: err.message,
        code: err.code || undefined,
        dependencies: err.dependencies || undefined,
      });
    }
    next(err);
  }
});

// ---------------------
// GET /api/school-years/:id/details
// Admin: view details of any school year
// ---------------------
router.get('/:id/details', authenticate, requireRole('ADMIN'), async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: 'Invalid school year ID.' });

    const sy = await prisma.schoolYear.findUnique({ where: { id } });
    if (!sy) return res.status(404).json({ error: 'School year not found.' });

    const [teacherAssignments, learnerAssignments, moduleCount, attendanceCount, activeSy] = await Promise.all([
      prisma.teacherSchoolYearAssignment.findMany({
        where: { schoolYearId: id },
        include: { teacher: true, learningCenter: true },
        orderBy: { teacher: { fullName: 'asc' } },
      }),
      prisma.learnerSchoolYearAssignment.findMany({
        where: { schoolYearId: id },
        include: { learner: true, learningCenter: true, teacher: true },
        orderBy: { learner: { fullName: 'asc' } },
      }),
      prisma.module.count({ where: { schoolYearId: id } }),
      prisma.attendance.count({ where: { schoolYearId: id } }),
      getActiveSchoolYear(),
    ]);

    let activeEnrolledLearnerIds = new Set();
    let activeLearningCenters = [];
    let activeTeachers = [];

    if (sy.status === 'ARCHIVED' && activeSy) {
      const [activeLearnerAssigns, centers, activeTeacherAssigns] = await Promise.all([
        prisma.learnerSchoolYearAssignment.findMany({
          where: { schoolYearId: activeSy.id },
          select: { learnerId: true },
        }),
        prisma.learningCenter.findMany({
          where: { status: { in: ['active', 'Active', 'ACTIVE'] } },
          orderBy: { name: 'asc' },
          select: { id: true, name: true },
        }),
        prisma.teacherSchoolYearAssignment.findMany({
          where: { schoolYearId: activeSy.id },
          include: {
            teacher: {
              include: { user: { select: { status: true } } },
            },
            learningCenter: { select: { id: true, name: true } },
          },
          orderBy: { teacher: { fullName: 'asc' } },
        }),
      ]);

      activeEnrolledLearnerIds = new Set(activeLearnerAssigns.map((a) => a.learnerId));
      activeLearningCenters = centers;
      activeTeachers = activeTeacherAssigns
        .filter((ta) => {
          const t = ta.teacher;
          if (!t || t.isArchived) return false;
          if (String(t.status || 'Active').trim().toLowerCase() !== 'active') return false;
          if (t.user && t.user.status !== 'ACTIVE') return false;
          if (String(ta.assignmentStatus || 'Active').trim().toLowerCase() !== 'active') return false;
          if (!ta.learningCenterId) return false;
          return true;
        })
        .map((ta) => ({
          teacherId: ta.teacherId,
          teacherName: ta.teacher.fullName,
          learningCenterId: ta.learningCenterId,
          learningCenterName: ta.learningCenter?.name || 'Unassigned',
          alsLevel: formatLevelLabel(ta.alsLevel || ta.teacher.specialization),
        }));
    }

    res.json({
      schoolYear: formatSchoolYear(sy, {
        teacherCount: teacherAssignments.length,
        learnerCount: learnerAssignments.length,
        moduleCount,
        attendanceCount,
      }),
      activeSchoolYear: activeSy ? { id: activeSy.id, name: activeSy.name } : null,
      activeLearningCenters,
      activeTeachers,
      teacherAssignments: teacherAssignments.map((ta) => {
        const effectiveTeacherStatus =
          sy.status === 'ACTIVE'
            ? normalizeTeacherStatus(ta.teacher?.status)
            : normalizeTeacherStatus(ta.assignmentStatus);
        return {
          id: ta.id,
          teacherId: ta.teacherId,
          teacherName: ta.teacher.fullName,
          alsLevel: ta.alsLevel || ta.teacher.specialization || '—',
          learningCenterId: ta.learningCenterId,
          learningCenterName: ta.learningCenter?.name || 'Unassigned',
          status: effectiveTeacherStatus,
          assignmentStatus: effectiveTeacherStatus,
          assignmentStartDate: formatDateIso(ta.assignmentStartDate),
          assignmentEndDate: formatDateIso(ta.assignmentEndDate),
        };
      }),
      learnerAssignments: learnerAssignments.map((la) => {
        const isActiveSy = sy.status === 'ACTIVE';
        const currentStatus = normalizeCurrentLearnerStatus(la.learner?.status, la.enrollmentStatus);
        const normalizedContStatus =
          la.continuationStatus === 'TRANSFERRED' ? 'INACTIVE_DROPPED' : la.continuationStatus;
        const continuationLabel = formatArchivedContinuationLabel(normalizedContStatus);

        return {
          id: la.id,
          learnerId: la.learnerId,
          learnerName: la.learner.fullName,
          lrn: la.learner.lrn || '—',
          level: formatLevelLabel(la.level),
          learningCenterId: la.learningCenterId,
          learningCenterName: la.learningCenter?.name || 'Unassigned',
          teacherId: la.teacherId,
          teacherName: la.teacher?.fullName || 'Unassigned',
          currentStatus,
          enrollmentStatus: la.enrollmentStatus || 'Active',
          continuationStatus: normalizedContStatus,
          continuationLabel,
          displayStatus: isActiveSy ? currentStatus : continuationLabel,
          statusType: isActiveSy ? 'CURRENT' : 'CONTINUATION',
          isArchived: Boolean(la.learner?.isArchived),
          isEnrolledInActiveSchoolYear: activeEnrolledLearnerIds.has(la.learnerId),
        };
      }),
    });
  } catch (err) {
    next(err);
  }
});

// ---------------------
// GET /api/school-years/:id/transition-preview
// Admin: load teachers, learners, and unfinished modules for preparing the upcoming school year
// ---------------------
router.get('/:id/transition-preview', authenticate, requireRole('ADMIN'), async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: 'Invalid school year ID.' });

    const upcomingSy = await prisma.schoolYear.findUnique({ where: { id } });
    if (!upcomingSy) return res.status(404).json({ error: 'School year not found.' });

    const activeSy = await getActiveSchoolYear();

    const [centers, teachers, learners, unfinishedProgress] = await Promise.all([
      prisma.learningCenter.findMany({
        where: { status: { in: ['active', 'Active', 'ACTIVE'] } },
        orderBy: { name: 'asc' },
      }),
      prisma.teacher.findMany({
        where: { isArchived: false },
        include: {
          learningCenter: true,
          ...(activeSy
            ? {
                yearAssignments: {
                  where: { schoolYearId: activeSy.id },
                  include: { learningCenter: true },
                },
              }
            : {}),
        },
        orderBy: { fullName: 'asc' },
      }),
      prisma.learner.findMany({
        include: {
          learningCenter: true,
          assignedTeacher: true,
          yearAssignments: {
            include: {
              learningCenter: true,
              teacher: true,
            },
          },
          assignedModules: {
            where: activeSy ? { schoolYearId: activeSy.id } : undefined,
            include: {
              module: {
                include: { learningArea: true },
              },
            },
          },
          progressRecords: true,
        },
        orderBy: { fullName: 'asc' },
      }),
      prisma.learnerProgress.findMany({
        where: { status: { in: ['IN_PROGRESS', 'NOT_STARTED'] } },
        include: { module: { include: { learningArea: true } } },
      }),
    ]);

    const progressByKey = new Map();
    for (const lp of unfinishedProgress) {
      progressByKey.set(`${lp.learnerId}_${lp.moduleId}`, lp);
    }

    // Filter to learners who are Active in the currently active school year
    // (preserving genuine Completed/Inactive learners from being erroneously included)
    const eligibleLearners = learners.filter((l) => {
      if (activeSy) {
        const activeAssign = (l.yearAssignments || []).find((ya) => ya.schoolYearId === activeSy.id);
        if (activeAssign) {
          return normalizeEnrollmentStatus(activeAssign.enrollmentStatus) === 'Active';
        }
        // If learner has historical assignments in other SYs but none in activeSy, they are not active in activeSy
        if ((l.yearAssignments || []).length > 0) {
          return false;
        }
      }
      return (l.status || 'Active').toLowerCase() === 'active';
    });

    res.json({
      previousSchoolYear: activeSy ? formatSchoolYear(activeSy) : null,
      upcomingSchoolYear: formatSchoolYear(upcomingSy),
      continuationStatusOptions: [
        { value: 'CONTINUING', label: CONTINUATION_LABELS.CONTINUING },
        { value: 'PROGRAM_COMPLETER', label: CONTINUATION_LABELS.PROGRAM_COMPLETER },
        { value: 'INACTIVE_DROPPED', label: CONTINUATION_LABELS.INACTIVE_DROPPED },
      ],
      learningCenters: centers.map((c) => ({
        id: c.id,
        name: c.name,
        code: c.code || '',
      })),
      teachers: teachers.map((t) => {
        const activeAssign = Array.isArray(t.yearAssignments) ? t.yearAssignments[0] : null;
        const prevCenterId = activeAssign?.learningCenterId ?? t.learningCenterId;
        const prevCenterName = activeAssign?.learningCenter?.name || t.learningCenter?.name || 'Unassigned';
        const preservedLevel = formatLevelLabel(activeAssign?.alsLevel || t.specialization);
        return {
          teacherId: t.id,
          teacherName: t.fullName,
          alsLevel: preservedLevel,
          previousLearningCenterId: prevCenterId,
          previousLearningCenterName: prevCenterName,
          newLearningCenterId: prevCenterId,
          assignmentStatus: prevCenterId ? 'Retained' : 'Unassigned',
        };
      }),
      learners: eligibleLearners.map((l) => {
        const unfinishedModules = [];
        for (const ma of l.assignedModules) {
          const lp = progressByKey.get(`${l.id}_${ma.moduleId}`);
          if (lp && (lp.status === 'IN_PROGRESS' || lp.status === 'NOT_STARTED')) {
            unfinishedModules.push({
              assignmentId: ma.id,
              moduleId: ma.moduleId,
              moduleTitle: ma.module?.title || `Module #${ma.moduleId}`,
              strandName: ma.module?.learningArea?.name || '—',
              progressStatus: lp.status,
              completedPages: lp.completedPages,
              totalPages: lp.totalPages,
              preTestScore: lp.preTestScore != null ? Number(lp.preTestScore) : null,
              dueDate: formatDateIso(ma.dueDate),
              newDueDate: formatDateIso(ma.dueDate),
              // Policy A3: Auto-select all In Progress modules; opt-in for Not Started
              carryForward: lp.status === 'IN_PROGRESS',
            });
          }
        }

        return {
          learnerId: l.id,
          learnerName: l.fullName,
          lrn: l.lrn || '—',
          currentLevel: formatLevelLabel(l.level),
          previousLearningCenterId: l.learningCenterId,
          previousLearningCenterName: l.learningCenter?.name || 'Unassigned',
          previousTeacherId: l.assignedTeacherId,
          previousTeacherName: l.assignedTeacher?.fullName || 'Unassigned',
          continuationStatus: 'CONTINUING',
          newLevel: formatLevelLabel(l.level), // Do not auto-promote
          newLearningCenterId: l.learningCenterId,
          newTeacherId: l.assignedTeacherId,
          unfinishedModules,
        };
      }),
    });
  } catch (err) {
    next(err);
  }
});

// ---------------------
// POST /api/school-years/:id/activate
// Admin: Transactional activation of upcoming school year & archiving of previous active school year
// ---------------------
router.post('/:id/activate', authenticate, requireRole('ADMIN'), async (req, res, next) => {
  try {
    const targetId = parseInt(req.params.id, 10);
    if (isNaN(targetId)) return res.status(400).json({ error: 'Invalid school year ID.' });

    const { teacherAssignments = [], learnerDecisions = [] } = req.body;

    const targetSy = await prisma.schoolYear.findUnique({ where: { id: targetId } });
    if (!targetSy) return res.status(404).json({ error: 'School year not found.' });
    if (targetSy.status === 'ACTIVE') {
      return res.status(409).json({ error: `School Year "${targetSy.name}" is already active.` });
    }
    if (targetSy.status === 'ARCHIVED') {
      return res.status(400).json({ error: `School Year "${targetSy.name}" is already archived and cannot be reactivated.` });
    }

    const isTeacherNotContinuing = (ta) => {
      if (!ta) return false;
      if (ta.isContinuing === false) return true;
      if (String(ta.assignmentStatus || '').trim().toLowerCase() === 'not continuing') return true;
      const rawCenter = ta.learningCenterId ?? ta.newLearningCenterId;
      return rawCenter === 'NOT_CONTINUING';
    };

    // Validate all teacher assignments have a learningCenterId unless marked Not Continuing
    for (const ta of teacherAssignments) {
      const resolvedCenterId = ta.learningCenterId ?? ta.newLearningCenterId;
      if (!ta.teacherId || (!isTeacherNotContinuing(ta) && !resolvedCenterId)) {
        return res.status(400).json({
          error: `Teacher assignment incomplete for ${ta.teacherName || `Teacher #${ta.teacherId}`}. Please assign a Learning Center or select Not Continuing.`,
        });
      }
    }

    // Validate learner continuation statuses and destination assignments
    for (const ld of learnerDecisions) {
      const status = String(ld.continuationStatus || 'CONTINUING').toUpperCase();
      if (!ALLOWED_NEW_CONTINUATION_STATUSES.has(status)) {
        return res.status(400).json({
          error: `Invalid learner status "${ld.continuationStatus}" for ${ld.learnerName || `#${ld.learnerId}`}. Only Continuing, Program Completer, and Inactive are allowed.`,
        });
      }
      if (status === 'CONTINUING') {
        const resolvedLevel = ld.newLevel || ld.currentLevel;
        if (!ld.newLearningCenterId || !ld.newTeacherId || !resolvedLevel) {
          return res.status(400).json({
            error: `Incomplete destination assignment for learner ${ld.learnerName || `#${ld.learnerId}`}. Continuing learners require Learning Center, ALS Level, and Assigned Teacher.`,
          });
        }
        const taForTeacher = teacherAssignments.find((t) => Number(t.teacherId) === Number(ld.newTeacherId));
        if (taForTeacher && isTeacherNotContinuing(taForTeacher)) {
          return res.status(400).json({
            error: `Assigned teacher for learner ${ld.learnerName || `#${ld.learnerId}`} is marked Not Continuing for the new school year. Please select another eligible teacher.`,
          });
        }
      }
    }

    const result = await prisma.$transaction(async (tx) => {
      const now = new Date();

      // Acquire row-level locks on target and any currently active school year to prevent concurrent activation
      await tx.$queryRaw`SELECT id, status FROM school_years WHERE id = ${targetId} OR status = 'ACTIVE' FOR UPDATE`;

      // Re-check inside transaction to prevent race / duplicate activation
      const freshTarget = await tx.schoolYear.findUnique({ where: { id: targetId } });
      if (!freshTarget || freshTarget.status !== 'UPCOMING') {
        const conflictErr = new Error('School year is no longer in UPCOMING status.');
        conflictErr.statusCode = 409;
        throw conflictErr;
      }

      const prevActive = await tx.schoolYear.findFirst({
        where: { status: 'ACTIVE' },
      });

      if (prevActive) {
        await tx.schoolYear.update({
          where: { id: prevActive.id },
          data: { status: 'ARCHIVED', archivedAt: now },
        });
      }

      const activatedSy = await tx.schoolYear.update({
        where: { id: targetId },
        data: { status: 'ACTIVE', activatedAt: now },
      });

      // Apply teacher assignments for new active school year
      const newTeacherAssignMap = new Map();
      let continuingTeachersCount = 0;
      let notContinuingTeachersCount = 0;

      for (const ta of teacherAssignments) {
        const tid = Number(ta.teacherId);
        const notContinuing = isTeacherNotContinuing(ta);
        const cid = notContinuing ? null : Number(ta.learningCenterId ?? ta.newLearningCenterId);
        const tRow = await tx.teacher.findUnique({ where: { id: tid } });
        if (!tRow) continue;

        const prevAssign = prevActive
          ? await tx.teacherSchoolYearAssignment.findUnique({
              where: {
                teacherId_schoolYearId: { teacherId: tid, schoolYearId: prevActive.id },
              },
            })
          : null;
        const preservedAlsLevel = formatLevelLabel(prevAssign?.alsLevel || tRow.specialization);
        const teacherHistoricalStatus = normalizeTeacherStatus(tRow.status);
        const historicalDecisionStatus = notContinuing ? 'Not Continuing' : 'Continuing';

        // Record teacher's historical transition decision on prevActive without altering older archived SYs
        if (prevActive && !prevAssign) {
          await tx.teacherSchoolYearAssignment.create({
            data: {
              teacherId: tid,
              schoolYearId: prevActive.id,
              learningCenterId: tRow.learningCenterId,
              alsLevel: preservedAlsLevel,
              assignmentStartDate: prevActive.startDate,
              assignmentEndDate: prevActive.endDate,
              assignmentStatus: historicalDecisionStatus,
            },
          });
        } else if (prevActive && prevAssign) {
          await tx.teacherSchoolYearAssignment.update({
            where: { id: prevAssign.id },
            data: { assignmentStatus: historicalDecisionStatus },
          });
        }

        if (notContinuing) {
          notContinuingTeachersCount++;
          // Ensure no active assignment exists for this teacher in the newly activated school year
          await tx.teacherSchoolYearAssignment.deleteMany({
            where: { teacherId: tid, schoolYearId: targetId },
          });
          // Archive and deactivate the Not Continuing teacher while preserving historical records
          await tx.teacher.update({
            where: { id: tid },
            data: {
              learningCenterId: null,
              specialization: preservedAlsLevel,
              status: 'Inactive',
              isArchived: true,
              archivedAt: now,
              archivedBy: req.user?.id || null,
            },
          });
          if (tRow.userId) {
            await tx.user.update({
              where: { id: tRow.userId },
              data: { status: 'INACTIVE' },
            });
            await tx.systemSetting.upsert({
              where: { key: `session_invalidated_at_${tRow.userId}` },
              update: { value: String(Date.now()) },
              create: {
                key: `session_invalidated_at_${tRow.userId}`,
                value: String(Date.now()),
                description: 'Session invalidated when teacher was marked Not Continuing during SY transition',
              },
            });
          }
          continue;
        }

        continuingTeachersCount++;
        const createdTa = await tx.teacherSchoolYearAssignment.upsert({
          where: {
            teacherId_schoolYearId: { teacherId: tid, schoolYearId: targetId },
          },
          update: {
            learningCenterId: cid,
            alsLevel: preservedAlsLevel,
            assignmentStartDate: activatedSy.startDate,
            assignmentEndDate: activatedSy.endDate,
            assignmentStatus: 'Active',
          },
          create: {
            teacherId: tid,
            schoolYearId: targetId,
            learningCenterId: cid,
            alsLevel: preservedAlsLevel,
            assignmentStartDate: activatedSy.startDate,
            assignmentEndDate: activatedSy.endDate,
            assignmentStatus: 'Active',
          },
        });
        newTeacherAssignMap.set(tid, createdTa.id);

        // Update current active center on Teacher profile while preserving handled ALS level
        // (without altering previous TeacherSchoolYearAssignment rows!)
        await tx.teacher.update({
          where: { id: tid },
          data: {
            learningCenterId: cid,
            specialization: preservedAlsLevel,
            status: 'Active',
            isArchived: false,
            archivedAt: null,
            archivedBy: null,
          },
        });
        if (tRow.userId) {
          await tx.user.update({
            where: { id: tRow.userId },
            data: { status: 'ACTIVE' },
          });
        }
      }

      // Apply learner continuation decisions
      let continuingCount = 0;
      let completerCount = 0;
      let inactiveCount = 0;
      let carriedModulesCount = 0;
      const exitedLearnersSnapshot = [];

      for (const ld of learnerDecisions) {
        const lid = Number(ld.learnerId);
        const status = String(ld.continuationStatus || 'CONTINUING').toUpperCase();
        const lRow = await tx.learner.findUnique({ where: { id: lid } });
        if (!lRow) continue;

        // Preserve pre-transition enrollmentStatus on previous active school year (NEVER overwrite it!)
        // and record the end-of-year continuationStatus on prevActive for archival display.
        if (prevActive) {
          const existingPrevAssign = await tx.learnerSchoolYearAssignment.findUnique({
            where: {
              learnerId_schoolYearId: { learnerId: lid, schoolYearId: prevActive.id },
            },
          });
          if (existingPrevAssign) {
            await tx.learnerSchoolYearAssignment.update({
              where: { id: existingPrevAssign.id },
              data: { continuationStatus: status },
            });
          } else {
            // Backfill missing assignment for legacy learner so restoring prevActive can always recover them
            let prevTeacherAssignId = null;
            if (lRow.assignedTeacherId) {
              const prevTa = await tx.teacherSchoolYearAssignment.findUnique({
                where: {
                  teacherId_schoolYearId: {
                    teacherId: lRow.assignedTeacherId,
                    schoolYearId: prevActive.id,
                  },
                },
                select: { id: true },
              });
              prevTeacherAssignId = prevTa?.id || null;
            }
            await tx.learnerSchoolYearAssignment.create({
              data: {
                learnerId: lid,
                schoolYearId: prevActive.id,
                learningCenterId: lRow.learningCenterId,
                teacherId: lRow.assignedTeacherId,
                teacherAssignmentId: prevTeacherAssignId,
                level: lRow.level,
                enrollmentStatus: normalizeEnrollmentStatus(lRow.status),
                continuationStatus: status,
              },
            });
          }
        }

        if (status === 'CONTINUING') {
          continuingCount++;

          const newCenterId = Number(ld.newLearningCenterId);
          const newTeacherId = Number(ld.newTeacherId);
          const preservedLevelEnum = lRow ? lRow.level : parseLevelEnum(ld.newLevel);
          const tAssignId = newTeacherAssignMap.get(newTeacherId) || null;

          // Validate teacher assignment matches selected center and learner's ALS level
          const taForTeacher = teacherAssignments.find((t) => Number(t.teacherId) === newTeacherId);
          if (taForTeacher) {
            if (isTeacherNotContinuing(taForTeacher)) {
              throw new Error(`Assigned teacher for learner ${ld.learnerName || `#${lid}`} is marked Not Continuing for the new school year.`);
            }
            const taCenterId = Number(taForTeacher.learningCenterId ?? taForTeacher.newLearningCenterId);
            if (taCenterId !== newCenterId) {
              throw new Error(`Assigned teacher for learner ${ld.learnerName || `#${lid}`} is not assigned to the selected Learning Center.`);
            }
            const tRow = await tx.teacher.findUnique({ where: { id: newTeacherId } });
            const tLevelEnum = parseLevelEnum(taForTeacher.alsLevel || tRow?.specialization);
            if (tLevelEnum !== preservedLevelEnum) {
              throw new Error(`Assigned teacher for learner ${ld.learnerName || `#${lid}`} does not handle ${formatLevelLabel(preservedLevelEnum)}.`);
            }
          }

          await tx.learnerSchoolYearAssignment.upsert({
            where: {
              learnerId_schoolYearId: { learnerId: lid, schoolYearId: targetId },
            },
            update: {
              learningCenterId: newCenterId,
              teacherId: newTeacherId,
              teacherAssignmentId: tAssignId,
              level: preservedLevelEnum,
              enrollmentStatus: 'Active',
              continuationStatus: 'CONTINUING',
            },
            create: {
              learnerId: lid,
              schoolYearId: targetId,
              learningCenterId: newCenterId,
              teacherId: newTeacherId,
              teacherAssignmentId: tAssignId,
              level: preservedLevelEnum,
              enrollmentStatus: 'Active',
              continuationStatus: 'CONTINUING',
            },
          });

          await tx.learner.update({
            where: { id: lid },
            data: {
              learningCenterId: newCenterId,
              assignedTeacherId: newTeacherId,
              level: preservedLevelEnum,
              status: 'Active',
            },
          });
          if (lRow.userId) {
            await tx.user.update({
              where: { id: lRow.userId },
              data: { status: 'ACTIVE' },
            });
          }

          // Carry forward approved unfinished modules without resetting progress
          if (Array.isArray(ld.unfinishedModules)) {
            for (const mod of ld.unfinishedModules) {
              if (!mod.carryForward || !mod.moduleId) continue;
              const modId = Number(mod.moduleId);
              const existingNewAssign = await tx.moduleAssignment.findFirst({
                where: { moduleId: modId, learnerId: lid, schoolYearId: targetId },
              });
              if (!existingNewAssign) {
                await tx.moduleAssignment.create({
                  data: {
                    moduleId: modId,
                    learnerId: lid,
                    schoolYearId: targetId,
                    carriedFromAssignmentId: mod.assignmentId ? Number(mod.assignmentId) : null,
                    isCarriedForward: true,
                    approvalStatus: 'APPROVED',
                    dueDate: mod.newDueDate ? new Date(mod.newDueDate) : null,
                  },
                });
                carriedModulesCount++;
              }
            }
          }
        } else if (status === 'PROGRAM_COMPLETER') {
          completerCount++;
          exitedLearnersSnapshot.push({
            learnerId: lid,
            userId: lRow.userId,
            status: 'Completed',
            continuationStatus: 'PROGRAM_COMPLETER',
          });
          await tx.learner.update({
            where: { id: lid },
            data: {
              status: 'Completed',
              isArchived: true,
              archivedAt: now,
              archivedBy: req.user?.id || null,
            },
          });
          if (lRow.userId) {
            await tx.user.update({
              where: { id: lRow.userId },
              data: { status: 'INACTIVE' },
            });
            await tx.systemSetting.upsert({
              where: { key: `session_invalidated_at_${lRow.userId}` },
              create: {
                key: `session_invalidated_at_${lRow.userId}`,
                value: String(Date.now()),
                description: 'Session invalidated when learner completed program during school year transition',
              },
              update: {
                value: String(Date.now()),
                description: 'Session invalidated when learner completed program during school year transition',
              },
            });
          }
        } else {
          inactiveCount++;
          exitedLearnersSnapshot.push({
            learnerId: lid,
            userId: lRow.userId,
            status: 'Inactive',
            continuationStatus: 'INACTIVE_DROPPED',
          });
          await tx.learner.update({
            where: { id: lid },
            data: {
              status: 'Inactive',
              isArchived: true,
              archivedAt: now,
              archivedBy: req.user?.id || null,
            },
          });
          if (lRow.userId) {
            await tx.user.update({
              where: { id: lRow.userId },
              data: { status: 'INACTIVE' },
            });
            await tx.systemSetting.upsert({
              where: { key: `session_invalidated_at_${lRow.userId}` },
              create: {
                key: `session_invalidated_at_${lRow.userId}`,
                value: String(Date.now()),
                description: 'Session invalidated when learner was marked Not Continuing during school year transition',
              },
              update: {
                value: String(Date.now()),
                description: 'Session invalidated when learner was marked Not Continuing during school year transition',
              },
            });
          }
        }
      }

      // Persist transition snapshot for targetId so restoring targetId later preserves exited statuses
      const snapshotKey = `school_year_transition_${targetId}`;
      await tx.systemSetting.upsert({
        where: { key: snapshotKey },
        update: {
          value: JSON.stringify({
            fromSchoolYearId: prevActive ? prevActive.id : null,
            toSchoolYearId: targetId,
            exitedLearners: exitedLearnersSnapshot,
            timestamp: now.toISOString(),
          }),
        },
        create: {
          key: snapshotKey,
          value: JSON.stringify({
            fromSchoolYearId: prevActive ? prevActive.id : null,
            toSchoolYearId: targetId,
            exitedLearners: exitedLearnersSnapshot,
            timestamp: now.toISOString(),
          }),
          description: `Transition snapshot recorded when activating School Year #${targetId}`,
        },
      });

      // Record activation in audit history
      const auditKey = 'school_year_audit_log';
      const existingSetting = await tx.systemSetting.findUnique({ where: { key: auditKey } });
      let auditEntries = [];
      if (existingSetting?.value) {
        try {
          const parsed = JSON.parse(existingSetting.value);
          if (Array.isArray(parsed)) auditEntries = parsed;
        } catch {
          auditEntries = [];
        }
      }
      auditEntries.unshift({
        action: 'ACTIVATE_SCHOOL_YEAR',
        activatedSchoolYearId: activatedSy.id,
        activatedSchoolYearName: activatedSy.name,
        archivedSchoolYearId: prevActive ? prevActive.id : null,
        archivedSchoolYearName: prevActive ? prevActive.name : null,
        teachersUpdated: continuingTeachersCount,
        notContinuingTeachersCount,
        continuingCount,
        completerCount,
        inactiveCount,
        carriedModulesCount,
        performedByUserId: req.user.id,
        performedByUsername: req.user.username,
        timestamp: now.toISOString(),
      });
      await tx.systemSetting.upsert({
        where: { key: auditKey },
        update: { value: JSON.stringify(auditEntries.slice(0, 100)) },
        create: {
          key: auditKey,
          value: JSON.stringify(auditEntries.slice(0, 100)),
          description: 'Audit history for School Year transitions and restorations',
        },
      });

      return {
        activatedSchoolYear: formatSchoolYear(activatedSy),
        archivedSchoolYear: prevActive ? formatSchoolYear({ ...prevActive, status: 'ARCHIVED', archivedAt: now }) : null,
        summary: {
          teachersUpdated: continuingTeachersCount,
          notContinuingTeachersCount,
          continuingCount,
          completerCount,
          inactiveCount,
          carriedModulesCount,
        },
      };
    }, { timeout: 30000 });

    res.json(result);
  } catch (err) {
    if (err.statusCode === 409) {
      return res.status(409).json({ error: err.message });
    }
    next(err);
  }
});

// ---------------------
// POST /api/school-years/:id/restore
// Admin: Transactionally restore an ARCHIVED school year as ACTIVE,
// archiving the currently ACTIVE school year while preserving all historical records
// and restoring each learner's school-year-specific status and assignments.
// ---------------------
router.post('/:id/restore', authenticate, requireRole('ADMIN'), async (req, res, next) => {
  try {
    const targetId = parseInt(req.params.id, 10);
    if (isNaN(targetId)) {
      return res.status(400).json({ error: 'Invalid school year ID.' });
    }

    const targetSy = await prisma.schoolYear.findUnique({ where: { id: targetId } });
    if (!targetSy) {
      return res.status(404).json({ error: 'School year not found.' });
    }
    if (targetSy.status === 'ACTIVE') {
      return res.status(409).json({ error: `School Year "${targetSy.name}" is already active.` });
    }
    if (targetSy.status !== 'ARCHIVED') {
      return res.status(400).json({ error: 'Only archived school years can be restored.' });
    }

    const result = await prisma.$transaction(async (tx) => {
      const now = new Date();

      // Acquire row-level locks on target and any currently active school year to guarantee a single active SY
      await tx.$queryRaw`SELECT id, status FROM school_years WHERE id = ${targetId} OR status = 'ACTIVE' FOR UPDATE`;

      const freshTarget = await tx.schoolYear.findUnique({ where: { id: targetId } });
      if (!freshTarget || freshTarget.status !== 'ARCHIVED') {
        const conflictErr = new Error('School year is no longer archived.');
        conflictErr.statusCode = 409;
        throw conflictErr;
      }

      const freshActiveList = await tx.schoolYear.findMany({
        where: { status: 'ACTIVE', id: { not: targetId } },
      });
      const freshActive = freshActiveList[0] || null;

      // Archive any currently active school year(s) while preserving all historical records intact
      if (freshActiveList.length > 0) {
        await tx.schoolYear.updateMany({
          where: { id: { in: freshActiveList.map((sy) => sy.id) } },
          data: { status: 'ARCHIVED', archivedAt: now },
        });
      }

      const restoredSy = await tx.schoolYear.update({
        where: { id: targetId },
        data: {
          status: 'ACTIVE',
          archivedAt: null,
          activatedAt: freshTarget.activatedAt || now,
        },
      });

      // Restore teacher profiles from target school year assignments
      const teacherAssigns = await tx.teacherSchoolYearAssignment.findMany({
        where: { schoolYearId: targetId },
      });
      for (const ta of teacherAssigns) {
        const tRow = await tx.teacher.findUnique({ where: { id: ta.teacherId } });
        if (!tRow) continue;
        const nextSpec =
          ta.alsLevel === 'A&E Elementary' || ta.alsLevel === 'A&E Junior High'
            ? ta.alsLevel
            : tRow.specialization;
        const taStatusNorm = String(ta.assignmentStatus || 'Active').trim().toLowerCase();
        const isTeacherRestoredActive = taStatusNorm !== 'not continuing' && taStatusNorm !== 'inactive';
        await tx.teacher.update({
          where: { id: ta.teacherId },
          data: {
            learningCenterId: ta.learningCenterId,
            specialization: nextSpec,
            ...(isTeacherRestoredActive
              ? { status: 'Active', isArchived: false, archivedAt: null, archivedBy: null }
              : {}),
          },
        });
        if (tRow.userId && isTeacherRestoredActive) {
          await tx.user.update({
            where: { id: tRow.userId },
            data: { status: 'ACTIVE' },
          });
          await tx.systemSetting.deleteMany({
            where: { key: `session_invalidated_at_${tRow.userId}` },
          });
        }
      }

      // Restore learner profiles and statuses from target school year's own enrollmentStatus
      // (unaffected by status changes made during a subsequent school year transition)
      const learnerAssigns = await tx.learnerSchoolYearAssignment.findMany({
        where: { schoolYearId: targetId },
        include: { learner: { select: { id: true, userId: true } } },
      });
      const restoredLearnerIds = new Set();

      for (const la of learnerAssigns) {
        restoredLearnerIds.add(la.learnerId);
        const restoredStatus = normalizeEnrollmentStatus(la.enrollmentStatus);

        // Preserve la.continuationStatus intact so historical archived continuation decisions are never corrupted

        const isRestoredActive = restoredStatus.toLowerCase() === 'active';
        await tx.learner.update({
          where: { id: la.learnerId },
          data: {
            learningCenterId: la.learningCenterId,
            assignedTeacherId: la.teacherId,
            level: la.level,
            status: restoredStatus,
            ...(isRestoredActive ? { isArchived: false, archivedAt: null, archivedBy: null } : {}),
          },
        });

        if (la.learner?.userId) {
          await tx.user.update({
            where: { id: la.learner.userId },
            data: {
              status: isRestoredActive ? 'ACTIVE' : 'INACTIVE',
            },
          });
          if (isRestoredActive) {
            await tx.systemSetting.deleteMany({
              where: { key: `session_invalidated_at_${la.learner.userId}` },
            });
          }
        }
      }

      // If targetId has a saved transition snapshot with exited learners (Completed/Inactive upon entering targetId),
      // restore those exited statuses for learners not enrolled in targetId
      const targetSnapshotSetting = await tx.systemSetting.findUnique({
        where: { key: `school_year_transition_${targetId}` },
      });
      if (targetSnapshotSetting?.value) {
        try {
          const parsedSnap = JSON.parse(targetSnapshotSetting.value);
          if (Array.isArray(parsedSnap?.exitedLearners)) {
            for (const exited of parsedSnap.exitedLearners) {
              const eid = Number(exited.learnerId);
              if (!eid || restoredLearnerIds.has(eid)) continue;
              const exitedStatus = normalizeEnrollmentStatus(exited.status);
              const existingLearner = await tx.learner.findUnique({
                where: { id: eid },
                select: { id: true, userId: true },
              });
              if (!existingLearner) continue;
              await tx.learner.update({
                where: { id: eid },
                data: { status: exitedStatus },
              });
              if (existingLearner.userId) {
                await tx.user.update({
                  where: { id: existingLearner.userId },
                  data: { status: 'INACTIVE' },
                });
              }
              restoredLearnerIds.add(eid);
            }
          }
        } catch {
          // Ignore malformed snapshot JSON
        }
      }

      // For any learner who was active in the newly-archived SY (freshActive) but was NOT enrolled in targetId,
      // set their active-SY projection to Inactive without modifying their freshActive assignment row
      if (freshActive) {
        const archivedActiveLearners = await tx.learnerSchoolYearAssignment.findMany({
          where: { schoolYearId: freshActive.id },
          include: { learner: { select: { id: true, userId: true } } },
        });
        for (const aal of archivedActiveLearners) {
          if (restoredLearnerIds.has(aal.learnerId)) continue;
          await tx.learner.update({
            where: { id: aal.learnerId },
            data: { status: 'Inactive' },
          });
          if (aal.learner?.userId) {
            await tx.user.update({
              where: { id: aal.learner.userId },
              data: { status: 'INACTIVE' },
            });
          }
        }
      }

      // Record restoration in audit history (SystemSetting)
      const auditKey = 'school_year_audit_log';
      const existingSetting = await tx.systemSetting.findUnique({ where: { key: auditKey } });
      let auditEntries = [];
      if (existingSetting?.value) {
        try {
          const parsed = JSON.parse(existingSetting.value);
          if (Array.isArray(parsed)) auditEntries = parsed;
        } catch {
          auditEntries = [];
        }
      }
      auditEntries.unshift({
        action: 'RESTORE_SCHOOL_YEAR',
        restoredSchoolYearId: restoredSy.id,
        restoredSchoolYearName: restoredSy.name,
        archivedSchoolYearId: freshActive ? freshActive.id : null,
        archivedSchoolYearName: freshActive ? freshActive.name : null,
        restoredTeachers: teacherAssigns.length,
        restoredLearners: learnerAssigns.length,
        performedByUserId: req.user.id,
        performedByUsername: req.user.username,
        timestamp: now.toISOString(),
      });
      await tx.systemSetting.upsert({
        where: { key: auditKey },
        update: { value: JSON.stringify(auditEntries.slice(0, 100)) },
        create: {
          key: auditKey,
          value: JSON.stringify(auditEntries.slice(0, 100)),
          description: 'Audit history for School Year transitions and restorations',
        },
      });

      return {
        message: 'School year restored successfully.',
        restoredSchoolYear: formatSchoolYear(restoredSy),
        archivedSchoolYear: freshActive
          ? formatSchoolYear({ ...freshActive, status: 'ARCHIVED', archivedAt: now })
          : null,
        restoredTeachers: teacherAssigns.length,
        restoredLearners: learnerAssigns.length,
      };
    }, { timeout: 30000 });

    res.json(result);
  } catch (err) {
    if (err.statusCode === 409) {
      return res.status(409).json({ error: err.message });
    }
    next(err);
  }
});

// ---------------------
// POST /api/school-years/:id/learners/:learnerId/restore
// Admin: Individually restore (re-enroll) a Not Continuing learner from an archived school year
// into the current ACTIVE school year without modifying the archived school year or historical records.
// ---------------------
router.post('/:id/learners/:learnerId/restore', authenticate, requireRole('ADMIN'), async (req, res, next) => {
  try {
    const archivedSyId = parseInt(req.params.id, 10);
    const learnerId = parseInt(req.params.learnerId, 10);
    if (isNaN(archivedSyId) || isNaN(learnerId)) {
      return res.status(400).json({ error: 'Invalid school year or learner ID.' });
    }

    const learningCenterId = Number(req.body?.learningCenterId);
    const teacherId = Number(req.body?.teacherId);
    const rawLevel = String(req.body?.level || '').trim();

    if (!learningCenterId || isNaN(learningCenterId)) {
      return res.status(400).json({ error: 'Please select a valid Learning Center.' });
    }
    if (!rawLevel) {
      return res.status(400).json({ error: 'Please select an ALS Level.' });
    }
    if (!teacherId || isNaN(teacherId)) {
      return res.status(400).json({ error: 'Please select an Assigned Teacher.' });
    }

    const levelNorm = rawLevel.toLowerCase();
    let levelEnum = null;
    if (levelNorm === 'elementary' || levelNorm === 'a&e elementary') {
      levelEnum = 'ELEMENTARY';
    } else if (levelNorm === 'junior' || levelNorm === 'a&e junior high' || levelNorm === 'a&e junior') {
      levelEnum = 'JUNIOR';
    } else {
      return res.status(400).json({ error: 'Invalid ALS Level selected.' });
    }

    const [archivedSy, activeSy, archivedAssign, learner, center, teacher] = await Promise.all([
      prisma.schoolYear.findUnique({ where: { id: archivedSyId } }),
      getActiveSchoolYear(),
      prisma.learnerSchoolYearAssignment.findUnique({
        where: { learnerId_schoolYearId: { learnerId, schoolYearId: archivedSyId } },
      }),
      prisma.learner.findUnique({
        where: { id: learnerId },
        include: { user: { select: { id: true, status: true } } },
      }),
      prisma.learningCenter.findUnique({ where: { id: learningCenterId } }),
      prisma.teacher.findUnique({
        where: { id: teacherId },
        include: { user: { select: { status: true } } },
      }),
    ]);

    if (!archivedSy) {
      return res.status(404).json({ error: 'Archived school year not found.' });
    }
    if (archivedSy.status !== 'ARCHIVED') {
      return res.status(400).json({ error: 'Individual learner restoration is only available from an archived school year.' });
    }
    if (!activeSy) {
      return res.status(400).json({ error: 'No active school year exists. Please activate a school year first.' });
    }
    if (!archivedAssign) {
      return res.status(404).json({ error: 'Historical enrollment record not found in this archived school year.' });
    }

    const normalizedContStatus =
      archivedAssign.continuationStatus === 'TRANSFERRED'
        ? 'INACTIVE_DROPPED'
        : String(archivedAssign.continuationStatus || '').trim().toUpperCase();

    if (normalizedContStatus === 'PROGRAM_COMPLETER') {
      return res.status(400).json({
        error: 'Learners who have already completed their ALS level cannot be restored as Not Continuing.',
      });
    }
    if (normalizedContStatus !== 'INACTIVE_DROPPED') {
      return res.status(400).json({
        error: 'Only learners marked Not Continuing in this archived school year can be restored.',
      });
    }

    if (!learner) {
      return res.status(404).json({ error: 'Learner record not found.' });
    }
    if (learner.isArchived) {
      return res.status(400).json({
        error: 'This learner account is archived. Please restore the learner account from Archived Learners first.',
      });
    }

    const existingActiveAssign = await prisma.learnerSchoolYearAssignment.findUnique({
      where: { learnerId_schoolYearId: { learnerId, schoolYearId: activeSy.id } },
    });
    if (existingActiveAssign) {
      return res.status(409).json({
        error: `This learner is already enrolled in S.Y. ${activeSy.name}.`,
      });
    }

    if (!center || String(center.status || 'active').trim().toLowerCase() === 'inactive') {
      return res.status(400).json({ error: 'Selected Learning Center is invalid or inactive.' });
    }

    if (
      !teacher ||
      teacher.isArchived ||
      String(teacher.status || 'Active').trim().toLowerCase() !== 'active' ||
      (teacher.user && teacher.user.status !== 'ACTIVE')
    ) {
      return res.status(400).json({ error: 'Selected teacher is inactive or ineligible.' });
    }

    const teacherSyAssign = await prisma.teacherSchoolYearAssignment.findUnique({
      where: { teacherId_schoolYearId: { teacherId: teacher.id, schoolYearId: activeSy.id } },
    });
    if (
      !teacherSyAssign ||
      !isTeacherAssignmentStatusActive(teacherSyAssign.assignmentStatus)
    ) {
      return res.status(400).json({
        error: `Selected teacher is not assigned to S.Y. ${activeSy.name}.`,
      });
    }
    if (Number(teacherSyAssign.learningCenterId) !== learningCenterId) {
      return res.status(400).json({
        error: `Selected teacher is not assigned to ${center.name} in S.Y. ${activeSy.name}.`,
      });
    }
    const teacherLevelEnum = parseLevelEnum(teacherSyAssign.alsLevel || teacher.specialization);
    if (teacherLevelEnum !== levelEnum) {
      return res.status(400).json({
        error: `Selected teacher does not handle ${formatLevelLabel(levelEnum)}.`,
      });
    }

    const createdAssignment = await prisma.$transaction(async (tx) => {
      const duplicateCheck = await tx.learnerSchoolYearAssignment.findUnique({
        where: { learnerId_schoolYearId: { learnerId, schoolYearId: activeSy.id } },
      });
      if (duplicateCheck) {
        const conflictErr = new Error(`This learner is already enrolled in S.Y. ${activeSy.name}.`);
        conflictErr.statusCode = 409;
        throw conflictErr;
      }

      const created = await tx.learnerSchoolYearAssignment.create({
        data: {
          learnerId,
          schoolYearId: activeSy.id,
          learningCenterId: center.id,
          teacherId: teacher.id,
          teacherAssignmentId: teacherSyAssign.id,
          level: levelEnum,
          enrollmentStatus: 'Active',
          continuationStatus: 'CONTINUING',
        },
      });

      // Update current active assignment on learner profile without modifying User.status
      // (so suspended/restricted accounts are never unintentionally reactivated)
      await tx.learner.update({
        where: { id: learnerId },
        data: {
          learningCenterId: center.id,
          assignedTeacherId: teacher.id,
          level: levelEnum,
          status: 'Active',
        },
      });

      return created;
    });

    res.status(201).json({
      message: `Learner ${learner.fullName} restored to S.Y. ${activeSy.name} successfully.`,
      assignment: {
        id: createdAssignment.id,
        learnerId: createdAssignment.learnerId,
        schoolYearId: createdAssignment.schoolYearId,
        learningCenterId: createdAssignment.learningCenterId,
        teacherId: createdAssignment.teacherId,
        level: formatLevelLabel(createdAssignment.level),
        enrollmentStatus: createdAssignment.enrollmentStatus,
      },
    });
  } catch (err) {
    if (err.statusCode === 409) {
      return res.status(409).json({ error: err.message });
    }
    next(err);
  }
});

export default router;
