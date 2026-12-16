import { Router } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import prisma from '../config/prisma.js';
import { optionalAuth, authenticate, requireRole } from '../middleware/authMiddleware.js';
import {
  resolveSchoolYear,
  validateSchoolYearParam,
  resolveActualRecordSchoolYear,
  getActiveSchoolYear,
  isArchivedSchoolYear,
  belongsToSchoolYear,
  getTeacherSchoolYearAssignment,
  isTeacherAssignmentActive,
  upsertLearnerProgressForSchoolYear,
} from '../utils/schoolYearHelper.js';
import { formatLearnerName } from './learners.js';
import { notifyLearnerRecordCreated } from '../services/notificationService.js';
import { logTeacherActivity } from '../utils/teacherActivityLogger.js';
import { parseManilaDeadline, toManilaDateKey, validateLearningRecordDates } from '../utils/dateUtils.js';
import { readAf2Records, upsertAf2Record, deleteAf2RecordById } from '../utils/af2RecordStore.js';
import { deriveModuleCodeFromStrand, validateScorePair as validateScorePairServer } from '../utils/alsFormatters.js';

const router = Router();

function normalizeStrandNameKey(val) {
  return String(val || '')
    .trim()
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[-–—]/g, ' ')
    .replace(/\bthe\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

async function loadLearningAreasLookup() {
  const byId = new Map();
  const byExactName = new Map();
  const byNormName = new Map();
  try {
    const dbAreas = await prisma.learningArea.findMany({
      select: { id: true, code: true, name: true, status: true },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    });
    for (const area of dbAreas) {
      byId.set(Number(area.id), area);
      const exact = String(area.name || '').trim().toLowerCase().replace(/\s+/g, ' ');
      if (exact && !byExactName.has(exact)) byExactName.set(exact, area);
      const norm = normalizeStrandNameKey(area.name);
      if (norm && !byNormName.has(norm)) byNormName.set(norm, area);
    }
  } catch (err) {
    console.warn('[Records] Could not preload learning areas:', err.message);
  }
  return { byId, byExactName, byNormName };
}

function matchLearningAreaFromLookup(lookup, { learningAreaId, strandName, moduleLearningArea } = {}) {
  if (learningAreaId != null && learningAreaId !== '') {
    const parsed = parseInt(String(learningAreaId), 10);
    if (!isNaN(parsed) && lookup.byId.has(parsed)) {
      return lookup.byId.get(parsed);
    }
  }
  if (strandName && String(strandName).trim()) {
    const exact = String(strandName).trim().toLowerCase().replace(/\s+/g, ' ');
    if (lookup.byExactName.has(exact)) return lookup.byExactName.get(exact);
    const norm = normalizeStrandNameKey(strandName);
    if (lookup.byNormName.has(norm)) return lookup.byNormName.get(norm);
  }
  if (moduleLearningArea?.id && lookup.byId.has(Number(moduleLearningArea.id))) {
    return lookup.byId.get(Number(moduleLearningArea.id));
  }
  if (moduleLearningArea?.code) {
    return moduleLearningArea;
  }
  return null;
}

/**
 * GET /api/records
 * Retrieve actual performance records for the authenticated teacher's assigned learners.
 * Supports filtering by learnerId, programLevel, and learningCenterId / learningCenter.
 */
router.get('/', optionalAuth, async (req, res, next) => {
  try {
    // 1. Identify teacher ID from auth token or query parameter fallback
    let teacherId = null;
    if (req.user && req.user.role === 'TEACHER') {
      teacherId = req.user.profileId;
    } else if (req.query.teacherId) {
      const parsed = parseInt(req.query.teacherId, 10);
      if (!isNaN(parsed)) teacherId = parsed;
    }

    // If teacherId could not be resolved from session or query, but learnerId was provided,
    // resolve teacherId directly from the learner's assigned teacher.
    if (!teacherId && req.query.learnerId) {
      const lid = parseInt(req.query.learnerId, 10);
      if (!isNaN(lid)) {
        const targetLearner = await prisma.learner.findUnique({
          where: { id: lid },
          select: { assignedTeacherId: true },
        });
        if (targetLearner?.assignedTeacherId) {
          teacherId = targetLearner.assignedTeacherId;
        }
      }
    }

    // If user is ADMIN, allow fetching across teachers or by learnerId
    const isAdmin = req.user && req.user.role === 'ADMIN';
    if (!teacherId && !isAdmin && !req.query.learnerId) {
      // If no teacher or learner can be resolved, return an empty array (do NOT leak other teachers' records)
      return res.json([]);
    }

    if (req.user?.role === 'TEACHER') {
      const activeSyCheck = await getActiveSchoolYear();
      if (activeSyCheck) {
        const tAssign = await getTeacherSchoolYearAssignment(req.user.profileId, activeSyCheck);
        if (!isTeacherAssignmentActive(tAssign)) {
          return res.status(403).json({
            error: 'You do not have an active Learning Center or ALS Level assignment for the current school year.',
          });
        }
      }
    }

    const {
      learnerId,
      programLevel,
      level,
      learningCenterId,
      learningCenter,
      search,
      fromDate,
      toDate,
      dateStarted,
      dateFinished,
      schoolYearId,
    } = req.query;

    const { schoolYear: resolvedSy, error: syError, status: syStatus } = await validateSchoolYearParam(schoolYearId);
    if (syError) {
      return res.status(syStatus).json({ error: syError });
    }
    const hasArchivedSchoolYears = (await prisma.schoolYear.count({ where: { status: 'ARCHIVED' } })) > 0;
    const isExplicitSy = schoolYearId !== undefined && schoolYearId !== null && String(schoolYearId).trim() !== '';
    const isArchivedSy = isArchivedSchoolYear(resolvedSy);
    const targetLearnerId = learnerId ? parseInt(learnerId, 10) : null;

    // 2. Fetch learners assigned to this teacher or target learner (scoped by school year)
    let assignedLearners = [];
    let teacherSpecialization = null;

    if (resolvedSy && (isExplicitSy || isArchivedSy || Boolean(teacherId))) {
      if (teacherId) {
        const tAssign = await getTeacherSchoolYearAssignment(teacherId, resolvedSy);
        if (!tAssign || (!isArchivedSy && !isTeacherAssignmentActive(tAssign))) {
          return res.json([]);
        }
        teacherSpecialization = tAssign.alsLevel || null;
      }

      const assignWhere = { schoolYearId: resolvedSy.id };
      if (teacherId) assignWhere.teacherId = teacherId;
      if (targetLearnerId && !isNaN(targetLearnerId)) assignWhere.learnerId = targetLearnerId;
      const syRows = await prisma.learnerSchoolYearAssignment.findMany({
        where: assignWhere,
        include: {
          learner: true,
          learningCenter: { select: { id: true, name: true } },
          teacher: { select: { id: true, fullName: true } },
        },
      });
      assignedLearners = syRows.map((sa) => ({
        ...sa.learner,
        level: sa.level,
        learningCenterId: sa.learningCenterId,
        learningCenter: sa.learningCenter,
        assignedTeacherId: sa.teacherId,
        assignedTeacher: sa.teacher,
        schoolYearId: sa.schoolYearId,
      }));
    } else if (teacherId) {
      if (req.user && req.user.role === 'TEACHER') {
        teacherSpecialization = req.user.teacherProfile?.specialization || 'Both';
      } else {
        const tObj = await prisma.teacher.findFirst({
          where: { OR: [{ id: teacherId }, { userId: teacherId }] },
          select: { specialization: true },
        });
        if (tObj) teacherSpecialization = tObj.specialization || 'Both';
      }
      assignedLearners = await prisma.learner.findMany({
        where: { assignedTeacherId: teacherId },
        include: {
          learningCenter: { select: { id: true, name: true } },
          assignedTeacher: { select: { id: true, fullName: true } },
        },
      });
    } else if (isAdmin) {
      assignedLearners = await prisma.learner.findMany({
        include: {
          learningCenter: { select: { id: true, name: true } },
          assignedTeacher: { select: { id: true, fullName: true } },
        },
      });
    }

    // Assigned learners are determined authoritatively by teacher assignment for the school year
    // (do not exclude reassigned learners based on teacher.specialization)

    // Only for ACTIVE school year without an explicit historical assignment row: allow direct learner fallback if assigned to this teacher
    if (
      !isArchivedSy &&
      targetLearnerId &&
      !isNaN(targetLearnerId) &&
      !assignedLearners.some((l) => l.id === targetLearnerId)
    ) {
      const extraLearner = await prisma.learner.findUnique({
        where: { id: targetLearnerId },
        include: {
          learningCenter: { select: { id: true, name: true } },
          assignedTeacher: { select: { id: true, fullName: true } },
        },
      });
      if (extraLearner) {
        const isAuthorizedForLearner =
          isAdmin ||
          (!teacherId && (!req.user || req.user.role !== 'TEACHER')) ||
          (teacherId && extraLearner.assignedTeacherId === teacherId);
        if (isAuthorizedForLearner) {
          assignedLearners.push(extraLearner);
        }
      }
    }

    if (!assignedLearners || assignedLearners.length === 0) {
      return res.json([]);
    }

    const assignedLearnerIds = assignedLearners.map((l) => l.id);
    if (targetLearnerId && !isNaN(targetLearnerId) && !assignedLearnerIds.includes(targetLearnerId)) {
      return res.json([]);
    }
    const assignedMap = new Map(assignedLearners.map((l) => [l.id, l]));

    // 3. Fetch saved AF2 performance records strictly scoped to the assigned learners AND selected school year
    const af2Stored = await readAf2Records();
    const af2List = af2Stored.filter((r) => {
      const lid = Number(r.learnerId);
      if (!assignedLearnerIds.includes(lid)) return false;
      const dateVal = r.dateFinished || r.dateCompleted || r.dateStarted || r.createdAt || null;
      return belongsToSchoolYear(r, resolvedSy, dateVal, hasArchivedSchoolYears);
    });

    // 4. Preload module info and Learning Areas for resolving authoritative Learning Strand Codes
    let loadedModulesMap = new Map();
    let loadedModulesByTitle = new Map();
    try {
      const loadedModules = await prisma.module.findMany({
        select: {
          id: true,
          code: true,
          title: true,
          status: true,
          learningAreaId: true,
          learningArea: { select: { id: true, code: true, name: true } },
        },
      });
      loadedModulesMap = new Map(loadedModules.map((m) => [m.id, m]));
      loadedModulesByTitle = new Map(
        loadedModules.map((m) => [String(m.title).trim().toLowerCase(), m])
      );
    } catch (modErr) {
      console.warn('Could not preload modules for saved records:', modErr);
    }
    const learningAreasLookup = await loadLearningAreasLookup();

    // Preload teacher names (including archived teachers) for accurate historical attribution
    let teacherNameById = new Map();
    try {
      const allTeachers = await prisma.teacher.findMany({
        select: { id: true, fullName: true },
      });
      teacherNameById = new Map(allTeachers.map((t) => [Number(t.id), t.fullName]));
    } catch (tErr) {
      console.warn('[Records] Could not preload teacher names for attribution:', tErr.message);
    }

    // 5. Build records list STRICTLY from authoritative saved performance records
    // Do not synthesize or auto-generate records from unrecorded progress or enrollment
    const records = [];
    const seenRecordKeys = new Set();

    for (const af of af2List) {
      const lid = Number(af.learnerId);
      const recId = String(af.id || '');
      const modKeyId = af.moduleId ? `${lid}_${af.moduleId}` : null;
      const modKeyTitle = af.moduleTitle ? `${lid}_${String(af.moduleTitle).trim().toLowerCase()}` : null;
      const uniqueDedupeKey = recId || modKeyId || modKeyTitle;

      if (uniqueDedupeKey && seenRecordKeys.has(uniqueDedupeKey)) {
        continue;
      }
      if (uniqueDedupeKey) {
        seenRecordKeys.add(uniqueDedupeKey);
      }

      const learner = assignedMap.get(lid);
      if (!learner && !assignedLearnerIds.includes(lid)) continue;

      let displayLevel = learner?.level
        ? (learner.level === 'ELEMENTARY' ? 'A&E Elementary' : 'A&E Junior High')
        : af.level;
      if (displayLevel === 'JUNIOR') displayLevel = 'A&E Junior High';
      else if (displayLevel === 'ELEMENTARY') displayLevel = 'A&E Elementary';

      const centerName = learner?.learningCenter?.name || af.learningCenter || af.centerName || '';
      const cid = learner?.learningCenterId || af.learningCenterId || null;

      const matchedMod =
        (af.moduleId ? loadedModulesMap.get(Number(af.moduleId)) : null) ||
        (af.moduleTitle ? loadedModulesByTitle.get(String(af.moduleTitle).trim().toLowerCase()) : null);
      const finalTitle = af.moduleTitle || matchedMod?.title || 'Learning Module';
      const resolvedArea = matchLearningAreaFromLookup(learningAreasLookup, {
        learningAreaId: af.learningAreaId,
        strandName: af.strandName,
        moduleLearningArea: matchedMod?.learningArea,
      });
      const storedCode =
        af.moduleCode && String(af.moduleCode).trim() !== '' && String(af.moduleCode).trim() !== '—'
          ? String(af.moduleCode).trim()
          : '';
      const finalCode =
        storedCode ||
        resolvedArea?.code ||
        matchedMod?.learningArea?.code ||
        matchedMod?.code ||
        '';
      const finalStrand = af.strandName || resolvedArea?.name || matchedMod?.learningArea?.name || '';
      const finalLearningAreaId = af.learningAreaId || resolvedArea?.id || matchedMod?.learningArea?.id || null;

      const finalStatus =
        af.assessment === 'Mastered' || af.assessment === 'Not Mastered'
          ? af.assessment
          : af.moduleStatus === 'Mastered' || af.moduleStatus === 'Not Mastered'
            ? af.moduleStatus
            : 'Mastered';

      const origRecorderId = af.recordedByTeacherId || af.teacherId || null;
      const origRecorderName =
        (af.recordedByName && String(af.recordedByName).trim()) ||
        (origRecorderId ? teacherNameById.get(Number(origRecorderId)) : '') ||
        '';
      const origRecordedAt = af.recordedAt || af.createdAt || '';
      const lastUpdaterId = af.updatedByTeacherId || null;
      const lastUpdaterName =
        (af.updatedByName && String(af.updatedByName).trim()) ||
        (lastUpdaterId ? teacherNameById.get(Number(lastUpdaterId)) : '') ||
        '';

      records.push({
        id: af.id || `rec_${Date.now()}`,
        source: 'af2',
        schoolYearId: af.schoolYearId || resolvedSy?.id || null,
        schoolYearName: resolvedSy?.name || af.schoolYearName || '',
        schoolYearStatus: resolvedSy?.status || '',
        teacherId: origRecorderId || learner?.assignedTeacherId || teacherId,
        teacherName: origRecorderName || learner?.assignedTeacher?.fullName || '',
        recordedByTeacherId: origRecorderId,
        recordedByName: origRecorderName,
        recordedAt: origRecordedAt,
        updatedByTeacherId: lastUpdaterId,
        updatedByName: lastUpdaterName,
        currentAssignedTeacherId: learner?.assignedTeacherId || null,
        currentAssignedTeacherName: learner?.assignedTeacher?.fullName || '',
        learnerId: lid || learner?.id,
        learnerName: af.learnerName || (learner ? formatLearnerName(learner) : ''),
        lrn: af.lrn || learner?.lrn || '',
        level: displayLevel || 'A&E Elementary',
        learningCenterId: cid,
        learningCenter: centerName,
        centerName: centerName,
        moduleId: af.moduleId || matchedMod?.id || null,
        learningAreaId: finalLearningAreaId,
        moduleCode: finalCode,
        moduleTitle: finalTitle,
        strandName: finalStrand,
        preTestScore: af.preTestScore != null && af.preTestScore !== '' ? Number(af.preTestScore) : null,
        preTestTotal: af.preTestTotal != null && af.preTestTotal !== '' ? Number(af.preTestTotal) : null,
        postTestScore: af.postTestScore != null && af.postTestScore !== '' ? Number(af.postTestScore) : null,
        postTestTotal: af.postTestTotal != null && af.postTestTotal !== '' ? Number(af.postTestTotal) : null,
        assessment: finalStatus,
        moduleStatus: finalStatus,
        dateStarted: af.dateStarted || '',
        dateFinished: af.dateFinished || af.dateCompleted || '',
        dateCompleted: af.dateFinished || af.dateCompleted || '',
        otherActivities: af.otherActivities ? String(af.otherActivities).trim() : '',
        uploadedOutputs: af.uploadedOutputs || '',
        selfAssessment: af.selfAssessment ? String(af.selfAssessment).trim() : '',
        remarks: af.remarks ? String(af.remarks).trim() : '',
        createdAt: af.createdAt || '',
        updatedAt: af.updatedAt || '',
      });
    }

    // 6. Apply Filter Combinations (AND logic)
    let filtered = records;

    // Filter 1: Learner Name / ID
    if (learnerId) {
      const lidNum = parseInt(learnerId, 10);
      if (!isNaN(lidNum)) {
        filtered = filtered.filter((r) => Number(r.learnerId) === lidNum);
      }
    }

    // Filter 2: ALS Level
    const targetLevel = programLevel || level;
    if (targetLevel) {
      const normQuery = targetLevel.trim().toLowerCase();
      filtered = filtered.filter((r) => {
        // If learnerId is specified, the learner's records already strictly belong to them
        if (targetLearnerId) return true;
        const rLvl = (r.level || '').toLowerCase();
        if (!rLvl) return true;
        if (normQuery.includes('elem')) {
          return rLvl.includes('elem');
        }
        if (normQuery.includes('junior') || normQuery.includes('jhs')) {
          return rLvl.includes('junior') || rLvl.includes('jhs');
        }
        return rLvl === normQuery;
      });
    }

    // Filter 3: Learning Center
    if (learningCenterId) {
      const cidNum = parseInt(learningCenterId, 10);
      if (!isNaN(cidNum)) {
        filtered = filtered.filter((r) => {
          if (targetLearnerId) return true;
          return Number(r.learningCenterId) === cidNum;
        });
      }
    } else if (learningCenter) {
      const normCenter = learningCenter.trim().toLowerCase();
      filtered = filtered.filter((r) => {
        if (targetLearnerId) return true;
        const rc = (r.learningCenter || r.centerName || '').trim().toLowerCase();
        return !rc || rc === normCenter || rc.includes(normCenter) || normCenter.includes(rc);
      });
    }

    // Filter 4: Text Search
    if (search) {
      const q = search.trim().toLowerCase();
      filtered = filtered.filter(
        (r) =>
          (r.learnerName && r.learnerName.toLowerCase().includes(q)) ||
          (r.lrn && r.lrn.toLowerCase().includes(q)) ||
          (r.moduleTitle && r.moduleTitle.toLowerCase().includes(q)) ||
          (r.moduleCode && r.moduleCode.toLowerCase().includes(q))
      );
    }

    // Filter 5: Date Range (Inclusive reporting period in Asia/Manila)
    const startRange = toManilaDateKey(fromDate || dateStarted || '');
    const endRange = toManilaDateKey(toDate || dateFinished || '');

    if (startRange || endRange) {
      filtered = filtered.filter((r) => {
        const finishDate = toManilaDateKey(r.dateFinished || r.dateCompleted || '');
        const startDate = toManilaDateKey(r.dateStarted || '');

        // If neither date is present, do not silently exclude manually saved records
        if (!finishDate && !startDate) return true;

        const matchesFinish = finishDate && (!startRange || finishDate >= startRange) && (!endRange || finishDate <= endRange);
        const matchesStart = startDate && (!startRange || startDate >= startRange) && (!endRange || startDate <= endRange);

        return matchesFinish || matchesStart;
      });
    }

    res.json(filtered);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/records/context
 * Retrieve authoritative learner, module, submission, date, and assessment score context
 * for pre-populating the Add/Edit Learner Record modal.
 */
router.get('/context', optionalAuth, async (req, res, next) => {
  try {
    const teacherId = req.user?.role === 'TEACHER' ? req.user.profileId : null;
    const learnerId = req.query.learnerId ? parseInt(String(req.query.learnerId), 10) : null;
    let moduleId = req.query.moduleId ? parseInt(String(req.query.moduleId), 10) : null;
    const submissionId = req.query.submissionId ? parseInt(String(req.query.submissionId), 10) : null;

    const { schoolYear: resolvedSy, error: syError, status: syStatus } = await validateSchoolYearParam(req.query.schoolYearId);
    if (syError) {
      return res.status(syStatus).json({ error: syError });
    }
    if (resolvedSy && isArchivedSchoolYear(resolvedSy)) {
      return res.status(403).json({ error: 'Archived school years are view-only. Records cannot be added or modified.' });
    }

    if (!learnerId || isNaN(learnerId)) {
      return res.status(400).json({ error: 'learnerId is required' });
    }

    const learner = await prisma.learner.findUnique({
      where: { id: learnerId },
      include: { learningCenter: true },
    });

    if (!learner) {
      return res.status(404).json({ error: 'Learner not found' });
    }

    if (teacherId && learner.assignedTeacherId !== teacherId) {
      return res.status(403).json({ error: 'Learner is not assigned to you' });
    }

    if ((!moduleId || isNaN(moduleId)) && submissionId && !isNaN(submissionId)) {
      const sub = await prisma.submission.findUnique({
        where: { id: submissionId },
        select: { moduleId: true },
      });
      if (sub?.moduleId) moduleId = sub.moduleId;
    }

    // If moduleId is still not specified, pick the learner's latest submission or progress or assigned module
    if (!moduleId || isNaN(moduleId)) {
      const latestSub = await prisma.submission.findFirst({
        where: { learnerId },
        orderBy: { submittedAt: 'desc' },
        select: { moduleId: true },
      });
      if (latestSub?.moduleId) {
        moduleId = latestSub.moduleId;
      } else {
        const latestProg = await prisma.learnerProgress.findFirst({
          where: { learnerId },
          orderBy: { createdAt: 'desc' },
          select: { moduleId: true },
        });
        if (latestProg?.moduleId) {
          moduleId = latestProg.moduleId;
        } else {
          const latestAssign = await prisma.moduleAssignment.findFirst({
            where: { learnerId },
            orderBy: { assignedAt: 'desc' },
            select: { moduleId: true },
          });
          if (latestAssign?.moduleId) {
            moduleId = latestAssign.moduleId;
          }
        }
      }
    }

    const formattedName = formatLearnerName(learner);
    const levelDisplay = learner.level === 'JUNIOR' ? 'A&E Junior High' : 'A&E Elementary';
    const centerName = learner.learningCenter?.name || '';

    if (!moduleId || isNaN(moduleId)) {
      return res.json({
        existingRecordId: null,
        isEvaluated: false,
        learnerId: learner.id,
        learnerName: formattedName,
        lrn: learner.lrn || '',
        level: levelDisplay,
        learningCenterId: learner.learningCenterId || null,
        learningCenter: centerName,
        moduleId: null,
        moduleCode: '',
        moduleTitle: '',
        strandName: '',
        dateStarted: '',
        dateFinished: '',
        preTestScore: null,
        preTestTotal: null,
        postTestScore: null,
        postTestTotal: null,
        uploadedOutputs: '',
        otherActivities: '',
        assessment: '',
        remarks: '',
      });
    }

    const mod = await prisma.module.findUnique({
      where: { id: moduleId },
      include: {
        learningArea: true,
        assessments: {
          include: {
            _count: { select: { questions: true } },
            attempts: {
              where: { learnerId, status: 'SUBMITTED' },
              orderBy: { submittedAt: 'desc' },
              take: 1,
            },
          },
        },
        submissions: {
          where: { learnerId },
          orderBy: { submittedAt: 'desc' },
        },
        learnerProgress: {
          where: { learnerId },
          take: 1,
        },
      },
    });

    if (!mod) {
      return res.status(404).json({ error: 'Module not found' });
    }

    const prog = mod.learnerProgress?.[0] || null;
    const learnerSubs = mod.submissions || [];
    const latestSub = learnerSubs[0] || null;

    const af2Records = await readAf2Records();
    const matchedAf = af2Records.find(
      (r) =>
        Number(r.learnerId) === learner.id &&
        ((submissionId && Number(r.submissionId) === submissionId) ||
          Number(r.moduleId) === mod.id ||
          (r.moduleTitle && mod.title && r.moduleTitle.trim().toLowerCase() === mod.title.trim().toLowerCase()))
    );

    // Also check database submission record status in Prisma
    const dbRecordedSub = await prisma.submission.findFirst({
      where: {
        learnerId: learner.id,
        ...(submissionId ? { id: submissionId } : { moduleId: mod.id }),
        status: 'Recorded',
      },
      select: { id: true, status: true, feedback: true },
    });

    const isAlreadyRecorded = Boolean(matchedAf) || Boolean(dbRecordedSub);

    const preAss = (mod.assessments || []).find((a) => a.type === 'PRE_TEST');
    const postAss = (mod.assessments || []).find((a) => a.type === 'POST_TEST');
    const preAttempt = preAss?.attempts?.[0] || null;
    const postAttempt = postAss?.attempts?.[0] || null;

    const preTotal = preAss?._count?.questions || preAttempt?.maxScore || matchedAf?.preTestTotal || null;
    const postTotal = postAss?._count?.questions || postAttempt?.maxScore || matchedAf?.postTestTotal || null;

    const preScoreVal =
      preAttempt?.score != null
        ? preAttempt.score
        : prog?.preTestScore != null
          ? prog.preTestScore
          : matchedAf?.preTestScore != null
            ? matchedAf.preTestScore
            : null;

    const postScoreVal =
      postAttempt?.score != null
        ? postAttempt.score
        : prog?.postTestScore != null
          ? prog.postTestScore
          : matchedAf?.postTestScore != null
            ? matchedAf.postTestScore
            : null;

    const storedDateStarted =
      matchedAf?.dateStarted ||
      (mod.dateStarted
        ? mod.dateStarted.toISOString().split('T')[0]
        : prog?.createdAt
          ? prog.createdAt.toISOString().split('T')[0]
          : '');

    const storedDateFinished =
      matchedAf?.dateFinished ||
      matchedAf?.dateCompleted ||
      (mod.dateEnded
        ? mod.dateEnded.toISOString().split('T')[0]
        : latestSub?.submittedAt
          ? latestSub.submittedAt.toISOString().split('T')[0]
          : prog?.completedAt
            ? prog.completedAt.toISOString().split('T')[0]
            : '');

    const uploadedFileNames = learnerSubs
      .map((s) => s.fileName || s.fileUrl)
      .filter(Boolean)
      .join(', ');

    const storedOtherActivities =
      matchedAf?.otherActivities !== undefined && matchedAf?.otherActivities !== ''
        ? String(matchedAf.otherActivities).trim()
        : mod.activitiesRelated
          ? String(mod.activitiesRelated).replace(/\\n/g, '\n').trim()
          : '';

    const afEvaluated =
      matchedAf?.assessment === 'Mastered' ||
      matchedAf?.assessment === 'Not Mastered' ||
      matchedAf?.moduleStatus === 'Mastered' ||
      matchedAf?.moduleStatus === 'Not Mastered';

    const storedAssessment = afEvaluated
      ? matchedAf.assessment === 'Mastered' || matchedAf.moduleStatus === 'Mastered'
        ? 'Mastered'
        : 'Not Mastered'
      : '';

    const storedRemarks = matchedAf?.remarks
      ? String(matchedAf.remarks).trim()
      : '';

    res.json({
      existingRecordId: matchedAf?.id || (prog ? `prog_${prog.id}` : null),
      isRecorded: isAlreadyRecorded,
      isEvaluated: Boolean(afEvaluated || isAlreadyRecorded),
      learnerId: learner.id,
      learnerName: formattedName,
      lrn: learner.lrn || '',
      level: levelDisplay,
      learningCenterId: learner.learningCenterId || null,
      learningCenter: centerName,
      moduleId: mod.id,
      learningAreaId: mod.learningArea?.id || matchedAf?.learningAreaId || null,
      moduleCode: mod.learningArea?.code || mod.code || '',
      moduleTitle: mod.title,
      strandName: mod.learningArea?.name || matchedAf?.strandName || '',
      dateStarted: storedDateStarted,
      dateFinished: storedDateFinished,
      preTestScore: preScoreVal,
      preTestTotal: preTotal,
      postTestScore: postScoreVal,
      postTestTotal: postTotal,
      uploadedOutputs: uploadedFileNames || matchedAf?.uploadedOutputs || '',
      otherActivities: storedOtherActivities,
      assessment: storedAssessment,
      remarks: storedRemarks,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/records
 * Create or update a learner performance record for the authenticated teacher
 */
router.post('/', authenticate, requireRole(['TEACHER', 'ADMIN']), async (req, res, next) => {
  try {
    const teacherId = req.user.role === 'TEACHER' ? req.user.profileId : parseInt(req.body.teacherId || '0', 10);
    const {
      mode,
      submissionId,
      learnerId,
      learnerName,
      lrn,
      level,
      centerName,
      learningCenter,
      learningCenterId,
      moduleId,
      moduleTitle,
      strandName,
      dateStarted,
      dateFinished,
      preTestScore,
      preTestTotal,
      postTestScore,
      postTestTotal,
      otherActivities,
      selfAssessment,
      assessment,
      moduleStatus,
      remarks,
    } = req.body;

    const isSubmissionMode = mode === 'submission' || Boolean(submissionId);

    // Validate school year strictly — block any creation/modification for archived or non-active school years
    const { schoolYear: requestedSy, error: syError, status: syStatus } = await validateSchoolYearParam(req.body.schoolYearId);
    if (syError) {
      return res.status(syStatus).json({ error: syError });
    }
    if (requestedSy && requestedSy.status !== 'ACTIVE') {
      return res.status(403).json({
        error: 'Cannot add or modify learning records for an archived or inactive school year. Archived records are view-only.',
      });
    }

    if (!learnerId) {
      return res.status(400).json({ error: 'learnerId is required' });
    }

    const rawAssessment = (assessment || moduleStatus || '').trim();
    if (rawAssessment !== 'Mastered' && rawAssessment !== 'Not Mastered') {
      return res.status(400).json({ error: "ALS Teacher's Assessment (Mastered or Not Mastered) is required" });
    }

    // Verify learner is assigned to this teacher
    const parsedLearnerId = parseInt(learnerId, 10);
    const learner = await prisma.learner.findUnique({
      where: { id: parsedLearnerId },
      include: { learningCenter: true },
    });

    if (!learner) {
      return res.status(404).json({ error: 'Learner not found' });
    }

    if (req.user.role === 'TEACHER' && learner.assignedTeacherId !== teacherId) {
      return res.status(403).json({ error: 'Learner is not assigned to you' });
    }

    const authoritativeLearnerName = formatLearnerName(learner);
    const authoritativeLrn = learner.lrn || '';
    const authoritativeLevel = learner.level === 'ELEMENTARY' ? 'A&E Elementary' : 'A&E Junior High';
    const authoritativeCenterName = learner.learningCenter?.name || centerName || learningCenter || '';
    const authoritativeCenterId = learner.learningCenterId || learningCenterId || null;

    let parsedModuleId = moduleId != null && moduleId !== '' ? parseInt(String(moduleId), 10) : null;
    const parsedSubmissionId = submissionId != null && submissionId !== '' ? parseInt(String(submissionId), 10) : null;

    if ((!parsedModuleId || isNaN(parsedModuleId)) && parsedSubmissionId && !isNaN(parsedSubmissionId)) {
      const subRecord = await prisma.submission.findUnique({
        where: { id: parsedSubmissionId },
        select: { moduleId: true },
      });
      if (subRecord?.moduleId) {
        parsedModuleId = subRecord.moduleId;
      }
    }

    let matchedModule = null;
    const activeSyForMatch = requestedSy || (await getActiveSchoolYear());
    const moduleIncludeForRecord = {
      learningArea: true,
      assessments: {
        include: {
          _count: { select: { questions: true } },
          attempts: {
            where: { learnerId: parsedLearnerId, status: 'SUBMITTED' },
            orderBy: { submittedAt: 'desc' },
            take: 1,
          },
        },
      },
      submissions: {
        where: { learnerId: parsedLearnerId },
        orderBy: { submittedAt: 'desc' },
      },
      learnerProgress: {
        where: { learnerId: parsedLearnerId },
        take: 1,
      },
      assignments: {
        where: { learnerId: parsedLearnerId },
        orderBy: { assignedAt: 'desc' },
      },
    };

    if (parsedModuleId && !isNaN(parsedModuleId)) {
      matchedModule = await prisma.module.findUnique({
        where: { id: parsedModuleId },
        include: moduleIncludeForRecord,
      });
    } else if (moduleTitle && moduleTitle.trim()) {
      const normalizedTitle = moduleTitle.trim().toLowerCase();
      const candidateModules = await prisma.module.findMany({
        where: {
          ...(teacherId ? { teacherId } : {}),
        },
        include: moduleIncludeForRecord,
      });
      const titleMatches = candidateModules.filter(
        (m) => m.title && m.title.trim().toLowerCase() === normalizedTitle
      );
      // Strictly prefer a module belonging to the target ACTIVE school year first,
      // then a module with an active carried-forward ModuleAssignment in that school year.
      // Never blindly bind a manual record to an unrelated archived school year module!
      if (activeSyForMatch) {
        matchedModule =
          titleMatches.find((m) => Number(m.schoolYearId) === Number(activeSyForMatch.id)) ||
          titleMatches.find((m) =>
            (m.assignments || []).some((a) => Number(a.schoolYearId) === Number(activeSyForMatch.id))
          ) ||
          null;
      } else {
        matchedModule = titleMatches[0] || null;
      }
    }

    const resolvedModuleId = matchedModule ? matchedModule.id : parsedModuleId;
    const af2Records = await readAf2Records();

    let finalLearnerName =
      learnerName && String(learnerName).trim()
        ? String(learnerName).trim()
        : authoritativeLearnerName;
    let finalModuleTitle = moduleTitle ? String(moduleTitle).trim() : '';
    let finalStrandName = strandName ? String(strandName).trim() : '';
    let finalDateStarted = dateStarted ? String(dateStarted).trim() : '';
    let finalDateFinished = dateFinished ? String(dateFinished).trim() : '';
    let finalPreScore = preTestScore != null && preTestScore !== '' ? Number(preTestScore) : null;
    let finalPreTotal = preTestTotal != null && preTestTotal !== '' ? Number(preTestTotal) : null;
    let finalPostScore = postTestScore != null && postTestScore !== '' ? Number(postTestScore) : null;
    let finalPostTotal = postTestTotal != null && postTestTotal !== '' ? Number(postTestTotal) : null;

    if (isSubmissionMode) {
      if (!matchedModule) {
        return res.status(400).json({ error: 'Valid module submission context is required for submission mode' });
      }
      const prog = matchedModule.learnerProgress?.[0] || null;
      const latestSub = matchedModule.submissions?.[0] || null;
      const existingAf = af2Records.find(
        (r) =>
          Number(r.learnerId) === parsedLearnerId &&
          (Number(r.moduleId) === matchedModule.id ||
            (r.moduleTitle &&
              matchedModule.title &&
              r.moduleTitle.trim().toLowerCase() === matchedModule.title.trim().toLowerCase()))
      );

      const preAss = (matchedModule.assessments || []).find((a) => a.type === 'PRE_TEST');
      const postAss = (matchedModule.assessments || []).find((a) => a.type === 'POST_TEST');
      const preAttempt = preAss?.attempts?.[0] || null;
      const postAttempt = postAss?.attempts?.[0] || null;

      // Use teacher-submitted values when provided; fall back to submission/database defaults
      if (!finalModuleTitle) {
        finalModuleTitle = matchedModule.title || existingAf?.moduleTitle || '';
      }
      if (!finalStrandName) {
        finalStrandName = matchedModule.learningArea?.name || existingAf?.strandName || '';
      }
      if (!finalDateStarted) {
        finalDateStarted =
          existingAf?.dateStarted ||
          (matchedModule.dateStarted
            ? matchedModule.dateStarted.toISOString().split('T')[0]
            : prog?.createdAt
              ? prog.createdAt.toISOString().split('T')[0]
              : '');
      }
      if (!finalDateFinished) {
        finalDateFinished =
          existingAf?.dateFinished ||
          existingAf?.dateCompleted ||
          (matchedModule.dateEnded
            ? matchedModule.dateEnded.toISOString().split('T')[0]
            : latestSub?.submittedAt
              ? latestSub.submittedAt.toISOString().split('T')[0]
              : prog?.completedAt
                ? prog.completedAt.toISOString().split('T')[0]
                : '');
      }

      if (finalPreTotal === null && (finalPreScore !== null || preAttempt?.score != null || prog?.preTestScore != null)) {
        finalPreTotal = preAss?._count?.questions || preAttempt?.maxScore || existingAf?.preTestTotal || null;
      }
      if (finalPostTotal === null && (finalPostScore !== null || postAttempt?.score != null || prog?.postTestScore != null)) {
        finalPostTotal = postAss?._count?.questions || postAttempt?.maxScore || existingAf?.postTestTotal || null;
      }
      if (finalPreScore === null && preTestScore === undefined) {
        finalPreScore =
          preAttempt?.score != null
            ? preAttempt.score
            : prog?.preTestScore != null
              ? prog.preTestScore
              : existingAf?.preTestScore != null
                ? Number(existingAf.preTestScore)
                : null;
      }
      if (finalPostScore === null && postTestScore === undefined) {
        finalPostScore =
          postAttempt?.score != null
            ? postAttempt.score
            : prog?.postTestScore != null
              ? prog.postTestScore
              : existingAf?.postTestScore != null
                ? Number(existingAf.postTestScore)
                : null;
      }
    }

    // Shared field validation for both manual and submission modes
    if (!finalModuleTitle) {
      return res.status(400).json({ error: 'moduleTitle is required' });
    }
    if (!finalStrandName) {
      finalStrandName = matchedModule?.learningArea?.name || '';
    }
    if (!finalStrandName) {
      return res.status(400).json({ error: 'Learning Strand is required' });
    }
    const dateCheck = validateLearningRecordDates({
      dateStarted: finalDateStarted,
      dateFinished: finalDateFinished,
      schoolYear: activeSyForMatch,
      requireBoth: !isSubmissionMode,
    });
    if (!dateCheck.valid) {
      return res.status(400).json({ error: dateCheck.error });
    }
    finalDateStarted = dateCheck.dateStarted;
    finalDateFinished = dateCheck.dateFinished;

    if (finalPreScore !== null) {
      if (
        isNaN(finalPreScore) ||
        finalPreScore < 0 ||
        finalPreTotal === null ||
        isNaN(finalPreTotal) ||
        finalPreTotal < 1 ||
        finalPreScore > finalPreTotal
      ) {
        return res.status(400).json({ error: 'Invalid Pre-Test score or total items' });
      }
    } else if (finalPreTotal !== null && (isNaN(finalPreTotal) || finalPreTotal < 1)) {
      return res.status(400).json({ error: 'Invalid Pre-Test total items' });
    }

    if (finalPostScore !== null) {
      if (
        isNaN(finalPostScore) ||
        finalPostScore < 0 ||
        finalPostTotal === null ||
        isNaN(finalPostTotal) ||
        finalPostTotal < 1 ||
        finalPostScore > finalPostTotal
      ) {
        return res.status(400).json({ error: 'Invalid Post-Test score or total items' });
      }
    } else if (finalPostTotal !== null && (isNaN(finalPostTotal) || finalPostTotal < 1)) {
      return res.status(400).json({ error: 'Invalid Post-Test total items' });
    }

    const finalAssessment = rawAssessment;
    const trimmedRemarks = remarks ? String(remarks).trim() : '';
    const trimmedActivities = otherActivities ? String(otherActivities).trim() : '';
    const trimmedSelfAssessment = selfAssessment != null ? String(selfAssessment).trim() : '';

    // Resolve verified school year for this write:
    // - For submission mode: inherit from the verified submission or learner's module assignment (supports carried-forward modules).
    // - For manual mode: use the selected active school year (never inherit an archived module's schoolYearId).
    const activeSyForWrite = requestedSy || (await getActiveSchoolYear());
    if (activeSyForWrite && activeSyForWrite.status !== 'ACTIVE') {
      return res.status(403).json({
        error: 'Cannot add or modify learning records for an archived or inactive school year.',
      });
    }

    let verifiedSyId = activeSyForWrite?.id || null;
    if (isSubmissionMode && matchedModule) {
      const matchedSub = parsedSubmissionId
        ? (matchedModule.submissions || []).find((s) => Number(s.id) === parsedSubmissionId)
        : (matchedModule.submissions || [])[0] || null;
      const activeModAssign = activeSyForWrite
        ? (matchedModule.assignments || []).find((a) => Number(a.schoolYearId) === Number(activeSyForWrite.id))
        : null;
      const latestModAssign = (matchedModule.assignments || [])[0] || null;
      const candidateSubSyId =
        matchedSub?.schoolYearId ||
        activeModAssign?.schoolYearId ||
        latestModAssign?.schoolYearId ||
        matchedModule.schoolYearId ||
        verifiedSyId;
      if (candidateSubSyId) {
        const subSy = await prisma.schoolYear.findUnique({ where: { id: Number(candidateSubSyId) } });
        if (subSy && subSy.status !== 'ACTIVE') {
          return res.status(403).json({
            error: 'Cannot add or modify learning records for a submission belonging to an archived school year.',
          });
        }
        verifiedSyId = subSy?.id || verifiedSyId;
      }
    }

    const resolvedRecordSchoolYearId = verifiedSyId;
    const hasArchivedSysForWrite = (await prisma.schoolYear.count({ where: { status: 'ARCHIVED' } })) > 0;

    // 1. Upsert in AF2 records JSON (scoped strictly to the active school year so archived records are never overwritten)
    const existingAfIdx = af2Records.findIndex(
      (r) =>
        Number(r.learnerId) === parsedLearnerId &&
        belongsToSchoolYear(r, activeSyForWrite, r.dateFinished || r.dateCompleted || r.dateStarted || r.createdAt, hasArchivedSysForWrite) &&
        ((parsedSubmissionId && Number(r.submissionId) === parsedSubmissionId) ||
          (resolvedModuleId && Number(r.moduleId) === resolvedModuleId) ||
          (r.moduleTitle && r.moduleTitle.trim().toLowerCase() === finalModuleTitle.toLowerCase()))
    );

    if (existingAfIdx !== -1) {
      const existingRecSy = await resolveActualRecordSchoolYear(af2Records[existingAfIdx]);
      if (existingRecSy && existingRecSy.status !== 'ACTIVE') {
        return res.status(403).json({
          error: 'Cannot modify a learning record belonging to an archived school year.',
        });
      }
    }

    // 1. Duplicate prevention for submission recording:
    // If this submission has already been added to Records, prevent creating duplicate records or overwriting
    if (isSubmissionMode) {
      let isAlreadyRecorded = false;
      let existingRecord = null;

      if (existingAfIdx !== -1) {
        isAlreadyRecorded = true;
        existingRecord = af2Records[existingAfIdx];
      }

      if (!isAlreadyRecorded) {
        if (parsedSubmissionId) {
          const dbSub = await prisma.submission.findUnique({
            where: { id: parsedSubmissionId },
            select: { id: true, status: true },
          });
          if (dbSub?.status === 'Recorded') {
            isAlreadyRecorded = true;
          }
        }

        if (!isAlreadyRecorded && resolvedModuleId && parsedLearnerId) {
          const dbSub = await prisma.submission.findFirst({
            where: {
              learnerId: parsedLearnerId,
              moduleId: resolvedModuleId,
              status: 'Recorded',
            },
            select: { id: true, status: true },
          });
          if (dbSub) {
            isAlreadyRecorded = true;
          }
        }
      }

      if (isAlreadyRecorded) {
        return res.status(409).json({
          error: "This learner's activity has already been added to Records.",
          alreadyRecorded: true,
          record: existingRecord || null,
        });
      }
    }

    const learningAreasLookupForCreate = await loadLearningAreasLookup();
    const resolvedAreaForCreate = matchLearningAreaFromLookup(learningAreasLookupForCreate, {
      learningAreaId: req.body.learningAreaId,
      strandName: finalStrandName,
      moduleLearningArea: matchedModule?.learningArea,
    });
    const resolvedLearningAreaId =
      resolvedAreaForCreate?.id || matchedModule?.learningAreaId || null;
    const resolvedLearningStrandCode =
      resolvedAreaForCreate?.code ||
      matchedModule?.learningArea?.code ||
      matchedModule?.code ||
      null;
    if (resolvedAreaForCreate?.name) {
      finalStrandName = resolvedAreaForCreate.name;
    }

    let actorTeacherId = req.user?.role === 'TEACHER' ? req.user.profileId : teacherId || null;
    let actorName =
      req.user?.teacherProfile?.fullName ||
      req.user?.adminProfile?.fullName ||
      '';
    if (!actorName && actorTeacherId) {
      const tRow = await prisma.teacher.findUnique({
        where: { id: Number(actorTeacherId) },
        select: { fullName: true },
      });
      if (tRow?.fullName) actorName = tRow.fullName;
    }

    let savedAf2 = null;
    const nowIso = new Date().toISOString();
    if (existingAfIdx !== -1) {
      const existing = af2Records[existingAfIdx];
      let origRecName = existing.recordedByName || '';
      const origRecId = existing.recordedByTeacherId || existing.teacherId || null;
      if (!origRecName && origRecId) {
        const origTeacher = await prisma.teacher.findUnique({
          where: { id: Number(origRecId) },
          select: { fullName: true },
        });
        if (origTeacher?.fullName) origRecName = origTeacher.fullName;
      }
      savedAf2 = {
        ...existing,
        mode: isSubmissionMode ? 'submission' : 'manual',
        submissionId: parsedSubmissionId || existing.submissionId || null,
        schoolYearId: existing.schoolYearId || resolvedRecordSchoolYearId,
        teacherId: origRecId || teacherId || existing.teacherId,
        recordedByTeacherId: origRecId,
        recordedByName: origRecName,
        recordedAt: existing.recordedAt || existing.createdAt || nowIso,
        updatedByTeacherId: actorTeacherId,
        updatedByName: actorName || '',
        learnerId: parsedLearnerId,
        learnerName: finalLearnerName,
        lrn: authoritativeLrn,
        level: authoritativeLevel,
        learningCenterId: authoritativeCenterId,
        learningCenter: authoritativeCenterName,
        centerName: authoritativeCenterName,
        moduleId: resolvedModuleId || existing.moduleId || null,
        learningAreaId: resolvedLearningAreaId || existing.learningAreaId || null,
        moduleCode: resolvedLearningStrandCode || existing.moduleCode || null,
        moduleTitle: finalModuleTitle,
        strandName: finalStrandName || existing.strandName || '',
        dateStarted: finalDateStarted !== '' ? finalDateStarted : existing.dateStarted || '',
        dateFinished: finalDateFinished !== '' ? finalDateFinished : existing.dateFinished || '',
        dateCompleted: finalDateFinished !== '' ? finalDateFinished : existing.dateCompleted || '',
        preTestScore: finalPreScore !== null ? finalPreScore : existing.preTestScore ?? null,
        preTestTotal: finalPreTotal !== null ? finalPreTotal : existing.preTestTotal ?? null,
        postTestScore: finalPostScore !== null ? finalPostScore : existing.postTestScore ?? null,
        postTestTotal: finalPostTotal !== null ? finalPostTotal : existing.postTestTotal ?? null,
        otherActivities: trimmedActivities,
        selfAssessment: selfAssessment !== undefined ? trimmedSelfAssessment : existing.selfAssessment || '',
        assessment: finalAssessment,
        moduleStatus: finalAssessment,
        remarks: trimmedRemarks,
        updatedAt: nowIso,
      };
      af2Records[existingAfIdx] = savedAf2;
    } else {
      const newRecordId = `rec_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      savedAf2 = {
        id: newRecordId,
        mode: isSubmissionMode ? 'submission' : 'manual',
        submissionId: parsedSubmissionId || null,
        schoolYearId: resolvedRecordSchoolYearId,
        teacherId: actorTeacherId || teacherId,
        recordedByTeacherId: actorTeacherId || teacherId || null,
        recordedByName: actorName || '',
        recordedAt: nowIso,
        updatedByTeacherId: null,
        updatedByName: '',
        learnerId: parsedLearnerId,
        learnerName: finalLearnerName,
        lrn: authoritativeLrn,
        level: authoritativeLevel,
        learningCenterId: authoritativeCenterId,
        learningCenter: authoritativeCenterName,
        centerName: authoritativeCenterName,
        moduleId: resolvedModuleId || null,
        learningAreaId: resolvedLearningAreaId,
        moduleCode: resolvedLearningStrandCode,
        moduleTitle: finalModuleTitle,
        strandName: finalStrandName,
        dateStarted: finalDateStarted,
        dateFinished: finalDateFinished,
        dateCompleted: finalDateFinished,
        preTestScore: finalPreScore,
        preTestTotal: finalPreTotal,
        postTestScore: finalPostScore,
        postTestTotal: finalPostTotal,
        otherActivities: trimmedActivities,
        selfAssessment: trimmedSelfAssessment,
        assessment: finalAssessment,
        moduleStatus: finalAssessment,
        remarks: trimmedRemarks,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      af2Records.unshift(savedAf2);
    }

    savedAf2 = await upsertAf2Record(savedAf2);

    // 2. Sync to database LearnerProgress and Submission if matching module exists
    // In submission mode, preserve original LearnerProgress preTestScore/postTestScore
    if (resolvedModuleId) {
      try {
        await upsertLearnerProgressForSchoolYear(
          parsedLearnerId,
          resolvedModuleId,
          resolvedRecordSchoolYearId,
          {
            createData: {
              completedSchoolYearId: finalAssessment === 'Mastered' ? resolvedRecordSchoolYearId : null,
              preTestScore: isSubmissionMode ? null : finalPreScore,
              postTestScore: isSubmissionMode ? null : finalPostScore,
              status: finalAssessment === 'Mastered' ? 'COMPLETED' : 'IN_PROGRESS',
              masteryStatus: finalAssessment === 'Mastered' ? 'MASTERED' : 'NOT_MASTERED',
              completedAt: finalDateFinished ? new Date(finalDateFinished) : null,
            },
            updateData: {
              ...(!isSubmissionMode && finalPreScore !== null ? { preTestScore: finalPreScore } : {}),
              ...(!isSubmissionMode && finalPostScore !== null ? { postTestScore: finalPostScore } : {}),
              status: finalAssessment === 'Mastered' ? 'COMPLETED' : 'IN_PROGRESS',
              masteryStatus: finalAssessment === 'Mastered' ? 'MASTERED' : 'NOT_MASTERED',
              ...(finalAssessment === 'Mastered' && resolvedRecordSchoolYearId
                ? { completedSchoolYearId: resolvedRecordSchoolYearId }
                : {}),
              ...(finalDateFinished ? { completedAt: new Date(finalDateFinished) } : {}),
            },
          }
        );

        await prisma.submission.updateMany({
          where: {
            learnerId: parsedLearnerId,
            moduleId: resolvedModuleId,
          },
          data: {
            status: 'Recorded',
            feedback: trimmedRemarks,
          },
        });
      } catch (dbErr) {
        console.warn('Could not sync progress/submissions to database table:', dbErr);
      }
    }

    // 3. Notify Admin that Teacher added/updated a learner record
    if (req.user?.role === 'TEACHER' || teacherId) {
      notifyLearnerRecordCreated({
        teacherId,
        learnerId: parsedLearnerId,
        moduleTitle: finalModuleTitle,
        recordId: savedAf2.id,
      }).catch((e) => console.error('[Records] notifyLearnerRecordCreated error:', e));

      logTeacherActivity({
        teacherId: teacherId || req.user?.profileId,
        type: existingAfIdx !== -1 ? 'RECORD_UPDATED' : 'RECORD_ADDED',
        activityTypeLabel: 'Added or Updated a Learner Record',
        relatedEntity: `${authoritativeLearnerName} — ${finalModuleTitle}`,
        description: `${existingAfIdx !== -1 ? 'Updated' : 'Added'} AF2 record for ${authoritativeLearnerName} in "${finalModuleTitle}" (${finalAssessment}).`,
        moduleId: resolvedModuleId || null,
        learnerId: parsedLearnerId,
        linkUrl: '/dashboard/records'
      });
    }

    res.status(201).json(savedAf2);
  } catch (err) {
    next(err);
  }
});

/**
 * PUT /api/records/:id
 * Update an existing performance record
 */
async function resolveLearningAreaForUpdate({ learningAreaId, strandName }) {
  const lookup = await loadLearningAreasLookup();
  return matchLearningAreaFromLookup(lookup, { learningAreaId, strandName });
}

router.put('/:id', authenticate, requireRole(['TEACHER', 'ADMIN']), async (req, res, next) => {
  try {
    const recordId = req.params.id;
    const teacherId = req.user.role === 'TEACHER' ? req.user.profileId : null;
    const updates = { ...req.body };

    // Validate requested schoolYearId if provided
    if (updates.schoolYearId !== undefined && updates.schoolYearId !== null && String(updates.schoolYearId).trim() !== '') {
      const { schoolYear: reqSy, error: syErr, status: sySt } = await validateSchoolYearParam(updates.schoolYearId);
      if (syErr) {
        return res.status(sySt).json({ error: syErr });
      }
      if (reqSy && reqSy.status !== 'ACTIVE') {
        return res.status(403).json({
          error: 'Cannot edit or update learning records from an archived school year. Archived records are view-only.',
        });
      }
    }

    // Never allow client payload to overwrite immutable ownership/relationship/schoolYear identifiers
    delete updates.id;
    delete updates.schoolYearId;
    delete updates.schoolYearName;
    delete updates.learnerId;
    delete updates.learnerName;
    delete updates.teacherId;
    delete updates.submissionId;
    delete updates.mode;

    // Validate Module Title if provided
    if (updates.moduleTitle !== undefined) {
      const trimmedTitle = String(updates.moduleTitle || '').trim();
      if (!trimmedTitle) {
        return res.status(400).json({ error: 'Module Title is required.' });
      }
      updates.moduleTitle = trimmedTitle;
    }

    // Automatically update learningAreaId & moduleCode from DB when Learning Strand changes
    if (updates.strandName !== undefined || updates.learningAreaId !== undefined) {
      const trimmedStrand = updates.strandName !== undefined ? String(updates.strandName || '').trim() : '';
      if (updates.strandName !== undefined && !trimmedStrand) {
        return res.status(400).json({ error: 'Learning Strand is required.' });
      }
      const matchedArea = await resolveLearningAreaForUpdate({
        learningAreaId: updates.learningAreaId,
        strandName: trimmedStrand,
      });
      if (matchedArea) {
        updates.learningAreaId = matchedArea.id;
        updates.strandName = matchedArea.name;
        updates.moduleCode = matchedArea.code;
      } else {
        if (trimmedStrand) updates.strandName = trimmedStrand;
        updates.learningAreaId = null;
        updates.moduleCode = null;
      }
    }

    // Validate Pre-Test and Post-Test scores (no negative scores, score <= total)
    const preErr = validateScorePairServer('Pre-Test', updates.preTestScore, updates.preTestTotal);
    if (preErr) {
      return res.status(400).json({ error: preErr });
    }
    const postErr = validateScorePairServer('Post-Test', updates.postTestScore, updates.postTestTotal);
    if (postErr) {
      return res.status(400).json({ error: postErr });
    }

    // Update in AF2 records MySQL table if matched directly by id
    const records = await readAf2Records();
    const idx = records.findIndex((r) => String(r.id) === String(recordId));
    if (idx !== -1) {
      // Server-side verification of the actual school year associated with this record
      const actualSy = await resolveActualRecordSchoolYear(records[idx]);
      if (actualSy && actualSy.status !== 'ACTIVE') {
        return res.status(403).json({
          error: 'Cannot edit or update learning records from an archived school year. Archived records are view-only.',
        });
      }

      // Validate dates if provided in update payload against the active school year
      const syForDateValidation = actualSy || (await getActiveSchoolYear());
      if (updates.dateStarted !== undefined || updates.dateFinished !== undefined || updates.dateCompleted !== undefined) {
        const nextStart = updates.dateStarted !== undefined ? updates.dateStarted : records[idx].dateStarted;
        const nextEnd =
          updates.dateFinished !== undefined
            ? updates.dateFinished
            : updates.dateCompleted !== undefined
              ? updates.dateCompleted
              : (records[idx].dateFinished || records[idx].dateCompleted);
        const dateCheck = validateLearningRecordDates({
          dateStarted: nextStart,
          dateFinished: nextEnd,
          schoolYear: syForDateValidation,
          requireBoth: false,
        });
        if (!dateCheck.valid) {
          return res.status(400).json({ error: dateCheck.error });
        }
        if (updates.dateStarted !== undefined) updates.dateStarted = dateCheck.dateStarted;
        if (updates.dateFinished !== undefined || updates.dateCompleted !== undefined) {
          updates.dateFinished = dateCheck.dateFinished;
          updates.dateCompleted = dateCheck.dateFinished;
        }
      }

      if (teacherId && records[idx].learnerId) {
        const targetLearner = await prisma.learner.findUnique({
          where: { id: Number(records[idx].learnerId) },
          select: { assignedTeacherId: true },
        });
        if (targetLearner && targetLearner.assignedTeacherId !== teacherId) {
          return res.status(403).json({ error: 'Learner is not assigned to you' });
        }
      }

      // Preserve original creator attribution and track who updated the record
      const origRecorderId = records[idx].recordedByTeacherId || records[idx].teacherId || null;
      let origRecorderName = records[idx].recordedByName || '';
      if (!origRecorderName && origRecorderId) {
        const origT = await prisma.teacher.findUnique({
          where: { id: Number(origRecorderId) },
          select: { fullName: true },
        });
        if (origT?.fullName) origRecorderName = origT.fullName;
      }
      const origRecordedAt = records[idx].recordedAt || records[idx].createdAt || '';
      const editorTeacherId = req.user?.role === 'TEACHER' ? req.user.profileId : null;
      const editorName =
        req.user?.teacherProfile?.fullName ||
        req.user?.adminProfile?.fullName ||
        req.user?.username ||
        '';

      delete updates.recordedByTeacherId;
      delete updates.recordedByName;
      delete updates.recordedAt;

      const finalAssessment = updates.assessment || updates.moduleStatus || records[idx].assessment || 'Mastered';
      records[idx] = {
        ...records[idx],
        ...updates,
        recordedByTeacherId: origRecorderId,
        recordedByName: origRecorderName,
        recordedAt: origRecordedAt,
        updatedByTeacherId: editorTeacherId,
        updatedByName: editorName,
        assessment: finalAssessment,
        moduleStatus: finalAssessment,
        selfAssessment:
          updates.selfAssessment !== undefined
            ? String(updates.selfAssessment || '').trim()
            : records[idx].selfAssessment || '',
        updatedAt: new Date().toISOString(),
      };
      records[idx] = await upsertAf2Record(records[idx]);

      // Also sync to LearnerProgress and Submission if moduleId is present
      const rec = records[idx];
      if (rec.learnerId && rec.moduleId) {
        try {
          await upsertLearnerProgressForSchoolYear(
            Number(rec.learnerId),
            Number(rec.moduleId),
            rec.schoolYearId || null,
            {
              createData: {
                preTestScore: rec.preTestScore != null && rec.preTestScore !== '' ? Number(rec.preTestScore) : null,
                postTestScore: rec.postTestScore != null && rec.postTestScore !== '' ? Number(rec.postTestScore) : null,
                masteryStatus: finalAssessment === 'Mastered' ? 'MASTERED' : 'NOT_MASTERED',
                status: finalAssessment === 'Mastered' ? 'COMPLETED' : 'IN_PROGRESS',
                completedAt: rec.dateFinished ? new Date(rec.dateFinished) : null,
              },
              updateData: {
                ...(rec.preTestScore != null && rec.preTestScore !== '' ? { preTestScore: Number(rec.preTestScore) } : {}),
                ...(rec.postTestScore != null && rec.postTestScore !== '' ? { postTestScore: Number(rec.postTestScore) } : {}),
                masteryStatus: finalAssessment === 'Mastered' ? 'MASTERED' : 'NOT_MASTERED',
                status: finalAssessment === 'Mastered' ? 'COMPLETED' : 'IN_PROGRESS',
                ...(rec.dateFinished ? { completedAt: new Date(rec.dateFinished) } : {}),
              },
            }
          );

          await prisma.submission.updateMany({
            where: {
              learnerId: Number(rec.learnerId),
              moduleId: Number(rec.moduleId),
            },
            data: {
              status: finalAssessment,
              feedback: rec.remarks ? String(rec.remarks).trim() : '',
            },
          });
        } catch {
          // Ignore if no matching progress row
        }
      }

      if (req.user?.role === 'TEACHER' || teacherId) {
        notifyLearnerRecordCreated({
          teacherId,
          learnerId: records[idx].learnerId,
          moduleTitle: records[idx].moduleTitle,
          recordId: records[idx].id,
        }).catch((e) => console.error('[Records] notifyLearnerRecordCreated error:', e));

        logTeacherActivity({
          teacherId: teacherId || req.user?.profileId || records[idx].teacherId,
          type: 'RECORD_UPDATED',
          activityTypeLabel: 'Added or Updated a Learner Record',
          relatedEntity: `${records[idx].learnerName || 'Learner'} — ${records[idx].moduleTitle || 'Module'}`,
          description: `Updated AF2 record for ${records[idx].learnerName || 'Learner'} in "${records[idx].moduleTitle || 'Module'}" (${finalAssessment}).`,
          moduleId: records[idx].moduleId || null,
          learnerId: records[idx].learnerId || null,
          linkUrl: '/dashboard/records'
        });
      }

      return res.json(records[idx]);
    }

    // If it's a progress_ record from database
    if (String(recordId).startsWith('prog_')) {
      const pId = parseInt(recordId.replace('prog_', ''), 10);
      if (!isNaN(pId)) {
        const existingProgress = await prisma.learnerProgress.findUnique({
          where: { id: pId },
          include: {
            learner: { include: { learningCenter: true } },
            module: { include: { learningArea: true } },
          },
        });

        if (!existingProgress) {
          return res.status(404).json({ error: 'Record not found' });
        }

        const actualProgSy = await resolveActualRecordSchoolYear(existingProgress);
        if (actualProgSy && actualProgSy.status !== 'ACTIVE') {
          return res.status(403).json({
            error: 'Cannot edit or update learning records from an archived school year. Archived records are view-only.',
          });
        }

        if (teacherId && existingProgress.learner?.assignedTeacherId !== teacherId) {
          return res.status(403).json({ error: 'Learner is not assigned to you' });
        }

        // Validate dates against the active school year
        const syForProgDate = actualProgSy || (await getActiveSchoolYear());
        if (updates.dateStarted !== undefined || updates.dateFinished !== undefined || updates.dateCompleted !== undefined) {
          const dateCheck = validateLearningRecordDates({
            dateStarted: updates.dateStarted,
            dateFinished: updates.dateFinished !== undefined ? updates.dateFinished : updates.dateCompleted,
            schoolYear: syForProgDate,
            requireBoth: false,
          });
          if (!dateCheck.valid) {
            return res.status(400).json({ error: dateCheck.error });
          }
          if (updates.dateStarted !== undefined) updates.dateStarted = dateCheck.dateStarted;
          if (updates.dateFinished !== undefined || updates.dateCompleted !== undefined) {
            updates.dateFinished = dateCheck.dateFinished;
            updates.dateCompleted = dateCheck.dateFinished;
          }
        }

        const updateData = {};
        if (updates.preTestScore !== undefined && updates.preTestScore !== null && updates.preTestScore !== '') {
          updateData.preTestScore = Number(updates.preTestScore);
        }
        if (updates.postTestScore !== undefined && updates.postTestScore !== null && updates.postTestScore !== '') {
          updateData.postTestScore = Number(updates.postTestScore);
        }
        if (updates.assessment) {
          updateData.masteryStatus = updates.assessment === 'Mastered' ? 'MASTERED' : 'NOT_MASTERED';
          updateData.status = updates.assessment === 'Mastered' ? 'COMPLETED' : 'IN_PROGRESS';
        }
        if (updates.dateFinished) {
          updateData.completedAt = new Date(updates.dateFinished);
        }

        const updatedProgress = await prisma.learnerProgress.update({
          where: { id: pId },
          data: updateData,
        });

        const finalAssessment =
          updates.assessment ||
          updates.moduleStatus ||
          (updatedProgress.masteryStatus === 'MASTERED' ? 'Mastered' : 'Not Mastered');

        // Also sync submission status & feedback for this learner and module
        try {
          await prisma.submission.updateMany({
            where: {
              learnerId: existingProgress.learnerId,
              moduleId: existingProgress.moduleId,
            },
            data: {
              status: finalAssessment,
              feedback: updates.remarks !== undefined ? String(updates.remarks || '').trim() : undefined,
            },
          });
        } catch {
          // Ignore submission update error
        }

        // Also sync/upsert in af2_records MySQL table so remarks, otherActivities, dateStarted, dateFinished, preTestTotal, postTestTotal persist
        const afIdx = records.findIndex(
          (r) =>
            Number(r.learnerId) === existingProgress.learnerId &&
            (Number(r.moduleId) === existingProgress.moduleId ||
              (r.moduleTitle &&
                existingProgress.module?.title &&
                r.moduleTitle.trim().toLowerCase() === existingProgress.module.title.trim().toLowerCase()))
        );

        if (afIdx !== -1) {
          records[afIdx] = {
            ...records[afIdx],
            ...updates,
            moduleId: existingProgress.moduleId,
            assessment: finalAssessment,
            moduleStatus: finalAssessment,
            selfAssessment:
              updates.selfAssessment !== undefined
                ? String(updates.selfAssessment || '').trim()
                : records[afIdx].selfAssessment || '',
            updatedAt: new Date().toISOString(),
          };
          await upsertAf2Record(records[afIdx]);
        } else {
          const lrnObj = existingProgress.learner;
          const modObj = existingProgress.module;
          await upsertAf2Record({
            id: `af2_prog_${pId}`,
            teacherId: teacherId || lrnObj?.assignedTeacherId || null,
            learnerId: existingProgress.learnerId,
            learnerName: lrnObj ? formatLearnerName(lrnObj) : '',
            lrn: lrnObj?.lrn || '',
            level: lrnObj?.level === 'JUNIOR' ? 'A&E Junior High' : 'A&E Elementary',
            learningCenterId: lrnObj?.learningCenterId || null,
            learningCenter: lrnObj?.learningCenter?.name || '',
            centerName: lrnObj?.learningCenter?.name || '',
            moduleId: existingProgress.moduleId,
            moduleCode: updates.moduleCode || modObj?.learningArea?.code || modObj?.code || '',
            moduleTitle: updates.moduleTitle || modObj?.title || 'Learning Module',
            strandName: updates.strandName || modObj?.learningArea?.name || '',
            schoolYearId: syForProgDate?.id || existingProgress.completedSchoolYearId || existingProgress.schoolYearId || null,
            schoolYearName: syForProgDate?.name || '',
            dateStarted: updates.dateStarted || '',
            dateFinished: updates.dateFinished || '',
            dateCompleted: updates.dateFinished || updates.dateCompleted || '',
            preTestScore: updatedProgress.preTestScore,
            preTestTotal: updates.preTestTotal != null && updates.preTestTotal !== '' ? Number(updates.preTestTotal) : null,
            postTestScore: updatedProgress.postTestScore,
            postTestTotal: updates.postTestTotal != null && updates.postTestTotal !== '' ? Number(updates.postTestTotal) : null,
            otherActivities: updates.otherActivities || '',
            selfAssessment: updates.selfAssessment !== undefined ? String(updates.selfAssessment || '').trim() : '',
            assessment: finalAssessment,
            moduleStatus: finalAssessment,
            remarks: updates.remarks || '',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          });
        }

        if (req.user?.role === 'TEACHER' || teacherId) {
          notifyLearnerRecordCreated({
            teacherId,
            learnerId: existingProgress.learnerId,
            moduleTitle: existingProgress.module?.title || 'Learning Module',
            recordId: recordId,
          }).catch((e) => console.error('[Records] notifyLearnerRecordCreated error:', e));
        }

        return res.json({ id: recordId, ...updatedProgress, ...updates });
      }
    }

    res.status(404).json({ error: 'Record not found' });
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /api/records/:id
 * Delete a performance record
 */
router.delete('/:id', authenticate, requireRole(['TEACHER', 'ADMIN']), async (req, res, next) => {
  try {
    const recordId = req.params.id;
    const teacherId = req.user.role === 'TEACHER' ? req.user.profileId : null;

    // Check AF2 records
    const records = await readAf2Records();
    const targetAf = records.find((r) => String(r.id) === String(recordId));
    if (targetAf) {
      // Server-side verification of the actual school year associated with this record
      const actualSy = await resolveActualRecordSchoolYear(targetAf);
      if (actualSy && actualSy.status !== 'ACTIVE') {
        return res.status(403).json({
          error: 'Cannot delete learning records from an archived school year. Archived records are view-only.',
        });
      }

      if (teacherId && targetAf.learnerId) {
        const targetLearner = await prisma.learner.findUnique({
          where: { id: Number(targetAf.learnerId) },
          select: { assignedTeacherId: true },
        });
        if (targetLearner && targetLearner.assignedTeacherId !== teacherId) {
          return res.status(403).json({ error: 'Learner is not assigned to you' });
        }
      }
      await deleteAf2RecordById(recordId);

      if (targetAf.learnerId && targetAf.moduleId) {
        await prisma.submission
          .updateMany({
            where: {
              learnerId: Number(targetAf.learnerId),
              moduleId: Number(targetAf.moduleId),
            },
            data: { status: 'SUBMITTED' },
          })
          .catch(() => {});
        await prisma.learnerProgress
          .updateMany({
            where: {
              learnerId: Number(targetAf.learnerId),
              moduleId: Number(targetAf.moduleId),
            },
            data: { masteryStatus: 'NOT_EVALUATED' },
          })
          .catch(() => {});
      }

      return res.status(204).send();
    }

    // Check database progress
    if (String(recordId).startsWith('prog_')) {
      const pId = parseInt(recordId.replace('prog_', ''), 10);
      if (!isNaN(pId)) {
        const existingProgress = await prisma.learnerProgress.findUnique({
          where: { id: pId },
          include: {
            learner: { select: { assignedTeacherId: true } },
            module: { select: { title: true, schoolYearId: true } },
          },
        });
        if (!existingProgress) {
          return res.status(404).json({ error: 'Record not found' });
        }
        const actualProgSy = await resolveActualRecordSchoolYear(existingProgress);
        if (actualProgSy && actualProgSy.status !== 'ACTIVE') {
          return res.status(403).json({
            error: 'Cannot delete learning records from an archived school year. Archived records are view-only.',
          });
        }
        if (teacherId && existingProgress.learner?.assignedTeacherId !== teacherId) {
          return res.status(403).json({ error: 'Learner is not assigned to you' });
        }

        await prisma.learnerProgress.delete({ where: { id: pId } }).catch(() => {});

        // Also remove any corresponding AF2 record so it does not reappear
        if (existingProgress) {
          const toDelete = records.filter(
            (r) =>
              Number(r.learnerId) === existingProgress.learnerId &&
              (Number(r.moduleId) === existingProgress.moduleId ||
                (r.moduleTitle &&
                  existingProgress.module?.title &&
                  r.moduleTitle.trim().toLowerCase() === existingProgress.module.title.trim().toLowerCase()))
          );
          for (const recToDel of toDelete) {
            await deleteAf2RecordById(recToDel.id);
          }
        }
        return res.status(204).send();
      }
    }

    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

export default router;
