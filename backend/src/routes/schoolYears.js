import { Router } from 'express';
import prisma from '../config/prisma.js';
import { authenticate, requireRole } from '../middleware/authMiddleware.js';
import {
  getActiveSchoolYear,
  getTeacherSchoolYearAssignment,
} from '../utils/schoolYearHelper.js';

const router = Router();

const CONTINUATION_LABELS = {
  CONTINUING: 'Continuing',
  PROGRAM_COMPLETER: 'Program Completer',
  TRANSFERRED: 'Transferred',
  INACTIVE_DROPPED: 'Inactive',
};

const ALLOWED_NEW_CONTINUATION_STATUSES = new Set([
  'CONTINUING',
  'PROGRAM_COMPLETER',
  'INACTIVE_DROPPED',
]);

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

    res.json(
      schoolYears.map((sy) =>
        formatSchoolYear(sy, {
          teacherCount: sy._count.teacherAssignments,
          learnerCount: sy._count.learnerAssignments,
          moduleCount: sy._count.modules,
          teacherAssignment: teacherAssignmentsMap.get(sy.id) || null,
        })
      )
    );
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
          assignmentStatus: tAssign?.assignmentStatus || 'Archived',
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
      const activeRows = teacherAssigns.filter((ta) => ta.schoolYearId === activeSy.id);
      if (activeRows.length > 0) {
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
      } else if (teacherRow?.learningCenter) {
        const directCount = await prisma.learner.count({
          where: {
            assignedTeacherId: teacherId,
            learningCenterId: teacherRow.learningCenter.id,
            status: { notIn: ['Completed', 'Inactive', 'INACTIVE', 'COMPLETED'] },
          },
        });
        currentAssignments.push({
          assignmentId: null,
          schoolYearId: activeSy.id,
          schoolYearName: activeSy.name,
          learningCenterId: teacherRow.learningCenter.id,
          name: teacherRow.learningCenter.name,
          code: teacherRow.learningCenter.code || '',
          address: formatAddress(teacherRow.learningCenter),
          programLevel: formatLevelLabel(teacherRow.specialization),
          totalLearners: directCount,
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
        continuationStatus: la.continuationStatus,
        continuationLabel: CONTINUATION_LABELS[la.continuationStatus] || la.continuationStatus,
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
// Admin: delete an unused UPCOMING school year (never active, archived, or referenced)
// ---------------------
router.delete('/:id', authenticate, requireRole('ADMIN'), async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: 'Invalid school year ID.' });

    const sy = await prisma.schoolYear.findUnique({ where: { id } });
    if (!sy) return res.status(404).json({ error: 'School year not found.' });

    if (sy.status === 'ACTIVE') {
      return res.status(403).json({ error: 'The active school year cannot be deleted.' });
    }
    if (sy.status === 'ARCHIVED') {
      return res.status(403).json({ error: 'Archived school years cannot be deleted.' });
    }
    if (sy.status !== 'UPCOMING') {
      return res.status(400).json({ error: 'Only upcoming school years can be deleted.' });
    }

    const [
      teacherCount,
      learnerCount,
      moduleCount,
      assignmentCount,
      progressCount,
      attendanceCount,
      attemptCount,
      submissionCount,
      scheduleCount,
    ] = await Promise.all([
      prisma.teacherSchoolYearAssignment.count({ where: { schoolYearId: id } }),
      prisma.learnerSchoolYearAssignment.count({ where: { schoolYearId: id } }),
      prisma.module.count({ where: { schoolYearId: id } }),
      prisma.moduleAssignment.count({ where: { schoolYearId: id } }),
      prisma.learnerProgress.count({
        where: { OR: [{ schoolYearId: id }, { completedSchoolYearId: id }] },
      }),
      prisma.attendance.count({ where: { schoolYearId: id } }),
      prisma.assessmentAttempt.count({ where: { schoolYearId: id } }),
      prisma.submission.count({ where: { schoolYearId: id } }),
      prisma.schedule.count({ where: { schoolYearId: id } }),
    ]);

    const totalRefs =
      teacherCount +
      learnerCount +
      moduleCount +
      assignmentCount +
      progressCount +
      attendanceCount +
      attemptCount +
      submissionCount +
      scheduleCount;

    if (totalRefs > 0) {
      return res.status(409).json({
        error: `Cannot delete School Year "${sy.name}" because it already has associated records (teacher assignments, learner continuation records, modules, attendance, or assessments).`,
      });
    }

    await prisma.schoolYear.delete({ where: { id } });
    res.json({ message: 'School year deleted successfully.', id });
  } catch (err) {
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

    const [teacherAssignments, learnerAssignments, moduleCount, attendanceCount] = await Promise.all([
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
    ]);

    res.json({
      schoolYear: formatSchoolYear(sy, {
        teacherCount: teacherAssignments.length,
        learnerCount: learnerAssignments.length,
        moduleCount,
        attendanceCount,
      }),
      teacherAssignments: teacherAssignments.map((ta) => ({
        id: ta.id,
        teacherId: ta.teacherId,
        teacherName: ta.teacher.fullName,
        alsLevel: ta.alsLevel || ta.teacher.specialization || '—',
        learningCenterId: ta.learningCenterId,
        learningCenterName: ta.learningCenter?.name || 'Unassigned',
        assignmentStatus: ta.assignmentStatus,
        assignmentStartDate: formatDateIso(ta.assignmentStartDate),
        assignmentEndDate: formatDateIso(ta.assignmentEndDate),
      })),
      learnerAssignments: learnerAssignments.map((la) => ({
        id: la.id,
        learnerId: la.learnerId,
        learnerName: la.learner.fullName,
        lrn: la.learner.lrn || '—',
        level: formatLevelLabel(la.level),
        learningCenterId: la.learningCenterId,
        learningCenterName: la.learningCenter?.name || 'Unassigned',
        teacherId: la.teacherId,
        teacherName: la.teacher?.fullName || 'Unassigned',
        continuationStatus: la.continuationStatus,
        continuationLabel: CONTINUATION_LABELS[la.continuationStatus] || la.continuationStatus,
      })),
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

    // Filter out already completed/inactive learners from prior years unless they are active in current SY
    const eligibleLearners = learners.filter(
      (l) => (l.status || 'Active').toLowerCase() === 'active'
    );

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

    // Validate all teacher assignments have a learningCenterId
    for (const ta of teacherAssignments) {
      if (!ta.teacherId || !ta.learningCenterId) {
        return res.status(400).json({
          error: `Teacher assignment incomplete for ${ta.teacherName || `Teacher #${ta.teacherId}`}. Please assign a Learning Center.`,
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
        if (!ld.newLearningCenterId || !ld.newTeacherId || !ld.newLevel) {
          return res.status(400).json({
            error: `Incomplete destination assignment for learner ${ld.learnerName || `#${ld.learnerId}`}. Continuing learners require Learning Center, ALS Level, and Assigned Teacher.`,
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
      for (const ta of teacherAssignments) {
        const tid = Number(ta.teacherId);
        const cid = Number(ta.learningCenterId);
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
        const prevCenterId = prevAssign?.learningCenterId ?? tRow.learningCenterId;

        const assignStatus =
          ta.assignmentStatus ||
          (prevCenterId === cid ? 'Retained' : 'Reassigned');

        const createdTa = await tx.teacherSchoolYearAssignment.upsert({
          where: {
            teacherId_schoolYearId: { teacherId: tid, schoolYearId: targetId },
          },
          update: {
            learningCenterId: cid,
            alsLevel: preservedAlsLevel,
            assignmentStartDate: activatedSy.startDate,
            assignmentEndDate: activatedSy.endDate,
            assignmentStatus: assignStatus,
          },
          create: {
            teacherId: tid,
            schoolYearId: targetId,
            learningCenterId: cid,
            alsLevel: preservedAlsLevel,
            assignmentStartDate: activatedSy.startDate,
            assignmentEndDate: activatedSy.endDate,
            assignmentStatus: assignStatus,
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
          },
        });
      }

      // Apply learner continuation decisions
      let continuingCount = 0;
      let completerCount = 0;
      let transferredCount = 0;
      let inactiveCount = 0;
      let carriedModulesCount = 0;

      for (const ld of learnerDecisions) {
        const lid = Number(ld.learnerId);
        const status = String(ld.continuationStatus || 'CONTINUING').toUpperCase();

        // Record final continuation status on previous active school year (if any)
        if (prevActive) {
          await tx.learnerSchoolYearAssignment.updateMany({
            where: { learnerId: lid, schoolYearId: prevActive.id },
            data: { continuationStatus: status },
          });
        }

        if (status === 'CONTINUING') {
          continuingCount++;

          const newCenterId = Number(ld.newLearningCenterId);
          const newTeacherId = Number(ld.newTeacherId);
          const lRow = await tx.learner.findUnique({ where: { id: lid } });
          const preservedLevelEnum = lRow ? lRow.level : parseLevelEnum(ld.newLevel);
          const tAssignId = newTeacherAssignMap.get(newTeacherId) || null;

          // Validate teacher assignment matches selected center and learner's ALS level
          const taForTeacher = teacherAssignments.find((t) => Number(t.teacherId) === newTeacherId);
          if (taForTeacher) {
            if (Number(taForTeacher.learningCenterId) !== newCenterId) {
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
              continuationStatus: 'CONTINUING',
            },
            create: {
              learnerId: lid,
              schoolYearId: targetId,
              learningCenterId: newCenterId,
              teacherId: newTeacherId,
              teacherAssignmentId: tAssignId,
              level: preservedLevelEnum,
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
          await tx.learner.update({
            where: { id: lid },
            data: { status: 'Completed' },
          });
        } else {
          inactiveCount++;
          await tx.learner.update({
            where: { id: lid },
            data: { status: 'Inactive' },
          });
        }
      }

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
        teachersUpdated: teacherAssignments.length,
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
          teachersUpdated: teacherAssignments.length,
          continuingCount,
          transferredCount,
          completerCount,
          inactiveCount,
          carriedModulesCount,
        },
      };
    });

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
// safely returning the current ACTIVE school year to UPCOMING only if it has no new records.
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

    const currentActive = await prisma.schoolYear.findFirst({
      where: { status: 'ACTIVE', id: { not: targetId } },
    });

    if (currentActive) {
      const [
        moduleCount,
        attendanceCount,
        attemptCount,
        submissionCount,
        progressCount,
        scheduleCount,
        nonCarriedAssignCount,
      ] = await Promise.all([
        prisma.module.count({ where: { schoolYearId: currentActive.id } }),
        prisma.attendance.count({ where: { schoolYearId: currentActive.id } }),
        prisma.assessmentAttempt.count({ where: { schoolYearId: currentActive.id } }),
        prisma.submission.count({ where: { schoolYearId: currentActive.id } }),
        prisma.learnerProgress.count({
          where: {
            OR: [{ schoolYearId: currentActive.id }, { completedSchoolYearId: currentActive.id }],
          },
        }),
        prisma.schedule.count({ where: { schoolYearId: currentActive.id } }),
        prisma.moduleAssignment.count({
          where: { schoolYearId: currentActive.id, isCarriedForward: false },
        }),
      ]);

      const totalTransactions =
        moduleCount +
        attendanceCount +
        attemptCount +
        submissionCount +
        progressCount +
        scheduleCount +
        nonCarriedAssignCount;

      if (totalTransactions > 0) {
        return res.status(409).json({
          error: `Cannot restore School Year "${targetSy.name}" because the currently active School Year "${currentActive.name}" already has learning records (modules, attendance, assessments, submissions, or progress). Restoring would cause an unsafe rollback.`,
        });
      }
    }

    const result = await prisma.$transaction(async (tx) => {
      const now = new Date();

      const freshTarget = await tx.schoolYear.findUnique({ where: { id: targetId } });
      if (!freshTarget || freshTarget.status !== 'ARCHIVED') {
        throw new Error('School year is no longer archived.');
      }

      const freshActive = await tx.schoolYear.findFirst({
        where: { status: 'ACTIVE', id: { not: targetId } },
      });

      if (freshActive) {
        // Remove accidental activation assignments (no transactions exist on freshActive)
        await tx.moduleAssignment.deleteMany({
          where: { schoolYearId: freshActive.id, isCarriedForward: true },
        });
        await tx.learnerSchoolYearAssignment.deleteMany({
          where: { schoolYearId: freshActive.id },
        });
        await tx.teacherSchoolYearAssignment.deleteMany({
          where: { schoolYearId: freshActive.id },
        });
        await tx.schoolYear.update({
          where: { id: freshActive.id },
          data: { status: 'UPCOMING', activatedAt: null },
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
        await tx.teacher.update({
          where: { id: ta.teacherId },
          data: {
            learningCenterId: ta.learningCenterId,
            specialization: nextSpec,
          },
        });
      }

      // Restore learner profiles from target school year assignments
      const learnerAssigns = await tx.learnerSchoolYearAssignment.findMany({
        where: { schoolYearId: targetId },
      });
      for (const la of learnerAssigns) {
        const restoredStatus =
          la.continuationStatus === 'PROGRAM_COMPLETER'
            ? 'Completed'
            : la.continuationStatus === 'INACTIVE_DROPPED'
              ? 'Inactive'
              : 'Active';
        await tx.learner.update({
          where: { id: la.learnerId },
          data: {
            learningCenterId: la.learningCenterId,
            assignedTeacherId: la.teacherId,
            level: la.level,
            status: restoredStatus,
          },
        });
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
        rolledBackSchoolYearId: freshActive ? freshActive.id : null,
        rolledBackSchoolYearName: freshActive ? freshActive.name : null,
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
        returnedToUpcoming: freshActive
          ? formatSchoolYear({ ...freshActive, status: 'UPCOMING', activatedAt: null })
          : null,
        restoredTeachers: teacherAssigns.length,
        restoredLearners: learnerAssigns.length,
      };
    });

    res.json(result);
  } catch (err) {
    next(err);
  }
});

export default router;
