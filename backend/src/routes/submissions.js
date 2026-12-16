import { Router } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import prisma from '../config/prisma.js';
import { optionalAuth, authenticate, requireRole } from '../middleware/authMiddleware.js';
import { handleSubmissionImageUpload } from '../middleware/uploadMiddleware.js';
import { persistUploadedFileToDb } from '../utils/fileStore.js';
import { syncLearnerModuleProgress } from '../utils/progressCalculator.js';
import { notifyActivitySubmitted } from '../services/notificationService.js';
import { evaluateAndAwardAchievements } from '../services/achievementService.js';
import {
  getActiveSchoolYear,
  resolveSchoolYear,
  isArchivedSchoolYear,
  getTeacherSchoolYearAssignment,
  isTeacherAssignmentActive,
  getLearnerSchoolYearAssignment,
  isLearnerAssignmentActive,
  findLearnerProgressForSchoolYear,
  upsertLearnerProgressForSchoolYear,
} from '../utils/schoolYearHelper.js';
import { parseManilaDeadline, isSubmissionDeadlinePassed, toManilaDateKey } from '../utils/dateUtils.js';
import { logTeacherActivity } from '../utils/teacherActivityLogger.js';
import {
  evaluateLearnerModuleStatus,
  evaluateSubmissionStatus,
  isValidCompletedSubmission,
} from '../utils/moduleProgressStatus.js';
import {
  readAf2Records,
  upsertAf2Record,
  findSavedRecordForSubmission,
} from '../utils/af2RecordStore.js';
import { getAttemptSnapshot } from '../utils/attemptSnapshotStore.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BACKEND_ROOT = path.join(__dirname, '../..');

async function syncAf2Record(recordData) {
  try {
    const records = await readAf2Records();

    const existingIdx = records.findIndex(
      (r) =>
        (Number(r.learnerId) === Number(recordData.learnerId) ||
         (r.learnerName && r.learnerName.toLowerCase() === (recordData.learnerName || '').toLowerCase())) &&
        (Number(r.moduleId) === Number(recordData.moduleId) ||
         (r.moduleTitle && r.moduleTitle.toLowerCase() === (recordData.moduleTitle || '').toLowerCase()))
    );

    const payload =
      existingIdx !== -1
        ? {
            ...records[existingIdx],
            ...recordData,
            updatedAt: new Date().toISOString(),
          }
        : {
            id: `af2_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
            ...recordData,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };

    await upsertAf2Record(payload);
  } catch (err) {
    console.warn('Could not sync AF2 record to MySQL:', err);
  }
}

const router = Router();

function inferFileTypeInfo(fileNameOrUrl = '', rawMime = '') {
  const target = String(fileNameOrUrl || '').toLowerCase().split('?')[0];
  const mime = String(rawMime || '').toLowerCase();

  if (target.endsWith('.pdf') || mime === 'application/pdf') {
    return { fileType: 'PDF Document', mimeType: 'application/pdf', ext: 'PDF', isPdf: true, isImage: false };
  }
  if (target.endsWith('.png') || mime === 'image/png') {
    return { fileType: 'PNG Image', mimeType: 'image/png', ext: 'PNG', isPdf: false, isImage: true };
  }
  if (target.endsWith('.webp') || mime === 'image/webp') {
    return { fileType: 'WEBP Image', mimeType: 'image/webp', ext: 'WEBP', isPdf: false, isImage: true };
  }
  if (target.endsWith('.gif') || mime === 'image/gif') {
    return { fileType: 'GIF Image', mimeType: 'image/gif', ext: 'GIF', isPdf: false, isImage: true };
  }
  if (target.endsWith('.jpg') || target.endsWith('.jpeg') || mime === 'image/jpeg') {
    return { fileType: 'JPG Image', mimeType: 'image/jpeg', ext: 'JPG', isPdf: false, isImage: true };
  }
  return { fileType: 'Image / Document', mimeType: rawMime || 'application/octet-stream', ext: 'FILE', isPdf: false, isImage: true };
}

function resolveDiskFilePath(fileUrl) {
  if (!fileUrl || typeof fileUrl !== 'string') return null;
  if (fileUrl.startsWith('http://') || fileUrl.startsWith('https://') || fileUrl.startsWith('data:')) {
    return null;
  }
  const cleanRel = fileUrl.replace(/^\/+/, '');
  const candidate1 = path.join(BACKEND_ROOT, cleanRel);
  if (fs.existsSync(candidate1)) return candidate1;
  const candidate2 = path.join(process.cwd(), cleanRel);
  if (fs.existsSync(candidate2)) return candidate2;
  const candidate3 = path.join(BACKEND_ROOT, 'uploads/submissions', cleanRel);
  if (fs.existsSync(candidate3)) return candidate3;
  const candidate4 = path.join(BACKEND_ROOT, 'uploads/modules', cleanRel);
  if (fs.existsSync(candidate4)) return candidate4;
  return null;
}

function enrichFileItem(rawFile, index = 0, fallbackDate = null) {
  const fileUrl = String(rawFile?.fileUrl || rawFile?.url || '').trim();
  const fallbackName = fileUrl
    ? decodeURIComponent(fileUrl.split('/').pop().split('?')[0])
    : `Activity ${index + 1}.jpg`;
  const fileName = String(rawFile?.fileName || rawFile?.name || fallbackName).trim() || fallbackName;
  const typeInfo = inferFileTypeInfo(fileName || fileUrl, rawFile?.fileType || rawFile?.mimeType || rawFile?.type);

  let fileSize = rawFile?.fileSize || rawFile?.size || null;
  if ((!fileSize || Number(fileSize) <= 0) && fileUrl) {
    try {
      const diskPath = resolveDiskFilePath(fileUrl);
      if (diskPath) {
        const stat = fs.statSync(diskPath);
        if (stat && stat.size > 0) {
          fileSize = stat.size;
        }
      }
    } catch {}
  }

  return {
    id: rawFile?.id || `file_${index + 1}`,
    fileName,
    fileUrl,
    fileType: typeInfo.fileType,
    mimeType: typeInfo.mimeType,
    ext: typeInfo.ext,
    isPdf: typeInfo.isPdf,
    isImage: typeInfo.isImage,
    fileSize: fileSize ? Number(fileSize) : null,
    submittedAt: rawFile?.submittedAt || rawFile?.uploadedAt || fallbackDate || null,
  };
}

function extractFilesFromSubmissionRow(s) {
  const extracted = [];
  const seenKeys = new Set();

  function addCandidate(candidate, fallbackDate) {
    const url = String(candidate?.fileUrl || candidate?.url || '').trim();
    const name = String(candidate?.fileName || candidate?.name || '').trim();
    if (!url && !name) return;
    const dedupeKey = url ? url.toLowerCase() : name.toLowerCase();
    if (seenKeys.has(dedupeKey)) return;
    seenKeys.add(dedupeKey);
    extracted.push(enrichFileItem(candidate, extracted.length, fallbackDate));
  }

  // 1. Check if s.content stores structured JSON with files
  if (s.content && typeof s.content === 'string') {
    const trimmed = s.content.trim();
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        const list = Array.isArray(parsed)
          ? parsed
          : Array.isArray(parsed?.files)
          ? parsed.files
          : [];
        for (const item of list) {
          addCandidate(item, s.submittedAt);
        }
      } catch {}
    }
  }

  // 2. Ensure primary fileUrl / fileName on the row is included
  if (s.fileUrl || s.fileName) {
    addCandidate(
      {
        fileUrl: s.fileUrl || '',
        fileName: s.fileName || '',
        submittedAt: s.submittedAt,
      },
      s.submittedAt
    );
  }

  return extracted;
}

function extractPlainContent(contentVal) {
  if (!contentVal || typeof contentVal !== 'string') return '';
  const trimmed = contentVal.trim();
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return String(parsed.text || parsed.notes || '');
      }
      return '';
    } catch {}
  }
  return contentVal;
}

function formatLearnerProgramLevel(rawLevel) {
  if (rawLevel === 'ELEMENTARY' || rawLevel === 'A&E Elementary') {
    return 'A&E Elementary';
  }
  if (
    rawLevel === 'JUNIOR' ||
    rawLevel === 'A&E Junior' ||
    rawLevel === 'A&E Junior High' ||
    String(rawLevel || '').toUpperCase().includes('JUN')
  ) {
    return 'A&E Junior High';
  }
  return rawLevel || 'A&E Elementary';
}

// Helper to format submission record (supports single row or grouped rows for a learner+module)
function formatSubmission(s, groupedFiles = null, relatedIds = null, af2Records = null) {
  const displayLevel = formatLearnerProgramLevel(s.learner?.level);

  const files = Array.isArray(groupedFiles) && groupedFiles.length > 0
    ? groupedFiles.map((f, idx) => enrichFileItem(f, idx, s.submittedAt))
    : extractFilesFromSubmissionRow(s);

  const primaryFile = files[0] || null;
  const relIds = Array.isArray(relatedIds) && relatedIds.length > 0 ? relatedIds : [s.id];
  const allAf2 = Array.isArray(af2Records) ? af2Records : [];
  const savedRecord = findSavedRecordForSubmission(allAf2, {
    learnerId: s.learnerId,
    moduleId: s.moduleId,
    moduleTitle: s.module?.title,
    submissionIds: relIds,
  });

  const af2Eval = String(savedRecord?.assessment || savedRecord?.moduleStatus || '').trim();
  const isEvaluated = af2Eval === 'Mastered' || af2Eval === 'Not Mastered';
  const subStatus = evaluateSubmissionStatus({
    af2Record: savedRecord,
    module: s.module || null,
    submissions: [{ ...s, files }],
  });
  const isRecorded = subStatus.isRecorded && isEvaluated;
  const recordTrackingStatus = isRecorded ? 'Recorded' : 'Not Recorded';
  const evaluationStatus = isEvaluated ? af2Eval : '';
  const savedRemarks = savedRecord?.remarks
    ? String(savedRecord.remarks).trim()
    : s.feedback || '';

  const moduleDateEnded = s.module?.dateEnded ? s.module.dateEnded.toISOString().split('T')[0] : null;
  const isSubmissionClosed = Boolean(moduleDateEnded && isSubmissionDeadlinePassed(moduleDateEnded));
  const isDraftStatus = String(s.status || '').trim().toUpperCase() === 'DRAFT';

  return {
    id: s.id,
    submissionId: s.id,
    hasSubmitted: !isDraftStatus,
    isRecorded,
    existingRecordId: savedRecord?.id || null,
    evaluationStatus,
    otherActivities: savedRecord?.otherActivities || '',
    relatedSubmissionIds: relIds,
    moduleId: s.moduleId,
    moduleTitle: s.module?.title || 'Learning Module',
    dateEnded: moduleDateEnded,
    isSubmissionClosed,
    learnerId: s.learnerId,
    learnerName: s.learner?.fullName || 'Learner',
    lrn: s.learner?.lrn || '—',
    programLevel: displayLevel,
    activity: s.title || s.module?.title || 'Module Activity Output',
    title: s.title || 'Module Activity Output',
    fileUrl: primaryFile?.fileUrl || s.fileUrl || '',
    fileName: primaryFile?.fileName || s.fileName || '',
    fileType: primaryFile?.fileType || '',
    fileSize: primaryFile?.fileSize || null,
    files,
    fileCount: files.length,
    content: extractPlainContent(s.content),
    grade: s.grade ? Number(s.grade) : null,
    feedback: savedRemarks,
    teacherRemarks: savedRemarks,
    remarks: savedRemarks,
    status: recordTrackingStatus,
    isReviewFinalized: isRecorded,
    dateSubmitted: s.submittedAt ? s.submittedAt.toISOString().split('T')[0] : '',
    submittedAt: s.submittedAt,
    updatedAt: s.updatedAt,
  };
}

// Group raw submission rows by (moduleId, learnerId) so each learner has exactly ONE submission per module
// while preserving all uploaded files in chronological upload order.
function groupSubmissionsByLearnerAndModule(rows, af2Records = null) {
  const groups = new Map();
  const resolvedAf2 = Array.isArray(af2Records) ? af2Records : [];

  // Sort oldest-first when collecting files so Activity 1, Activity 2, Activity 3 stay in upload order
  const chronological = [...(rows || [])]
    .filter(isValidCompletedSubmission)
    .sort((a, b) => new Date(a.submittedAt || 0).getTime() - new Date(b.submittedAt || 0).getTime());

  for (const row of chronological) {
    const key = `${row.moduleId}_${row.learnerId}`;
    const rowFiles = extractFilesFromSubmissionRow(row);

    if (!groups.has(key)) {
      groups.set(key, {
        primaryRow: { ...row },
        files: [...rowFiles],
        seenFileKeys: new Set(
          rowFiles.map((f) => (f.fileUrl ? f.fileUrl.toLowerCase() : f.fileName.toLowerCase()))
        ),
        relatedIds: [row.id],
      });
    } else {
      const grp = groups.get(key);
      grp.relatedIds.push(row.id);

      for (const f of rowFiles) {
        const fKey = f.fileUrl ? f.fileUrl.toLowerCase() : f.fileName.toLowerCase();
        if (!grp.seenFileKeys.has(fKey)) {
          grp.seenFileKeys.add(fKey);
          grp.files.push({
            ...f,
            id: `file_${grp.files.length + 1}`,
          });
        }
      }

      // Keep latest submission timestamp
      if (row.submittedAt && new Date(row.submittedAt) > new Date(grp.primaryRow.submittedAt || 0)) {
        grp.primaryRow.submittedAt = row.submittedAt;
      }
      if (row.updatedAt && new Date(row.updatedAt) > new Date(grp.primaryRow.updatedAt || 0)) {
        grp.primaryRow.updatedAt = row.updatedAt;
      }

      if (row.feedback && String(row.feedback).trim()) {
        grp.primaryRow.feedback = row.feedback;
      }
      if (row.grade != null) {
        grp.primaryRow.grade = row.grade;
      }
    }
  }

  // Return sorted by latest submittedAt descending
  return Array.from(groups.values())
    .sort(
      (a, b) =>
        new Date(b.primaryRow.submittedAt || 0).getTime() -
        new Date(a.primaryRow.submittedAt || 0).getTime()
    )
    .map((grp) => formatSubmission(grp.primaryRow, grp.files, grp.relatedIds, resolvedAf2));
}

async function buildAttemptReviewDetails(attempt) {
  if (!attempt) return null;

  // 1. Prefer immutable submission snapshot (preserved even if teacher later edits module)
  const snapshot = await getAttemptSnapshot(attempt.id);
  if (snapshot && Array.isArray(snapshot.questions) && snapshot.questions.length > 0) {
    return {
      available: true,
      fromSnapshot: true,
      attemptId: attempt.id,
      submittedAt: attempt.submittedAt || snapshot.submittedAt || null,
      score: attempt.score != null ? Number(attempt.score) : Number(snapshot.score ?? 0),
      maxScore:
        attempt.maxScore != null && Number(attempt.maxScore) > 0
          ? Number(attempt.maxScore)
          : Number(snapshot.maxScore ?? snapshot.questions.length),
      questions: snapshot.questions,
    };
  }

  // 2. Fallback to stored LearnerAnswer rows + current Assessment questions for legacy attempts
  const answersList = Array.isArray(attempt.answers) ? attempt.answers : [];
  const questionsList = Array.isArray(attempt.assessment?.questions) ? attempt.assessment.questions : [];
  if (answersList.length === 0 || questionsList.length === 0) {
    return {
      available: false,
      attemptId: attempt.id,
      submittedAt: attempt.submittedAt || null,
      reason: 'Detailed answer history is not available for this assessment attempt.',
      questions: [],
    };
  }

  const answerByQuestionId = new Map(answersList.map((a) => [Number(a.questionId), a]));
  const hasMatchedAnswers = questionsList.some((q) => answerByQuestionId.has(Number(q.id)));
  if (!hasMatchedAnswers) {
    return {
      available: false,
      attemptId: attempt.id,
      submittedAt: attempt.submittedAt || null,
      reason: 'Detailed answer history is not available because the original assessment questions were modified.',
      questions: [],
    };
  }

  const reconstructed = questionsList.map((q, idx) => {
    const ans = answerByQuestionId.get(Number(q.id)) || null;
    const opts = Array.isArray(q.options) ? q.options : [];
    const correctOpt = opts.find((o) => Boolean(o.isCorrect));
    return {
      questionId: q.id,
      questionNumber: idx + 1,
      questionText: q.questionText,
      points: q.points || 1,
      correctOptionId: correctOpt ? correctOpt.id : null,
      selectedOptionId: ans?.selectedOptionId ?? null,
      isCorrect: Boolean(ans?.isCorrect),
      correctFeedback: q.correctFeedback || q.explanation || null,
      incorrectFeedback: q.incorrectFeedback || q.explanation || null,
      options: opts.map((o) => ({
        id: o.id,
        optionText: o.optionText,
        isCorrect: Boolean(o.isCorrect),
      })),
    };
  });

  return {
    available: true,
    fromSnapshot: false,
    attemptId: attempt.id,
    submittedAt: attempt.submittedAt || null,
    score: attempt.score != null ? Number(attempt.score) : 0,
    maxScore:
      attempt.maxScore != null && Number(attempt.maxScore) > 0
        ? Number(attempt.maxScore)
        : reconstructed.length,
    questions: reconstructed,
  };
}

// Helper to retrieve actual Pre-Test and Post-Test scores (and optional answer details) for a specific learner & module
async function getLearnerAssessmentScores(learnerId, moduleId, { includeDetails = false } = {}) {
  let preTestScore = null;
  let preTestTotal = null;
  let postTestScore = null;
  let postTestTotal = null;
  let preTestDetails = null;
  let postTestDetails = null;

  const parsedLearnerId = parseInt(learnerId, 10);
  const parsedModuleId = parseInt(moduleId, 10);

  if (isNaN(parsedLearnerId) || isNaN(parsedModuleId)) {
    return {
      preTestScore,
      preTestTotal,
      postTestScore,
      postTestTotal,
      ...(includeDetails ? { preTestDetails, postTestDetails } : {}),
    };
  }

  // 1. Check assessment attempts in DB for this learner & module
  try {
    const attempts = await prisma.assessmentAttempt.findMany({
      where: {
        learnerId: parsedLearnerId,
        assessment: { moduleId: parsedModuleId },
      },
      include: {
        assessment: {
          select: {
            id: true,
            type: true,
            _count: { select: { questions: true } },
            ...(includeDetails
              ? {
                  questions: {
                    orderBy: { sortOrder: 'asc' },
                    include: {
                      options: {
                        orderBy: { sortOrder: 'asc' },
                      },
                    },
                  },
                }
              : {}),
          },
        },
        ...(includeDetails
          ? {
              answers: true,
            }
          : {}),
      },
      orderBy: { submittedAt: 'desc' },
    });

    for (const att of attempts) {
      const type = att.assessment?.type;
      const qCount = att.assessment?._count?.questions;
      const rawScore = att.score != null ? Number(att.score) : null;
      const rawMax = att.maxScore != null && Number(att.maxScore) > 0
        ? Number(att.maxScore)
        : (qCount && qCount > 0 ? qCount : 10);

      if (type === 'PRE_TEST' && preTestScore === null && rawScore !== null) {
        preTestScore = rawScore;
        preTestTotal = rawMax;
        if (includeDetails) {
          preTestDetails = await buildAttemptReviewDetails(att);
        }
      } else if (type === 'POST_TEST' && postTestScore === null && rawScore !== null) {
        postTestScore = rawScore;
        postTestTotal = rawMax;
        if (includeDetails) {
          postTestDetails = await buildAttemptReviewDetails(att);
        }
      }
    }
  } catch (err) {
    console.warn('Error fetching assessment attempts for scores:', err);
  }

  // 2. Check LearnerProgress in DB if either score is still missing
  try {
    const activeSyForScores = await getActiveSchoolYear();
    const progress = await findLearnerProgressForSchoolYear(
      parsedLearnerId,
      parsedModuleId,
      activeSyForScores?.id || null
    );

    if (progress) {
      if (preTestScore === null && progress.preTestScore != null) {
        preTestScore = Number(progress.preTestScore);
        if (includeDetails && !preTestDetails) {
          preTestDetails = {
            available: false,
            reason: 'Detailed answer history is not available for this assessment attempt.',
            questions: [],
          };
        }
      }
      if (postTestScore === null && progress.postTestScore != null) {
        postTestScore = Number(progress.postTestScore);
        if (includeDetails && !postTestDetails) {
          postTestDetails = {
            available: false,
            reason: 'Detailed answer history is not available for this assessment attempt.',
            questions: [],
          };
        }
      }
    }
  } catch (err) {
    console.warn('Error fetching learner progress for scores:', err);
  }

  // 3. Fallback to AF2 records JSON if still missing
  try {
    const af2Records = await readAf2Records();
    const af2 = af2Records.find(
      (r) => Number(r.learnerId) === parsedLearnerId && Number(r.moduleId) === parsedModuleId
    );
    if (af2) {
      if (preTestScore === null && af2.preTestScore != null && af2.preTestScore !== '') {
        preTestScore = Number(af2.preTestScore);
        if (af2.preTestTotal != null && af2.preTestTotal !== '') {
          preTestTotal = Number(af2.preTestTotal);
        }
      }
      if (postTestScore === null && af2.postTestScore != null && af2.postTestScore !== '') {
        postTestScore = Number(af2.postTestScore);
        if (af2.postTestTotal != null && af2.postTestTotal !== '') {
          postTestTotal = Number(af2.postTestTotal);
        }
      }
    }
  } catch (err) {
    console.warn('Error reading AF2 records for assessment scores:', err);
  }

  // 4. Default totals based on module questions count if available
  if (preTestTotal === null || postTestTotal === null) {
    try {
      const assessments = await prisma.assessment.findMany({
        where: { moduleId: parsedModuleId },
        include: { _count: { select: { questions: true } } },
      });
      for (const ass of assessments) {
        const count = ass._count?.questions;
        if (count && count > 0) {
          if (ass.type === 'PRE_TEST' && preTestTotal === null) preTestTotal = count;
          if (ass.type === 'POST_TEST' && postTestTotal === null) postTestTotal = count;
        }
      }
    } catch {}
  }

  if (preTestTotal === null) preTestTotal = 10;
  if (postTestTotal === null) postTestTotal = 10;

  return {
    preTestScore,
    preTestTotal,
    postTestScore,
    postTestTotal,
    ...(includeDetails ? { preTestDetails, postTestDetails } : {}),
  };
}

// ---------------------
// GET /api/submissions/learner-progress
// Authoritative learner-specific module progress & activity checklist for Teacher/Admin
// ---------------------
router.get('/learner-progress', authenticate, requireRole(['ADMIN', 'TEACHER']), async (req, res, next) => {
  try {
    const moduleId = parseInt(req.query.moduleId, 10);
    const learnerId = parseInt(req.query.learnerId, 10);
    if (isNaN(moduleId) || isNaN(learnerId)) {
      return res.status(400).json({ error: 'Valid moduleId and learnerId are required' });
    }

    const [learner, moduleObj] = await Promise.all([
      prisma.learner.findUnique({
        where: { id: learnerId },
        include: { learningCenter: true, assignedTeacher: true },
      }),
      prisma.module.findUnique({
        where: { id: moduleId },
        include: {
          learningArea: true,
          assessments: {
            select: { id: true, type: true, title: true, _count: { select: { questions: true } } },
          },
          _count: { select: { pages: true } },
        },
      }),
    ]);

    if (!learner) return res.status(404).json({ error: 'Learner not found' });
    if (!moduleObj) return res.status(404).json({ error: 'Module not found' });

    if (req.user.role === 'TEACHER') {
      const allowedTeacherIds = [req.user.profileId, req.user.userId, req.user.id]
        .filter((v) => v != null && !isNaN(Number(v)))
        .map(Number);
      const teacherCenterId = req.user.teacherProfile?.learningCenterId;

      const isLearnerAssigned =
        allowedTeacherIds.includes(Number(learner.assignedTeacherId)) ||
        (teacherCenterId && learner.learningCenterId === teacherCenterId && !learner.assignedTeacherId);
      if (!isLearnerAssigned) {
        return res.status(403).json({ error: 'Access denied. Learner is not assigned to you.' });
      }
      if (!allowedTeacherIds.includes(Number(moduleObj.teacherId))) {
        return res.status(403).json({ error: 'Access denied. Module is not owned by you.' });
      }
    }

    const activeSyForView = await getActiveSchoolYear();
    const [assignment, learnerProgress, attempts, submissions] = await Promise.all([
      prisma.moduleAssignment.findFirst({
        where: {
          moduleId,
          learnerId,
          ...(activeSyForView ? { schoolYearId: activeSyForView.id } : {}),
        },
      }).catch(() => null),
      findLearnerProgressForSchoolYear(learnerId, moduleId, activeSyForView?.id || null).catch(() => null),
      prisma.assessmentAttempt.findMany({
        where: {
          learnerId,
          assessment: { moduleId },
          ...(activeSyForView ? { schoolYearId: activeSyForView.id } : {}),
        },
        include: { assessment: { select: { id: true, moduleId: true, type: true, _count: { select: { questions: true } } } } },
        orderBy: { submittedAt: 'desc' },
      }).catch(() => []),
      prisma.submission.findMany({
        where: {
          moduleId,
          learnerId,
          ...(activeSyForView ? { schoolYearId: activeSyForView.id } : {}),
        },
        orderBy: { submittedAt: 'desc' },
      }).catch(() => []),
    ]);

    const af2Records = await readAf2Records();
    const af2Record = af2Records.find((r) => {
      const rLid = r.learnerId != null ? Number(r.learnerId) : null;
      const rMid = r.moduleId != null ? Number(r.moduleId) : null;
      if (rLid === learnerId && rMid === moduleId) return true;
      if (rLid === learnerId && !rMid && r.moduleTitle && moduleObj.title && r.moduleTitle.trim().toLowerCase() === moduleObj.title.trim().toLowerCase()) {
        return true;
      }
      return false;
    }) || null;

    const evalRes = evaluateLearnerModuleStatus({
      learnerId,
      af2Record,
      module: moduleObj,
      assignment,
      learnerProgress,
      attempts,
      submissions,
    });

    const subStatusRes = evaluateSubmissionStatus({
      af2Record,
      learnerProgress,
      submissions,
      module: moduleObj,
      assignment,
    });

    res.json({
      learner: {
        id: learner.id,
        fullName: learner.fullName,
        lrn: learner.lrn || '—',
        level: formatLearnerProgramLevel(learner.level),
        learningCenter: learner.learningCenter?.name || '—',
      },
      module: {
        id: moduleObj.id,
        code: moduleObj.code || '',
        title: moduleObj.title,
        strand: moduleObj.learningArea?.name || 'General',
        dateStarted: moduleObj.dateStarted ? moduleObj.dateStarted.toISOString().split('T')[0] : null,
        dateEnded: moduleObj.dateEnded ? moduleObj.dateEnded.toISOString().split('T')[0] : null,
      },
      recordId: af2Record?.id || null,
      submissionStatus: subStatusRes.status,
      submissionIsOverdue: subStatusRes.isOverdue,
      submissionIsRecorded: subStatusRes.isRecorded,
      ...evalRes,
    });
  } catch (err) {
    next(err);
  }
});

// ---------------------
// GET /api/submissions/scores
// Query assessment scores for a specific module and learner
// ---------------------
router.get('/scores', authenticate, async (req, res, next) => {
  try {
    const { moduleId, learnerId } = req.query;
    const effectiveLearnerId = req.user.role === 'LEARNER' ? req.user.profileId : learnerId;
    if (!moduleId || !effectiveLearnerId) {
      return res.status(400).json({ error: 'moduleId and learnerId are required' });
    }
    const includeDetails =
      (req.query.includeDetails === '1' || req.query.includeDetails === 'true') &&
      req.user.role !== 'LEARNER';
    const scores = await getLearnerAssessmentScores(effectiveLearnerId, moduleId, { includeDetails });
    res.json(scores);
  } catch (err) {
    next(err);
  }
});

// ---------------------
// GET /api/submissions
// List submissions with role scoping, multi-file grouping, and assessment scores
// ---------------------
router.get('/', optionalAuth, async (req, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }

    const { moduleId, learnerId, teacherId, schoolYearId } = req.query;
    const where = {};
    const activeSy = await getActiveSchoolYear();
    const resolvedSy = schoolYearId ? await resolveSchoolYear(schoolYearId) : activeSy;
    const isArchivedSy = Boolean(resolvedSy && isArchivedSchoolYear(resolvedSy));
    const targetSyId = resolvedSy?.id || activeSy?.id || null;
    if (targetSyId && !isNaN(targetSyId)) {
      where.schoolYearId = targetSyId;
    }

    if (moduleId) {
      const mid = parseInt(moduleId, 10);
      if (!isNaN(mid)) where.moduleId = mid;
    }

    // Role Scoping:
    if (req.user && req.user.role === 'LEARNER') {
      if (!req.user.profileId) return res.json([]);
      if (activeSy && (!schoolYearId || Number(schoolYearId) === activeSy.id)) {
        const lAssign = await getLearnerSchoolYearAssignment(req.user.profileId, activeSy);
        if (!isLearnerAssignmentActive(lAssign)) return res.json([]);
      }
      where.learnerId = req.user.profileId;
      where.module = { status: 'PUBLISHED' };
    } else if (req.user && req.user.role === 'TEACHER') {
      if (activeSy && (!schoolYearId || Number(schoolYearId) === activeSy.id)) {
        const tAssign = await getTeacherSchoolYearAssignment(req.user.profileId, activeSy);
        if (!isTeacherAssignmentActive(tAssign)) return res.json([]);
      }
      where.learner = {
        assignedTeacherId: req.user.profileId,
        ...(!isArchivedSy && !learnerId ? { isArchived: false } : {}),
      };
      if (learnerId) {
        // When inspecting a specific assigned learner, allow viewing their active modules' submissions
        const lid = parseInt(learnerId, 10);
        if (!isNaN(lid)) where.learnerId = lid;
        if (!where.moduleId) {
          where.module = { status: { not: 'ARCHIVED' } };
        }
      } else {
        where.module = where.moduleId
          ? { teacherId: req.user.profileId }
          : { teacherId: req.user.profileId, status: { not: 'ARCHIVED' } };
      }
    } else if (teacherId) {
      const tid = parseInt(teacherId, 10);
      if (!isNaN(tid)) {
        where.module = where.moduleId
          ? { teacherId: tid }
          : { teacherId: tid, status: { not: 'ARCHIVED' } };
        where.learner = { assignedTeacherId: tid };
      }
    } else if (learnerId) {
      const lid = parseInt(learnerId, 10);
      if (!isNaN(lid)) where.learnerId = lid;
      if (!where.moduleId) {
        where.module = { status: { not: 'ARCHIVED' } };
      }
    } else if (!where.moduleId) {
      where.module = { status: { not: 'ARCHIVED' } };
    }

    const submissions = await prisma.submission.findMany({
      where,
      include: {
        module: { select: { id: true, title: true, teacherId: true, dateEnded: true } },
        learner: { select: { id: true, fullName: true, lrn: true, level: true, assignedTeacherId: true } },
      },
      orderBy: { submittedAt: 'desc' },
    });

    const af2Records = await readAf2Records();
    const grouped = groupSubmissionsByLearnerAndModule(submissions, af2Records);

    // If querying for a specific module in the Teacher/Admin Portal, also include eligible learners without submissions
    // classified by priority: Recorded -> Not Recorded -> Overdue -> In Progress.
    const isTeacherOrAdminRequest =
      Boolean(teacherId) ||
      (req.user && (req.user.role === 'TEACHER' || req.user.role === 'ADMIN')) ||
      req.query.includeEligible === '1';

    let combinedRows = [...grouped];

    if (moduleId && isTeacherOrAdminRequest && !(req.user && req.user.role === 'LEARNER')) {
      const mid = parseInt(moduleId, 10);
      if (!isNaN(mid)) {
        const effectiveSyId = targetSyId;
        const moduleObj = await prisma.module.findUnique({
          where: { id: mid },
          include: {
            learningArea: true,
            schoolYear: { select: { id: true, status: true } },
            assessments: {
              select: {
                id: true,
                type: true,
                _count: { select: { questions: true } },
              },
            },
            _count: { select: { pages: true } },
            assignments: {
              include: {
                learner: {
                  select: {
                    id: true,
                    fullName: true,
                    lrn: true,
                    level: true,
                    status: true,
                    isArchived: true,
                    assignedTeacherId: true,
                    learningCenterId: true,
                    user: { select: { status: true } },
                    yearAssignments: true,
                  },
                },
              },
            },
          },
        });

        if (moduleObj) {
          if (req.user && req.user.role === 'TEACHER') {
            const allowedTeacherIds = [req.user.profileId, req.user.userId, req.user.id]
              .filter((v) => v != null && !isNaN(Number(v)))
              .map(Number);
            if (!allowedTeacherIds.includes(Number(moduleObj.teacherId))) {
              return res.json([]);
            }
          }

          const moduleSyId = moduleObj.schoolYearId || effectiveSyId;
          const moduleIsArchivedSy =
            isArchivedSy || moduleObj.schoolYear?.status === 'ARCHIVED';
          const submittedLearnerIds = new Set(grouped.map((g) => Number(g.learnerId)));
          const requestedLearnerId = learnerId ? parseInt(learnerId, 10) : null;
          const eligibleCandidates = [];
          const eligibleLearnerIds = new Set();

          const normLvl = (v) => {
            const s = String(v || '').trim().toUpperCase();
            if (s.includes('ELEM')) return 'ELEMENTARY';
            if (s.includes('JUN') || s.includes('JHS') || s.includes('HIGH')) return 'JUNIOR';
            return s;
          };

          // Use actual ModuleAssignment records as the primary source of truth.
          // When no explicit ModuleAssignment rows exist and assigned_to_all is enabled (or unset in legacy rows),
          // resolve eligible active learners for this module's school year, center, level, and teacher
          // while strictly excluding archived, inactive, and non-continuing learners.
          if (Array.isArray(moduleObj.assignments) && moduleObj.assignments.length > 0) {
            for (const assign of moduleObj.assignments) {
              const lrn = assign.learner;
              if (!lrn) continue;
              if (requestedLearnerId && !isNaN(requestedLearnerId) && lrn.id !== requestedLearnerId) {
                continue;
              }

              if (!moduleIsArchivedSy) {
                if (lrn.isArchived) continue;
                const lrnStatusNorm = String(lrn.status || 'Active').trim().toLowerCase();
                if (lrnStatusNorm !== 'active') continue;
                if (lrn.user && lrn.user.status !== 'ACTIVE') continue;

                const syAssign = Array.isArray(lrn.yearAssignments)
                  ? (moduleSyId
                      ? lrn.yearAssignments.find((sa) => Number(sa.schoolYearId) === Number(moduleSyId))
                      : lrn.yearAssignments[0])
                  : null;
                if (moduleSyId) {
                  if (!syAssign || !isLearnerAssignmentActive(syAssign)) continue;
                  const contNorm = String(syAssign.continuationStatus || '').trim().toUpperCase();
                  if (contNorm === 'PROGRAM_COMPLETER' || contNorm === 'INACTIVE_DROPPED') continue;
                }

                const effCenterId = syAssign?.learningCenterId ?? lrn.learningCenterId;
                const effLevel = syAssign?.level ?? lrn.level;
                const effTeacherId = syAssign?.teacherId ?? lrn.assignedTeacherId;

                if (moduleObj.learningCenterId && Number(effCenterId) !== Number(moduleObj.learningCenterId)) {
                  continue;
                }
                if (moduleObj.targetLevel && normLvl(effLevel) !== normLvl(moduleObj.targetLevel)) {
                  continue;
                }
                if (req.user && req.user.role === 'TEACHER') {
                  if (Number(effTeacherId) !== Number(req.user.profileId)) continue;
                }
              } else if (req.user && req.user.role === 'TEACHER') {
                const syAssign = Array.isArray(lrn.yearAssignments)
                  ? (moduleSyId
                      ? lrn.yearAssignments.find((sa) => Number(sa.schoolYearId) === Number(moduleSyId))
                      : lrn.yearAssignments[0])
                  : null;
                const effTeacherId = syAssign?.teacherId ?? lrn.assignedTeacherId;
                if (Number(effTeacherId) !== Number(req.user.profileId)) continue;
              }

              eligibleLearnerIds.add(Number(lrn.id));
              eligibleCandidates.push({
                learner: lrn,
                assignment: assign,
                dueDate: assign.dueDate || moduleObj.dateEnded || null,
              });
            }
          } else {
            let assignedToAll = true;
            try {
              const flagRows = await prisma.$queryRawUnsafe(
                'SELECT assigned_to_all FROM modules WHERE id = ? LIMIT 1',
                moduleObj.id
              );
              if (Array.isArray(flagRows) && flagRows.length > 0 && flagRows[0].assigned_to_all !== undefined && flagRows[0].assigned_to_all !== null) {
                assignedToAll = Number(flagRows[0].assigned_to_all) === 1;
              }
            } catch {
              // Column may not exist in minimal schemas; default to true when no ModuleAssignment rows exist
            }

            if (assignedToAll) {
              const effectiveTeacherId =
                req.user && req.user.role === 'TEACHER'
                  ? Number(req.user.profileId)
                  : moduleObj.teacherId || null;

              if (!moduleIsArchivedSy) {
                const eligibleLearners = await prisma.learner.findMany({
                  where: {
                    isArchived: false,
                    status: 'Active',
                    user: { status: 'ACTIVE' },
                    ...(requestedLearnerId && !isNaN(requestedLearnerId) ? { id: requestedLearnerId } : {}),
                    ...(moduleSyId
                      ? {
                          yearAssignments: {
                            some: {
                              schoolYearId: moduleSyId,
                              enrollmentStatus: 'Active',
                              continuationStatus: { notIn: ['PROGRAM_COMPLETER', 'INACTIVE_DROPPED'] },
                              ...(effectiveTeacherId ? { teacherId: effectiveTeacherId } : {}),
                              ...(moduleObj.learningCenterId ? { learningCenterId: moduleObj.learningCenterId } : {}),
                              ...(moduleObj.targetLevel ? { level: normLvl(moduleObj.targetLevel) } : {}),
                            },
                          },
                        }
                      : {
                          ...(effectiveTeacherId ? { assignedTeacherId: effectiveTeacherId } : {}),
                          ...(moduleObj.learningCenterId ? { learningCenterId: moduleObj.learningCenterId } : {}),
                          ...(moduleObj.targetLevel ? { level: normLvl(moduleObj.targetLevel) } : {}),
                        }),
                  },
                  select: {
                    id: true,
                    fullName: true,
                    lrn: true,
                    level: true,
                    status: true,
                    isArchived: true,
                    assignedTeacherId: true,
                    learningCenterId: true,
                  },
                  orderBy: { fullName: 'asc' },
                });

                for (const lrnObj of eligibleLearners) {
                  eligibleLearnerIds.add(Number(lrnObj.id));
                  eligibleCandidates.push({
                    learner: lrnObj,
                    assignment: null,
                    dueDate: moduleObj.dateEnded || null,
                  });
                }
              } else if (moduleSyId) {
                const histAssigns = await prisma.learnerSchoolYearAssignment.findMany({
                  where: {
                    schoolYearId: moduleSyId,
                    ...(requestedLearnerId && !isNaN(requestedLearnerId) ? { learnerId: requestedLearnerId } : {}),
                    ...(effectiveTeacherId ? { teacherId: effectiveTeacherId } : {}),
                    ...(moduleObj.learningCenterId ? { learningCenterId: moduleObj.learningCenterId } : {}),
                    ...(moduleObj.targetLevel ? { level: normLvl(moduleObj.targetLevel) } : {}),
                  },
                  include: {
                    learner: {
                      select: {
                        id: true,
                        fullName: true,
                        lrn: true,
                        level: true,
                        status: true,
                        isArchived: true,
                        assignedTeacherId: true,
                        learningCenterId: true,
                      },
                    },
                  },
                });
                for (const ha of histAssigns) {
                  if (!ha.learner) continue;
                  eligibleLearnerIds.add(Number(ha.learner.id));
                  eligibleCandidates.push({
                    learner: ha.learner,
                    assignment: null,
                    dueDate: moduleObj.dateEnded || null,
                  });
                }
              }
            }
          }

          if (!moduleIsArchivedSy) {
            combinedRows = combinedRows.filter((row) =>
              eligibleLearnerIds.has(Number(row.learnerId))
            );
          }

          const pendingCandidateIds = eligibleCandidates
            .map((c) => c.learner?.id)
            .filter((lid) => lid != null && !submittedLearnerIds.has(Number(lid)));

          const [candidateProgressList, candidateAttemptsList] = pendingCandidateIds.length > 0
            ? await Promise.all([
                prisma.learnerProgress.findMany({
                  where: {
                    moduleId: moduleObj.id,
                    learnerId: { in: pendingCandidateIds },
                  },
                }).catch(() => []),
                prisma.assessmentAttempt.findMany({
                  where: {
                    learnerId: { in: pendingCandidateIds },
                    assessment: { moduleId: moduleObj.id },
                  },
                  include: {
                    assessment: {
                      select: {
                        id: true,
                        moduleId: true,
                        type: true,
                        _count: { select: { questions: true } },
                      },
                    },
                  },
                  orderBy: { submittedAt: 'desc' },
                }).catch(() => []),
              ])
            : [[], []];

          const progressByLearner = new Map(
            candidateProgressList.map((p) => [Number(p.learnerId), p])
          );
          const attemptsByLearner = new Map();
          for (const att of candidateAttemptsList) {
            const lid = Number(att.learnerId);
            if (!attemptsByLearner.has(lid)) attemptsByLearner.set(lid, []);
            attemptsByLearner.get(lid).push(att);
          }

          for (const candidate of eligibleCandidates) {
            const lrnObj = candidate.learner;
            if (!lrnObj || submittedLearnerIds.has(Number(lrnObj.id))) continue;
            submittedLearnerIds.add(Number(lrnObj.id));

            const savedRecord = findSavedRecordForSubmission(af2Records, {
              learnerId: lrnObj.id,
              moduleId: moduleObj.id,
              moduleTitle: moduleObj.title,
              submissionIds: [],
            });

            const progObj = progressByLearner.get(Number(lrnObj.id)) || null;
            const subStatusRes = evaluateSubmissionStatus({
              af2Record: savedRecord,
              learnerProgress: progObj,
              submissions: [],
              module: moduleObj,
              assignment: candidate.assignment || null,
              dueDate: candidate.dueDate || moduleObj.dateEnded || null,
            });

            const effectiveDeadline = candidate.dueDate || moduleObj.dateEnded || null;
            const isOverdue = subStatusRes.isOverdue;
            const nonSubmittedStatus = subStatusRes.status;
            const deadlineYmd = effectiveDeadline
              ? toManilaDateKey(effectiveDeadline)
              : null;

            combinedRows.push({
              id: `pending_${moduleObj.id}_${lrnObj.id}`,
              submissionId: null,
              hasSubmitted: false,
              isRecorded: subStatusRes.isRecorded,
              existingRecordId: savedRecord?.id || null,
              evaluationStatus: subStatusRes.evaluationStatus,
              otherActivities: savedRecord?.otherActivities || '',
              relatedSubmissionIds: [],
              moduleId: moduleObj.id,
              moduleTitle: moduleObj.title || 'Learning Module',
              dateEnded: deadlineYmd,
              isSubmissionClosed: isOverdue,
              learnerId: lrnObj.id,
              learnerName: lrnObj.fullName || 'Learner',
              lrn: lrnObj.lrn || '—',
              programLevel: formatLearnerProgramLevel(lrnObj.level || moduleObj.targetLevel),
              activity: moduleObj.title || 'Module Activity Output',
              title: moduleObj.title || 'Module Activity Output',
              fileUrl: '',
              fileName: '',
              fileType: '',
              fileSize: null,
              files: [],
              fileCount: 0,
              content: '',
              grade: null,
              feedback: savedRecord?.remarks ? String(savedRecord.remarks).trim() : '',
              teacherRemarks: savedRecord?.remarks ? String(savedRecord.remarks).trim() : '',
              remarks: savedRecord?.remarks ? String(savedRecord.remarks).trim() : '',
              status: nonSubmittedStatus,
              isReviewFinalized: subStatusRes.isRecorded,
              dateSubmitted: '',
              submittedAt: null,
              updatedAt: null,
            });
          }
        }
      }
    }

    const enriched = await Promise.all(
      combinedRows.map(async (item) => {
        const scores = await getLearnerAssessmentScores(item.learnerId, item.moduleId);
        return {
          ...item,
          ...scores,
        };
      })
    );

    res.json(enriched);
  } catch (err) {
    next(err);
  }
});

// ---------------------
// GET /api/submissions/:id
// Get a single learner submission with all grouped files and assessment scores
// ---------------------
router.get('/:id', optionalAuth, async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: 'Invalid submission ID' });

    const sub = await prisma.submission.findUnique({
      where: { id },
      include: {
        module: { select: { id: true, title: true, teacherId: true, dateEnded: true } },
        learner: { select: { id: true, fullName: true, lrn: true, level: true, assignedTeacherId: true } },
      },
    });

    if (!sub) return res.status(404).json({ error: 'Submission not found' });

    if (req.user && req.user.role === 'TEACHER' && sub.module?.teacherId !== req.user.profileId) {
      return res.status(403).json({ error: 'You are not authorized to view this submission' });
    }

    // Fetch all rows for the same (moduleId, learnerId) in case multiple rows existed
    const allRowsForLearnerModule = await prisma.submission.findMany({
      where: {
        moduleId: sub.moduleId,
        learnerId: sub.learnerId,
      },
      include: {
        module: { select: { id: true, title: true, teacherId: true, dateEnded: true } },
        learner: { select: { id: true, fullName: true, lrn: true, level: true, assignedTeacherId: true } },
      },
      orderBy: { submittedAt: 'asc' },
    });

    const grouped = groupSubmissionsByLearnerAndModule(allRowsForLearnerModule, await readAf2Records());
    const unified = grouped[0] || formatSubmission(sub);
    const scores = await getLearnerAssessmentScores(sub.learnerId, sub.moduleId);

    res.json({
      ...unified,
      id: sub.id,
      ...scores,
    });
  } catch (err) {
    next(err);
  }
});

function collectUrlsFromSubmissionRows(rows) {
  const urls = new Set();
  for (const row of rows || []) {
    if (row?.fileUrl && String(row.fileUrl).trim()) {
      urls.add(String(row.fileUrl).trim());
    }
    const rowFiles = extractFilesFromSubmissionRow(row);
    for (const f of rowFiles) {
      if (f?.fileUrl && String(f.fileUrl).trim()) {
        urls.add(String(f.fileUrl).trim());
      }
    }
  }
  return Array.from(urls);
}

async function safelyRemoveRetiredSubmissionFiles(candidateUrls = []) {
  const cleanUrls = Array.from(
    new Set(
      (candidateUrls || [])
        .map((u) => String(u || '').trim())
        .filter((u) => u.startsWith('/uploads/'))
    )
  );
  if (cleanUrls.length === 0) return;

  try {
    const remainingSubs = await prisma.submission.findMany({
      select: { fileUrl: true, content: true },
    });
    const stillReferenced = new Set();
    for (const sub of remainingSubs) {
      if (sub.fileUrl) stillReferenced.add(String(sub.fileUrl).trim().toLowerCase());
      const subFiles = extractFilesFromSubmissionRow(sub);
      for (const f of subFiles) {
        if (f?.fileUrl) stillReferenced.add(String(f.fileUrl).trim().toLowerCase());
      }
    }

    const uploadsRoot = path.resolve(BACKEND_ROOT, 'uploads');
    for (const rawUrl of cleanUrls) {
      const cleanRel = rawUrl.split('?')[0].trim();
      if (stillReferenced.has(cleanRel.toLowerCase())) continue;
      const relPath = cleanRel.replace(/^\/uploads\//i, '');
      const fullPath = path.resolve(uploadsRoot, relPath);
      if (!fullPath.startsWith(uploadsRoot + path.sep)) continue;
      if (fs.existsSync(fullPath)) {
        try {
          fs.unlinkSync(fullPath);
        } catch (err) {
          console.warn('[Submissions] Failed to unlink retired file:', fullPath, err.message);
        }
      }
    }
  } catch (err) {
    console.warn('[Submissions] Error cleaning up retired files:', err.message);
  }
}

// ---------------------
// POST /api/submissions/upload
// Upload a learner activity submission image (JPG, JPEG, PNG only, max 15MB)
// ---------------------
router.post('/upload', optionalAuth, handleSubmissionImageUpload, async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Please select a picture to upload (JPG, JPEG, PNG).' });
    }

    await persistUploadedFileToDb({
      filename: `submissions/${req.file.filename}`,
      originalName: req.file.originalname,
      mimeType: req.file.mimetype,
      filePath: req.file.path,
    });

    const fileUrl = `/uploads/submissions/${req.file.filename}`;
    res.status(201).json({
      fileUrl,
      fileName: req.file.originalname,
      fileSize: req.file.size,
      fileType: req.file.mimetype,
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to upload activity picture' });
  }
});

// ---------------------
// POST /api/submissions
// Submit module activity (Learner) — supports single or multiple files grouped per learner+module
// ---------------------
router.post('/', optionalAuth, async (req, res, next) => {
  try {
    const {
      moduleId,
      title,
      content,
      fileUrl,
      fileName,
      fileSize,
      fileType,
      files: incomingFiles,
      replaceFiles,
      learnerId: explicitLearnerId,
    } = req.body;

    const parsedModuleId = parseInt(moduleId, 10);
    if (isNaN(parsedModuleId)) {
      return res.status(400).json({ error: 'Valid module ID is required' });
    }

    if (!req.user) {
      return res.status(401).json({
        error: 'Session expired or authentication required. Please sign in again.',
        code: 'SESSION_EXPIRED',
      });
    }

    if (req.user.role === 'LEARNER' && req.user.profileId) {
      const activeSyPost = await getActiveSchoolYear();
      if (activeSyPost) {
        const lAssign = await getLearnerSchoolYearAssignment(req.user.profileId, activeSyPost);
        if (!isLearnerAssignmentActive(lAssign)) {
          return res.status(403).json({
            error: 'You do not have an active assignment for the current school year.',
          });
        }
      }
    }

    let targetLearnerId = null;
    if (req.user.role === 'LEARNER') {
      targetLearnerId = req.user.profileId;
    } else if ((req.user.role === 'ADMIN' || req.user.role === 'TEACHER') && explicitLearnerId) {
      targetLearnerId = parseInt(explicitLearnerId, 10);
    }

    if (!targetLearnerId) {
      return res.status(400).json({ error: 'Learner ID is required for submission' });
    }

    const activeSy = await getActiveSchoolYear();

    // Retrieve module, school year, and assignment context
    const moduleRecord = await prisma.module.findUnique({
      where: { id: parsedModuleId },
      select: {
        id: true,
        title: true,
        status: true,
        dateEnded: true,
        schoolYearId: true,
        learningCenterId: true,
        targetLevel: true,
        schoolYear: {
          select: { id: true, name: true, status: true },
        },
        _count: {
          select: { assignments: true },
        },
        assignments: {
          where: { learnerId: targetLearnerId },
          select: {
            id: true,
            learnerId: true,
            schoolYearId: true,
            dueDate: true,
            approvalStatus: true,
          },
        },
      },
    });

    if (!moduleRecord) {
      return res.status(404).json({ error: 'Module not found' });
    }

    if (moduleRecord.status === 'ARCHIVED') {
      return res.status(403).json({
        error: 'This learning module has been archived and is no longer accepting activity submissions.',
      });
    }

    // Check active-SY carried-forward assignment (if module originated in an archived SY)
    const activeSyAssignment = activeSy
      ? moduleRecord.assignments.find(
          (a) => a.schoolYearId === activeSy.id && a.approvalStatus === 'APPROVED'
        )
      : null;

    // Enforce archived school year read-only protection
    const isModuleArchivedSy =
      moduleRecord.schoolYear?.status === 'ARCHIVED' || moduleRecord.status === 'ARCHIVED';
    if (isModuleArchivedSy && !activeSyAssignment) {
      return res.status(403).json({
        error: 'Archived school year modules are view-only and cannot accept new submissions.',
        isArchivedSchoolYear: true,
        code: 'ARCHIVED_SCHOOL_YEAR',
      });
    }

    // Enforce learner authorization: learner must be assigned to this module
    if (req.user.role === 'LEARNER') {
      const learnerProfile =
        req.user.learnerProfile ||
        (await prisma.learner.findUnique({
          where: { id: targetLearnerId },
          select: { id: true, learningCenterId: true, level: true },
        }));

      const hasExplicitAssignment = moduleRecord.assignments.some(
        (a) => a.approvalStatus === 'APPROVED'
      );
      const matchesOpenModule =
        moduleRecord._count.assignments === 0 &&
        learnerProfile?.learningCenterId != null &&
        Number(learnerProfile.learningCenterId) === Number(moduleRecord.learningCenterId) &&
        learnerProfile.level === moduleRecord.targetLevel;

      if (!hasExplicitAssignment && !matchesOpenModule) {
        return res.status(403).json({
          error: 'You are not authorized to submit an activity for this module.',
          code: 'UNAUTHORIZED_MODULE',
        });
      }
    }

    const resolvedSchoolYearId = activeSy?.id || moduleRecord.schoolYearId || null;

    // Authoritative submission deadline check in Asia/Manila server time
    const learnerAssignment = activeSyAssignment || moduleRecord.assignments?.[0] || null;
    const rawDeadline = learnerAssignment?.dueDate || moduleRecord.dateEnded;
    if (rawDeadline && isSubmissionDeadlinePassed(rawDeadline)) {
      return res.status(403).json({
        error: 'The submission deadline has passed. You can no longer change your files.',
        isDeadlinePassed: true,
        code: 'DEADLINE_PASSED',
        deadline: parseManilaDeadline(rawDeadline)?.toISOString(),
      });
    }

    // Check if submission(s) already exist for this (moduleId, learnerId)
    const existingRows = await prisma.submission.findMany({
      where: {
        moduleId: parsedModuleId,
        learnerId: targetLearnerId,
      },
      orderBy: { submittedAt: 'asc' },
    });

    // Protect already submitted & evaluated work in Records (only when an online submission already exists;
    // manual offline AF2 records without a linked submission must NOT block first-time online submission)
    const af2Records = await readAf2Records();
    const savedRecord = findSavedRecordForSubmission(af2Records, {
      learnerId: targetLearnerId,
      moduleId: parsedModuleId,
      moduleTitle: moduleRecord.title,
      submissionIds: existingRows.map((r) => r.id),
      schoolYearId: resolvedSchoolYearId,
      excludeManualWithoutSubmission: true,
    });
    const af2Eval = String(savedRecord?.assessment || savedRecord?.moduleStatus || '').trim();
    const progRow = await findLearnerProgressForSchoolYear(
      targetLearnerId,
      parsedModuleId,
      resolvedSchoolYearId || null
    ).catch(() => null);
    const wasAlreadyCompleted =
      progRow?.status === 'COMPLETED' || Boolean(progRow?.completedAt);

    const hasExistingSubmission = existingRows.length > 0;
    const hasRecordsEvaluation =
      hasExistingSubmission &&
      (af2Eval === 'Mastered' ||
        af2Eval === 'Not Mastered' ||
        progRow?.masteryStatus === 'MASTERED' ||
        progRow?.masteryStatus === 'NOT_MASTERED' ||
        existingRows.some((row) => {
          const st = String(row.status || '').toLowerCase().replace(/_/g, ' ').trim();
          return st === 'mastered' || st === 'not mastered' || st === 'graded' || row.grade != null;
        }));

    if (hasRecordsEvaluation) {
      return res.status(403).json({
        error: 'Your teacher has checked your work in Records. You cannot delete or replace these files now.',
        isFinalized: true,
        code: 'SUBMISSION_FINALIZED',
      });
    }

    const existingUrlSet = new Set(
      collectUrlsFromSubmissionRows(existingRows).map((u) => String(u).trim().toLowerCase())
    );
    const isAllowedSubmissionImage = (f) => {
      const urlVal = String(f?.fileUrl || f?.url || '').trim().toLowerCase();
      if (urlVal && existingUrlSet.has(urlVal)) {
        return true; // Preserve previously submitted files (including legacy PDFs)
      }
      const nameOrUrl = String(f?.fileName || f?.name || urlVal).trim().toLowerCase();
      const extMatch = /\.(jpg|jpeg|png)(\?|#|$)/i.test(nameOrUrl);
      const mime = String(f?.fileType || f?.type || '').trim().toLowerCase();
      const mimeOk = !mime || ['image/jpeg', 'image/jpg', 'image/png'].includes(mime);
      return extMatch && mimeOk;
    };

    const nowIso = new Date().toISOString();
    const newFilesList = [];

    if (Array.isArray(incomingFiles)) {
      for (let idx = 0; idx < incomingFiles.length; idx++) {
        const f = incomingFiles[idx];
        if (f && (f.fileUrl || f.url || f.fileName || f.name)) {
          if (!isAllowedSubmissionImage(f)) {
            return res.status(400).json({
              error: 'Picture ra ang pwede i-upload (JPG, JPEG, PNG).',
            });
          }
          newFilesList.push(
            enrichFileItem(
              {
                fileUrl: f.fileUrl || f.url || '',
                fileName: f.fileName || f.name || `Activity ${idx + 1}.jpg`,
                fileSize: f.fileSize || f.size || null,
                fileType: f.fileType || f.type || '',
                submittedAt: f.submittedAt || f.uploadedAt || nowIso,
              },
              idx,
              nowIso
            )
          );
        }
      }
    } else if (fileUrl || fileName) {
      if (!isAllowedSubmissionImage({ fileUrl, fileName, fileType })) {
        return res.status(400).json({
          error: 'Picture ra ang pwede i-upload (JPG, JPEG, PNG).',
        });
      }
      newFilesList.push(
        enrichFileItem(
          {
            fileUrl: fileUrl?.trim() || '',
            fileName: fileName?.trim() || 'activity_output.jpg',
            fileSize: fileSize || null,
            fileType: fileType || '',
            submittedAt: nowIso,
          },
          0,
          nowIso
        )
      );
    }

    let mergedFiles = [];
    const seenKeys = new Set();

    function pushUniqueFile(f) {
      const url = String(f?.fileUrl || '').trim();
      const name = String(f?.fileName || '').trim();
      if (!url && !name) return;
      const key = url ? url.toLowerCase() : name.toLowerCase();
      if (seenKeys.has(key)) return;
      seenKeys.add(key);
      mergedFiles.push(enrichFileItem(f, mergedFiles.length, nowIso));
    }

    if (!replaceFiles && existingRows.length > 0) {
      for (const row of existingRows) {
        const rowFiles = extractFilesFromSubmissionRow(row);
        rowFiles.forEach(pushUniqueFile);
      }
    }

    newFilesList.forEach(pushUniqueFile);

    const previousFileUrls = collectUrlsFromSubmissionRows(existingRows);

    // Reject empty submissions (no files attached)
    if (mergedFiles.length === 0 && (!replaceFiles || existingRows.length === 0)) {
      return res.status(400).json({
        error: 'At least one file is required to submit your activity.',
      });
    }

    // If learner removed all submitted files (`replaceFiles: true` with 0 remaining files),
    // delete the Submission rows so the module is no longer marked as submitted.
    if (replaceFiles && mergedFiles.length === 0) {
      if (existingRows.length > 0) {
        await prisma.submission.deleteMany({
          where: {
            moduleId: parsedModuleId,
            learnerId: targetLearnerId,
          },
        });
      }

      await prisma.learnerProgress.updateMany({
        where: {
          learnerId: targetLearnerId,
          moduleId: parsedModuleId,
        },
        data: {
          completedAt: null,
          status: 'IN_PROGRESS',
        },
      }).catch(() => {});

      await syncLearnerModuleProgress(targetLearnerId, parsedModuleId);
      await safelyRemoveRetiredSubmissionFiles(previousFileUrls);

      return res.json({
        deleted: true,
        hasSubmitted: false,
        isRecorded: false,
        files: [],
        fileCount: 0,
        status: 'In Progress',
        moduleId: parsedModuleId,
        learnerId: targetLearnerId,
      });
    }

    const primaryFile = mergedFiles[0] || newFilesList[0] || null;
    const plainText = extractPlainContent(content);

    let prevHistory = [];
    if (existingRows.length > 0) {
      try {
        const parsed = JSON.parse(existingRows[0].content || '{}');
        if (Array.isArray(parsed?.history)) prevHistory = parsed.history;
      } catch {}
    }

    const actionType = req.body.action || (existingRows.length > 0 ? 'FILES_UPDATED' : 'SUBMITTED');
    const serializedContent = JSON.stringify({
      text: plainText || `Uploaded ${mergedFiles.length} activity file(s)`,
      files: mergedFiles,
      history: [
        ...prevHistory,
        {
          action: actionType,
          fileCount: mergedFiles.length,
          timestamp: nowIso
        }
      ]
    });

    let sub;
    if (existingRows.length > 0) {
      const primaryExisting = existingRows[0];
      sub = await prisma.submission.update({
        where: { id: primaryExisting.id },
        data: {
          schoolYearId: primaryExisting.schoolYearId || resolvedSchoolYearId,
          title: title?.trim() || primaryExisting.title || 'Module Activity Output',
          fileUrl: primaryFile?.fileUrl || null,
          fileName: primaryFile?.fileName || null,
          content: serializedContent,
          status: 'SUBMITTED',
          submittedAt: new Date(),
        },
        include: {
          module: { select: { id: true, title: true, teacherId: true, dateEnded: true } },
          learner: { select: { id: true, fullName: true, lrn: true, level: true } },
        },
      });

      // Remove redundant extra rows for the same (moduleId, learnerId) now that all files are merged
      if (existingRows.length > 1) {
        const extraIds = existingRows.slice(1).map((r) => r.id);
        await prisma.submission.deleteMany({
          where: { id: { in: extraIds } },
        }).catch(() => {});
      }

      // Clean up any replaced or removed files on disk no longer referenced
      const activeUrlsLower = new Set(mergedFiles.map((f) => String(f?.fileUrl || '').trim().toLowerCase()).filter(Boolean));
      const retiredUrls = previousFileUrls.filter((u) => !activeUrlsLower.has(u.toLowerCase()));
      if (retiredUrls.length > 0) {
        await safelyRemoveRetiredSubmissionFiles(retiredUrls);
      }
    } else {
      sub = await prisma.submission.create({
        data: {
          moduleId: parsedModuleId,
          learnerId: targetLearnerId,
          schoolYearId: resolvedSchoolYearId,
          title: title?.trim() || 'Module Activity Output',
          content: serializedContent,
          fileUrl: primaryFile?.fileUrl || fileUrl?.trim() || null,
          fileName: primaryFile?.fileName || fileName?.trim() || null,
          status: 'SUBMITTED',
        },
        include: {
          module: { select: { id: true, title: true, teacherId: true, dateEnded: true } },
          learner: { select: { id: true, fullName: true, lrn: true, level: true } },
        },
      });
    }

    // Synchronize learner progress for this module
    const syncedProgress = await syncLearnerModuleProgress(targetLearnerId, parsedModuleId);
    const justCompletedModule =
      !wasAlreadyCompleted &&
      (syncedProgress?.status === 'COMPLETED' || Boolean(syncedProgress?.calculation?.completed));

    let newlyEarnedAchievements = [];
    try {
      const achResult = await evaluateAndAwardAchievements(targetLearnerId, { moduleId: parsedModuleId });
      newlyEarnedAchievements = achResult.newlyEarned || [];
    } catch (achErr) {
      console.error('[Achievements] Evaluation error after submission:', achErr);
    }

    // Notify the teacher about activity submission
    notifyActivitySubmitted({
      submissionId: sub.id,
      isUpdate: existingRows.length > 0,
    }).catch((e) => console.error('[Submissions] notifyActivitySubmitted error:', e));

    res.status(201).json({
      ...formatSubmission(sub, mergedFiles, [sub.id]),
      justCompletedModule,
      newlyEarnedAchievements,
    });
  } catch (err) {
    next(err);
  }
});

// ---------------------
// POST /api/submissions/unsubmit
// Return a submitted activity to editable DRAFT state while retaining files
// ---------------------
router.post('/unsubmit', authenticate, async (req, res, next) => {
  try {
    const { moduleId, learnerId: explicitLearnerId } = req.body;
    const parsedModuleId = parseInt(moduleId, 10);
    if (isNaN(parsedModuleId)) {
      return res.status(400).json({ error: 'Valid module ID is required' });
    }

    let targetLearnerId = null;
    if (req.user && req.user.role === 'LEARNER') {
      targetLearnerId = req.user.profileId;
    } else if (req.user && (req.user.role === 'ADMIN' || req.user.role === 'TEACHER') && explicitLearnerId) {
      targetLearnerId = parseInt(explicitLearnerId, 10);
    }

    if (!targetLearnerId) {
      return res.status(400).json({ error: 'Learner ID is required' });
    }

    const moduleRecord = await prisma.module.findUnique({
      where: { id: parsedModuleId },
      select: {
        id: true,
        title: true,
        dateEnded: true,
        assignments: {
          where: { learnerId: targetLearnerId },
          select: { dueDate: true },
        },
      },
    });

    if (!moduleRecord) {
      return res.status(404).json({ error: 'Module not found' });
    }

    if (moduleRecord.status === 'ARCHIVED') {
      return res.status(403).json({
        error: 'This learning module has been archived and is no longer accepting activity submissions.',
      });
    }

    const rawDeadline = moduleRecord.assignments?.[0]?.dueDate || moduleRecord.dateEnded;
    if (rawDeadline && isSubmissionDeadlinePassed(rawDeadline)) {
      return res.status(403).json({
        error: 'The submission deadline has passed. You can no longer unsubmit or edit your files.',
        isDeadlinePassed: true,
        deadline: parseManilaDeadline(rawDeadline)?.toISOString(),
      });
    }

    const existingRows = await prisma.submission.findMany({
      where: {
        moduleId: parsedModuleId,
        learnerId: targetLearnerId,
      },
      orderBy: { submittedAt: 'asc' },
    });

    if (existingRows.length === 0) {
      return res.status(404).json({ error: 'Submission not found' });
    }

    const af2Records = await readAf2Records();
    const savedRecord = findSavedRecordForSubmission(af2Records, {
      learnerId: targetLearnerId,
      moduleId: parsedModuleId,
      moduleTitle: moduleRecord.title,
      submissionIds: existingRows.map((r) => r.id),
    });
    const af2Eval = String(savedRecord?.assessment || savedRecord?.moduleStatus || '').trim();
    const activeSyPut = await getActiveSchoolYear();
    const progRow = await findLearnerProgressForSchoolYear(
      targetLearnerId,
      parsedModuleId,
      activeSyPut?.id || null
    ).catch(() => null);
    const wasAlreadyCompleted =
      progRow?.status === 'COMPLETED' || Boolean(progRow?.completedAt);

    const hasRecordsEvaluation =
      af2Eval === 'Mastered' ||
      af2Eval === 'Not Mastered' ||
      progRow?.masteryStatus === 'MASTERED' ||
      progRow?.masteryStatus === 'NOT_MASTERED' ||
      existingRows.some((row) => {
        const st = String(row.status || '').toLowerCase().replace(/_/g, ' ').trim();
        return st === 'mastered' || st === 'not mastered' || st === 'graded' || row.grade != null;
      });

    if (hasRecordsEvaluation) {
      return res.status(403).json({
        error: 'Your teacher has checked your work in Records. You cannot unsubmit these files now.',
        isFinalized: true,
      });
    }

    const mergedFiles = [];
    const seenKeys = new Set();
    for (const row of existingRows) {
      for (const f of extractFilesFromSubmissionRow(row)) {
        const key = (f.fileUrl || f.fileName || '').toLowerCase();
        if (!key || seenKeys.has(key)) continue;
        seenKeys.add(key);
        mergedFiles.push(f);
      }
    }

    const primaryExisting = existingRows[0];
    const sub = await prisma.submission.update({
      where: { id: primaryExisting.id },
      data: {
        status: 'DRAFT',
      },
      include: {
        module: { select: { id: true, title: true, teacherId: true, dateEnded: true } },
        learner: { select: { id: true, fullName: true, lrn: true, level: true } },
      },
    });

    if (existingRows.length > 1) {
      await prisma.submission.updateMany({
        where: { id: { in: existingRows.slice(1).map((r) => r.id) } },
        data: { status: 'DRAFT' },
      }).catch(() => {});
    }

    await prisma.learnerProgress.updateMany({
      where: {
        learnerId: targetLearnerId,
        moduleId: parsedModuleId,
      },
      data: {
        completedAt: null,
        status: 'IN_PROGRESS',
      },
    }).catch(() => {});

    await syncLearnerModuleProgress(targetLearnerId, parsedModuleId);

    res.json({
      ...formatSubmission(sub, mergedFiles, existingRows.map((r) => r.id)),
      unsubmitted: true,
      hasSubmitted: false,
      status: 'DRAFT',
    });
  } catch (err) {
    next(err);
  }
});

// ---------------------
// DELETE /api/submissions/:id
// Delete an unrecorded learner submission completely
// ---------------------
router.delete('/:id', authenticate, async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: 'Invalid submission ID' });

    const sub = await prisma.submission.findUnique({
      where: { id },
      include: {
        module: {
          select: {
            id: true,
            title: true,
            dateEnded: true,
            teacherId: true,
            assignments: {
              select: { learnerId: true, dueDate: true },
            },
          },
        },
      },
    });
    if (!sub) return res.status(404).json({ error: 'Submission not found' });

    if (req.user.role === 'LEARNER' && Number(sub.learnerId) !== Number(req.user.profileId)) {
      return res.status(403).json({ error: 'Access denied. You can only delete your own submissions.' });
    }
    if (req.user.role === 'TEACHER' && Number(sub.module?.teacherId) !== Number(req.user.profileId)) {
      return res.status(403).json({ error: 'Access denied.' });
    }

    if (req.user.role === 'LEARNER') {
      const assign = sub.module?.assignments?.find((a) => Number(a.learnerId) === Number(sub.learnerId));
      const rawDeadline = assign?.dueDate || sub.module?.dateEnded;
      if (rawDeadline && isSubmissionDeadlinePassed(rawDeadline)) {
        return res.status(403).json({
          error: 'The submission deadline has passed. You can no longer delete this submission.',
          isDeadlinePassed: true,
        });
      }
    }

    const allRows = await prisma.submission.findMany({
      where: { moduleId: sub.moduleId, learnerId: sub.learnerId },
    });

    const af2Records = await readAf2Records();
    const savedRecord = findSavedRecordForSubmission(af2Records, {
      learnerId: sub.learnerId,
      moduleId: sub.moduleId,
      moduleTitle: sub.module?.title,
      submissionIds: allRows.map((r) => r.id),
    });
    const af2Eval = String(savedRecord?.assessment || savedRecord?.moduleStatus || '').trim();
    const progRow = await findLearnerProgressForSchoolYear(
      sub.learnerId,
      sub.moduleId,
      sub.schoolYearId || null
    ).catch(() => null);

    if (
      af2Eval === 'Mastered' ||
      af2Eval === 'Not Mastered' ||
      progRow?.masteryStatus === 'MASTERED' ||
      progRow?.masteryStatus === 'NOT_MASTERED'
    ) {
      return res.status(403).json({
        error: 'Cannot delete a submission that has already been evaluated in Records.',
        isFinalized: true,
      });
    }

    const previousUrls = collectUrlsFromSubmissionRows(allRows);

    await prisma.submission.deleteMany({
      where: { moduleId: sub.moduleId, learnerId: sub.learnerId },
    });

    await prisma.learnerProgress.updateMany({
      where: { moduleId: sub.moduleId, learnerId: sub.learnerId },
      data: { completedAt: null, status: 'IN_PROGRESS' },
    }).catch(() => {});

    await syncLearnerModuleProgress(sub.learnerId, sub.moduleId);
    await safelyRemoveRetiredSubmissionFiles(previousUrls);

    res.json({ deleted: true, hasSubmitted: false, files: [], fileCount: 0 });
  } catch (err) {
    next(err);
  }
});

// ---------------------
// PUT /api/submissions/:id
// Facilitator reviews submission and sets status / teacher remarks
// ---------------------
async function handleSubmissionReview(req, res, next) {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: 'Invalid submission ID' });

    const { grade, feedback, remarks, teacherRemarks, status, reviewedAt, teacherName, teacherId } = req.body;

    const sub = await prisma.submission.findUnique({
      where: { id },
      include: {
        module: {
          select: {
            id: true,
            title: true,
            teacherId: true,
            targetLevel: true,
            learningCenterId: true,
            learningArea: { select: { id: true, name: true, code: true } },
          },
        },
        learner: {
          select: {
            id: true,
            fullName: true,
            lrn: true,
            level: true,
            assignedTeacherId: true,
            learningCenterId: true,
          },
        },
      },
    });

    if (!sub) return res.status(404).json({ error: 'Submission not found' });

    if (req.user && req.user.role === 'TEACHER' && sub.module.teacherId !== req.user.profileId) {
      return res.status(403).json({ error: 'You can only review submissions for your own modules' });
    }

    const resolvedFeedback = teacherRemarks !== undefined
      ? teacherRemarks
      : (remarks !== undefined ? remarks : feedback);

    // Normalize learning progress status
    let normalizedStatus = status;
    if (status) {
      const lower = String(status).toLowerCase().replace(/_/g, ' ').trim();
      if (lower === 'mastered') normalizedStatus = 'Mastered';
      else if (lower === 'not mastered') normalizedStatus = 'Not Mastered';
    }

    // Gather all rows for this (moduleId, learnerId) so we preserve all uploaded files and consolidate if needed
    const allRows = await prisma.submission.findMany({
      where: {
        moduleId: sub.moduleId,
        learnerId: sub.learnerId,
      },
      orderBy: { submittedAt: 'asc' },
    });

    const groupedList = groupSubmissionsByLearnerAndModule(allRows.length > 0 ? allRows : [sub], await readAf2Records());
    const allFiles = groupedList[0]?.files || extractFilesFromSubmissionRow(sub);
    const primaryFile = allFiles[0] || null;
    const plainText = extractPlainContent(sub.content);

    const preservedContent = JSON.stringify({
      text: plainText,
      files: allFiles,
    });

    const updated = await prisma.submission.update({
      where: { id },
      data: {
        grade: grade !== undefined && grade !== null && grade !== '' ? Number(grade) : undefined,
        feedback: resolvedFeedback !== undefined ? String(resolvedFeedback).trim() : undefined,
        status: normalizedStatus || undefined,
        fileUrl: primaryFile?.fileUrl || sub.fileUrl || undefined,
        fileName: primaryFile?.fileName || sub.fileName || undefined,
        content: allFiles.length > 0 ? preservedContent : undefined,
      },
      include: {
        module: {
          select: {
            id: true,
            title: true,
            teacherId: true,
            targetLevel: true,
            learningCenterId: true,
            learningArea: { select: { id: true, name: true, code: true } },
          },
        },
        learner: {
          select: {
            id: true,
            fullName: true,
            lrn: true,
            level: true,
            assignedTeacherId: true,
            learningCenterId: true,
          },
        },
      },
    });

    // Clean up any duplicate rows for the same (moduleId, learnerId) now that files are consolidated on `id`
    if (allRows.length > 1) {
      const extraIds = allRows.map((r) => r.id).filter((rId) => rId !== id);
      if (extraIds.length > 0) {
        await prisma.submission.deleteMany({
          where: { id: { in: extraIds } },
        }).catch(() => {});
      }
    }

    // Also update LearnerProgress in database
    if (sub.learnerId && sub.moduleId && normalizedStatus) {
      const isMastered = normalizedStatus === 'Mastered';
      const isNotMastered = normalizedStatus === 'Not Mastered';

      if (isMastered || isNotMastered) {
        const masteryDb = isMastered ? 'MASTERED' : 'NOT_MASTERED';

        await upsertLearnerProgressForSchoolYear(
          sub.learnerId,
          sub.moduleId,
          sub.schoolYearId || null,
          {
            createData: { masteryStatus: masteryDb },
            updateData: { masteryStatus: masteryDb },
          }
        ).catch((err) => console.warn('Could not update learner progress:', err));

        await syncLearnerModuleProgress(sub.learnerId, sub.moduleId, {
          schoolYearId: sub.schoolYearId || null,
        });
      }
    }

    const scores = await getLearnerAssessmentScores(sub.learnerId, sub.moduleId);

    // Sync to persistent MySQL af2_records table
    if (normalizedStatus) {
      await syncAf2Record({
        learnerId: sub.learnerId,
        learnerName: sub.learner?.fullName || '',
        lrn: sub.learner?.lrn || '',
        level:
          sub.learner?.level === 'ELEMENTARY'
            ? 'A&E Elementary'
            : sub.learner?.level === 'JUNIOR' || String(sub.learner?.level || '').toUpperCase().includes('JUN')
            ? 'A&E Junior High'
            : 'A&E Elementary',
        learningCenterId: sub.learner?.learningCenterId || sub.module?.learningCenterId || null,
        teacherId: teacherId || sub.module?.teacherId || null,
        teacherName: teacherName || '',
        moduleId: sub.moduleId,
        moduleTitle: sub.module?.title || sub.title || 'Learning Module',
        strandName: sub.module?.learningArea?.name || '',
        preTestScore: scores.preTestScore,
        preTestTotal: scores.preTestTotal,
        postTestScore: scores.postTestScore,
        postTestTotal: scores.postTestTotal,
        assessment: normalizedStatus,
        moduleStatus: normalizedStatus,
        uploadedOutputs: allFiles.map((f) => f.fileName || f.fileUrl).join(', '),
        remarks: resolvedFeedback !== undefined ? String(resolvedFeedback).trim() : '',
        dateFinished: (reviewedAt || new Date().toISOString()).split('T')[0],
      });
    }

    const effectiveReviewTeacherId = teacherId || req.user?.profileId || sub.module?.teacherId || sub.learner?.assignedTeacherId;
    if (effectiveReviewTeacherId) {
      logTeacherActivity({
        teacherId: effectiveReviewTeacherId,
        type: 'SUBMISSION_REVIEWED',
        activityTypeLabel: 'Reviewed a Learner Submission',
        relatedEntity: `${sub.learner?.fullName || 'Learner'} — ${sub.module?.title || sub.title || 'Module'}`,
        description: `Reviewed submission from ${sub.learner?.fullName || 'Learner'} for "${sub.module?.title || sub.title || 'Learning Module'}" (${normalizedStatus || updated.status}).`,
        moduleId: sub.moduleId,
        learnerId: sub.learnerId,
        submissionId: updated.id,
        linkUrl: sub.moduleId ? `/dashboard/modules/${sub.moduleId}?tab=submissions` : '/dashboard/modules'
      });
    }

    res.json({
      ...formatSubmission(updated, allFiles, [updated.id]),
      ...scores,
    });
  } catch (err) {
    next(err);
  }
}

router.put('/:id', optionalAuth, handleSubmissionReview);
router.put('/:id/grade', optionalAuth, handleSubmissionReview);

export default router;
