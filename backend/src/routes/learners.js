import { Router } from 'express';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import prisma from '../config/prisma.js';
import { optionalAuth, authenticate, requireRole } from '../middleware/authMiddleware.js';
import { calculateModuleProgress } from '../utils/progressCalculator.js';
import { getLearnerPagesRead, getLearnerReadingState } from '../utils/readingPagesStore.js';
import { notifyNewLearnerRegistered, notifyLearnerAssigned } from '../services/notificationService.js';
import {
  readReassignmentHistory,
  recordLearnerReassignment,
} from '../utils/reassignmentHistoryStore.js';
import { readAf2Records } from '../utils/af2RecordStore.js';
import {
  resolveSchoolYear,
  validateSchoolYearParam,
  isArchivedSchoolYear,
  getActiveSchoolYear,
  getTeacherSchoolYearAssignment,
  isTeacherAssignmentActive,
  getLearnerSchoolYearAssignment,
  isLearnerAssignmentActive,
} from '../utils/schoolYearHelper.js';

const router = Router();

// Helper to format learner name as Last Name, First Name Middle Name
export function formatLearnerName(l) {
  if (!l) return '';
  const first = (l.firstName && l.firstName !== 'null' ? l.firstName : '').trim();
  const middle = (l.middleName && l.middleName !== 'null' && l.middleName !== 'undefined' ? l.middleName : '').trim();
  const last = (l.lastName && l.lastName !== 'null' ? l.lastName : '').trim();

  if (last && first) {
    return middle ? `${last}, ${first} ${middle}` : `${last}, ${first}`;
  }

  if (l.fullName) {
    const raw = l.fullName.trim();
    if (raw.includes(',')) {
      return raw;
    }
    const parts = raw.split(/\s+/);
    if (parts.length === 1) return parts[0];
    if (parts.length === 2) return `${parts[1]}, ${parts[0]}`;
    const lastPart = parts[parts.length - 1];
    const rest = parts.slice(0, parts.length - 1).join(' ');
    return `${lastPart}, ${rest}`;
  }
  return '';
}

function normalizeAlsLevelKey(val) {
  if (!val) return null;
  const s = String(val).trim().toLowerCase();
  if (!s) return null;
  if (s === 'both' || (s.includes('elem') && (s.includes('jun') || s.includes('high') || s.includes('sec')))) {
    return 'BOTH';
  }
  if (s.includes('elem')) return 'ELEMENTARY';
  if (s.includes('jun') || s.includes('sec') || s.includes('high')) return 'JUNIOR';
  return null;
}

/**
 * Validate that an assigned teacher is eligible for the learner's Learning Center,
 * ALS Level, and active School Year (Active status, non-archived).
 */
async function validateAssignedTeacherForLearner({ teacherId, learningCenterId, level, schoolYear }) {
  const parsedId = parseInt(teacherId, 10);
  if (isNaN(parsedId)) {
    return { status: 400, error: 'Invalid assigned teacher ID.' };
  }

  const teacher = await prisma.teacher.findUnique({
    where: { id: parsedId },
    include: {
      user: { select: { status: true } },
      learningCenter: { select: { id: true, name: true } },
    },
  });

  if (!teacher) {
    return { status: 404, error: 'Selected assigned teacher does not exist.' };
  }

  if (teacher.isArchived) {
    return { status: 400, error: 'Archived teachers cannot be assigned to a learner.' };
  }

  const teacherStatus = String(teacher.status || 'Active').trim().toLowerCase();
  if (teacherStatus !== 'active' || (teacher.user && teacher.user.status !== 'ACTIVE')) {
    return { status: 400, error: 'Only active teachers can be assigned to a learner.' };
  }

  const targetSy = schoolYear || (await getActiveSchoolYear());
  let syAssignment = null;
  if (targetSy) {
    syAssignment = await prisma.teacherSchoolYearAssignment.findUnique({
      where: {
        teacherId_schoolYearId: {
          teacherId: teacher.id,
          schoolYearId: targetSy.id,
        },
      },
    });
    if (!syAssignment) {
      return { status: 400, error: 'Selected teacher does not have an assignment in the current school year.' };
    }
    const syStatus = String(syAssignment.assignmentStatus || '').trim().toLowerCase();
    if (syStatus !== 'active' && syStatus !== 'continuing') {
      return { status: 400, error: 'Selected teacher is not active in the current school year.' };
    }
  }

  const effectiveCenterId = targetSy ? (syAssignment?.learningCenterId ?? null) : (teacher.learningCenterId ?? null);
  if (!effectiveCenterId || Number(effectiveCenterId) !== Number(learningCenterId)) {
    return {
      status: 400,
      error: 'Selected teacher does not belong to the chosen Learning Center for the active school year.',
    };
  }

  const effectiveTeacherLevel = normalizeAlsLevelKey(syAssignment?.alsLevel ?? teacher.specialization);
  const learnerLevelKey = normalizeAlsLevelKey(level);
  if (learnerLevelKey && effectiveTeacherLevel !== 'BOTH' && effectiveTeacherLevel !== learnerLevelKey) {
    return {
      status: 400,
      error: 'Selected teacher is not assigned to the chosen ALS Level for the active school year.',
    };
  }

  return { teacher, teacherId: teacher.id };
}

function safeIsoDate(val) {
  if (!val) return '';
  const d = val instanceof Date ? val : new Date(val);
  if (isNaN(d.getTime())) return '';
  return d.toISOString().split('T')[0];
}

// Helper to format learner record for frontend
function formatLearner(l) {
  const isElementary = l.level === 'ELEMENTARY' || l.level === 'A&E Elementary' || String(l.level || '').toUpperCase().includes('ELEM');
  const normalizedTargetLevel = isElementary ? 'ELEMENTARY' : 'JUNIOR';
  let displayLevel = isElementary ? 'A&E Elementary' : 'A&E Junior High';

  let progress = 0;
  if (Array.isArray(l.progressRecords) && l.progressRecords.length > 0) {
    const total = l.progressRecords.reduce((acc, p) => acc + (p.progressPercentage || p.progress || 0), 0);
    progress = Math.round(total / l.progressRecords.length);
  }

  const formattedName = formatLearnerName(l);

  return {
    id: l.id,
    userId: l.userId,
    username: l.user?.username || '',
    firstName: l.firstName && l.firstName !== 'null' && l.firstName !== 'undefined' ? l.firstName.trim() : '',
    middleName: l.middleName && l.middleName !== 'null' && l.middleName !== 'undefined' ? l.middleName.trim() : '',
    lastName: l.lastName && l.lastName !== 'null' && l.lastName !== 'undefined' ? l.lastName.trim() : '',
    name: formattedName,
    fullName: formattedName,
    lrn: l.lrn || '',
    dob: safeIsoDate(l.birthDate),
    sex: l.gender || '',
    gender: l.gender || '',
    contactNumber: l.contactNo || '',
    address: l.address || '',
    level: displayLevel,
    targetLevel: normalizedTargetLevel,
    rawLevel: l.level,
    learningCenterId: l.learningCenterId,
    learningCenter: l.learningCenter?.name || '—',
    learningCenterDetails: l.learningCenter || null,
    assignedTeacherId: l.assignedTeacherId,
    assignedTeacher: l.assignedTeacher?.fullName || '—',
    teacher: l.assignedTeacher?.fullName || '—',
    teacherDetails: l.assignedTeacher || null,
    progress,
    progressRecords: l.progressRecords || [],
    profilePhoto: l.user?.profilePhoto || null,
    status: l.status || 'Active',
    isArchived: Boolean(l.isArchived),
    archivedAt: l.archivedAt || null,
    archivedBy: l.archivedBy || null,
    dateRegistered: safeIsoDate(l.dateRegistered || l.createdAt),
    createdAt: l.createdAt,
    updatedAt: l.updatedAt,
  };
}

// ---------------------
// GET /api/learners/me
// Get current authenticated learner profile
// ---------------------
router.get('/me', authenticate, requireRole('LEARNER'), async (req, res, next) => {
  try {
    const learner = await prisma.learner.findUnique({
      where: { id: req.user.profileId },
      include: {
        user: {
          select: { username: true, email: true, status: true, profilePhoto: true },
        },
        learningCenter: true,
        assignedTeacher: true,
      },
    });

    if (!learner) {
      return res.status(404).json({ error: 'Learner profile not found' });
    }

    const activeSy = await getActiveSchoolYear();
    let effectiveLearner = learner;
    let hasActiveAssignment = Boolean(learner.learningCenterId && learner.assignedTeacherId);

    if (activeSy) {
      const lAssign = await getLearnerSchoolYearAssignment(learner.id, activeSy);
      hasActiveAssignment = isLearnerAssignmentActive(lAssign);
      if (hasActiveAssignment) {
        effectiveLearner = {
          ...learner,
          level: lAssign.level,
          learningCenterId: lAssign.learningCenterId,
          learningCenter: lAssign.learningCenter,
          assignedTeacherId: lAssign.teacherId,
          assignedTeacher: lAssign.teacher,
        };
      } else {
        effectiveLearner = {
          ...learner,
          level: null,
          learningCenterId: null,
          learningCenter: null,
          assignedTeacherId: null,
          assignedTeacher: null,
        };
      }
    }

    const formatted = formatLearner(effectiveLearner);
    formatted.hasActiveAssignment = hasActiveAssignment;
    if (!hasActiveAssignment) {
      formatted.level = null;
      formatted.program = null;
      formatted.learningCenter = '—';
      formatted.learning_center = '—';
      formatted.learningCenterId = null;
      formatted.learning_center_id = null;
      formatted.assignedTeacher = '—';
      formatted.assigned_teacher = '—';
      formatted.assignedTeacherId = null;
      formatted.assigned_teacher_id = null;
      formatted.teacher = '—';
    }
    res.json({
      success: true,
      data: formatted,
      ...formatted,
    });
  } catch (err) {
    next(err);
  }
});

// ---------------------
// GET /api/learners/me/progress
// Get current authenticated learner progress metrics and learning strands
// ---------------------
router.get('/me/progress', authenticate, requireRole(['LEARNER', 'ADMIN', 'TEACHER']), async (req, res, next) => {
  try {
    let learnerId = req.user.role === 'LEARNER' ? req.user.profileId : null;
    if (!learnerId && req.query.learnerId) {
      learnerId = parseInt(req.query.learnerId, 10);
    }
    if (!learnerId && req.user.learnerProfile?.id) {
      learnerId = req.user.learnerProfile.id;
    }

    if (!learnerId) {
      return res.status(400).json({ error: 'Learner profile ID not specified or found' });
    }

    const learner = await prisma.learner.findUnique({
      where: { id: learnerId },
      select: {
        id: true,
        level: true,
        learningCenterId: true,
      },
    });

    if (!learner) {
      return res.status(404).json({ error: 'Learner profile not found' });
    }

    // Retrieve actual registered Learning Areas from the database
    const dbAreas = await prisma.learningArea.findMany({
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    });

    const fallbackAreas = [
      { id: 1, code: 'LS1', name: 'Communication Skills (English)', status: 'Active' },
      { id: 2, code: 'LS1', name: 'Communication Skills (Filipino)', status: 'Active' },
      { id: 3, code: 'LS2', name: 'Scientific & Critical Thinking Skills', status: 'Active' },
      { id: 4, code: 'LS3', name: 'Mathematical & Problem Solving Skills', status: 'Active' },
      { id: 5, code: 'LS4', name: 'Life & Career Skills', status: 'Active' },
      { id: 6, code: 'LS5', name: 'Understanding Self & Society', status: 'Active' },
      { id: 7, code: 'LS6', name: 'Digital Citizenship', status: 'Active' },
    ];

    const sourceAreas = Array.isArray(dbAreas) && dbAreas.length > 0
      ? dbAreas.filter((a) => String(a.status || 'Active').trim().toLowerCase() !== 'inactive')
      : fallbackAreas;

    const OFFICIAL_STRANDS = sourceAreas.map((area) => {
      const code = String(area.code || '').trim();
      return {
        id: area.id,
        key: String(area.id),
        code,
        name: code ? `${code} · ${area.name}` : area.name,
        rawName: area.name,
        match: (mod) => {
          if (mod.learningAreaId && Number(mod.learningAreaId) === Number(area.id)) return true;
          const lowerName = String(area.name || '').trim().toLowerCase();
          const modAreaName = String(mod.learningArea?.name || '').trim().toLowerCase();
          return Boolean(lowerName && modAreaName && modAreaName === lowerName);
        },
      };
    });

    const activeSy = await getActiveSchoolYear();
    const lAssign = activeSy ? await getLearnerSchoolYearAssignment(learner.id, activeSy) : null;
    const hasActiveAssignment = activeSy
      ? isLearnerAssignmentActive(lAssign)
      : Boolean(learner.learningCenterId);

    if (!hasActiveAssignment) {
      return res.json({
        success: true,
        data: {
          overallProgress: 0,
          modulesCompleted: 0,
          totalModules: 0,
          assessmentsTaken: 0,
          totalAssessments: 0,
          strands: OFFICIAL_STRANDS.map((s) => ({
            code: s.code,
            name: s.name,
            progress: 0,
            modulesCompleted: 0,
            totalModules: 0,
          })),
        },
      });
    }

    const effectiveCenterId = activeSy ? lAssign.learningCenterId : learner.learningCenterId;
    const effectiveLevel = activeSy ? lAssign.level : learner.level;

    // Scoped assigned modules for this learner in the active school year
    const modules = await prisma.module.findMany({
      where: {
        status: 'PUBLISHED',
        ...(activeSy ? { schoolYearId: activeSy.id } : {}),
        learningCenterId: effectiveCenterId,
        targetLevel: effectiveLevel,
        code: { not: 'LS2-MOCK-001' },
        AND: [
          {
            OR: [
              { assignments: { none: {} } },
              {
                assignments: {
                  some: {
                    learnerId: learner.id,
                    ...(activeSy ? { schoolYearId: activeSy.id } : {}),
                    approvalStatus: 'APPROVED',
                  },
                },
              },
            ],
          },
        ],
      },
      include: {
        learningArea: true,
        assessments: {
          include: {
            questions: { select: { id: true } },
            attempts: {
              where: {
                learnerId: learner.id,
                status: 'SUBMITTED',
                ...(activeSy ? { schoolYearId: activeSy.id } : {}),
              },
            },
          },
        },
        learnerProgress: {
          where: {
            learnerId: learner.id,
            ...(activeSy ? { schoolYearId: activeSy.id } : {}),
          },
        },
        submissions: {
          where: {
            learnerId: learner.id,
            ...(activeSy ? { schoolYearId: activeSy.id } : {}),
          },
          select: { id: true, status: true, submittedAt: true },
        },
      },
      orderBy: { id: 'asc' },
    });

    let completedModulesCount = 0;
    let totalProgressSum = 0;
    let totalAssessments = 0;
    let assessmentsTaken = 0;

    const strandMap = {};
    for (const s of OFFICIAL_STRANDS) {
      strandMap[s.key] = {
        code: s.code,
        name: s.name,
        modulesCompleted: 0,
        totalModules: 0,
        progressSum: 0,
        progress: 0,
      };
    }

    for (const m of modules) {
      const prog = Array.isArray(m.learnerProgress) && m.learnerProgress.length > 0 ? m.learnerProgress[0] : null;
      const attempts = (m.assessments || []).flatMap((a) => a.attempts || []);
      const submissions = m.submissions || [];
      const readingState = getLearnerReadingState(learner.id, m.id, activeSy?.id || null);
      const storedPages = readingState.pagesRead;
      const highestStored = readingState.highestPageReached || (storedPages && storedPages.length > 0 ? Math.max(...storedPages.map(Number).filter((n) => n > 0)) : 0);
      const safeCompletedPages = highestStored > 0 ? highestStored : (prog?.completedPages || 0);
      const curPage = readingState.currentPage || (safeCompletedPages > 0 ? safeCompletedPages : 1);

      const calc = calculateModuleProgress({
        module: m,
        learnerProgress: prog
          ? { ...prog, completedPages: safeCompletedPages, currentPage: curPage }
          : (safeCompletedPages > 0 ? { completedPages: safeCompletedPages, currentPage: curPage } : null),
        attempts,
        submissions,
        currentPage: curPage,
      });

      if (calc.completed) {
        completedModulesCount++;
      }
      totalProgressSum += calc.progress;

      // Assessments count
      if (Array.isArray(m.assessments)) {
        for (const ass of m.assessments) {
          totalAssessments++;
          const hasAttempt = Array.isArray(ass.attempts) && ass.attempts.length > 0;
          const hasScoreInProg =
            (ass.type === 'PRE_TEST' && prog?.preTestScore != null) ||
            (ass.type === 'POST_TEST' && prog?.postTestScore != null);

          if (hasAttempt || hasScoreInProg) {
            assessmentsTaken++;
          }
        }
      }

      // Match strand by Learning Area database ID
      let matchedKey = null;
      for (const s of OFFICIAL_STRANDS) {
        if (s.match(m)) {
          matchedKey = s.key;
          break;
        }
      }

      if (matchedKey && strandMap[matchedKey]) {
        strandMap[matchedKey].totalModules++;
        strandMap[matchedKey].progressSum += calc.progress;
        if (calc.completed) {
          strandMap[matchedKey].modulesCompleted++;
        }
      }
    }

    const strands = OFFICIAL_STRANDS.map((s) => {
      const item = strandMap[s.key];
      const prog = item.totalModules > 0
        ? (item.modulesCompleted === item.totalModules
          ? 100
          : Math.round(item.progressSum / item.totalModules))
        : 0;
      return {
        code: item.code,
        name: item.name,
        modulesCompleted: item.modulesCompleted,
        totalModules: item.totalModules,
        progress: prog,
      };
    });

    const totalModules = modules.length;
    const overallProgress = totalModules > 0
      ? (completedModulesCount === totalModules
        ? 100
        : Math.round(totalProgressSum / totalModules))
      : 0;

    res.json({
      success: true,
      data: {
        overallProgress,
        modulesCompleted: completedModulesCount,
        totalModules,
        assessmentsTaken,
        totalAssessments,
        strands,
      },
    });
  } catch (err) {
    next(err);
  }
});

// ---------------------
// GET /api/learners
// List learners with strict backend role-scoping
// ---------------------
router.get('/', optionalAuth, async (req, res, next) => {
  try {
    const { teacherId, learningCenterId, level, schoolYearId, includeInactive } = req.query;
    const { schoolYear: resolvedSy, error: syError, status: syStatus } = await validateSchoolYearParam(schoolYearId);
    if (syError) {
      return res.status(syStatus).json({ error: syError });
    }
    const isArchivedSy = isArchivedSchoolYear(resolvedSy);

    // Always query via LearnerSchoolYearAssignment when resolvedSy exists for explicit SY, archived SY, or teacher/learner portal queries
    const shouldUseSyAssignments =
      Boolean(resolvedSy) &&
      (Boolean(schoolYearId) ||
        isArchivedSy ||
        (req.user && req.user.role === 'TEACHER') ||
        req.query.portal === 'teacher' ||
        Boolean(teacherId));

    if (shouldUseSyAssignments) {
      const assignWhere = { schoolYearId: resolvedSy.id };
      if (!isArchivedSy && !includeInactive) {
        assignWhere.enrollmentStatus = 'Active';
      }
      let teacherSpec = null;

      if (req.user && req.user.role === 'TEACHER') {
        const currentTeacherId = req.user.profileId;
        const currentUserId = req.user.userId || req.user.id;
        if (teacherId) {
          const requestedTid = parseInt(teacherId, 10);
          if (!isNaN(requestedTid) && requestedTid !== currentTeacherId && requestedTid !== currentUserId) {
            return res.status(403).json({
              error: 'Access denied. You cannot view learners assigned to another teacher.',
            });
          }
        }
        const tAssign = await getTeacherSchoolYearAssignment(currentTeacherId, resolvedSy);
        if (!tAssign || (!isArchivedSy && !isTeacherAssignmentActive(tAssign))) {
          return res.json([]);
        }
        teacherSpec = tAssign.alsLevel || null;
        assignWhere.teacherId = currentTeacherId;
      } else if (req.user && req.user.role === 'LEARNER') {
        assignWhere.learnerId = req.user.profileId;
      } else if (teacherId) {
        const tid = parseInt(teacherId, 10);
        if (isNaN(tid)) return res.status(400).json({ error: 'Invalid teacher ID' });
        const resolvedTeacher = await prisma.teacher.findFirst({
          where: { OR: [{ id: tid }, { userId: tid }] },
          select: { id: true, specialization: true },
        });
        if (!resolvedTeacher) return res.json([]);
        const tAssign = await getTeacherSchoolYearAssignment(resolvedTeacher.id, resolvedSy);
        if (!tAssign || (!isArchivedSy && !isTeacherAssignmentActive(tAssign))) {
          return res.json([]);
        }
        teacherSpec = tAssign.alsLevel || null;
        assignWhere.teacherId = resolvedTeacher.id;
      } else if (req.query.portal === 'teacher') {
        return res.json([]);
      }

      const centerFilter = learningCenterId || req.query.learningCenter || req.query.learningCenterName;
      if (centerFilter && centerFilter !== 'All' && centerFilter !== 'All Learning Centers') {
        const trimmedCenter = String(centerFilter).trim();
        if (/^\d+$/.test(trimmedCenter)) {
          assignWhere.learningCenterId = parseInt(trimmedCenter, 10);
        } else {
          assignWhere.learningCenter = { name: trimmedCenter };
        }
      }

      if (level && level !== 'All' && level !== 'All ALS Levels' && level !== 'All Program Levels') {
        const lvlUpper = String(level).toUpperCase();
        if (lvlUpper === 'ELEMENTARY' || lvlUpper === 'A&E ELEMENTARY' || lvlUpper.includes('ELEM')) {
          assignWhere.level = 'ELEMENTARY';
        } else if (lvlUpper === 'JUNIOR' || lvlUpper === 'A&E JUNIOR' || lvlUpper === 'A&E JUNIOR HIGH' || lvlUpper.includes('JUN') || lvlUpper.includes('SEC')) {
          assignWhere.level = 'JUNIOR';
        }
      }

      // Teacher's assigned learners are determined authoritatively by assignWhere.teacherId
      // (do not filter out learners assigned to this teacher based on teacher.specialization)

      const syAssignments = await prisma.learnerSchoolYearAssignment.findMany({
        where: assignWhere,
        include: {
          learner: {
            include: {
              user: { select: { username: true, email: true, status: true, profilePhoto: true } },
              progressRecords: {
                where: {
                  OR: [{ schoolYearId: resolvedSy.id }, { completedSchoolYearId: resolvedSy.id }],
                },
              },
            },
          },
          learningCenter: { select: { id: true, name: true, code: true } },
          teacher: { select: { id: true, fullName: true } },
        },
        orderBy: { learner: { fullName: 'asc' } },
      });

      const mapContinuationLabel = (contStatus) => {
        const code = String(contStatus || '').trim().toUpperCase();
        if (code === 'PROGRAM_COMPLETER') return 'Program Completed';
        if (code === 'INACTIVE_DROPPED' || code === 'TRANSFERRED') return 'Not Continuing';
        return 'Continuing';
      };

      const formatted = syAssignments
        .filter((sa) => isArchivedSy || !sa.learner?.isArchived)
        .map((sa) => {
          const historicalStatusLabel = mapContinuationLabel(sa.continuationStatus);
          return {
            ...formatLearner({
              ...sa.learner,
              status: isArchivedSy ? historicalStatusLabel : (sa.enrollmentStatus || sa.learner.status),
              level: sa.level,
              learningCenterId: sa.learningCenterId,
              learningCenter: sa.learningCenter,
              assignedTeacherId: sa.teacherId,
              assignedTeacher: sa.teacher,
              continuationStatus: sa.continuationStatus,
              schoolYearId: sa.schoolYearId,
            }),
            enrollmentStatus: sa.enrollmentStatus || sa.learner.status,
            historicalStatus: historicalStatusLabel,
          };
        });
      return res.json(formatted);
    }

    const where = { isArchived: false };
    if (!includeInactive && resolvedSy) {
      where.status = { notIn: ['Completed', 'Inactive', 'INACTIVE', 'COMPLETED'] };
    }
    let teacherSpecialization = null;

    // 1. Role Scoping:
    // If authenticated as TEACHER, enforce that teacher ONLY sees their assigned learners!
    if (req.user && req.user.role === 'TEACHER') {
      const currentTeacherId = req.user.profileId;
      const currentUserId = req.user.userId || req.user.id;
      if (teacherId) {
        const requestedTid = parseInt(teacherId, 10);
        if (!isNaN(requestedTid) && requestedTid !== currentTeacherId && requestedTid !== currentUserId) {
          return res.status(403).json({
            error: 'Access denied. You cannot view learners assigned to another teacher.',
          });
        }
      }
      const teacherProfile = req.user.teacherProfile;
      teacherSpecialization = teacherProfile?.specialization || 'Both';
      const teacherCenterId = teacherProfile?.learningCenterId;

      where.OR = [
        { assignedTeacherId: currentTeacherId },
      ];

      if (teacherCenterId) {
        where.OR.push({
          learningCenterId: teacherCenterId,
          assignedTeacherId: null,
        });
      }
    } else if (req.user && req.user.role === 'LEARNER') {
      where.id = req.user.profileId;
    } else if (teacherId) {
      const tid = parseInt(teacherId, 10);
      if (isNaN(tid)) {
        return res.status(400).json({ error: 'Invalid teacher ID' });
      }
      const resolvedTeacher = await prisma.teacher.findFirst({
        where: {
          OR: [{ id: tid }, { userId: tid }],
        },
        select: { id: true, specialization: true, learningCenterId: true },
      });
      if (!resolvedTeacher) {
        return res.json([]);
      }
      teacherSpecialization = resolvedTeacher.specialization || 'Both';
      where.OR = [{ assignedTeacherId: resolvedTeacher.id }];
      if (resolvedTeacher.learningCenterId) {
        where.OR.push({
          learningCenterId: resolvedTeacher.learningCenterId,
          assignedTeacherId: null,
        });
      }
    } else if (req.query.portal === 'teacher') {
      return res.json([]);
    }

    const centerFilter = learningCenterId || req.query.learningCenter || req.query.learningCenterName;
    if (centerFilter && centerFilter !== 'All' && centerFilter !== 'All Learning Centers') {
      const trimmedCenter = String(centerFilter).trim();
      if (/^\d+$/.test(trimmedCenter)) {
        where.learningCenterId = parseInt(trimmedCenter, 10);
      } else {
        where.learningCenter = { name: trimmedCenter };
      }
    }

    if (level && level !== 'All' && level !== 'All ALS Levels' && level !== 'All Program Levels') {
      const lvlUpper = String(level).toUpperCase();
      if (lvlUpper === 'ELEMENTARY' || lvlUpper === 'A&E ELEMENTARY' || lvlUpper.includes('ELEM')) {
        where.level = 'ELEMENTARY';
      } else if (lvlUpper === 'JUNIOR' || lvlUpper === 'A&E JUNIOR' || lvlUpper === 'A&E JUNIOR HIGH' || lvlUpper.includes('JUN') || lvlUpper.includes('SEC')) {
        where.level = 'JUNIOR';
      }
    }

    // Teacher's assigned learners are determined authoritatively by assignedTeacherId
    // (do not exclude learners assigned to this teacher based on teacher.specialization)

    const learners = await prisma.learner.findMany({
      where,
      include: {
        user: {
          select: {
            username: true,
            email: true,
            status: true,
            profilePhoto: true,
          },
        },
        learningCenter: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
        assignedTeacher: {
          select: {
            id: true,
            fullName: true,
          },
        },
        progressRecords: true,
      },
      orderBy: { fullName: 'asc' },
    });

    res.json(learners.map(formatLearner));
  } catch (err) {
    console.error('Error fetching learners in GET /api/learners:', err);
    res.status(500).json({ error: 'Failed to retrieve learners. Please try again.' });
  }
});

// ---------------------
// GET /api/learners/check-lrn
// Check whether an LRN belongs to an existing learner eligible for ALS level progression
// ---------------------
router.get('/check-lrn', authenticate, async (req, res, next) => {
  try {
    const trimmedLrn = req.query.lrn ? String(req.query.lrn).trim() : '';
    if (!trimmedLrn) {
      return res.json({ found: false });
    }

    const existing = await prisma.learner.findUnique({
      where: { lrn: trimmedLrn },
      include: {
        yearAssignments: {
          orderBy: { createdAt: 'desc' },
          include: {
            schoolYear: { select: { id: true, name: true, status: true } },
            learningCenter: { select: { id: true, name: true } },
          },
        },
      },
    });

    if (!existing) {
      return res.json({ found: false });
    }

    const activeSy = await getActiveSchoolYear();
    const alreadyActiveInCurrentSy = activeSy
      ? existing.yearAssignments.some(
          (sa) =>
            sa.schoolYearId === activeSy.id &&
            String(sa.enrollmentStatus || '').trim().toLowerCase() === 'active'
        )
      : false;

    const hasCompletedElemAssignment = existing.yearAssignments.some(
      (sa) =>
        String(sa.level || '').toUpperCase() === 'ELEMENTARY' &&
        (String(sa.continuationStatus || '').toUpperCase() === 'PROGRAM_COMPLETER' ||
          String(sa.enrollmentStatus || '').trim().toLowerCase() === 'completed')
    );
    const isElemProfileCompleted =
      String(existing.level || '').toUpperCase() === 'ELEMENTARY' &&
      String(existing.status || '').trim().toLowerCase() === 'completed';

    const eligibleForProgression =
      (hasCompletedElemAssignment || isElemProfileCompleted) && !alreadyActiveInCurrentSy;

    return res.json({
      found: true,
      eligibleForProgression,
      recommendedLevel: 'JUNIOR',
      alreadyActiveInCurrentSy,
      learner: {
        id: existing.id,
        lrn: existing.lrn,
        firstName: existing.firstName,
        middleName: existing.middleName,
        lastName: existing.lastName,
        fullName: existing.fullName,
        birthDate: existing.birthDate,
        gender: existing.gender,
        address: existing.address,
        contactNo: existing.contactNo,
        level: existing.level,
        status: existing.status,
        isArchived: existing.isArchived,
      },
    });
  } catch (err) {
    next(err);
  }
});

// ---------------------
// GET /api/learners/archived
// Retrieve all archived learners (Admin only)
// ---------------------
router.get('/archived', authenticate, requireRole('ADMIN'), async (_req, res, next) => {
  try {
    const archivedLearners = await prisma.learner.findMany({
      where: { isArchived: true },
      include: {
        user: { select: { username: true, email: true, status: true, profilePhoto: true } },
        learningCenter: { select: { id: true, name: true, code: true } },
        assignedTeacher: { select: { id: true, fullName: true } },
      },
      orderBy: [{ archivedAt: 'desc' }, { fullName: 'asc' }],
    });

    res.json(archivedLearners.map(formatLearner));
  } catch (err) {
    next(err);
  }
});

// ---------------------
// POST /api/learners/:id/archive
// Archive a learner account (Admin only, Active SY only, preserves all historical records)
// ---------------------
router.post('/:id/archive', authenticate, requireRole('ADMIN'), async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: 'Invalid learner ID' });

    const reqSyId = req.body?.schoolYearId || req.query?.schoolYearId;
    if (reqSyId) {
      const { schoolYear: reqSy, error: syErr, status: sySt } = await validateSchoolYearParam(reqSyId);
      if (syErr) return res.status(sySt).json({ error: syErr });
      if (reqSy && reqSy.status !== 'ACTIVE') {
        return res.status(403).json({
          error: 'Archived school years are view-only. Accounts can only be archived under the active school year.',
        });
      }
    }

    const learner = await prisma.learner.findUnique({
      where: { id },
      include: {
        user: { select: { id: true, username: true, email: true, status: true, profilePhoto: true } },
        learningCenter: { select: { id: true, name: true, code: true } },
        assignedTeacher: { select: { id: true, fullName: true } },
      },
    });
    if (!learner) return res.status(404).json({ error: 'Learner not found.' });
    if (learner.isArchived) return res.status(400).json({ error: 'Learner is already archived.' });

    const now = new Date();
    const updated = await prisma.$transaction(async (tx) => {
      const archivedLearner = await tx.learner.update({
        where: { id },
        data: {
          isArchived: true,
          archivedAt: now,
          archivedBy: req.user.id,
        },
        include: {
          user: { select: { username: true, email: true, status: true, profilePhoto: true } },
          learningCenter: { select: { id: true, name: true, code: true } },
          assignedTeacher: { select: { id: true, fullName: true } },
        },
      });

      // Invalidate any active learner JWT sessions immediately
      await tx.systemSetting.upsert({
        where: { key: `session_invalidated_at_${learner.userId}` },
        create: {
          key: `session_invalidated_at_${learner.userId}`,
          value: String(Date.now()),
          description: 'Session invalidated when learner account was archived',
        },
        update: {
          value: String(Date.now()),
        },
      });

      return archivedLearner;
    });

    res.json({
      message: 'Learner archived successfully.',
      learner: formatLearner(updated),
    });
  } catch (err) {
    next(err);
  }
});

// ---------------------
// POST /api/learners/:id/restore
// Restore an archived learner account (Admin only, validates active SY & assignment)
// ---------------------
router.post('/:id/restore', authenticate, requireRole('ADMIN'), async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: 'Invalid learner ID' });

    const learner = await prisma.learner.findUnique({
      where: { id },
      include: {
        user: { select: { id: true, username: true, email: true, status: true, profilePhoto: true } },
        learningCenter: { select: { id: true, name: true, code: true } },
        assignedTeacher: { select: { id: true, fullName: true, isArchived: true, learningCenterId: true } },
      },
    });
    if (!learner) return res.status(404).json({ error: 'Learner not found.' });
    if (!learner.isArchived) return res.status(400).json({ error: 'Learner is not archived.' });

    const activeSy = await getActiveSchoolYear();
    if (!activeSy) {
      return res.status(400).json({ error: 'No active school year found. Please activate a school year first.' });
    }

    // Validate Learning Center
    const rawCenterId =
      req.body?.learningCenterId !== undefined && req.body.learningCenterId !== ''
        ? parseInt(req.body.learningCenterId, 10)
        : learner.learningCenterId;

    const validCenter = rawCenterId && !isNaN(rawCenterId)
      ? await prisma.learningCenter.findUnique({ where: { id: rawCenterId } })
      : null;

    if (!validCenter || String(validCenter.status || 'active').toLowerCase() === 'inactive') {
      return res.status(400).json({
        error: 'The previous learning center is no longer valid. Please select a valid learning center to restore this learner.',
        requiresAssignment: true,
      });
    }

    // Validate ALS Level
    let targetLevel = learner.level || 'JUNIOR';
    if (req.body?.level) {
      const upper = String(req.body.level).toUpperCase().trim();
      if (upper === 'ELEMENTARY' || upper.includes('ELEM')) {
        targetLevel = 'ELEMENTARY';
      } else if (upper === 'JUNIOR' || upper.includes('JUN') || upper.includes('JHS')) {
        targetLevel = 'JUNIOR';
      }
    }

    // Validate Assigned Teacher using shared eligibility rules
    const rawTeacherId =
      req.body?.assignedTeacherId !== undefined && req.body.assignedTeacherId !== ''
        ? parseInt(req.body.assignedTeacherId, 10)
        : learner.assignedTeacherId;

    if (!rawTeacherId || isNaN(rawTeacherId)) {
      return res.status(400).json({
        error: 'The previous assigned teacher is no longer available or is archived. Please select a valid teacher before restoring this learner.',
        requiresAssignment: true,
      });
    }

    const teacherCheck = await validateAssignedTeacherForLearner({
      teacherId: rawTeacherId,
      learningCenterId: validCenter.id,
      level: targetLevel,
      schoolYear: activeSy,
    });
    if (teacherCheck.error) {
      return res.status(teacherCheck.status || 400).json({
        error: teacherCheck.error,
        requiresAssignment: true,
      });
    }
    const validTeacher = teacherCheck.teacher;

    const updated = await prisma.$transaction(async (tx) => {
      const restoredLearner = await tx.learner.update({
        where: { id },
        data: {
          status: 'Active',
          isArchived: false,
          archivedAt: null,
          archivedBy: null,
          learningCenterId: validCenter.id,
          level: targetLevel,
          assignedTeacherId: validTeacher.id,
        },
        include: {
          user: { select: { username: true, email: true, status: true, profilePhoto: true } },
          learningCenter: { select: { id: true, name: true, code: true } },
          assignedTeacher: { select: { id: true, fullName: true } },
        },
      });

      if (learner.userId) {
        await tx.user.update({
          where: { id: learner.userId },
          data: { status: 'ACTIVE' },
        });
      }

      // Upsert current active SY enrollment (preventing duplicate enrollment records, never altering past SYs)
      await tx.learnerSchoolYearAssignment.upsert({
        where: {
          learnerId_schoolYearId: {
            learnerId: id,
            schoolYearId: activeSy.id,
          },
        },
        create: {
          learnerId: id,
          schoolYearId: activeSy.id,
          learningCenterId: validCenter.id,
          teacherId: validTeacher.id,
          level: targetLevel,
          enrollmentStatus: 'Active',
          continuationStatus: 'CONTINUING',
        },
        update: {
          learningCenterId: validCenter.id,
          teacherId: validTeacher.id,
          level: targetLevel,
          enrollmentStatus: 'Active',
          continuationStatus: 'CONTINUING',
        },
      });

      // Clear archive session invalidation so learner can log in again
      await tx.systemSetting.deleteMany({
        where: { key: `session_invalidated_at_${learner.userId}` },
      });

      return restoredLearner;
    });

    res.json({
      message: 'Learner restored successfully.',
      learner: formatLearner(updated),
    });
  } catch (err) {
    next(err);
  }
});

// ---------------------
// GET /api/learners/:id
// Get a single learner
// ---------------------
router.get('/:id', optionalAuth, async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      return res.status(400).json({ error: 'Invalid learner ID' });
    }

    let resolvedSy = null;
    if (req.query.schoolYearId !== undefined && req.query.schoolYearId !== null && String(req.query.schoolYearId).trim() !== '') {
      const { schoolYear, error: syError, status: syStatus } = await validateSchoolYearParam(req.query.schoolYearId);
      if (syError) {
        return res.status(syStatus).json({ error: syError });
      }
      resolvedSy = schoolYear;
    }

    const learner = await prisma.learner.findUnique({
      where: { id },
      include: {
        user: {
          select: {
            username: true,
            email: true,
            status: true,
            profilePhoto: true,
          },
        },
        learningCenter: true,
        assignedTeacher: true,
      },
    });

    if (!learner) {
      return res.status(404).json({ error: 'Learner not found' });
    }

    const syAssign = resolvedSy
      ? await prisma.learnerSchoolYearAssignment.findUnique({
          where: {
            learnerId_schoolYearId: { learnerId: id, schoolYearId: resolvedSy.id },
          },
          include: {
            learningCenter: true,
            teacher: true,
          },
        })
      : null;

    // Role security check: Teacher can inspect learners assigned to them for the requested school year
    if (req.user && req.user.role === 'TEACHER') {
      const currentTeacherId = req.user.profileId;
      let isAuthorized = false;
      if (resolvedSy) {
        // Strict per-school-year authorization
        isAuthorized = Boolean(syAssign && syAssign.teacherId === currentTeacherId);
      } else {
        isAuthorized = learner.assignedTeacherId === currentTeacherId;
      }
      if (!isAuthorized) {
        return res.status(403).json({
          error: 'Access denied. You are not authorized to view this learner for the selected school year.',
        });
      }
    }

    // Learner can only inspect their own record
    if (req.user && req.user.role === 'LEARNER' && learner.id !== req.user.profileId) {
      return res.status(403).json({
        error: 'Access denied. You cannot view other learners.',
      });
    }

    if (resolvedSy) {
      if (syAssign) {
        return res.json({
          ...formatLearner({
            ...learner,
            status: syAssign.enrollmentStatus || learner.status,
            level: syAssign.level,
            learningCenterId: syAssign.learningCenterId,
            learningCenter: syAssign.learningCenter,
            assignedTeacherId: syAssign.teacherId,
            assignedTeacher: syAssign.teacher,
            continuationStatus: syAssign.continuationStatus,
            schoolYearId: syAssign.schoolYearId,
          }),
          schoolYearId: resolvedSy.id,
          schoolYearName: resolvedSy.name,
          schoolYearStatus: resolvedSy.status,
        });
      }
      // For ARCHIVED school years with no historical assignment, NEVER silently substitute current assignment
      if (isArchivedSchoolYear(resolvedSy)) {
        return res.json({
          ...formatLearner({
            ...learner,
            level: null,
            learningCenterId: null,
            learningCenter: null,
            assignedTeacherId: null,
            assignedTeacher: null,
          }),
          level: 'Unavailable',
          learningCenter: 'Unavailable',
          assignedTeacher: 'Unavailable',
          teacher: 'Unavailable',
          schoolYearId: resolvedSy.id,
          schoolYearName: resolvedSy.name,
          schoolYearStatus: resolvedSy.status,
          historicalAssignmentUnavailable: true,
        });
      }
    }

    res.json(formatLearner(learner));
  } catch (err) {
    next(err);
  }
});

// ---------------------
// POST /api/learners
// Register a new learner
// ---------------------
router.post('/', optionalAuth, async (req, res, next) => {
  try {
    const requestedSyId = req.body.schoolYearId ?? req.query.schoolYearId;
    let activeTargetSy = null;
    if (requestedSyId !== undefined && requestedSyId !== null && String(requestedSyId).trim() !== '') {
      const { schoolYear: reqSy, error: syErr, status: sySt } = await validateSchoolYearParam(requestedSyId);
      if (syErr) return res.status(sySt).json({ error: syErr });
      if (reqSy && reqSy.status !== 'ACTIVE') {
        return res.status(403).json({
          error: 'Archived school years are view-only. Learners cannot be added under an archived school year.',
        });
      }
      activeTargetSy = reqSy;
    }

    if (req.user && req.user.role === 'TEACHER') {
      const syForAssign = activeTargetSy || (await getActiveSchoolYear());
      if (syForAssign) {
        const tAssign = await getTeacherSchoolYearAssignment(req.user.profileId, syForAssign);
        if (!isTeacherAssignmentActive(tAssign)) {
          return res.status(403).json({
            error: 'You do not have an active Learning Center or ALS Level assignment for the current school year.',
          });
        }
      }
    }

    let {
      lrn,
      fullName,
      firstName,
      middleName,
      lastName,
      dob,
      sex,
      contactNumber,
      phone,
      address,
      learningCenterId,
      assignedTeacherId,
      level,
      programLevel,
      status,
      dateRegistered,
      username: customUsername,
      password: customPassword,
    } = req.body;

    if (!firstName && fullName) {
      const parts = fullName.trim().split(' ');
      firstName = parts[0];
      lastName = parts.slice(1).join(' ') || parts[0];
    }

    if (!contactNumber && phone) {
      contactNumber = phone;
    }

    if (!level && programLevel) {
      level = programLevel;
    }

    if (!dob) {
      dob = '2005-01-01';
    }

    if (!sex) {
      sex = 'Male';
    }

    // 1. Validate required fields
    if (!firstName?.trim()) {
      return res.status(400).json({ error: 'First name is required' });
    }
    if (!lastName?.trim()) {
      return res.status(400).json({ error: 'Last name is required' });
    }
    if (!learningCenterId) {
      return res.status(400).json({ error: 'Learning center is required' });
    }
    if (!level) {
      return res.status(400).json({ error: 'ALS level is required' });
    }

    // 2. Validate and map Learning Center
    const parsedCenterId = parseInt(learningCenterId, 10);
    if (isNaN(parsedCenterId)) {
      return res.status(400).json({ error: 'Invalid learning center ID' });
    }

    const centerExists = await prisma.learningCenter.findUnique({
      where: { id: parsedCenterId },
    });
    if (!centerExists) {
      return res.status(404).json({ error: 'Selected learning center does not exist' });
    }

    // 3. Map ALS Level to enum (AlsLevel: ELEMENTARY | JUNIOR)
    let alsLevel = 'JUNIOR';
    const normLevel = (level || '').toLowerCase();
    if (normLevel.includes('elem')) {
      alsLevel = 'ELEMENTARY';
    } else if (normLevel.includes('jun') || normLevel.includes('sec') || normLevel.includes('high')) {
      alsLevel = 'JUNIOR';
    } else {
      alsLevel = 'JUNIOR';
    }

    // 4. Validate Assigned Teacher (if provided) against Learning Center, ALS Level, Active status, and active School Year
    let parsedTeacherId = null;
    if (assignedTeacherId !== undefined && assignedTeacherId !== null && String(assignedTeacherId).trim() !== '') {
      const teacherCheck = await validateAssignedTeacherForLearner({
        teacherId: assignedTeacherId,
        learningCenterId: parsedCenterId,
        level: alsLevel,
        schoolYear: activeTargetSy,
      });
      if (teacherCheck.error) {
        return res.status(teacherCheck.status).json({ error: teacherCheck.error });
      }
      parsedTeacherId = teacherCheck.teacherId;
    }

    const cleanFirst = firstName.trim();
    const cleanMiddle = middleName && middleName.trim() ? middleName.trim() : null;
    const cleanLast = lastName.trim();

    // Standardized Official Format: Last Name, First Name Middle Name (e.g. Santos, Gabriel Cruz)
    fullName = cleanMiddle ? `${cleanLast}, ${cleanFirst} ${cleanMiddle}` : `${cleanLast}, ${cleanFirst}`;
    const learnerStatus = status || 'Active';
    const trimmedLrn = lrn && lrn.trim() ? lrn.trim() : null;

    // Check if LRN already exists if provided (LRN identifies an individual learner)
    if (trimmedLrn) {
      const existingLrn = await prisma.learner.findUnique({
        where: { lrn: trimmedLrn },
        include: {
          user: true,
          yearAssignments: {
            orderBy: { createdAt: 'desc' },
          },
        },
      });
      if (existingLrn) {
        const activeSyForCheck = await getActiveSchoolYear();
        const alreadyActiveInCurrentSy = activeSyForCheck
          ? existingLrn.yearAssignments.some(
              (sa) =>
                sa.schoolYearId === activeSyForCheck.id &&
                String(sa.enrollmentStatus || '').trim().toLowerCase() === 'active'
            )
          : false;
        const hasCompletedElemAssignment = existingLrn.yearAssignments.some(
          (sa) =>
            String(sa.level || '').toUpperCase() === 'ELEMENTARY' &&
            (String(sa.continuationStatus || '').toUpperCase() === 'PROGRAM_COMPLETER' ||
              String(sa.enrollmentStatus || '').trim().toLowerCase() === 'completed')
        );
        const isElemProfileCompleted =
          String(existingLrn.level || '').toUpperCase() === 'ELEMENTARY' &&
          String(existingLrn.status || '').trim().toLowerCase() === 'completed';
        const eligibleForProgression =
          (hasCompletedElemAssignment || isElemProfileCompleted) && !alreadyActiveInCurrentSy;

        if (!eligibleForProgression) {
          return res.status(409).json({
            error: `LRN "${trimmedLrn}" is already registered to another learner.`,
          });
        }

        if (alsLevel !== 'JUNIOR') {
          return res.status(409).json({
            error:
              'This learner has already completed A&E Elementary. Select A&E Junior High to re-enroll them using their existing account.',
            eligibleForProgression: true,
            recommendedLevel: 'JUNIOR',
            learnerId: existingLrn.id,
          });
        }

        // Re-enroll Elementary Program Completer into A&E Junior High on the existing account
        // while preserving all historical Elementary records and school-year assignments.
        const progressedLearner = await prisma.$transaction(async (tx) => {
          const nextUserStatus = (learnerStatus || '').toLowerCase() === 'active' ? 'ACTIVE' : 'INACTIVE';
          if (existingLrn.userId) {
            await tx.user.update({
              where: { id: existingLrn.userId },
              data: { status: nextUserStatus },
            });
            if (nextUserStatus === 'ACTIVE') {
              await tx.systemSetting.deleteMany({
                where: { key: `session_invalidated_at_${existingLrn.userId}` },
              });
            }
          }

          const updatedLearner = await tx.learner.update({
            where: { id: existingLrn.id },
            data: {
              isArchived: false,
              archivedAt: null,
              archivedBy: null,
              status: learnerStatus,
              level: 'JUNIOR',
              learningCenterId: parsedCenterId,
              assignedTeacherId: parsedTeacherId,
              firstName: cleanFirst,
              middleName: cleanMiddle,
              lastName: cleanLast,
              fullName,
              birthDate: new Date(dob),
              gender: sex,
              address: address?.trim() || existingLrn.address || null,
              contactNo: contactNumber?.trim() || existingLrn.contactNo || null,
            },
            include: {
              user: { select: { username: true, status: true, profilePhoto: true } },
              learningCenter: { select: { id: true, name: true, code: true } },
              assignedTeacher: { select: { id: true, fullName: true } },
            },
          });

          const activeSy = await tx.schoolYear.findFirst({
            where: { status: 'ACTIVE' },
            orderBy: { startDate: 'desc' },
          });
          if (activeSy) {
            let tAssignId = null;
            if (parsedTeacherId) {
              const tAssign = await tx.teacherSchoolYearAssignment.findUnique({
                where: {
                  teacherId_schoolYearId: {
                    teacherId: parsedTeacherId,
                    schoolYearId: activeSy.id,
                  },
                },
                select: { id: true },
              });
              tAssignId = tAssign?.id || null;
            }
            const initialEnrollStatus =
              String(learnerStatus || 'Active').trim().toLowerCase() === 'inactive' ? 'Inactive' : 'Active';
            await tx.learnerSchoolYearAssignment.upsert({
              where: {
                learnerId_schoolYearId: {
                  learnerId: existingLrn.id,
                  schoolYearId: activeSy.id,
                },
              },
              update: {
                learningCenterId: parsedCenterId,
                teacherId: parsedTeacherId,
                teacherAssignmentId: tAssignId,
                level: 'JUNIOR',
                enrollmentStatus: initialEnrollStatus,
                continuationStatus: initialEnrollStatus === 'Inactive' ? 'INACTIVE_DROPPED' : 'CONTINUING',
              },
              create: {
                learnerId: existingLrn.id,
                schoolYearId: activeSy.id,
                learningCenterId: parsedCenterId,
                teacherId: parsedTeacherId,
                teacherAssignmentId: tAssignId,
                level: 'JUNIOR',
                enrollmentStatus: initialEnrollStatus,
                continuationStatus: initialEnrollStatus === 'Inactive' ? 'INACTIVE_DROPPED' : 'CONTINUING',
              },
            });
          }

          return updatedLearner;
        });

        if (parsedTeacherId) {
          notifyLearnerAssigned({
            learnerId: progressedLearner.id,
            teacherId: parsedTeacherId,
            assignedByName: req.user?.adminProfile?.fullName || 'District Coordinator',
          }).catch((e) => console.error('[Learners] notifyLearnerAssigned error:', e));
        }

        return res.status(200).json({
          ...formatLearner(progressedLearner),
          reEnrolled: true,
        });
      }
    }

    // 5. Account credentials - ensure unique username in User table
    // (Names are not unique; multiple learners can share identical names)
    let baseUsername = customUsername && customUsername.trim() ? customUsername.trim() : fullName;
    let finalUsername = baseUsername;
    let counter = 1;
    while (await prisma.user.findFirst({ where: { username: finalUsername } })) {
      counter++;
      if (trimmedLrn) {
        finalUsername = `${baseUsername} (${trimmedLrn})`;
        if (await prisma.user.findFirst({ where: { username: finalUsername } })) {
          finalUsername = `${baseUsername} (${counter})`;
        }
      } else {
        finalUsername = `${baseUsername} (${counter})`;
      }
      finalUsername = finalUsername.slice(0, 100);
    }

    // Use customPassword if provided; otherwise generate a secure random password (learners log in passwordlessly via full name)
    const rawPassword = customPassword && customPassword.trim() ? customPassword.trim() : crypto.randomUUID();
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(rawPassword, salt);

    // 6. Atomic transaction: create User + Learner
    const result = await prisma.$transaction(async (tx) => {
      const newUser = await tx.user.create({
        data: {
          username: finalUsername,
          passwordHash,
          role: 'LEARNER',
          status: (learnerStatus || '').toLowerCase() === 'active' ? 'ACTIVE' : 'INACTIVE',
        },
      });

      const newLearner = await tx.learner.create({
        data: {
          userId: newUser.id,
          lrn: trimmedLrn,
          fullName,
          firstName: cleanFirst,
          middleName: cleanMiddle,
          lastName: cleanLast,
          birthDate: new Date(dob),
          gender: sex,
          address: address?.trim() || null,
          contactNo: contactNumber?.trim() || null,
          level: alsLevel,
          learningCenterId: parsedCenterId,
          assignedTeacherId: parsedTeacherId,
          status: learnerStatus,
          createdAt: dateRegistered ? new Date(dateRegistered) : new Date(),
        },
        include: {
          user: {
            select: {
              username: true,
              status: true,
              profilePhoto: true,
            },
          },
          learningCenter: {
            select: {
              id: true,
              name: true,
              code: true,
            },
          },
          assignedTeacher: {
            select: {
              id: true,
              fullName: true,
            },
          },
        },
      });

      const activeSy = await tx.schoolYear.findFirst({
        where: { status: 'ACTIVE' },
        orderBy: { startDate: 'desc' },
      });
      if (activeSy) {
        let tAssignId = null;
        if (parsedTeacherId) {
          const tAssign = await tx.teacherSchoolYearAssignment.findUnique({
            where: {
              teacherId_schoolYearId: {
                teacherId: parsedTeacherId,
                schoolYearId: activeSy.id,
              },
            },
            select: { id: true },
          });
          tAssignId = tAssign?.id || null;
        }
        const initialEnrollStatus =
          String(learnerStatus || 'Active').trim().toLowerCase() === 'inactive' ? 'Inactive' : 'Active';
        await tx.learnerSchoolYearAssignment.create({
          data: {
            learnerId: newLearner.id,
            schoolYearId: activeSy.id,
            learningCenterId: parsedCenterId,
            teacherId: parsedTeacherId,
            teacherAssignmentId: tAssignId,
            level: alsLevel,
            enrollmentStatus: initialEnrollStatus,
            continuationStatus: initialEnrollStatus === 'Inactive' ? 'INACTIVE_DROPPED' : 'CONTINUING',
          },
        });
      }

      return newLearner;
    });

    // Notify District Coordinator (Admin) if a teacher registered the learner
    const isTeacher = req.user?.role === 'TEACHER' || req.body?.createdByRole === 'TEACHER';
    if (isTeacher) {
      notifyNewLearnerRegistered({
        learner: result,
        teacherId: req.user?.teacherProfile?.id || parsedTeacherId,
        teacherName: req.user?.teacherProfile?.fullName || req.user?.username,
      }).catch((e) => console.error('[Learners] notifyNewLearnerRegistered error:', e));
    }

    // Notify the assigned teacher if a teacher was assigned to the new learner
    if (parsedTeacherId) {
      notifyLearnerAssigned({
        learnerId: result.id,
        teacherId: parsedTeacherId,
        assignedByName: req.user?.adminProfile?.fullName || 'District Coordinator',
      }).catch((e) => console.error('[Learners] notifyLearnerAssigned error:', e));
    }

    res.status(201).json(formatLearner(result));
  } catch (err) {
    if (err.code === 'P2002') {
      return res.status(409).json({ error: 'A learner with this LRN or username already exists.' });
    }
    next(err);
  }
});

// ---------------------
// GET /api/learners/:id/reassignment-history
// Retrieve reassignment audit history for a learner (Admin or currently assigned Teacher)
// ---------------------
router.get('/:id/reassignment-history', authenticate, requireRole(['ADMIN', 'TEACHER']), async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      return res.status(400).json({ error: 'Invalid learner ID' });
    }

    const learner = await prisma.learner.findUnique({
      where: { id },
      select: { id: true, assignedTeacherId: true },
    });
    if (!learner) {
      return res.status(404).json({ error: 'Learner not found' });
    }

    if (req.user.role === 'TEACHER' && Number(learner.assignedTeacherId) !== Number(req.user.profileId)) {
      return res.status(403).json({
        error: 'Access denied. You are not authorized to view reassignment history for this learner.',
      });
    }

    const history = readReassignmentHistory(id);
    res.json(history);
  } catch (err) {
    next(err);
  }
});

// ---------------------
// PUT /api/learners/:id
// Update a learner (Admin only)
// ---------------------
router.put('/:id', optionalAuth, async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      return res.status(400).json({ error: 'Invalid learner ID' });
    }

    const requestedSyId = req.body.schoolYearId ?? req.query.schoolYearId;
    let activeTargetSy = null;
    if (requestedSyId !== undefined && requestedSyId !== null && String(requestedSyId).trim() !== '') {
      const { schoolYear: reqSy, error: syErr, status: sySt } = await validateSchoolYearParam(requestedSyId);
      if (syErr) return res.status(sySt).json({ error: syErr });
      if (reqSy && reqSy.status !== 'ACTIVE') {
        return res.status(403).json({
          error: 'Archived school years are view-only. Learners cannot be edited under an archived school year.',
        });
      }
      activeTargetSy = reqSy;
    }

    const {
      firstName,
      middleName,
      lastName,
      lrn,
      dob,
      sex,
      contactNumber,
      address,
      learningCenterId,
      assignedTeacherId,
      level,
      status,
    } = req.body;

    const existing = await prisma.learner.findUnique({
      where: { id },
      include: {
        user: true,
        learningCenter: true,
        assignedTeacher: {
          include: {
            user: { select: { username: true } },
          },
        },
      },
    });

    if (!existing) {
      return res.status(404).json({ error: 'Learner not found' });
    }

    const updateData = {};

    const newFirst = firstName !== undefined ? firstName.trim() : (existing.firstName || '');
    const newMiddle = middleName !== undefined ? (middleName ? middleName.trim() : null) : (existing.middleName || null);
    const newLast = lastName !== undefined ? lastName.trim() : (existing.lastName || '');

    if (firstName !== undefined) updateData.firstName = newFirst;
    if (middleName !== undefined) updateData.middleName = newMiddle;
    if (lastName !== undefined) updateData.lastName = newLast;

    if (newFirst && newLast) {
      updateData.fullName = newMiddle ? `${newLast}, ${newFirst} ${newMiddle}` : `${newLast}, ${newFirst}`;
    }

    if (lrn !== undefined) {
      const newLrn = lrn ? lrn.trim() : null;
      if (newLrn && newLrn !== existing.lrn) {
        const existingLrn = await prisma.learner.findUnique({
          where: { lrn: newLrn },
        });
        if (existingLrn && existingLrn.id !== id) {
          return res.status(409).json({ error: `LRN "${newLrn}" is already registered to another learner.` });
        }
      }
      updateData.lrn = newLrn;
    }
    if (dob) updateData.birthDate = new Date(dob);
    if (sex) updateData.gender = sex;
    if (contactNumber !== undefined) updateData.contactNo = contactNumber ? contactNumber.trim() : null;
    if (address !== undefined) updateData.address = address ? address.trim() : null;
    if (learningCenterId) updateData.learningCenterId = parseInt(learningCenterId, 10);

    if (assignedTeacherId !== undefined) {
      updateData.assignedTeacherId =
        assignedTeacherId !== null && String(assignedTeacherId).trim() !== ''
          ? parseInt(assignedTeacherId, 10)
          : null;
    }

    if (level) {
      if (level === 'ELEMENTARY' || level === 'A&E Elementary') {
        updateData.level = 'ELEMENTARY';
      } else if (level === 'JUNIOR' || level === 'A&E Junior' || level === 'A&E Junior High' || String(level).toUpperCase().includes('JUN')) {
        updateData.level = 'JUNIOR';
      }
    }

    // Validate Assigned Teacher against effective Learning Center, ALS Level, Active status, and active School Year
    const effectiveCenterId = updateData.learningCenterId ?? existing.learningCenterId;
    const effectiveLevel = updateData.level ?? existing.level;
    const effectiveTeacherId =
      assignedTeacherId !== undefined ? updateData.assignedTeacherId : existing.assignedTeacherId;
    const assignmentFieldsTouched =
      assignedTeacherId !== undefined || learningCenterId !== undefined || level !== undefined;

    if (assignmentFieldsTouched && effectiveTeacherId !== null && effectiveTeacherId !== undefined) {
      const teacherCheck = await validateAssignedTeacherForLearner({
        teacherId: effectiveTeacherId,
        learningCenterId: effectiveCenterId,
        level: effectiveLevel,
        schoolYear: activeTargetSy,
      });
      if (teacherCheck.error) {
        return res.status(teacherCheck.status).json({ error: teacherCheck.error });
      }
      updateData.assignedTeacherId = teacherCheck.teacherId;
    }

    if (status) {
      updateData.status = status;
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (existing.userId) {
        const userUpdateData = {};
        if (status) {
          userUpdateData.status = (status || '').toLowerCase() === 'active' ? 'ACTIVE' : 'INACTIVE';
        }
        if (updateData.fullName) {
          let newUsername = updateData.fullName;
          let counter = 1;
          while (await tx.user.findFirst({ where: { username: newUsername, NOT: { id: existing.userId } } })) {
            counter++;
            newUsername = `${updateData.fullName} (${counter})`.slice(0, 100);
          }
          userUpdateData.username = newUsername;
        }
        if (Object.keys(userUpdateData).length > 0) {
          await tx.user.update({
            where: { id: existing.userId },
            data: userUpdateData,
          });
          if (userUpdateData.status === 'INACTIVE') {
            await tx.systemSetting.upsert({
              where: { key: `session_invalidated_at_${existing.userId}` },
              create: {
                key: `session_invalidated_at_${existing.userId}`,
                value: String(Date.now()),
                description: 'Session invalidated when learner account was deactivated',
              },
              update: {
                value: String(Date.now()),
                description: 'Session invalidated when learner account was deactivated',
              },
            });
          } else if (userUpdateData.status === 'ACTIVE' && !existing.isArchived) {
            await tx.systemSetting.deleteMany({
              where: { key: `session_invalidated_at_${existing.userId}` },
            });
          }
        }
      }

      const updatedLearner = await tx.learner.update({
        where: { id },
        data: updateData,
        include: {
          user: {
            select: { username: true, email: true, status: true, profilePhoto: true },
          },
          learningCenter: true,
          assignedTeacher: true,
        },
      });

      // Keep the currently active school year's assignment in sync with genuine admin edits
      const activeSy = await tx.schoolYear.findFirst({
        where: { status: 'ACTIVE' },
        orderBy: { startDate: 'desc' },
      });
      if (activeSy) {
        const existingAssign = await tx.learnerSchoolYearAssignment.findUnique({
          where: {
            learnerId_schoolYearId: { learnerId: id, schoolYearId: activeSy.id },
          },
        });
        const normStatusLower = String(updatedLearner.status || 'Active').trim().toLowerCase();
        const nextEnrollStatus =
          normStatusLower === 'completed'
            ? 'Completed'
            : normStatusLower === 'inactive'
              ? 'Inactive'
              : 'Active';
        const nextContStatus =
          nextEnrollStatus === 'Completed'
            ? 'PROGRAM_COMPLETER'
            : nextEnrollStatus === 'Inactive'
              ? 'INACTIVE_DROPPED'
              : 'CONTINUING';

        if (existingAssign) {
          let tAssignId = existingAssign.teacherAssignmentId;
          if (updatedLearner.assignedTeacherId) {
            const ta = await tx.teacherSchoolYearAssignment.findUnique({
              where: {
                teacherId_schoolYearId: {
                  teacherId: updatedLearner.assignedTeacherId,
                  schoolYearId: activeSy.id,
                },
              },
              select: { id: true },
            });
            tAssignId = ta?.id || null;
          } else {
            tAssignId = null;
          }
          await tx.learnerSchoolYearAssignment.update({
            where: { id: existingAssign.id },
            data: {
              learningCenterId: updatedLearner.learningCenterId,
              teacherId: updatedLearner.assignedTeacherId,
              teacherAssignmentId: tAssignId,
              level: updatedLearner.level,
              enrollmentStatus: nextEnrollStatus,
              continuationStatus: nextContStatus,
            },
          });
        } else if (nextEnrollStatus === 'Active') {
          let tAssignId = null;
          if (updatedLearner.assignedTeacherId) {
            const ta = await tx.teacherSchoolYearAssignment.findUnique({
              where: {
                teacherId_schoolYearId: {
                  teacherId: updatedLearner.assignedTeacherId,
                  schoolYearId: activeSy.id,
                },
              },
              select: { id: true },
            });
            tAssignId = ta?.id || null;
          }
          await tx.learnerSchoolYearAssignment.create({
            data: {
              learnerId: id,
              schoolYearId: activeSy.id,
              learningCenterId: updatedLearner.learningCenterId,
              teacherId: updatedLearner.assignedTeacherId,
              teacherAssignmentId: tAssignId,
              level: updatedLearner.level,
              enrollmentStatus: 'Active',
              continuationStatus: 'CONTINUING',
            },
          });
        }
      }

      return updatedLearner;
    });

    // Record Learner Reassignment History whenever Assigned Teacher changes
    const prevTeacherId = existing.assignedTeacherId || null;
    const nextTeacherId = updated.assignedTeacherId || null;
    if (Number(prevTeacherId || 0) !== Number(nextTeacherId || 0)) {
      const syForHistory = activeTargetSy || (await getActiveSchoolYear());
      const nextTeacherUser = nextTeacherId
        ? await prisma.teacher.findUnique({
            where: { id: nextTeacherId },
            include: { user: { select: { username: true } } },
          })
        : null;

      recordLearnerReassignment({
        learnerId: id,
        learnerName: formatLearnerName(updated),
        lrn: updated.lrn || '',
        previousTeacherId: prevTeacherId,
        previousTeacherName: existing.assignedTeacher?.fullName || null,
        previousTeacherUsername: existing.assignedTeacher?.user?.username || null,
        newTeacherId: nextTeacherId,
        newTeacherName: nextTeacherUser?.fullName || updated.assignedTeacher?.fullName || null,
        newTeacherUsername: nextTeacherUser?.user?.username || null,
        schoolYearId: syForHistory?.id || null,
        schoolYearName: syForHistory?.name || '',
        learningCenterId: updated.learningCenterId || null,
        learningCenterName: updated.learningCenter?.name || '',
        reassignedByAdminId: req.user?.userId || req.user?.id || null,
        reassignedByName: req.user?.adminProfile?.fullName || req.user?.username || 'ALS District Coordinator',
      });
    }

    // Notify assigned teacher if teacher assignment was changed
    if (
      updated.assignedTeacherId &&
      updated.assignedTeacherId !== existing.assignedTeacherId
    ) {
      notifyLearnerAssigned({
        learnerId: id,
        teacherId: updated.assignedTeacherId,
        assignedByName: req.user?.adminProfile?.fullName || 'District Coordinator',
      }).catch((e) => console.error('[Learners] notifyLearnerAssigned error:', e));
    }

    res.json(formatLearner(updated));
  } catch (err) {
    next(err);
  }
});

// ---------------------
// DELETE /api/learners/:id
// Permanently delete an ARCHIVED learner account (Admin only, strict data-integrity safeguards)
// ---------------------
router.delete('/:id', authenticate, requireRole('ADMIN'), async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      return res.status(400).json({ error: 'Invalid learner ID.' });
    }

    const learner = await prisma.learner.findUnique({
      where: { id },
      select: {
        id: true,
        userId: true,
        fullName: true,
        isArchived: true,
      },
    });

    if (!learner) {
      return res.status(404).json({ error: 'Learner not found.' });
    }

    // Permanent deletion is strictly restricted to already-archived accounts
    if (!learner.isArchived) {
      return res.status(400).json({
        error: 'Only archived learner accounts can be permanently deleted. Please archive this learner first.',
      });
    }

    // Inspect all protected educational and historical dependencies (never cascade-delete them)
    const [
      attemptsCount,
      progressCount,
      attendanceCount,
      submissionsCount,
      moduleAssignmentsCount,
      achievementsCount,
      announcementsCount,
      archivedSyAssignmentsCount,
      totalSyAssignmentsCount,
    ] = await Promise.all([
      prisma.assessmentAttempt.count({ where: { learnerId: id } }),
      prisma.learnerProgress.count({ where: { learnerId: id } }),
      prisma.attendance.count({ where: { learnerId: id } }),
      prisma.submission.count({ where: { learnerId: id } }),
      prisma.moduleAssignment.count({ where: { learnerId: id } }),
      prisma.learnerAchievement.count({ where: { learnerId: id } }),
      prisma.announcement.count({
        where: {
          OR: [
            { targetLearnerId: id },
            ...(learner.userId ? [{ authorId: learner.userId }] : []),
          ],
        },
      }),
      prisma.learnerSchoolYearAssignment.count({
        where: { learnerId: id, schoolYear: { status: 'ARCHIVED' } },
      }),
      prisma.learnerSchoolYearAssignment.count({ where: { learnerId: id } }),
    ]);

    const af2Records = readAf2Records();
    const learningRecordsCount = af2Records.filter((r) => Number(r?.learnerId) === id).length;

    const reassignmentHistoryCount = readReassignmentHistory(id).length;

    const dependencies = [];
    if (learningRecordsCount > 0) {
      dependencies.push(`${learningRecordsCount} learning record${learningRecordsCount === 1 ? '' : 's'}`);
    }
    if (attendanceCount > 0) {
      dependencies.push(`${attendanceCount} attendance record${attendanceCount === 1 ? '' : 's'}`);
    }
    if (submissionsCount > 0) {
      dependencies.push(`${submissionsCount} submission${submissionsCount === 1 ? '' : 's'}`);
    }
    if (attemptsCount > 0) {
      dependencies.push(`${attemptsCount} assessment attempt${attemptsCount === 1 ? '' : 's'}`);
    }
    if (progressCount > 0) {
      dependencies.push(`${progressCount} module progress record${progressCount === 1 ? '' : 's'}`);
    }
    if (moduleAssignmentsCount > 0) {
      dependencies.push(`${moduleAssignmentsCount} module assignment${moduleAssignmentsCount === 1 ? '' : 's'}`);
    }
    if (achievementsCount > 0) {
      dependencies.push(`${achievementsCount} achievement record${achievementsCount === 1 ? '' : 's'}`);
    }
    if (announcementsCount > 0) {
      dependencies.push(`${announcementsCount} announcement record${announcementsCount === 1 ? '' : 's'}`);
    }
    if (reassignmentHistoryCount > 0) {
      dependencies.push(`${reassignmentHistoryCount} teacher reassignment history record${reassignmentHistoryCount === 1 ? '' : 's'}`);
    }
    if (archivedSyAssignmentsCount > 0 || totalSyAssignmentsCount > 1) {
      dependencies.push('historical school year enrollment records');
    }

    if (dependencies.length > 0) {
      return res.status(409).json({
        error: `Cannot permanently delete this learner because protected records still exist (${dependencies.join(', ')}). Keep this account in the Archive to preserve historical data integrity.`,
        restricted: true,
        dependencies,
      });
    }

    // Safe permanent deletion: no protected educational/historical records exist
    await prisma.$transaction(async (tx) => {
      await tx.learnerSchoolYearAssignment.deleteMany({ where: { learnerId: id } });
      await tx.notification.deleteMany({
        where: {
          OR: [
            { targetLearnerId: id },
            ...(learner.userId ? [{ targetUserId: learner.userId }] : []),
          ],
        },
      });
      if (learner.userId) {
        await tx.systemSetting.deleteMany({
          where: { key: `session_invalidated_at_${learner.userId}` },
        });
      }
      await tx.learner.delete({ where: { id } });
      if (learner.userId) {
        await tx.user.delete({ where: { id: learner.userId } });
      }
    });

    res.status(200).json({
      success: true,
      message: 'Learner permanently deleted.',
    });
  } catch (err) {
    if (err.code === 'P2025') {
      return res.status(404).json({ error: 'Learner not found.' });
    }
    if (err.code === 'P2003') {
      return res.status(409).json({
        error: 'Cannot permanently delete this learner because protected related records still reference this account. Keep this account in the Archive.',
        restricted: true,
      });
    }
    next(err);
  }
});

export default router;
