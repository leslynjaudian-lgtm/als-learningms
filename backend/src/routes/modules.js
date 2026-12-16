import { Router } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __modulesFilename = fileURLToPath(import.meta.url);
const __modulesDirname = path.dirname(__modulesFilename);
const BACKEND_ROOT = path.resolve(__modulesDirname, '../..');
import prisma from '../config/prisma.js';
import { optionalAuth, authenticate, requireRole } from '../middleware/authMiddleware.js';
import { handleModuleFileUpload } from '../middleware/uploadMiddleware.js';
import { calculateModuleProgress, syncLearnerModuleProgress } from '../utils/progressCalculator.js';
import { getLearnerPagesRead, saveLearnerPagesRead, setLearnerPagesRead, getLearnerReadingState, saveLearnerReadingState } from '../utils/readingPagesStore.js';
import { notifyModulePublished } from '../services/notificationService.js';
import {
  invalidateModuleTranslationCache,
  scheduleModulePretranslation,
} from '../services/translationService.js';
import { parseManilaDeadline, isSubmissionDeadlinePassed } from '../utils/dateUtils.js';
import { logTeacherActivity } from '../utils/teacherActivityLogger.js';
import { formatLearningArea, normalizeLearningAreaStatus } from './learningAreas.js';
import { sanitizeInstructionsHtml } from '../utils/sanitizeInstructions.js';
import {
  persistUploadedFileToDb,
  resolveOrRestoreModuleFile,
  saveModuleDocumentMetadata,
  getModuleDocumentMetadata,
} from '../utils/fileStore.js';
import {
  validateModuleDocumentFile,
  convertDocxToPdf,
  UNSUPPORTED_FORMAT_ERROR,
  CONVERSION_FAILED_ERROR,
} from '../utils/documentConverter.js';
import { saveAttemptSnapshot } from '../utils/attemptSnapshotStore.js';
import { readAf2Records } from '../utils/af2RecordStore.js';
import {
  resolveSchoolYear,
  getActiveSchoolYear,
  isArchivedSchoolYear,
  getTeacherSchoolYearAssignment,
  isTeacherAssignmentActive,
  getLearnerSchoolYearAssignment,
  isLearnerAssignmentActive,
  findLearnerProgressForSchoolYear,
  upsertLearnerProgressForSchoolYear,
} from '../utils/schoolYearHelper.js';
import { evaluateAndAwardAchievements } from '../services/achievementService.js';

const router = Router();

// Idempotency cache for POST /api/modules to prevent duplicate modules on client timeout/retry
// Key: `${teacherId}:${clientRequestId}` -> { expiresAt, inFlightPromise?, moduleId? }
const recentModuleCreationCache = new Map();
const MODULE_IDEMPOTENCY_TTL_MS = 15 * 60 * 1000;

function pruneExpiredModuleCreationCache() {
  const now = Date.now();
  for (const [k, entry] of recentModuleCreationCache.entries()) {
    if (!entry.inFlightPromise && entry.expiresAt <= now) {
      recentModuleCreationCache.delete(k);
    }
  }
}

// Build a clean, readable filename for downloaded PDF modules (e.g. Science_LS2.pdf)
function buildReadablePdfFilename(m) {
  const rawTitle = String(m?.title || 'Learning_Module')
    .trim()
    .replace(/\.pdf$/i, '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');

  const rawStrand = String(m?.code || m?.learningArea?.code || '')
    .trim()
    .toUpperCase();
  const cleanStrand = rawStrand.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_+|_+$/g, '');

  const baseTitle = rawTitle || 'Learning_Module';
  if (
    cleanStrand &&
    !baseTitle.toUpperCase().endsWith(`_${cleanStrand}`) &&
    baseTitle.toUpperCase() !== cleanStrand
  ) {
    return `${baseTitle}_${cleanStrand}.pdf`;
  }
  return `${baseTitle}.pdf`;
}

// Validate and normalize Pre-Test or Post-Test questions array
function validateAndNormalizeAssessmentQuestions(rawQuestions, label = 'Assessment') {
  if (!Array.isArray(rawQuestions)) {
    return { valid: true, questions: [] };
  }

  const normalizedQuestions = [];
  for (let i = 0; i < rawQuestions.length; i++) {
    const q = rawQuestions[i] || {};
    const qNum = i + 1;
    const qText = String(q.questionText ?? q.prompt ?? q.question ?? '').trim();

    if (!qText) {
      return {
        valid: false,
        error: `${label} Question ${qNum}: Please enter a question.`,
      };
    }

    const rawOptions = Array.isArray(q.options)
      ? q.options
      : Array.isArray(q.choices)
      ? q.choices
      : [];

    if (rawOptions.length < 2) {
      return {
        valid: false,
        error: `${label} Question ${qNum}: Please provide at least two answer options.`,
      };
    }

    const normalizedOptions = [];
    const seenOptionTexts = new Set();

    for (let j = 0; j < rawOptions.length; j++) {
      const opt = rawOptions[j];
      const optId = typeof opt === 'object' && opt?.id ? Number(opt.id) : null;
      const optText =
        typeof opt === 'string'
          ? opt.trim()
          : String(opt?.optionText ?? opt?.text ?? '').trim();

      if (!optText) {
        return {
          valid: false,
          error: `${label} Question ${qNum}: Empty answer choices are not allowed.`,
        };
      }

      const lowerText = optText.toLowerCase();
      if (seenOptionTexts.has(lowerText)) {
        return {
          valid: false,
          error: `${label} Question ${qNum}: Duplicate answer choices are not allowed.`,
        };
      }
      seenOptionTexts.add(lowerText);

      const letterAtJ = String.fromCharCode(65 + j);
      const isCorrect =
        typeof opt === 'object' && opt?.isCorrect !== undefined
          ? Boolean(opt.isCorrect)
          : q.correctOptionIndex !== undefined && q.correctOptionIndex !== null
          ? Number(q.correctOptionIndex) === j
          : q.correctAnswer !== undefined && q.correctAnswer !== null
          ? q.correctAnswer === j || String(q.correctAnswer).toUpperCase() === letterAtJ
          : false;

      normalizedOptions.push({
        id: !isNaN(optId) && optId > 0 ? optId : null,
        optionText: optText,
        isCorrect: Boolean(isCorrect),
        sortOrder: j + 1,
      });
    }

    const correctCount = normalizedOptions.filter((o) => o.isCorrect).length;
    if (correctCount !== 1) {
      return {
        valid: false,
        error: `${label} Question ${qNum}: Please select the correct answer in the Answer Key.`,
      };
    }

    const correctFb =
      q.correctFeedback !== undefined && q.correctFeedback !== null
        ? String(q.correctFeedback).trim()
        : '';
    const incorrectFb =
      q.incorrectFeedback !== undefined && q.incorrectFeedback !== null
        ? String(q.incorrectFeedback).trim()
        : '';

    if (!correctFb) {
      return {
        valid: false,
        error: `${label} Question ${qNum}: Please provide Correct Answer Feedback.`,
      };
    }

    if (!incorrectFb) {
      return {
        valid: false,
        error: `${label} Question ${qNum}: Please provide Incorrect Answer Feedback.`,
      };
    }

    const qId = q.id ? Number(q.id) : null;
    const hasCorrectFeedback = q.correctFeedback !== undefined;
    const hasIncorrectFeedback = q.incorrectFeedback !== undefined;
    const hasExplanation = q.explanation !== undefined;
    normalizedQuestions.push({
      id: !isNaN(qId) && qId > 0 ? qId : null,
      questionText: qText,
      explanation: q.explanation ? String(q.explanation).trim() : null,
      correctFeedback: correctFb,
      incorrectFeedback: incorrectFb,
      hasCorrectFeedback,
      hasIncorrectFeedback,
      hasExplanation,
      points: 1,
      sortOrder: i + 1,
      options: normalizedOptions,
    });
  }

  return { valid: true, questions: normalizedQuestions };
}

// Synchronize Pre-Test or Post-Test questions for a module without creating duplicate assessments/questions
// and while preserving existing learner attempts and scores.
async function syncModuleAssessment({ moduleId, teacherId, moduleTitle, type, questions, instructions }) {
  const existingAssessments = await prisma.assessment.findMany({
    where: { moduleId, type },
    include: {
      questions: {
        orderBy: { sortOrder: 'asc' },
        include: {
          options: {
            orderBy: { sortOrder: 'asc' },
          },
        },
      },
      _count: { select: { attempts: true } },
    },
    orderBy: { id: 'asc' },
  });

  // Pick the primary assessment (prefer one with attempts if duplicates existed)
  let assessment =
    existingAssessments.find((a) => (a._count?.attempts || 0) > 0) ||
    existingAssessments[0] ||
    null;

  // Clean up any accidental duplicate assessments of the same type that have no attempts
  for (const extra of existingAssessments) {
    if (assessment && extra.id !== assessment.id && (extra._count?.attempts || 0) === 0) {
      await prisma.assessment.delete({ where: { id: extra.id } });
    }
  }

  const assessmentTitle = `${moduleTitle} - ${type === 'PRE_TEST' ? 'Pre-Test' : 'Post-Test'}`;
  const hasExplicitInstructions = instructions !== undefined;
  const resolvedInstructions = hasExplicitInstructions
    ? (instructions != null && String(instructions).trim() ? String(instructions).trim() : null)
    : undefined;

  if (!questions || questions.length === 0) {
    if (assessment) {
      if (hasExplicitInstructions) {
        await prisma.assessment.update({
          where: { id: assessment.id },
          data: { title: assessmentTitle, description: resolvedInstructions },
        });
      }
      const existingQIds = (assessment.questions || []).map((q) => q.id);
      if (existingQIds.length > 0) {
        await prisma.answerOption.deleteMany({ where: { questionId: { in: existingQIds } } });
        await prisma.question.deleteMany({ where: { id: { in: existingQIds } } });
      }
    }
    return;
  }

  if (!assessment) {
    assessment = await prisma.assessment.create({
      data: {
        moduleId,
        teacherId,
        title: assessmentTitle,
        type,
        description: resolvedInstructions ?? null,
      },
      include: {
        questions: {
          orderBy: { sortOrder: 'asc' },
          include: { options: { orderBy: { sortOrder: 'asc' } } },
        },
      },
    });
  } else {
    const updateData = { title: assessmentTitle };
    if (hasExplicitInstructions) {
      updateData.description = resolvedInstructions;
    }
    await prisma.assessment.update({
      where: { id: assessment.id },
      data: updateData,
    });
  }

  const existingQuestions = Array.isArray(assessment.questions) ? assessment.questions : [];
  const existingQMap = new Map(existingQuestions.map((eq) => [eq.id, eq]));
  const keptQuestionIds = new Set();

  for (let i = 0; i < questions.length; i++) {
    const q = questions[i];
    let targetExistingQ = null;

    if (q.id && existingQMap.has(q.id) && !keptQuestionIds.has(q.id)) {
      targetExistingQ = existingQMap.get(q.id);
    } else if (!q.id && existingQuestions[i] && !keptQuestionIds.has(existingQuestions[i].id)) {
      // Fallback positional match if editing without explicit question IDs
      const positionalCandidate = existingQuestions[i];
      const isReferencedExplicitlyLater = questions
        .slice(i + 1)
        .some((laterQ) => laterQ.id === positionalCandidate.id);
      if (!isReferencedExplicitlyLater) {
        targetExistingQ = positionalCandidate;
      }
    }

    if (targetExistingQ) {
      keptQuestionIds.add(targetExistingQ.id);
      await prisma.question.update({
        where: { id: targetExistingQ.id },
        data: {
          questionText: q.questionText,
          questionType: 'MULTIPLE_CHOICE',
          points: 1,
          explanation: q.hasExplanation ? q.explanation : (targetExistingQ.explanation ?? null),
          correctFeedback: q.hasCorrectFeedback ? q.correctFeedback : (targetExistingQ.correctFeedback ?? null),
          incorrectFeedback: q.hasIncorrectFeedback ? q.incorrectFeedback : (targetExistingQ.incorrectFeedback ?? null),
          sortOrder: i + 1,
        },
      });

      const existingOpts = Array.isArray(targetExistingQ.options) ? targetExistingQ.options : [];
      const existingOptMap = new Map(existingOpts.map((eo) => [eo.id, eo]));
      const keptOptionIds = new Set();

      for (let j = 0; j < q.options.length; j++) {
        const opt = q.options[j];
        let targetExistingOpt = null;

        if (opt.id && existingOptMap.has(opt.id) && !keptOptionIds.has(opt.id)) {
          targetExistingOpt = existingOptMap.get(opt.id);
        } else if (!opt.id && existingOpts[j] && !keptOptionIds.has(existingOpts[j].id)) {
          const posOpt = existingOpts[j];
          const isOptReferencedLater = q.options
            .slice(j + 1)
            .some((laterO) => laterO.id === posOpt.id);
          if (!isOptReferencedLater) {
            targetExistingOpt = posOpt;
          }
        }

        if (targetExistingOpt) {
          keptOptionIds.add(targetExistingOpt.id);
          await prisma.answerOption.update({
            where: { id: targetExistingOpt.id },
            data: {
              optionText: opt.optionText,
              isCorrect: Boolean(opt.isCorrect),
              sortOrder: j + 1,
            },
          });
        } else {
          const createdOpt = await prisma.answerOption.create({
            data: {
              questionId: targetExistingQ.id,
              optionText: opt.optionText,
              isCorrect: Boolean(opt.isCorrect),
              sortOrder: j + 1,
            },
          });
          keptOptionIds.add(createdOpt.id);
        }
      }

      const optIdsToRemove = existingOpts
        .filter((eo) => !keptOptionIds.has(eo.id))
        .map((eo) => eo.id);
      if (optIdsToRemove.length > 0) {
        await prisma.answerOption.deleteMany({
          where: { id: { in: optIdsToRemove } },
        });
      }
    } else {
      const createdQ = await prisma.question.create({
        data: {
          assessmentId: assessment.id,
          questionText: q.questionText,
          questionType: 'MULTIPLE_CHOICE',
          points: 1,
          explanation: q.explanation || null,
          correctFeedback: q.correctFeedback || null,
          incorrectFeedback: q.incorrectFeedback || null,
          sortOrder: i + 1,
        },
      });
      keptQuestionIds.add(createdQ.id);

      for (let j = 0; j < q.options.length; j++) {
        const opt = q.options[j];
        await prisma.answerOption.create({
          data: {
            questionId: createdQ.id,
            optionText: opt.optionText,
            isCorrect: Boolean(opt.isCorrect),
            sortOrder: j + 1,
          },
        });
      }
    }
  }

  const questionIdsToRemove = existingQuestions
    .filter((eq) => !keptQuestionIds.has(eq.id))
    .map((eq) => eq.id);
  if (questionIdsToRemove.length > 0) {
    await prisma.answerOption.deleteMany({
      where: { questionId: { in: questionIdsToRemove } },
    });
    await prisma.question.deleteMany({
      where: { id: { in: questionIdsToRemove } },
    });
  }
}
function formatModule(m, reqUser, targetSchoolYearId = null) {
  let displayLevel = m.targetLevel === 'ELEMENTARY' ? 'A&E Elementary' : 'A&E Junior High';
  if (m.targetLevel === 'ELEMENTARY' || m.targetLevel === 'A&E Elementary') {
    displayLevel = 'A&E Elementary';
  } else if (
    m.targetLevel === 'JUNIOR' ||
    m.targetLevel === 'A&E Junior' ||
    m.targetLevel === 'A&E Junior High' ||
    String(m.targetLevel || '').toUpperCase().includes('JUN')
  ) {
    displayLevel = 'A&E Junior High';
  }

  const assignedLearnerIds = Array.isArray(m.assignments)
    ? m.assignments.map((a) => a.learnerId)
    : [];
  const isAllLearners = assignedLearnerIds.length === 0;

  const isAssigned = Array.isArray(m.assignments) && reqUser?.profileId
    ? m.assignments.some((a) => a.learnerId === reqUser.profileId)
    : false;

  const formattedAssessments = Array.isArray(m.assessments)
    ? m.assessments.map((ass) => {
        const sortedQuestions = Array.isArray(ass.questions)
          ? [...ass.questions].sort(
              (a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || (a.id ?? 0) - (b.id ?? 0)
            )
          : [];
        const rawDesc = ass.description ? String(ass.description).trim() : '';
        const isLegacyPlaceholder =
          rawDesc === `Pre-Test (Assessment) for ${m.title}` ||
          rawDesc === `Post-Test for ${m.title}`;
        const assessmentInstructions = isLegacyPlaceholder ? '' : rawDesc;
        return {
          id: ass.id,
          title: ass.title,
          type: ass.type,
          description: assessmentInstructions,
          instructions: assessmentInstructions,
          questionsCount: sortedQuestions.length,
          attempts: ass.attempts || [],
          questions: sortedQuestions.map((q) => {
            const sortedOpts = Array.isArray(q.options)
              ? [...q.options].sort(
                  (a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || (a.id ?? 0) - (b.id ?? 0)
                )
              : [];
            const opts = sortedOpts.map((opt) => ({
              id: opt.id,
              optionText: opt.optionText,
              isCorrect: Boolean(opt.isCorrect),
              sortOrder: opt.sortOrder,
            }));
            const correctOpt = opts.find((o) => o.isCorrect);
            return {
              id: q.id,
              prompt: q.questionText,
              questionText: q.questionText,
              questionType: q.questionType,
              points: q.points,
              explanation: q.explanation || '',
              correctFeedback: q.correctFeedback || '',
              incorrectFeedback: q.incorrectFeedback || '',
              sortOrder: q.sortOrder,
              options: opts,
              choices: opts.map((o) => o.optionText),
              correctAnswer: opts.findIndex((o) => o.isCorrect),
              correctAnswerText: correctOpt?.optionText || '',
            };
          }),
        };
      })
    : [];

  const preTest = formattedAssessments.find((a) => a.type === 'PRE_TEST') || null;
  const postTest = formattedAssessments.find((a) => a.type === 'POST_TEST') || null;

  let fileName = '';
  let fileType = '';
  if (m.fileUrl) {
    fileName = m.fileUrl.split('/').pop() || 'Learning Material';
    const ext = fileName.split('.').pop()?.toUpperCase() || '';
    if (['JPG', 'JPEG', 'PNG', 'WEBP', 'GIF'].includes(ext)) {
      fileType = 'IMAGE';
    } else if (['DOC', 'DOCX'].includes(ext)) {
      fileType = 'DOCX';
    } else {
      fileType = 'PDF';
    }
  }

  let formattedPublishedDate = '';
  if (m.createdAt) {
    try {
      const d = new Date(m.createdAt);
      formattedPublishedDate = d.toLocaleDateString('en-US', {
        timeZone: 'Asia/Manila',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    } catch {
      formattedPublishedDate = m.createdAt.toISOString().split('T')[0];
    }
  }

  // Learner Progress details strictly scoped to the authenticated learner
  const progressRecord = Array.isArray(m.learnerProgress) && m.learnerProgress.length > 0 ? m.learnerProgress[0] : null;
  const learnerId = reqUser?.role === 'LEARNER'
    ? (reqUser.profileId || progressRecord?.learnerId || null)
    : (progressRecord?.learnerId || null);
  const effectiveSyId = targetSchoolYearId ?? m.schoolYearId ?? null;
  const readingState = learnerId ? getLearnerReadingState(learnerId, m.id, effectiveSyId) : null;
  const storedPages = readingState ? readingState.pagesRead : (learnerId ? getLearnerPagesRead(learnerId, m.id, effectiveSyId) : []);
  const safeTotalPages = progressRecord?.totalPages || m.pagesCount || (Array.isArray(m.pages) ? m.pages.length : 0) || 29;

  let pagesRead = [];
  let completedPages = 0;

  if (storedPages && storedPages.length > 0) {
    // Highest page reached determines module reading progress history
    const highestPage = Math.max(...storedPages.map(Number).filter((n) => n > 0));
    const safeHighest = Math.min(highestPage, safeTotalPages);
    pagesRead = Array.from({ length: safeHighest }, (_, i) => i + 1);
    completedPages = safeHighest;
  } else if (progressRecord?.completedAt || m.completed) {
    // Legitimate completed module from historical record
    completedPages = safeTotalPages;
    pagesRead = Array.from({ length: completedPages }, (_, i) => i + 1);
  } else if ((progressRecord?.completedPages || 0) > 0) {
    completedPages = Math.min(progressRecord.completedPages, safeTotalPages);
    pagesRead = Array.from({ length: completedPages }, (_, i) => i + 1);
    if (learnerId) {
      saveLearnerPagesRead(learnerId, m.id, pagesRead);
    }
  } else {
    // Incomplete module without stored unique page history:
    // Do NOT generate a synthetic sequence from completedPages or current page.
    pagesRead = [];
    completedPages = 0;
  }

  const hasReadingHistory = pagesRead.length > 0 || completedPages > 0 || (readingState && Array.isArray(readingState.pagesRead) && readingState.pagesRead.length > 0);
  const curPage = readingState?.currentPage || (completedPages > 0 ? completedPages : 1);
  const attempts = (m.assessments || []).flatMap((a) => a.attempts || []);
  const submissions = m.submissions || [];
  const progressCalc = calculateModuleProgress({
    module: m,
    learnerProgress: progressRecord
      ? {
          ...progressRecord,
          completedPages,
          totalPages: safeTotalPages,
          currentPage: curPage,
          pagesRead,
          highestPageReached: readingState?.highestPageReached || completedPages,
          readingStarted: hasReadingHistory,
        }
      : (hasReadingHistory
          ? {
              completedPages,
              totalPages: safeTotalPages,
              currentPage: curPage,
              pagesRead,
              highestPageReached: readingState?.highestPageReached || completedPages,
              readingStarted: true,
            }
          : null),
    attempts,
    submissions,
    currentPage: hasReadingHistory ? curPage : 0,
  });

  const isCompleted = progressCalc.completed;
  const isInProgress = progressCalc.progressStatus === 'IN_PROGRESS';
  const progressPct = progressCalc.progress;

  let extractedModuleNumber = null;
  const numMatch = (m.code || '').match(/\d+$/) || (m.title || '').match(/Module\s*(\d+)/i) || (m.code || '').match(/(?:MOD|M)[-_]?(\d+)/i);
  if (numMatch) {
    extractedModuleNumber = parseInt(numMatch[1] || numMatch[0], 10);
  }

  // Submission deadline evaluation (authoritative Asia/Manila server time)
  const learnerAssignment = Array.isArray(m.assignments) && reqUser?.profileId
    ? m.assignments.find((a) => a.learnerId === reqUser.profileId)
    : null;
  const dueDate = learnerAssignment?.dueDate
    ? learnerAssignment.dueDate.toISOString().split('T')[0]
    : null;
  const dateEndedStr = m.dateEnded ? m.dateEnded.toISOString().split('T')[0] : null;
  const effectiveDeadline = dueDate || dateEndedStr;
  const isSubmissionClosed = Boolean(effectiveDeadline && isSubmissionDeadlinePassed(effectiveDeadline));

  const firstPage = Array.isArray(m.pages) && m.pages.length > 0
    ? (m.pages.find((p) => p.pageNumber === 1) || m.pages[0])
    : null;
  const readingInstructions = firstPage?.content ? firstPage.content.trim() : '';

  const savedCode = m.code ? String(m.code).trim() : '';
  const areaCode = m.learningArea?.code ? String(m.learningArea.code).trim() : '';
  const resolvedCode = savedCode || areaCode || '';

  return {
    id: m.id,
    code: resolvedCode,
    moduleCode: resolvedCode || `MOD-${m.id}`,
    moduleNumber: extractedModuleNumber,
    title: m.title,
    description: sanitizeInstructionsHtml(m.description) || '',
    instructions: sanitizeInstructionsHtml(m.instructions || m.description) || '',
    readingInstructions,
    learningNotes: readingInstructions,
    activitiesRelated: m.activitiesRelated || '',
    dateStarted: m.dateStarted ? m.dateStarted.toISOString().split('T')[0] : null,
    dateEnded: dateEndedStr,
    dueDate,
    submissionDeadline: effectiveDeadline,
    isSubmissionClosed,
    isOverdue: Boolean(!isCompleted && isSubmissionClosed),
    strand: m.learningArea?.name || 'General Curriculum',
    strandCode: resolvedCode,
    learningAreaId: m.learningAreaId,
    learningArea: m.learningArea
      ? {
          id: m.learningArea.id,
          code: String(m.learningArea.code || '').trim(),
          name: String(m.learningArea.name || '').trim(),
          status: normalizeLearningAreaStatus(m.learningArea.status),
        }
      : null,
    level: displayLevel,
    programLevel: displayLevel,
    targetLevel: m.targetLevel,
    teacherId: m.teacherId,
    teacherName: m.teacher?.fullName || 'ALS Facilitator',
    learningCenterId: m.learningCenterId,
    learningCenter: m.learningCenter?.name || '—',
    fileUrl: m.fileUrl || '',
    fileName,
    fileType,
    downloadFileName: buildReadablePdfFilename(m),
    coverImageUrl: m.coverImageUrl || '',
    status: m.status || 'PUBLISHED',
    pagesCount: m._count?.pages ?? (Array.isArray(m.pages) ? m.pages.length : 0),
    activitiesCount: m._count?.pages ?? (Array.isArray(m.pages) ? m.pages.length : 0),
    assessmentsCount: m._count?.assessments ?? (Array.isArray(m.assessments) ? m.assessments.length : 0),
    assignedCount: m._count?.assignments ?? (Array.isArray(m.assignments) ? m.assignments.length : 0),
    isAssigned,
    isAllLearners,
    assignedLearnerIds,
    pages: m.pages || [],
    assessments: formattedAssessments,
    preTest,
    postTest,
    preTestInstructions: preTest?.instructions || '',
    postTestInstructions: postTest?.instructions || '',
    progress: progressPct,
    completed: isCompleted,
    progressStatus: isCompleted ? 'COMPLETED' : (isInProgress ? 'IN_PROGRESS' : 'NOT_STARTED'),
    preTestScore: progressRecord?.preTestScore != null ? Number(progressRecord.preTestScore) : null,
    postTestScore: progressRecord?.postTestScore != null ? Number(progressRecord.postTestScore) : null,
    masteryStatus: progressRecord?.masteryStatus || 'NOT_EVALUATED',
    currentPage: curPage,
    viewMode: readingState?.viewMode || 'long',
    highestPageReached: readingState?.highestPageReached || completedPages,
    completedPages,
    totalPages: progressRecord?.totalPages || m.pagesCount || (Array.isArray(m.pages) ? m.pages.length : 0) || 0,
    pagesRead,
    readingStarted: hasReadingHistory,
    learnerProgress: m.learnerProgress || [],
    createdAt: m.createdAt,
    publishedDate: formattedPublishedDate,
    datePublished: formattedPublishedDate,
    updatedAt: m.updatedAt,
  };
}

// ---------------------
// GET /api/modules
// List modules with strict role scoping
// ---------------------
router.get('/', optionalAuth, async (req, res, next) => {
  try {
    const { teacherId, learningCenterId, level, targetLevel, target_level, strandId, portal, schoolYearId, allSchoolYears } = req.query;
    const where = {};
    const resolvedSy = allSchoolYears === 'true' ? null : await resolveSchoolYear(schoolYearId);

    // Normalize requested ALS level directly to Prisma's AlsLevel enum ('ELEMENTARY' or 'JUNIOR')
    const rawLevel = targetLevel || target_level || level;
    let normalizedTargetLevel = null;
    if (rawLevel) {
      const upper = String(rawLevel).toUpperCase().trim();
      if (upper === 'ELEMENTARY' || upper.includes('ELEM')) {
        normalizedTargetLevel = 'ELEMENTARY';
      } else if (upper === 'JUNIOR' || upper.includes('JUN') || upper.includes('JHS') || upper.includes('SEC')) {
        normalizedTargetLevel = 'JUNIOR';
      }
    }

    let resolvedLearnerProfileId = null;
    let learnerActiveSy = null;

    // 1. Role Enforcement:
    if (req.user && req.user.role === 'LEARNER') {
      let learner = req.user.learnerProfile;
      if (!learner) {
        learner = await prisma.learner.findUnique({
          where: { userId: req.user.id },
          include: { learningCenter: true, assignedTeacher: true },
        });
      }

      if (!learner) {
        return res.json([]);
      }
      resolvedLearnerProfileId = learner.id;

      const activeSy = await getActiveSchoolYear();
      learnerActiveSy = activeSy;

      let effectiveCenterId = learner.learningCenterId;
      let effectiveLevel = learner.level;

      if (activeSy) {
        const lAssign = await getLearnerSchoolYearAssignment(learner.id, activeSy);
        if (!isLearnerAssignmentActive(lAssign)) {
          return res.json([]);
        }
        effectiveCenterId = lAssign.learningCenterId;
        effectiveLevel = lAssign.level;
      } else if (!effectiveCenterId) {
        return res.json([]);
      }

      // Condition 1: Module status = PUBLISHED
      where.status = 'PUBLISHED';
      where.code = { not: 'LS2-MOCK-001' };

      if (activeSy) {
        // Learner sees ONLY modules assigned for the active school year
        where.OR = [
          {
            schoolYearId: activeSy.id,
            learningCenterId: effectiveCenterId,
            targetLevel: effectiveLevel,
            OR: [
              { assignments: { none: {} } },
              { assignments: { some: { learnerId: learner.id, schoolYearId: activeSy.id } } },
            ],
          },
          {
            assignments: {
              some: {
                learnerId: learner.id,
                schoolYearId: activeSy.id,
                approvalStatus: 'APPROVED',
              },
            },
          },
        ];
      } else {
        where.learningCenterId = effectiveCenterId;
        where.targetLevel = effectiveLevel;
        where.AND = [
          {
            OR: [
              { assignments: { none: {} } },
              { assignments: { some: { learnerId: learner.id } } },
            ],
          },
        ];
      }
    } else if (portal === 'learner' && !req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    } else if (req.user && req.user.role === 'TEACHER') {
      // Teacher sees ONLY modules created by that teacher
      where.teacherId = req.user.profileId;

      let teacherSpec = '';
      if (resolvedSy && resolvedSy.status === 'ACTIVE') {
        const tAssign = await getTeacherSchoolYearAssignment(req.user.profileId, resolvedSy);
        if (!isTeacherAssignmentActive(tAssign)) {
          return res.json([]);
        }
        teacherSpec = String(tAssign.alsLevel || 'Both').toLowerCase();
      } else if (resolvedSy && isArchivedSchoolYear(resolvedSy)) {
        const tAssign = await getTeacherSchoolYearAssignment(req.user.profileId, resolvedSy);
        if (!tAssign) return res.json([]);
        teacherSpec = String(tAssign.alsLevel || 'Both').toLowerCase();
      } else {
        teacherSpec = String(req.user.teacherProfile?.specialization || 'Both').toLowerCase();
      }

      // Backend authorization: Validate requested level against teacher's assigned levels
      const allowsElem = teacherSpec.includes('elem') || teacherSpec.includes('both');
      const allowsJhs = teacherSpec.includes('junior') || teacherSpec.includes('jhs') || teacherSpec.includes('sec') || teacherSpec.includes('both');

      if (normalizedTargetLevel === 'ELEMENTARY' && !allowsElem) {
        return res.status(403).json({ error: 'You are not authorized to view A&E Elementary modules.' });
      }
      if (normalizedTargetLevel === 'JUNIOR' && !allowsJhs) {
        return res.status(403).json({ error: 'You are not authorized to view A&E Junior High modules.' });
      }

      if (normalizedTargetLevel) {
        where.targetLevel = normalizedTargetLevel;
      } else {
        if (allowsElem && !allowsJhs) {
          where.targetLevel = 'ELEMENTARY';
        } else if (allowsJhs && !allowsElem) {
          where.targetLevel = 'JUNIOR';
        }
      }
    } else if (teacherId) {
      const tid = parseInt(teacherId, 10);
      if (!isNaN(tid)) where.teacherId = tid;
      if (normalizedTargetLevel) {
        where.targetLevel = normalizedTargetLevel;
      }
    }

    if (req.user?.role !== 'LEARNER') {
      if (resolvedSy) {
        where.schoolYearId = resolvedSy.id;
      }

      if (learningCenterId) {
        const cid = parseInt(learningCenterId, 10);
        if (!isNaN(cid)) where.learningCenterId = cid;
      }

      if (normalizedTargetLevel) {
        where.targetLevel = normalizedTargetLevel;
      }
    }

    if (strandId) {
      const sid = parseInt(strandId, 10);
      if (!isNaN(sid)) where.learningAreaId = sid;
    }

    const learnerProfileId = req.user?.role === 'LEARNER'
      ? (resolvedLearnerProfileId || req.user.profileId)
      : null;

    const modules = await prisma.module.findMany({
      where,
      include: {
        learningArea: true,
        teacher: { select: { id: true, fullName: true } },
        learningCenter: { select: { id: true, name: true } },
        assignments: true,
        pages: { select: { id: true, pageNumber: true, content: true } },
        learnerProgress: learnerProfileId ? {
          where: {
            learnerId: learnerProfileId,
            ...(learnerActiveSy ? { schoolYearId: learnerActiveSy.id } : {}),
          },
        } : false,
        submissions: learnerProfileId ? {
          where: {
            learnerId: learnerProfileId,
            ...(learnerActiveSy ? { schoolYearId: learnerActiveSy.id } : {}),
          },
          select: { id: true, status: true, submittedAt: true },
        } : false,
        assessments: {
          include: {
            questions: { select: { id: true } },
            attempts: learnerProfileId ? {
              where: {
                learnerId: learnerProfileId,
                status: 'SUBMITTED',
                ...(learnerActiveSy ? { schoolYearId: learnerActiveSy.id } : {}),
              },
            } : false,
          },
        },
        _count: {
          select: { pages: true, assessments: true, assignments: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json(
      modules.map((m) =>
        formatModule(
          m,
          learnerProfileId ? { ...req.user, profileId: learnerProfileId } : req.user,
          learnerActiveSy?.id ?? resolvedSy?.id ?? null
        )
      )
    );
  } catch (err) {
    next(err);
  }
});

// ---------------------
// GET /api/modules/strands
// Get all official learning strands (learning areas)
// ---------------------
router.get('/strands', async (req, res, next) => {
  try {
    const includeInactive = String(req.query.includeInactive || '').toLowerCase() === 'true';
    const areas = await prisma.learningArea.findMany({
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    });
    const formatted = areas.map(formatLearningArea);
    res.json(includeInactive ? formatted : formatted.filter((a) => a.status === 'Active'));
  } catch (err) {
    next(err);
  }
});

// ---------------------
// GET /api/modules/:id
// Get a single module with pages
// ---------------------
router.get('/:id', optionalAuth, async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: 'Invalid module ID' });

    if (req.query.portal === 'learner' && !req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    let learner = null;
    let learnerProfileId = null;
    const activeSy = await getActiveSchoolYear();
    const learnerTargetSy = req.query.schoolYearId ? await resolveSchoolYear(req.query.schoolYearId) : activeSy;
    const learnerSyId = learnerTargetSy?.id || null;

    if (req.user?.role === 'LEARNER') {
      learner = req.user.learnerProfile;
      if (!learner) {
        learner = await prisma.learner.findUnique({
          where: { userId: req.user.id },
          include: { learningCenter: true, assignedTeacher: true },
        });
      }
      learnerProfileId = learner?.id || req.user.profileId || null;
      if (!learnerProfileId) {
        return res.status(403).json({ error: 'Learner profile not found.' });
      }
    }

    const mod = await prisma.module.findUnique({
      where: { id },
      include: {
        learningArea: true,
        teacher: { select: { id: true, fullName: true } },
        learningCenter: { select: { id: true, name: true } },
        pages: {
          select: { id: true, pageNumber: true, content: true },
          orderBy: { pageNumber: 'asc' },
        },
        assessments: {
          include: {
            questions: {
              orderBy: { sortOrder: 'asc' },
              include: {
                options: {
                  orderBy: { sortOrder: 'asc' },
                },
              },
            },
            attempts: learnerProfileId ? {
              where: {
                learnerId: learnerProfileId,
                ...(learnerSyId ? { schoolYearId: learnerSyId } : {}),
              },
              include: {
                answers: true,
              },
              orderBy: { submittedAt: 'desc' },
            } : false,
          },
        },
        assignments: true,
        learnerProgress: learnerProfileId ? {
          where: {
            learnerId: learnerProfileId,
            ...(learnerSyId ? { schoolYearId: learnerSyId } : {}),
          },
        } : false,
        submissions: learnerProfileId ? {
          where: {
            learnerId: learnerProfileId,
            ...(learnerSyId ? { schoolYearId: learnerSyId } : {}),
          },
          select: { id: true, status: true, submittedAt: true },
        } : false,
        _count: { select: { pages: true, assessments: true, assignments: true } },
      },
    });

    if (!mod) {
      return res.status(404).json({ error: 'Module not found' });
    }

    // Role check: Teacher can ONLY view modules assigned/owned by that teacher
    if (req.user && req.user.role === 'TEACHER') {
      const allowedTeacherIds = [req.user.profileId, req.user.userId, req.user.id]
        .filter((v) => v != null && !isNaN(Number(v)))
        .map(Number);
      if (!allowedTeacherIds.includes(Number(mod.teacherId))) {
        return res.status(403).json({ error: 'Access denied. You can only view modules assigned to your classes.' });
      }
    }

    // Role check: If learner, verify active SY assignment, published status, CLC, ALS level, and SY module assignment
    if (req.user && req.user.role === 'LEARNER') {
      if (!learner) {
        learner = await prisma.learner.findUnique({
          where: { userId: req.user.id },
          include: { learningCenter: true, assignedTeacher: true },
        });
      }

      let effectiveCenterId = learner?.learningCenterId || null;
      let effectiveLevel = learner?.level || null;

      if (learnerTargetSy) {
        const lAssign = await getLearnerSchoolYearAssignment(learner.id, learnerTargetSy);
        if (!isLearnerAssignmentActive(lAssign)) {
          return res.status(403).json({ error: 'You do not have an active assignment for this school year.' });
        }
        effectiveCenterId = lAssign.learningCenterId;
        effectiveLevel = lAssign.level;
      }

      const syAssignments = learnerSyId
        ? (mod.assignments || []).filter((a) => Number(a.schoolYearId) === Number(learnerSyId))
        : (mod.assignments || []);

      const hasApprovedAssignment = syAssignments.some(
        (a) => a.learnerId === learner?.id && a.approvalStatus === 'APPROVED'
      );
      const matchesCenterAndLevel =
        effectiveCenterId &&
        mod.learningCenterId === effectiveCenterId &&
        mod.targetLevel === effectiveLevel &&
        (!learnerSyId || Number(mod.schoolYearId) === Number(learnerSyId)) &&
        (syAssignments.length === 0 || syAssignments.some((a) => a.learnerId === learner?.id));

      const isAuthorized =
        learner &&
        mod.status === 'PUBLISHED' &&
        (matchesCenterAndLevel || hasApprovedAssignment);

      if (!isAuthorized) {
        return res.status(403).json({ error: 'You are not authorized to view this learning module.' });
      }
    }

    const formatted = formatModule(
      mod,
      learnerProfileId ? { ...req.user, profileId: learnerProfileId } : req.user,
      learnerSyId
    );

    const [fileSize, learnersStartedCount, moduleLifecycleMeta, docMeta] = await Promise.all([
      resolveModuleFileSizeBytes(mod.fileUrl || mod.pages?.[0]?.mediaUrl, mod.title),
      req.user && req.user.role !== 'LEARNER' ? getLearnersStartedCount(mod.id) : Promise.resolve(0),
      req.user && req.user.role !== 'LEARNER'
        ? getModuleLifecycleMetadata(mod)
        : Promise.resolve({ incompleteLearnersCount: 0, hasProtectedLearnerRecords: false }),
      getModuleDocumentMetadata(mod.fileUrl || mod.pages?.[0]?.mediaUrl),
    ]);

    res.json({
      ...formatted,
      fileSize,
      originalFileUrl: docMeta?.originalFileUrl || formatted.fileUrl || '',
      originalFileName: docMeta?.originalFileName || formatted.fileName || '',
      originalFileType: docMeta?.originalFileType || formatted.fileType || 'PDF',
      processingStatus: docMeta?.processingStatus || 'COMPLETED',
      learnersStartedCount,
      incompleteLearnersCount: moduleLifecycleMeta.incompleteLearnersCount,
      hasProtectedLearnerRecords: moduleLifecycleMeta.hasProtectedLearnerRecords,
      affectedLearnersCount: moduleLifecycleMeta.affectedLearnersCount,
      affectedSubmissionsCount: moduleLifecycleMeta.affectedSubmissionsCount,
      affectedRecordsCount: moduleLifecycleMeta.affectedRecordsCount,
      unrecordedCount: moduleLifecycleMeta.unrecordedCount,
    });
  } catch (err) {
    next(err);
  }
});

async function resolveModuleFileSizeBytes(rawFileUrl, moduleTitle = '') {
  try {
    const cleanUrl = String(rawFileUrl || '').trim().split('?')[0].split('#')[0];
    if (!cleanUrl) return null;
    const resolvedPath = await resolveOrRestoreModuleFile(cleanUrl, moduleTitle);
    if (!resolvedPath || !fs.existsSync(resolvedPath)) return null;
    const stat = fs.statSync(resolvedPath);
    return stat.isFile() ? stat.size : null;
  } catch {
    return null;
  }
}

async function getLearnersStartedCount(moduleId) {
  try {
    const [progressRows, submissionRows, attemptRows] = await Promise.all([
      prisma.learnerProgress.findMany({
        where: {
          moduleId,
          OR: [
            { status: { not: 'NOT_STARTED' } },
            { completedPages: { gt: 0 } },
            { preTestScore: { not: null } },
            { postTestScore: { not: null } },
          ],
        },
        select: { learnerId: true },
      }),
      prisma.submission.findMany({
        where: { moduleId },
        select: { learnerId: true },
      }),
      prisma.assessmentAttempt.findMany({
        where: { assessment: { moduleId } },
        select: { learnerId: true },
      }),
    ]);

    const startedLearnerIds = new Set();
    for (const r of progressRows) if (r.learnerId) startedLearnerIds.add(Number(r.learnerId));
    for (const r of submissionRows) if (r.learnerId) startedLearnerIds.add(Number(r.learnerId));
    for (const r of attemptRows) if (r.learnerId) startedLearnerIds.add(Number(r.learnerId));
    return startedLearnerIds.size;
  } catch {
    return 0;
  }
}

async function getModuleProtectedRecordsCount(moduleId) {
  const [progressCount, attemptCount, submissionCount] = await Promise.all([
    prisma.learnerProgress.count({ where: { moduleId } }),
    prisma.assessmentAttempt.count({ where: { assessment: { moduleId } } }),
    prisma.submission.count({ where: { moduleId } }),
  ]);
  const af2Count = (await readAf2Records()).filter((r) => Number(r?.moduleId) === Number(moduleId)).length;
  return progressCount + attemptCount + submissionCount + af2Count;
}

async function getModuleLifecycleMetadata(mod) {
  try {
    const protectedCount = await getModuleProtectedRecordsCount(mod.id);
    const hasExplicitAssignments = Array.isArray(mod.assignments) && mod.assignments.length > 0;
    let targetLearnerIds = [];
    if (hasExplicitAssignments) {
      targetLearnerIds = mod.assignments.map((a) => Number(a.learnerId)).filter((x) => !isNaN(x));
    } else if (mod.learningCenterId && mod.targetLevel) {
      const eligible = await prisma.learner.findMany({
        where: {
          learningCenterId: mod.learningCenterId,
          level: mod.targetLevel,
          isArchived: false,
          status: 'Active',
        },
        select: { id: true },
      });
      targetLearnerIds = eligible.map((l) => l.id);
    }

    let incompleteLearnersCount = 0;
    if (targetLearnerIds.length > 0) {
      const completedCount = await prisma.learnerProgress.count({
        where: {
          moduleId: mod.id,
          learnerId: { in: targetLearnerIds },
          status: 'COMPLETED',
        },
      });
      incompleteLearnersCount = Math.max(0, targetLearnerIds.length - completedCount);
    }

    const [progressRows, attemptRows, submissionRows] = await Promise.all([
      prisma.learnerProgress.findMany({ where: { moduleId: mod.id }, select: { learnerId: true } }),
      prisma.assessmentAttempt.findMany({ where: { assessment: { moduleId: mod.id } }, select: { learnerId: true } }),
      prisma.submission.findMany({ where: { moduleId: mod.id }, select: { id: true, learnerId: true } }),
    ]);
    const af2Matches = (await readAf2Records()).filter((r) => Number(r?.moduleId) === Number(mod.id));
    const recordedLearnerIds = new Set(af2Matches.map((r) => Number(r.learnerId)).filter((x) => !isNaN(x) && x > 0));
    const unrecordedLearnerIds = new Set([
      ...attemptRows.map((r) => Number(r.learnerId)),
      ...submissionRows.map((r) => Number(r.learnerId)),
    ].filter((x) => !isNaN(x) && x > 0 && !recordedLearnerIds.has(x)));
    const affectedLearnerIds = new Set([
      ...progressRows.map((r) => Number(r.learnerId)),
      ...attemptRows.map((r) => Number(r.learnerId)),
      ...submissionRows.map((r) => Number(r.learnerId)),
      ...af2Matches.map((r) => Number(r.learnerId)),
    ].filter((x) => !isNaN(x) && x > 0));

    return {
      incompleteLearnersCount,
      hasProtectedLearnerRecords: protectedCount > 0,
      affectedLearnersCount: affectedLearnerIds.size,
      affectedSubmissionsCount: submissionRows.length,
      affectedRecordsCount: af2Matches.length,
      unrecordedCount: unrecordedLearnerIds.size,
    };
  } catch {
    return {
      incompleteLearnersCount: 0,
      hasProtectedLearnerRecords: false,
      affectedLearnersCount: 0,
      affectedSubmissionsCount: 0,
      affectedRecordsCount: 0,
    };
  }
}

// ---------------------
// GET /api/modules/:id/download
// Download the original uploaded PDF module for authorized users
// ---------------------
router.get('/:id/download', authenticate, async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      return res.status(400).json({ error: 'Invalid module ID.' });
    }

    const mod = await prisma.module.findUnique({
      where: { id },
      include: {
        learningArea: true,
        assignments: true,
        pages: { orderBy: { pageNumber: 'asc' }, take: 1 },
      },
    });

    if (!mod) {
      return res.status(404).json({ error: 'Module not found.' });
    }

    // Strict Role & Authorization Verification
    if (req.user.role === 'LEARNER') {
      let learner = req.user.learnerProfile;
      if (!learner) {
        learner = await prisma.learner.findUnique({
          where: { userId: req.user.id },
          include: { learningCenter: true, assignedTeacher: true },
        });
      }

      const isAssignedOrAll =
        !mod.assignments ||
        mod.assignments.length === 0 ||
        mod.assignments.some((a) => a.learnerId === learner?.id);

      const isAuthorized =
        Boolean(learner) &&
        mod.status === 'PUBLISHED' &&
        Boolean(learner.learningCenterId) &&
        mod.learningCenterId === learner.learningCenterId &&
        mod.targetLevel === learner.level &&
        isAssignedOrAll;

      if (!isAuthorized) {
        return res.status(403).json({
          error: 'You are not authorized to download this learning module.',
        });
      }
    } else if (req.user.role === 'TEACHER') {
      const allowedTeacherIds = [req.user.profileId, req.user.userId, req.user.id]
        .filter((v) => v != null && !isNaN(Number(v)))
        .map(Number);
      if (!allowedTeacherIds.includes(Number(mod.teacherId))) {
        return res.status(403).json({
          error: 'You are not authorized to download this learning module.',
        });
      }
    }

    let rawFileUrl = String(mod.fileUrl || mod.pages?.[0]?.mediaUrl || '').trim();
    if (!rawFileUrl) {
      return res.status(404).json({
        error: 'No learning material file is attached to this module.',
      });
    }

    const wantsOriginal =
      String(req.query.variant || '').toLowerCase() === 'original' &&
      (req.user.role === 'TEACHER' || req.user.role === 'ADMIN');
    if (wantsOriginal) {
      const docMeta = await getModuleDocumentMetadata(rawFileUrl);
      if (docMeta?.originalFileUrl) {
        rawFileUrl = String(docMeta.originalFileUrl).trim();
      }
    }

    let cleanUrlPath = rawFileUrl.split('?')[0].split('#')[0];
    let safeBasename = path.basename(cleanUrlPath);
    let ext = path.extname(safeBasename).toLowerCase();

    const MIME_BY_EXT = {
      '.pdf': 'application/pdf',
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.webp': 'image/webp',
      '.gif': 'image/gif',
      '.doc': 'application/msword',
      '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    };

    let resolvedMimeType = MIME_BY_EXT[ext];
    if (!safeBasename || !resolvedMimeType) {
      return res.status(400).json({
        error: 'The learning material for this module has an unsupported file type.',
      });
    }

    let resolvedFilePath = await resolveOrRestoreModuleFile(cleanUrlPath, mod.title);

    if (!resolvedFilePath) {
      return res.status(404).json({
        error: 'The learning material file for this module could not be found on the server.',
      });
    }

    // Legacy DOCX modules (uploaded before automatic conversion) are converted once on demand
    // and cached as PDF so learners receive the readable PDF seamlessly.
    if (ext === '.docx' && !wantsOriginal) {
      const cachedPdfBasename = safeBasename.replace(/\.docx$/i, '.pdf');
      const cachedPdfUrl = `/uploads/modules/${cachedPdfBasename}`;
      let cachedPdfPath = await resolveOrRestoreModuleFile(cachedPdfUrl, mod.title);
      if (!cachedPdfPath || !fs.existsSync(cachedPdfPath)) {
        const targetPdfPath = path.join(path.dirname(resolvedFilePath), cachedPdfBasename);
        await convertDocxToPdf(resolvedFilePath, targetPdfPath);
        await persistUploadedFileToDb({
          filename: cachedPdfBasename,
          originalName: cachedPdfBasename,
          mimeType: 'application/pdf',
          filePath: targetPdfPath,
        });
        await saveModuleDocumentMetadata({
          readablePdfUrl: cachedPdfUrl,
          originalFileUrl: cleanUrlPath,
          originalFileName: safeBasename,
          originalFileType: 'DOCX',
          processingStatus: 'COMPLETED',
        });
        cachedPdfPath = targetPdfPath;
      }
      resolvedFilePath = cachedPdfPath;
      safeBasename = cachedPdfBasename;
      ext = '.pdf';
      resolvedMimeType = 'application/pdf';
    }

    // Verify PDF files have a valid %PDF- header
    if (ext === '.pdf') {
      const fd = fs.openSync(resolvedFilePath, 'r');
      const headerBuf = Buffer.alloc(5);
      const bytesRead = fs.readSync(fd, headerBuf, 0, 5, 0);
      fs.closeSync(fd);

      if (bytesRead < 5 || headerBuf.toString('ascii') !== '%PDF-') {
        return res.status(422).json({
          error: 'The stored module file is not a valid PDF document.',
        });
      }
    }

    const stat = fs.statSync(resolvedFilePath);
    const downloadFileName = ext === '.pdf' ? buildReadablePdfFilename(mod) : safeBasename;
    const isInline = req.query.inline === '1' || req.query.inline === 'true';
    const dispositionType = isInline ? 'inline' : 'attachment';

    res.setHeader('Content-Type', resolvedMimeType);
    res.setHeader('Content-Length', stat.size);
    res.setHeader(
      'Content-Disposition',
      `${dispositionType}; filename="${downloadFileName}"; filename*=UTF-8''${encodeURIComponent(downloadFileName)}`
    );
    res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition, Content-Length, Content-Type');
    res.setHeader('Cache-Control', 'private, no-transform');

    const fileStream = fs.createReadStream(resolvedFilePath);
    fileStream.on('error', (streamErr) => {
      console.error('[Module PDF Download Stream Error]:', streamErr);
      if (!res.headersSent) {
        res.status(500).json({ error: 'Failed to download PDF file.' });
      } else {
        res.destroy();
      }
    });
    fileStream.pipe(res);
  } catch (err) {
    next(err);
  }
});

// ---------------------
// ---------------------
// POST /api/modules/upload
// Upload module learning material (PDF or DOCX only, up to 50MB)
// Automatically validates content and converts DOCX -> readable PDF
// ---------------------
router.post('/upload', optionalAuth, handleModuleFileUpload, async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded' });
  }

  const cleanupTemp = (p) => {
    try {
      if (p && fs.existsSync(p)) fs.unlinkSync(p);
    } catch {
      // ignore cleanup errors
    }
  };

  const validation = validateModuleDocumentFile(
    req.file.path,
    req.file.originalname,
    req.file.mimetype
  );
  if (!validation.valid) {
    cleanupTemp(req.file.path);
    return res.status(400).json({ error: validation.error || UNSUPPORTED_FORMAT_ERROR });
  }

  if (validation.fileType === 'DOCX') {
    const originalFileUrl = `/uploads/modules/${req.file.filename}`;
    const pdfFilename = `${path.basename(req.file.filename, path.extname(req.file.filename))}.pdf`;
    const pdfOutputPath = path.join(path.dirname(req.file.path), pdfFilename);
    const readablePdfUrl = `/uploads/modules/${pdfFilename}`;

    try {
      await convertDocxToPdf(req.file.path, pdfOutputPath);
    } catch (convErr) {
      console.error('[Module Upload] DOCX-to-PDF conversion failed:', convErr);
      cleanupTemp(req.file.path);
      cleanupTemp(pdfOutputPath);
      return res.status(422).json({ error: CONVERSION_FAILED_ERROR });
    }

    await persistUploadedFileToDb({
      filename: req.file.filename,
      originalName: req.file.originalname,
      mimeType:
        req.file.mimetype ||
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      filePath: req.file.path,
    });
    await persistUploadedFileToDb({
      filename: pdfFilename,
      originalName: `${path.basename(req.file.originalname, path.extname(req.file.originalname))}.pdf`,
      mimeType: 'application/pdf',
      filePath: pdfOutputPath,
    });
    await saveModuleDocumentMetadata({
      readablePdfUrl,
      originalFileUrl,
      originalFileName: req.file.originalname,
      originalFileType: 'DOCX',
      processingStatus: 'COMPLETED',
    });

    const pdfStat = fs.statSync(pdfOutputPath);
    return res.status(201).json({
      fileUrl: readablePdfUrl,
      fileName: req.file.originalname,
      fileSize: pdfStat.size,
      fileType: 'DOCX',
      originalFileUrl,
      originalFileName: req.file.originalname,
      originalFileType: 'DOCX',
      readablePdfUrl,
      processingStatus: 'COMPLETED',
    });
  }

  // PDF upload
  await persistUploadedFileToDb({
    filename: req.file.filename,
    originalName: req.file.originalname,
    mimeType: 'application/pdf',
    filePath: req.file.path,
  });
  const fileUrl = `/uploads/modules/${req.file.filename}`;
  await saveModuleDocumentMetadata({
    readablePdfUrl: fileUrl,
    originalFileUrl: fileUrl,
    originalFileName: req.file.originalname,
    originalFileType: 'PDF',
    processingStatus: 'COMPLETED',
  });

  return res.status(201).json({
    fileUrl,
    fileName: req.file.originalname,
    fileSize: req.file.size,
    fileType: 'PDF',
    originalFileUrl: fileUrl,
    originalFileName: req.file.originalname,
    originalFileType: 'PDF',
    readablePdfUrl: fileUrl,
    processingStatus: 'COMPLETED',
  });
});

export function getExpectedModuleCodeForStrand(_strandName, areaCode) {
  const trimmed = String(areaCode || '').trim();
  return trimmed || null;
}

// Resolve a LearningArea record strictly by database ID or exact name (never by code alone)
async function resolveLearningAreaRecord({ learningAreaId, strand, strandName }) {
  if (learningAreaId !== undefined && learningAreaId !== null && learningAreaId !== '') {
    const parsedAreaId = parseInt(learningAreaId, 10);
    if (isNaN(parsedAreaId)) {
      return { error: 'Invalid Learning Strand ID.' };
    }
    const area = await prisma.learningArea.findUnique({ where: { id: parsedAreaId } });
    return { area };
  }
  const rawName = String(strand || strandName || '').trim();
  if (rawName) {
    const areas = await prisma.learningArea.findMany();
    const matched = areas.find(
      (a) => String(a.name || '').trim().toLowerCase() === rawName.toLowerCase()
    );
    return { area: matched || null };
  }
  return { area: null };
}

// ---------------------
// POST /api/modules
// Create a new module (Teacher or Admin)
// ---------------------
router.post('/', authenticate, requireRole(['TEACHER', 'ADMIN']), async (req, res, next) => {
  try {
    const {
      title,
      code,
      moduleCode,
      dateStarted,
      dateEnded,
      description,
      instructions,
      activitiesRelated,
      learningAreaId,
      strand,
      strandName,
      targetLevel,
      level,
      fileUrl,
      fileName,
      coverImageUrl,
      status,
      learningCenterId,
      learningNotes,
      readingInstructions,
      preTest,
      postTest,
      preTestInstructions,
      postTestInstructions,
      teacherId: explicitTeacherId,
      isAllLearners,
      targetLearnerIds,
      assignedLearnerIds,
      sourceArchivedModuleId,
      clientRequestId,
    } = req.body;

    const activeSy = await getActiveSchoolYear();
    let resolvedFileUrl = fileUrl?.trim() || null;
    if (!resolvedFileUrl && sourceArchivedModuleId) {
      const srcId = parseInt(sourceArchivedModuleId, 10);
      if (!isNaN(srcId)) {
        const srcMod = await prisma.module.findUnique({ where: { id: srcId } });
        if (srcMod && (req.user.role === 'ADMIN' || srcMod.teacherId === req.user.profileId)) {
          resolvedFileUrl = srcMod.fileUrl || null;
        }
      }
    }

    if (!title?.trim()) {
      return res.status(400).json({ error: 'Module title is required' });
    }

    // Resolve Learning Area (Strand) strictly from Admin-registered database records
    const { area: areaObj, error: areaResolveError } = await resolveLearningAreaRecord({
      learningAreaId,
      strand,
      strandName,
    });
    if (areaResolveError) {
      return res.status(400).json({ error: areaResolveError });
    }
    if (!areaObj) {
      return res.status(400).json({ error: 'Please select a valid Learning Strand registered by the Admin.' });
    }
    if (normalizeLearningAreaStatus(areaObj.status) !== 'Active') {
      return res.status(400).json({
        error: `The Learning Strand "${areaObj.name}" is inactive and cannot be selected for new modules.`,
      });
    }
    const officialCode = String(areaObj.code || '').trim();
    if (!officialCode) {
      return res.status(400).json({ error: 'No valid Learning Strand Code is configured for the selected Learning Area.' });
    }
    const submittedCode = String(moduleCode ?? code ?? '').trim();
    if (submittedCode && submittedCode !== officialCode) {
      return res.status(400).json({
        error: `Module Code (${submittedCode}) does not match the registered Learning Strand Code (${officialCode}).`,
      });
    }
    const resolvedAreaId = areaObj.id;

    // Resolve Teacher
    let resolvedTeacherId = null;
    if (req.user && req.user.role === 'TEACHER') {
      resolvedTeacherId = req.user.profileId;
    } else if (explicitTeacherId) {
      resolvedTeacherId = parseInt(explicitTeacherId, 10);
    } else {
      const firstTeacher = await prisma.teacher.findFirst();
      if (firstTeacher) resolvedTeacherId = firstTeacher.id;
    }

    if (!resolvedTeacherId) {
      return res.status(400).json({ error: 'Teacher assignment is required to create a module.' });
    }

    // Resolve Learning Center & enforce current school year CLC assignment for Teachers
    let resolvedCenterId = learningCenterId ? parseInt(learningCenterId, 10) : null;
    if (req.user && req.user.role === 'TEACHER') {
      const syForAssign = await getActiveSchoolYear();
      const tAssign = syForAssign
        ? await getTeacherSchoolYearAssignment(resolvedTeacherId, syForAssign)
        : null;
      const authorizedCenterId = tAssign?.learningCenterId ? Number(tAssign.learningCenterId) : null;
      if (!authorizedCenterId) {
        return res.status(400).json({
          error: 'No active Community Learning Center assignment found for the current school year. Please contact your administrator.',
        });
      }
      if (resolvedCenterId && resolvedCenterId !== authorizedCenterId) {
        return res.status(403).json({
          error: 'Access denied. You can only create learning modules for your currently assigned Community Learning Center.',
        });
      }
      resolvedCenterId = authorizedCenterId;
    } else {
      if (!resolvedCenterId && resolvedTeacherId) {
        const teacherObj = await prisma.teacher.findUnique({
          where: { id: resolvedTeacherId },
          select: { learningCenterId: true },
        });
        resolvedCenterId = teacherObj?.learningCenterId || null;
      }
      if (!resolvedCenterId) {
        const firstCenter = await prisma.learningCenter.findFirst();
        if (firstCenter) resolvedCenterId = firstCenter.id;
      }
    }

    // Resolve ALS Level
    let alsLevel = 'JUNIOR';
    const lvl = targetLevel || level;
    if (lvl === 'ELEMENTARY' || lvl === 'A&E Elementary') {
      alsLevel = 'ELEMENTARY';
    }

    // Backend authorization: Validate target ALS Level against teacher's assigned levels
    if (req.user && req.user.role === 'TEACHER') {
      const teacherSpec = String(req.user.teacherProfile?.specialization || 'Both').toLowerCase();
      const allowsElem = teacherSpec.includes('elem') || teacherSpec.includes('both');
      const allowsJhs = teacherSpec.includes('junior') || teacherSpec.includes('jhs') || teacherSpec.includes('sec') || teacherSpec.includes('both');

      if (alsLevel === 'ELEMENTARY' && !allowsElem) {
        return res.status(403).json({ error: 'You are not authorized to create or upload modules for A&E Elementary.' });
      }
      if (alsLevel === 'JUNIOR' && !allowsJhs) {
        return res.status(403).json({ error: 'You are not authorized to create or upload modules for A&E Junior High.' });
      }
    }

    // Validate Pre-Test and Post-Test questions before creating the module
    let normalizedPreQuestions = [];
    if (Array.isArray(preTest) && preTest.length > 0) {
      const preCheck = validateAndNormalizeAssessmentQuestions(preTest, 'Pre-Test');
      if (!preCheck.valid) {
        return res.status(400).json({ error: preCheck.error });
      }
      normalizedPreQuestions = preCheck.questions;
    }

    let normalizedPostQuestions = [];
    if (Array.isArray(postTest) && postTest.length > 0) {
      const postCheck = validateAndNormalizeAssessmentQuestions(postTest, 'Post-Test');
      if (!postCheck.valid) {
        return res.status(400).json({ error: postCheck.error });
      }
      normalizedPostQuestions = postCheck.questions;
    }

    // Official Module Code comes directly from the validated LearningArea record
    const finalModuleCode = officialCode;

    // Idempotency check: prevent duplicate modules if the teacher retries after a network/client timeout
    const rawIdempotencyKey = String(
      clientRequestId || req.headers['x-idempotency-key'] || ''
    ).trim();
    const idempotencyCacheKey = rawIdempotencyKey
      ? `${resolvedTeacherId}:${rawIdempotencyKey}`
      : null;

    if (idempotencyCacheKey) {
      pruneExpiredModuleCreationCache();
      const existingEntry = recentModuleCreationCache.get(idempotencyCacheKey);
      if (existingEntry?.inFlightPromise) {
        try {
          const inflightModule = await existingEntry.inFlightPromise;
          if (inflightModule) {
            return res.status(200).json(formatModule(inflightModule, req.user));
          }
        } catch (_err) {
          // Previous attempt failed; allow this retry to proceed cleanly
        }
      } else if (existingEntry?.moduleId) {
        const alreadyCreated = await prisma.module.findUnique({
          where: { id: existingEntry.moduleId },
          include: {
            learningArea: true,
            teacher: { select: { id: true, fullName: true } },
            learningCenter: { select: { id: true, name: true } },
            pages: { select: { id: true, pageNumber: true, content: true } },
            assessments: {
              include: {
                questions: { include: { options: true } },
              },
            },
            assignments: true,
            _count: { select: { pages: true, assessments: true, assignments: true } },
          },
        });
        if (alreadyCreated) {
          return res.status(200).json(formatModule(alreadyCreated, req.user));
        }
      }
    }

    // Create the Module and all child relations in batched nested writes for fast response
    const resolvedInstructions = sanitizeInstructionsHtml(instructions !== undefined ? instructions : description);
    const resolvedReadingInstructions = (readingInstructions !== undefined ? readingInstructions : learningNotes)?.trim() || '';

    const assessmentsToCreate = [];
    if (normalizedPreQuestions.length > 0) {
      const preDesc = preTestInstructions != null && String(preTestInstructions).trim()
        ? String(preTestInstructions).trim()
        : null;
      assessmentsToCreate.push({
        teacherId: resolvedTeacherId,
        title: `${title.trim()} - Pre-Test`,
        type: 'PRE_TEST',
        description: preDesc,
        questions: {
          create: normalizedPreQuestions.map((q, i) => ({
            questionText: q.questionText,
            questionType: 'MULTIPLE_CHOICE',
            points: 1,
            explanation: q.explanation || null,
            correctFeedback: q.correctFeedback || null,
            incorrectFeedback: q.incorrectFeedback || null,
            sortOrder: i + 1,
            options: {
              create: q.options.map((opt, j) => ({
                optionText: opt.optionText,
                isCorrect: Boolean(opt.isCorrect),
                sortOrder: j + 1,
              })),
            },
          })),
        },
      });
    }

    if (normalizedPostQuestions.length > 0) {
      const postDesc = postTestInstructions != null && String(postTestInstructions).trim()
        ? String(postTestInstructions).trim()
        : null;
      assessmentsToCreate.push({
        teacherId: resolvedTeacherId,
        title: `${title.trim()} - Post-Test`,
        type: 'POST_TEST',
        description: postDesc,
        questions: {
          create: normalizedPostQuestions.map((q, i) => ({
            questionText: q.questionText,
            questionType: 'MULTIPLE_CHOICE',
            points: 1,
            explanation: q.explanation || null,
            correctFeedback: q.correctFeedback || null,
            incorrectFeedback: q.incorrectFeedback || null,
            sortOrder: i + 1,
            options: {
              create: q.options.map((opt, j) => ({
                optionText: opt.optionText,
                isCorrect: Boolean(opt.isCorrect),
                sortOrder: j + 1,
              })),
            },
          })),
        },
      });
    }

    const shouldAssignToAll = isAllLearners === true || isAllLearners === 'true';
    const uniqueLearnerIds = !shouldAssignToAll && Array.isArray(assignedLearnerIds)
      ? [...new Set(assignedLearnerIds.map((x) => parseInt(x, 10)).filter((x) => !isNaN(x)))]
      : [];

    const creationPromise = (async () => {
      const created = await prisma.module.create({
        data: {
          title: title.trim(),
          code: finalModuleCode,
          description: resolvedInstructions,
          instructions: resolvedInstructions,
          activitiesRelated: activitiesRelated?.trim() || null,
          dateStarted: dateStarted ? new Date(dateStarted) : null,
          dateEnded: dateEnded ? new Date(dateEnded) : null,
          learningAreaId: resolvedAreaId,
          teacherId: resolvedTeacherId,
          learningCenterId: resolvedCenterId,
          schoolYearId: activeSy?.id || null,
          targetLevel: alsLevel,
          fileUrl: resolvedFileUrl,
          coverImageUrl: coverImageUrl?.trim() || null,
          status: status || 'PUBLISHED',
          ...(resolvedReadingInstructions
            ? {
                pages: {
                  create: {
                    pageNumber: 1,
                    title: `${title.trim()} - Notes`,
                    content: resolvedReadingInstructions,
                    mediaUrl: fileUrl?.trim() || null,
                  },
                },
              }
            : {}),
          ...(assessmentsToCreate.length > 0
            ? { assessments: { create: assessmentsToCreate } }
            : {}),
          ...(uniqueLearnerIds.length > 0
            ? {
                assignments: {
                  create: uniqueLearnerIds.map((lId) => ({
                    learnerId: lId,
                    schoolYearId: activeSy?.id || null,
                  })),
                },
              }
            : {}),
        },
        include: {
          learningArea: true,
          teacher: { select: { id: true, fullName: true } },
          learningCenter: { select: { id: true, name: true } },
          pages: { select: { id: true, pageNumber: true, content: true } },
          assessments: {
            include: {
              questions: {
                include: { options: true },
              },
            },
          },
          assignments: true,
          _count: { select: { pages: true, assessments: true, assignments: true } },
        },
      });

      const assignedFlag = uniqueLearnerIds.length > 0 ? 0 : 1;
      await prisma
        .$executeRawUnsafe('UPDATE modules SET assigned_to_all = ? WHERE id = ?', assignedFlag, created.id)
        .catch(() => {});

      return created;
    })();

    if (idempotencyCacheKey) {
      recentModuleCreationCache.set(idempotencyCacheKey, {
        inFlightPromise: creationPromise,
        expiresAt: Date.now() + MODULE_IDEMPOTENCY_TTL_MS,
      });
    }

    let completeModule;
    try {
      completeModule = await creationPromise;
      if (idempotencyCacheKey) {
        recentModuleCreationCache.set(idempotencyCacheKey, {
          moduleId: completeModule.id,
          expiresAt: Date.now() + MODULE_IDEMPOTENCY_TTL_MS,
        });
      }
    } catch (creationErr) {
      if (idempotencyCacheKey) {
        recentModuleCreationCache.delete(idempotencyCacheKey);
      }
      throw creationErr;
    }

    if (completeModule.status === 'PUBLISHED') {
      notifyModulePublished(completeModule.id).catch((e) => console.error('[Modules] notifyModulePublished error:', e));
      scheduleModulePretranslation(completeModule.id);
    }

    if (resolvedTeacherId) {
      logTeacherActivity({
        teacherId: resolvedTeacherId,
        type: 'MODULE_UPLOADED',
        activityTypeLabel: 'Uploaded a Module',
        relatedEntity: completeModule.title,
        description: `Uploaded learning module "${completeModule.title}" (${completeModule.code || 'LS'}) for ${completeModule.targetLevel === 'ELEMENTARY' ? 'A&E Elementary' : 'A&E Junior High'}.`,
        moduleId: completeModule.id,
        linkUrl: `/dashboard/modules/${completeModule.id}`
      });
    }

    res.status(201).json(formatModule(completeModule, req.user));
  } catch (err) {
    next(err);
  }
});

// ---------------------
// POST /api/modules/:id/assign
// Assign module to learners
// ---------------------
router.post('/:id/assign', authenticate, requireRole(['TEACHER', 'ADMIN']), async (req, res, next) => {
  try {
    const moduleId = parseInt(req.params.id, 10);
    if (isNaN(moduleId)) return res.status(400).json({ error: 'Invalid module ID' });

    const { learnerId, learnerIds, dueDate } = req.body;
    const targetIds = Array.isArray(learnerIds)
      ? learnerIds.map((id) => parseInt(id, 10)).filter((id) => !isNaN(id))
      : learnerId
      ? [parseInt(learnerId, 10)]
      : [];

    if (targetIds.length === 0) {
      return res.status(400).json({ error: 'At least one learner ID is required' });
    }

    const activeSy = await getActiveSchoolYear();
    if (req.user.role === 'TEACHER' && activeSy) {
      const tAssign = await getTeacherSchoolYearAssignment(req.user.profileId, activeSy);
      if (!isTeacherAssignmentActive(tAssign)) {
        return res.status(403).json({
          error: 'You do not have an active Learning Center or ALS Level assignment for the current school year.',
        });
      }
    }
    const assignedRecords = [];
    for (const lid of targetIds) {
      const existingAssign = await prisma.moduleAssignment.findFirst({
        where: {
          moduleId,
          learnerId: lid,
          schoolYearId: activeSy?.id || null,
        },
      });
      const record = existingAssign
        ? await prisma.moduleAssignment.update({
            where: { id: existingAssign.id },
            data: { dueDate: dueDate ? new Date(dueDate) : null },
          })
        : await prisma.moduleAssignment.create({
            data: {
              moduleId,
              learnerId: lid,
              schoolYearId: activeSy?.id || null,
              dueDate: dueDate ? new Date(dueDate) : null,
            },
          });

      // Also ensure LearnerProgress entry exists for the active school year without overwriting historical records
      await upsertLearnerProgressForSchoolYear(lid, moduleId, activeSy?.id || null, {
        createData: { status: 'IN_PROGRESS' },
        updateData: {},
      });

      assignedRecords.push(record);
    }

    notifyModulePublished(moduleId).catch((e) => console.error('[Modules] notifyModulePublished error:', e));

    res.status(201).json({
      message: `Successfully assigned module to ${assignedRecords.length} learner(s)`,
      assignments: assignedRecords,
    });
  } catch (err) {
    next(err);
  }
});

// ---------------------
// PUT /api/modules/:id
// Update an existing module
// ---------------------
router.put('/:id', authenticate, requireRole(['TEACHER', 'ADMIN']), async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: 'Invalid module ID' });

    const existingMod = await prisma.module.findUnique({
      where: { id },
      include: { assignments: true, schoolYear: true },
    });
    if (!existingMod) return res.status(404).json({ error: 'Module not found' });
    if (isArchivedSchoolYear(existingMod.schoolYear)) {
      return res.status(403).json({ error: 'Archived school year modules cannot be modified.' });
    }

    if (req.user && req.user.role === 'TEACHER' && existingMod.teacherId !== req.user.profileId) {
      return res.status(403).json({ error: 'You can only update your own modules' });
    }

    const {
      title,
      instructions,
      description,
      activitiesRelated,
      learningAreaId,
      strand,
      strandName,
      level,
      learningCenterId,
      code,
      moduleCode,
      dateStarted,
      dateEnded,
      isAllLearners,
      assignedLearnerIds,
      preTest,
      postTest,
      preTestInstructions,
      postTestInstructions,
      learningNotes,
      readingInstructions,
      fileUrl,
    } = req.body;

    // Validate Pre-Test and Post-Test questions if provided in the update payload
    let normalizedPreQuestions = null;
    if (preTest !== undefined) {
      if (!Array.isArray(preTest)) {
        return res.status(400).json({ error: 'Pre-Test must be an array of questions.' });
      }
      const preCheck = validateAndNormalizeAssessmentQuestions(preTest, 'Pre-Test');
      if (!preCheck.valid) {
        return res.status(400).json({ error: preCheck.error });
      }
      normalizedPreQuestions = preCheck.questions;
    }

    let normalizedPostQuestions = null;
    if (postTest !== undefined) {
      if (!Array.isArray(postTest)) {
        return res.status(400).json({ error: 'Post-Test must be an array of questions.' });
      }
      const postCheck = validateAndNormalizeAssessmentQuestions(postTest, 'Post-Test');
      if (!postCheck.valid) {
        return res.status(400).json({ error: postCheck.error });
      }
      normalizedPostQuestions = postCheck.questions;
    }

    const updateData = {};
    if (title !== undefined) updateData.title = title.trim();
    if (instructions !== undefined) {
      const sanitizedInst = sanitizeInstructionsHtml(instructions) || '';
      updateData.instructions = sanitizedInst;
      if (description === undefined) {
        updateData.description = sanitizedInst;
      }
    }
    if (description !== undefined) {
      const sanitizedDesc = sanitizeInstructionsHtml(description) || '';
      updateData.description = sanitizedDesc;
      if (instructions === undefined) {
        updateData.instructions = sanitizedDesc;
      }
    }
    if (activitiesRelated !== undefined) updateData.activitiesRelated = activitiesRelated ? activitiesRelated.trim() : '';
    // Validate and map Learning Strand and Module Code strictly from database LearningArea
    const hasAreaInput =
      (learningAreaId !== undefined && learningAreaId !== null && learningAreaId !== '') ||
      Boolean(strand && String(strand).trim()) ||
      Boolean(strandName && String(strandName).trim());
    const submittedCode = String((moduleCode ?? code) ?? '').trim();

    if (hasAreaInput) {
      const { area: targetAreaObj, error: areaResolveError } = await resolveLearningAreaRecord({
        learningAreaId,
        strand,
        strandName,
      });
      if (areaResolveError) {
        return res.status(400).json({ error: areaResolveError });
      }
      if (!targetAreaObj) {
        return res.status(400).json({ error: 'Selected Learning Strand was not found.' });
      }

      const isChangingArea = targetAreaObj.id !== existingMod.learningAreaId;
      if (isChangingArea && normalizeLearningAreaStatus(targetAreaObj.status) !== 'Active') {
        return res.status(400).json({
          error: `The Learning Strand "${targetAreaObj.name}" is inactive and cannot be selected.`,
        });
      }

      const officialAreaCode = String(targetAreaObj.code || '').trim();
      if (!officialAreaCode) {
        return res.status(400).json({ error: 'The selected Learning Strand does not have a registered code.' });
      }

      if (isChangingArea) {
        if (submittedCode && submittedCode !== officialAreaCode) {
          return res.status(400).json({
            error: `Module Code (${submittedCode}) does not match the registered Learning Strand Code (${officialAreaCode}).`,
          });
        }
        updateData.learningAreaId = targetAreaObj.id;
        updateData.code = officialAreaCode;
      } else {
        const existingCode = String(existingMod.code || '').trim();
        if (submittedCode && submittedCode !== officialAreaCode && submittedCode !== existingCode) {
          return res.status(400).json({
            error: `Module Code (${submittedCode}) does not match the Learning Strand Code (${officialAreaCode}).`,
          });
        }
        if (submittedCode) {
          updateData.code = submittedCode;
        }
      }
    } else if (submittedCode) {
      const currentArea = await prisma.learningArea.findUnique({
        where: { id: existingMod.learningAreaId },
      });
      const officialAreaCode = String(currentArea?.code || '').trim();
      const existingCode = String(existingMod.code || '').trim();
      if (submittedCode !== officialAreaCode && submittedCode !== existingCode) {
        return res.status(400).json({
          error: `Module Code (${submittedCode}) does not match the registered Learning Strand Code (${officialAreaCode}).`,
        });
      }
    }

    // Map level
    if (level) {
      let targetLevel = 'JUNIOR';
      const lvlUpper = String(level).toUpperCase();
      if (lvlUpper.includes('ELEM')) {
        targetLevel = 'ELEMENTARY';
      }
      updateData.targetLevel = targetLevel;
    }

    // Backend authorization: Validate target ALS Level against teacher's assigned levels
    if (req.user && req.user.role === 'TEACHER') {
      const teacherSpec = String(req.user.teacherProfile?.specialization || 'Both').toLowerCase();
      const allowsElem = teacherSpec.includes('elem') || teacherSpec.includes('both');
      const allowsJhs = teacherSpec.includes('junior') || teacherSpec.includes('jhs') || teacherSpec.includes('sec') || teacherSpec.includes('both');

      const targetLevelCheck = updateData.targetLevel || existingMod.targetLevel;
      if (targetLevelCheck === 'ELEMENTARY' && !allowsElem) {
        return res.status(403).json({ error: 'You are not authorized for A&E Elementary modules.' });
      }
      if (targetLevelCheck === 'JUNIOR' && !allowsJhs) {
        return res.status(403).json({ error: 'You are not authorized for A&E Junior High modules.' });
      }
    }

    // Map learning center (validate against teacher's assignment if changed)
    if (learningCenterId !== undefined) {
      const parsedCenterId = parseInt(learningCenterId, 10);
      if (!isNaN(parsedCenterId)) {
        if (req.user && req.user.role === 'TEACHER' && parsedCenterId !== Number(existingMod.learningCenterId)) {
          const syForMod = existingMod.schoolYearId
            ? await resolveSchoolYear(existingMod.schoolYearId)
            : await getActiveSchoolYear();
          const tAssign = syForMod
            ? await getTeacherSchoolYearAssignment(req.user.profileId, syForMod)
            : null;
          if (!tAssign?.learningCenterId || Number(tAssign.learningCenterId) !== parsedCenterId) {
            return res.status(403).json({
              error: 'Access denied. You can only assign modules to your assigned Community Learning Center.',
            });
          }
        }
        updateData.learningCenterId = parsedCenterId;
      }
    }

    // Dates
    if (dateStarted) updateData.dateStarted = new Date(dateStarted);
    if (dateEnded) updateData.dateEnded = new Date(dateEnded);

    // Optional Learning Material (PDF) replacement — only updates fileUrl when a valid
    // replacement file was uploaded and verified, preserving all learner progress/records.
    let replacedFileUrl = null;
    if (fileUrl !== undefined && fileUrl !== null && String(fileUrl).trim() !== '') {
      const cleanIncomingFileUrl = String(fileUrl).trim().split('?')[0].split('#')[0];
      if (!cleanIncomingFileUrl.startsWith('/uploads/modules/')) {
        return res.status(400).json({ error: 'Invalid learning material file URL.' });
      }
      const incomingExt = path.extname(cleanIncomingFileUrl).toLowerCase();
      const allowedModuleExts = new Set(['.pdf', '.docx']);
      if (!allowedModuleExts.has(incomingExt)) {
        return res.status(400).json({
          error: UNSUPPORTED_FORMAT_ERROR,
        });
      }

      if (cleanIncomingFileUrl !== String(existingMod.fileUrl || '').trim()) {
        const verifiedPath = await resolveOrRestoreModuleFile(cleanIncomingFileUrl);
        if (!verifiedPath || !fs.existsSync(verifiedPath)) {
          return res.status(400).json({
            error: 'Uploaded replacement file could not be verified on the server. The original material was preserved.',
          });
        }
        const validation = validateModuleDocumentFile(verifiedPath, cleanIncomingFileUrl);
        if (!validation.valid) {
          return res.status(400).json({
            error: `${validation.error} The original material was preserved.`,
          });
        }
        updateData.fileUrl = cleanIncomingFileUrl;
        replacedFileUrl = cleanIncomingFileUrl;
      }
    }

    if (isAllLearners !== undefined) {
      const shouldAssignToAll = isAllLearners === true || isAllLearners === 'true';
      if (!shouldAssignToAll) {
        const validIds = Array.isArray(assignedLearnerIds)
          ? [...new Set(assignedLearnerIds.map((x) => parseInt(x, 10)).filter((x) => !isNaN(x)))]
          : [];
        if (validIds.length === 0) {
          return res.status(400).json({ error: 'Please select at least one learner under "Assign Module To".' });
        }
      }
    }

    // Update module record
    const updatedBaseMod = await prisma.module.update({
      where: { id },
      data: updateData,
    });

    // Keep ModulePage mediaUrl synchronized when the module PDF is replaced
    if (replacedFileUrl) {
      await prisma.modulePage.updateMany({
        where: { moduleId: id, pageNumber: 1 },
        data: { mediaUrl: replacedFileUrl },
      });
    }

    // Update Learning Material / Reading Instructions (ModulePage) if provided
    const incomingReadingInstructions = readingInstructions !== undefined ? readingInstructions : learningNotes;
    if (incomingReadingInstructions !== undefined) {
      const trimmedNotes = incomingReadingInstructions ? String(incomingReadingInstructions).trim() : '';
      const existingPage1 = await prisma.modulePage.findFirst({
        where: { moduleId: id, pageNumber: 1 },
      });
      if (existingPage1) {
        await prisma.modulePage.update({
          where: { id: existingPage1.id },
          data: { content: trimmedNotes },
        });
      } else if (trimmedNotes) {
        await prisma.modulePage.create({
          data: {
            moduleId: id,
            pageNumber: 1,
            title: `${(updatedBaseMod.title || existingMod.title).trim()} - Notes`,
            content: trimmedNotes,
            mediaUrl: updatedBaseMod.fileUrl || existingMod.fileUrl || null,
          },
        });
      }
    }

    // Update Pre-Test and Post-Test assessments if provided, otherwise preserve existing questions
    if (normalizedPreQuestions !== null) {
      await syncModuleAssessment({
        moduleId: id,
        teacherId: existingMod.teacherId,
        moduleTitle: updatedBaseMod.title || existingMod.title,
        type: 'PRE_TEST',
        questions: normalizedPreQuestions,
        instructions: preTestInstructions,
      });
    } else if (preTestInstructions !== undefined) {
      const existingPreAss = await prisma.assessment.findFirst({ where: { moduleId: id, type: 'PRE_TEST' } });
      if (existingPreAss) {
        await prisma.assessment.update({
          where: { id: existingPreAss.id },
          data: { description: preTestInstructions != null && String(preTestInstructions).trim() ? String(preTestInstructions).trim() : null },
        });
      }
    }

    if (normalizedPostQuestions !== null) {
      await syncModuleAssessment({
        moduleId: id,
        teacherId: existingMod.teacherId,
        moduleTitle: updatedBaseMod.title || existingMod.title,
        type: 'POST_TEST',
        questions: normalizedPostQuestions,
        instructions: postTestInstructions,
      });
    } else if (postTestInstructions !== undefined) {
      const existingPostAss = await prisma.assessment.findFirst({ where: { moduleId: id, type: 'POST_TEST' } });
      if (existingPostAss) {
        await prisma.assessment.update({
          where: { id: existingPostAss.id },
          data: { description: postTestInstructions != null && String(postTestInstructions).trim() ? String(postTestInstructions).trim() : null },
        });
      }
    }

    // Update learner assignments if provided
    if (isAllLearners !== undefined) {
      const shouldAssignToAll = isAllLearners === true || isAllLearners === 'true';
      await prisma.moduleAssignment.deleteMany({ where: { moduleId: id } });

      if (!shouldAssignToAll && Array.isArray(assignedLearnerIds) && assignedLearnerIds.length > 0) {
        try {
          await prisma.$executeRawUnsafe('UPDATE modules SET assigned_to_all = 0 WHERE id = ?', id);
        } catch (e) {}

        const uniqueLIds = [...new Set(assignedLearnerIds.map((x) => parseInt(x, 10)).filter((x) => !isNaN(x)))];
        const validLearners = await prisma.learner.findMany({
          where: {
            id: { in: uniqueLIds },
            isArchived: false,
            status: 'Active',
          },
          select: { id: true },
        });
        const validSet = new Set(validLearners.map((l) => l.id));
        for (const lId of uniqueLIds) {
          if (!validSet.has(lId)) continue;
          await prisma.moduleAssignment.create({
            data: {
              moduleId: id,
              learnerId: lId,
              schoolYearId: existingMod.schoolYearId || null,
            },
          });
        }
      } else {
        try {
          await prisma.$executeRawUnsafe('UPDATE modules SET assigned_to_all = 1 WHERE id = ?', id);
        } catch (e) {}
      }
    }

    // Return updated module
    const updatedModule = await prisma.module.findUnique({
      where: { id },
      include: {
        learningArea: true,
        teacher: { select: { id: true, fullName: true } },
        learningCenter: { select: { id: true, name: true } },
        pages: true,
        assessments: {
          include: {
            questions: {
              include: { options: true },
            },
          },
        },
        assignments: true,
        pages: { select: { id: true, pageNumber: true, content: true } },
        _count: { select: { pages: true, assessments: true, assignments: true } },
      },
    });

    if (updatedModule.status === 'PUBLISHED') {
      notifyModulePublished(updatedModule.id).catch((e) => console.error('[Modules] notifyModulePublished error:', e));
      invalidateModuleTranslationCache(updatedModule.id)
        .then(() => scheduleModulePretranslation(updatedModule.id))
        .catch((e) => console.error('[Modules] translation cache refresh error:', e));
    } else {
      invalidateModuleTranslationCache(updatedModule.id).catch((e) =>
        console.error('[Modules] translation cache invalidation error:', e)
      );
    }

    if (updatedModule.teacherId) {
      logTeacherActivity({
        teacherId: updatedModule.teacherId,
        type: 'MODULE_UPDATED',
        activityTypeLabel: 'Updated a Module',
        relatedEntity: updatedModule.title,
        description: `Updated learning module "${updatedModule.title}".`,
        moduleId: updatedModule.id,
        linkUrl: `/dashboard/modules/${updatedModule.id}`
      });
    }

    const formattedUpdated = formatModule(updatedModule, req.user);
    const [updatedFileSize, updatedLearnersStartedCount] = await Promise.all([
      resolveModuleFileSizeBytes(updatedModule.fileUrl || updatedModule.pages?.[0]?.mediaUrl, updatedModule.title),
      getLearnersStartedCount(updatedModule.id),
    ]);

    res.json({
      ...formattedUpdated,
      fileSize: updatedFileSize,
      learnersStartedCount: updatedLearnersStartedCount,
    });
  } catch (err) {
    next(err);
  }
});

// ---------------------
// POST /api/modules/:id/archive
// Archive a module (non-destructive: preserves all learner progress, attempts, submissions, and records)
// ---------------------
router.post('/:id/archive', authenticate, requireRole(['TEACHER', 'ADMIN']), async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: 'Invalid module ID' });

    const mod = await prisma.module.findUnique({
      where: { id },
      include: { schoolYear: true, assignments: true },
    });
    if (!mod) return res.status(404).json({ error: 'Module not found' });
    if (isArchivedSchoolYear(mod.schoolYear)) {
      return res.status(403).json({ error: 'Archived school year modules cannot be modified.' });
    }
    if (req.user && req.user.role === 'TEACHER' && mod.teacherId !== req.user.profileId) {
      return res.status(403).json({ error: 'You can only archive your own modules' });
    }
    if (mod.status === 'ARCHIVED') {
      return res.status(400).json({ error: 'Module is already archived.' });
    }

    await prisma.module.update({
      where: { id },
      data: { status: 'ARCHIVED' },
    });

    const updatedMod = await prisma.module.findUnique({
      where: { id },
      include: {
        learningArea: true,
        teacher: { select: { id: true, fullName: true } },
        learningCenter: { select: { id: true, name: true } },
        pages: { orderBy: { pageNumber: 'asc' } },
        assessments: {
          include: {
            questions: {
              orderBy: { sortOrder: 'asc' },
              include: { options: { orderBy: { sortOrder: 'asc' } } },
            },
          },
        },
        assignments: true,
        _count: { select: { pages: true, assessments: true, assignments: true } },
      },
    });

    if (updatedMod?.teacherId) {
      logTeacherActivity({
        teacherId: updatedMod.teacherId,
        type: 'MODULE_ARCHIVED',
        activityTypeLabel: 'Archived a Module',
        relatedEntity: updatedMod.title,
        description: `Archived learning module "${updatedMod.title}".`,
        moduleId: updatedMod.id,
        linkUrl: `/dashboard/modules/${updatedMod.id}`,
      });
    }

    const meta = await getModuleLifecycleMetadata(updatedMod);
    res.json({
      ...formatModule(updatedMod, req.user),
      incompleteLearnersCount: meta.incompleteLearnersCount,
      hasProtectedLearnerRecords: meta.hasProtectedLearnerRecords,
    });
  } catch (err) {
    next(err);
  }
});

// ---------------------
// POST /api/modules/:id/restore
// Restore an archived module back to Published status (preserves original ID, schedule, assignments, and progress)
// ---------------------
router.post('/:id/restore', authenticate, requireRole(['TEACHER', 'ADMIN']), async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: 'Invalid module ID' });

    const mod = await prisma.module.findUnique({
      where: { id },
      include: { schoolYear: true },
    });
    if (!mod) return res.status(404).json({ error: 'Module not found' });
    if (isArchivedSchoolYear(mod.schoolYear)) {
      return res.status(403).json({ error: 'Archived school year modules cannot be modified.' });
    }
    if (req.user && req.user.role === 'TEACHER' && mod.teacherId !== req.user.profileId) {
      return res.status(403).json({ error: 'You can only restore your own modules' });
    }
    if (mod.status !== 'ARCHIVED') {
      return res.status(400).json({ error: 'Only archived modules can be restored.' });
    }

    await prisma.module.update({
      where: { id },
      data: { status: 'PUBLISHED' },
    });

    const updatedMod = await prisma.module.findUnique({
      where: { id },
      include: {
        learningArea: true,
        teacher: { select: { id: true, fullName: true } },
        learningCenter: { select: { id: true, name: true } },
        pages: { orderBy: { pageNumber: 'asc' } },
        assessments: {
          include: {
            questions: {
              orderBy: { sortOrder: 'asc' },
              include: { options: { orderBy: { sortOrder: 'asc' } } },
            },
          },
        },
        assignments: true,
        _count: { select: { pages: true, assessments: true, assignments: true } },
      },
    });

    if (updatedMod?.teacherId) {
      logTeacherActivity({
        teacherId: updatedMod.teacherId,
        type: 'MODULE_RESTORED',
        activityTypeLabel: 'Restored a Module',
        relatedEntity: updatedMod.title,
        description: `Restored learning module "${updatedMod.title}" to active modules.`,
        moduleId: updatedMod.id,
        linkUrl: `/dashboard/modules/${updatedMod.id}`,
      });
    }

    const meta = await getModuleLifecycleMetadata(updatedMod);
    res.json({
      ...formatModule(updatedMod, req.user),
      incompleteLearnersCount: meta.incompleteLearnersCount,
      hasProtectedLearnerRecords: meta.hasProtectedLearnerRecords,
    });
  } catch (err) {
    next(err);
  }
});

// ---------------------
// DELETE /api/modules/:id
// Permanently delete an ARCHIVED module and all directly associated records & unreferenced files
// ---------------------
router.delete('/:id', authenticate, requireRole(['TEACHER', 'ADMIN']), async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: 'Invalid module ID' });

    const mod = await prisma.module.findUnique({
      where: { id },
      include: {
        schoolYear: true,
        pages: { select: { mediaUrl: true } },
        submissions: { select: { id: true, fileUrl: true } },
      },
    });
    if (!mod) return res.status(404).json({ error: 'Module not found' });
    if (isArchivedSchoolYear(mod.schoolYear)) {
      return res.status(403).json({ error: 'Archived school year modules cannot be deleted.' });
    }

    if (req.user && req.user.role === 'TEACHER' && mod.teacherId !== req.user.profileId) {
      return res.status(403).json({ error: 'You can only delete your own modules' });
    }

    if (mod.status !== 'ARCHIVED') {
      return res.status(400).json({
        error: 'Only archived modules can be permanently deleted. Please archive this module first.',
      });
    }

    // Collect candidate file URLs before deleting DB rows
    const docMeta = mod.fileUrl ? await getModuleDocumentMetadata(mod.fileUrl) : null;
    const candidateModuleFileUrls = new Set(
      [
        mod.fileUrl,
        docMeta?.originalFileUrl,
        docMeta?.readablePdfUrl,
        ...(mod.pages || []).map((p) => p.mediaUrl),
      ]
        .map((u) => String(u || '').trim().split('?')[0].split('#')[0])
        .filter((u) => u.startsWith('/uploads/modules/'))
    );
    const candidateSubmissionUrls = new Set(
      (mod.submissions || [])
        .map((s) => s.fileUrl)
        .map((u) => String(u || '').trim().split('?')[0].split('#')[0])
        .filter((u) => u.startsWith('/uploads/submissions/'))
    );

    await prisma.$transaction(async (tx) => {
      const assessments = await tx.assessment.findMany({ where: { moduleId: id }, select: { id: true } });
      const assessmentIds = assessments.map((a) => a.id);
      if (assessmentIds.length > 0) {
        const attempts = await tx.assessmentAttempt.findMany({
          where: { assessmentId: { in: assessmentIds } },
          select: { id: true },
        });
        const attemptIds = attempts.map((a) => a.id);
        if (attemptIds.length > 0) {
          await tx.learnerAnswer.deleteMany({ where: { attemptId: { in: attemptIds } } });
          await tx.assessmentAttempt.deleteMany({ where: { id: { in: attemptIds } } });
        }

        const questions = await tx.question.findMany({ where: { assessmentId: { in: assessmentIds } }, select: { id: true } });
        const questionIds = questions.map((q) => q.id);
        if (questionIds.length > 0) {
          await tx.answerOption.deleteMany({ where: { questionId: { in: questionIds } } });
          await tx.question.deleteMany({ where: { id: { in: questionIds } } });
        }
        await tx.assessment.deleteMany({ where: { id: { in: assessmentIds } } });
      }

      // Preserve all saved AF2 records by unlinking deleted moduleId/submissionId references
      await tx.af2Record.updateMany({
        where: { moduleId: id },
        data: { moduleId: null, submissionId: null },
      });

      await tx.submission.deleteMany({ where: { moduleId: id } });
      await tx.learnerProgress.deleteMany({ where: { moduleId: id } });
      await tx.moduleAssignment.deleteMany({ where: { moduleId: id } });
      await tx.modulePage.deleteMany({ where: { moduleId: id } });
      await tx.notification.deleteMany({
        where: {
          OR: [
            { sourceType: 'MODULE', sourceId: id },
            { linkUrl: { contains: `/modules/${id}` } },
          ],
        },
      });
      await tx.module.delete({ where: { id } });
    });

    // Invalidate translation cache
    invalidateModuleTranslationCache(id).catch(() => {});

    // Safely remove module files only if no other Module or ModulePage references them
    for (const url of candidateModuleFileUrls) {
      try {
        const [otherModCount, otherPageCount] = await Promise.all([
          prisma.module.count({ where: { fileUrl: url } }),
          prisma.modulePage.count({ where: { mediaUrl: url } }),
        ]);
        if (otherModCount === 0 && otherPageCount === 0) {
          const fname = path.basename(url);
          const diskPath = path.resolve(path.join(BACKEND_ROOT, 'uploads/modules', fname));
          if (fs.existsSync(diskPath)) fs.unlinkSync(diskPath);
          await prisma.$executeRawUnsafe(`DELETE FROM uploaded_files WHERE filename = ?`, fname).catch(() => {});
          await prisma
            .$executeRawUnsafe(
              `DELETE FROM module_document_metadata WHERE readable_pdf_url = ? OR original_file_url = ?`,
              url,
              url
            )
            .catch(() => {});
        }
      } catch (fileErr) {
        console.warn('[Module Delete] File cleanup warning:', fileErr.message);
      }
    }

    // Safely remove submission attachment files if unreferenced
    for (const url of candidateSubmissionUrls) {
      try {
        const otherSubCount = await prisma.submission.count({ where: { fileUrl: url } });
        if (otherSubCount === 0) {
          const fname = path.basename(url);
          const diskPath = path.resolve(path.join(BACKEND_ROOT, 'uploads/submissions', fname));
          if (fs.existsSync(diskPath)) fs.unlinkSync(diskPath);
          await prisma
            .$executeRawUnsafe(
              `DELETE FROM uploaded_files WHERE filename IN (?, ?)`,
              `submissions/${fname}`,
              fname
            )
            .catch(() => {});
        }
      } catch (subFileErr) {
        console.warn('[Module Delete] Submission file cleanup warning:', subFileErr.message);
      }
    }

    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

// ---------------------
// POST /api/modules/:id/attempt
// Submit assessment answers (Pre-Test or Post-Test)
// ---------------------
router.post('/:id/attempt', authenticate, requireRole(['LEARNER']), async (req, res, next) => {
  try {
    const moduleId = parseInt(req.params.id, 10);
    if (isNaN(moduleId)) return res.status(400).json({ error: 'Invalid module ID' });

    const learnerId = req.user.profileId;
    if (!learnerId) return res.status(400).json({ error: 'Learner profile not found' });

    const activeSy = await getActiveSchoolYear();
    if (activeSy) {
      const lAssign = await getLearnerSchoolYearAssignment(learnerId, activeSy);
      if (!isLearnerAssignmentActive(lAssign)) {
        return res.status(403).json({
          error: 'You do not have an active assignment for the current school year.',
        });
      }
    }

    const modCheck = await prisma.module.findUnique({ where: { id: moduleId }, select: { id: true, status: true } });
    if (!modCheck) return res.status(404).json({ error: 'Module not found' });
    if (modCheck.status !== 'PUBLISHED') {
      return res.status(403).json({ error: 'This learning module is archived and no longer available.' });
    }

    const { assessmentId, answers } = req.body;
    const parsedAssessmentId = parseInt(assessmentId, 10);
    if (isNaN(parsedAssessmentId)) return res.status(400).json({ error: 'Valid assessment ID is required' });

    const assessment = await prisma.assessment.findUnique({
      where: { id: parsedAssessmentId },
      include: {
        module: { select: { id: true, status: true } },
        questions: {
          orderBy: { sortOrder: 'asc' },
          include: {
            options: {
              orderBy: { sortOrder: 'asc' },
            },
          },
        },
      },
    });

    if (!assessment || assessment.moduleId !== moduleId) {
      return res.status(404).json({ error: 'Assessment not found for this module' });
    }

    if (assessment.module?.status === 'ARCHIVED') {
      return res.status(403).json({
        error: 'This learning module has been archived and is no longer accepting assessment attempts.',
      });
    }

    // Prevent duplicate assessment submissions for both Pre-Test and Post-Test within the same school year
    if (assessment.type === 'PRE_TEST' || assessment.type === 'POST_TEST') {
      const existingAttempt = await prisma.assessmentAttempt.findFirst({
        where: {
          assessmentId: parsedAssessmentId,
          learnerId,
          status: 'SUBMITTED',
          ...(activeSy ? { schoolYearId: activeSy.id } : {}),
        },
        include: {
          answers: true,
        },
        orderBy: { submittedAt: 'desc' },
      });

      if (existingAttempt) {
        const testLabel = assessment.type === 'PRE_TEST' ? 'Pre-Test' : 'Post-Test';
        return res.status(400).json({
          error: `${testLabel} Completed. You have already submitted your answers. You can review your results, but you cannot answer again.`,
          code: assessment.type === 'PRE_TEST' ? 'PRE_TEST_ALREADY_COMPLETED' : 'POST_TEST_ALREADY_COMPLETED',
          alreadyCompleted: true,
          attemptId: existingAttempt.id,
          score: Number(existingAttempt.score),
          maxScore: Number(existingAttempt.maxScore),
          percentage: Math.round(Number(existingAttempt.percentage)),
        });
      }
    }

    let totalPoints = 0;
    let earnedPoints = 0;
    const answerRecords = [];

    const answerMap = Array.isArray(answers)
      ? new Map(answers.map((a) => [Number(a.questionId), a.selectedOptionId]))
      : new Map(Object.entries(answers || {}).map(([k, v]) => [Number(k), v]));

    for (const q of assessment.questions) {
      totalPoints += q.points || 1;
      const selectedVal = answerMap.get(q.id);
      let chosenOption = null;
      if (selectedVal !== undefined && selectedVal !== null && selectedVal !== '') {
        chosenOption = q.options.find((o) => o.id === Number(selectedVal));
        if (!chosenOption && typeof selectedVal === 'string') {
          chosenOption = q.options.find(
            (o) => o.optionText.trim().toLowerCase() === selectedVal.trim().toLowerCase()
          );
        }
      }
      const isCorrect = Boolean(chosenOption?.isCorrect);
      const scoreAwarded = isCorrect ? (q.points || 1) : 0;
      earnedPoints += scoreAwarded;

      answerRecords.push({
        questionId: q.id,
        selectedOptionId: chosenOption ? chosenOption.id : null,
        isCorrect,
        scoreAwarded,
      });
    }

    const percentage = totalPoints > 0 ? (earnedPoints / totalPoints) * 100 : 0;
    const passingPct = Number(assessment.passingScorePct) || 75;
    const isPassed = percentage >= passingPct;

    const attempt = await prisma.assessmentAttempt.create({
      data: {
        assessmentId: parsedAssessmentId,
        learnerId,
        schoolYearId: activeSy?.id || null,
        score: earnedPoints,
        maxScore: totalPoints,
        percentage,
        isPassed,
        status: 'SUBMITTED',
        startedAt: new Date(),
        submittedAt: new Date(),
        answers: {
          create: answerRecords,
        },
      },
    });

    // Persist an immutable snapshot of the exact questions, choices, correct answers,
    // teacher feedback, and learner selections at submission time.
    const snapshotQuestions = (assessment.questions || []).map((q, idx) => {
      const rec = answerRecords.find((r) => Number(r.questionId) === Number(q.id));
      const correctOpt = (q.options || []).find((o) => Boolean(o.isCorrect));
      return {
        questionId: q.id,
        questionNumber: idx + 1,
        questionText: q.questionText,
        points: q.points || 1,
        correctOptionId: correctOpt ? correctOpt.id : null,
        selectedOptionId: rec ? rec.selectedOptionId : null,
        isCorrect: rec ? Boolean(rec.isCorrect) : false,
        correctFeedback: q.correctFeedback || q.explanation || null,
        incorrectFeedback: q.incorrectFeedback || q.explanation || null,
        options: (q.options || []).map((o) => ({
          id: o.id,
          optionText: o.optionText,
          isCorrect: Boolean(o.isCorrect),
        })),
      };
    });
    await saveAttemptSnapshot(attempt.id, {
      attemptId: attempt.id,
      assessmentId: parsedAssessmentId,
      assessmentType: assessment.type,
      score: earnedPoints,
      maxScore: totalPoints,
      submittedAt: attempt.submittedAt,
      questions: snapshotQuestions,
    });

    const progressUpdate = {};
    if (assessment.type === 'PRE_TEST') {
      progressUpdate.preTestScore = earnedPoints;
      progressUpdate.status = 'IN_PROGRESS';
    } else if (assessment.type === 'POST_TEST') {
      progressUpdate.postTestScore = earnedPoints;
    }

    const prevProgBeforeAttempt = await findLearnerProgressForSchoolYear(learnerId, moduleId, activeSy?.id || null);
    const wasAlreadyCompleted =
      prevProgBeforeAttempt?.status === 'COMPLETED' || Boolean(prevProgBeforeAttempt?.completedAt);

    await upsertLearnerProgressForSchoolYear(learnerId, moduleId, activeSy?.id || null, {
      createData: progressUpdate,
      updateData: progressUpdate,
    });

    const updatedProgress = await syncLearnerModuleProgress(learnerId, moduleId, {
      schoolYearId: activeSy?.id || null,
    });
    const justCompletedModule =
      !wasAlreadyCompleted &&
      (updatedProgress?.status === 'COMPLETED' || Boolean(updatedProgress?.calculation?.completed));

    let newlyEarnedAchievements = [];
    try {
      const achResult = await evaluateAndAwardAchievements(learnerId, { moduleId });
      newlyEarnedAchievements = achResult.newlyEarned || [];
    } catch (achErr) {
      console.error('[Achievements] Evaluation error after attempt:', achErr);
    }

    res.json({
      attemptId: attempt.id,
      score: earnedPoints,
      maxScore: totalPoints,
      percentage: Math.round(percentage),
      isPassed,
      assessmentType: assessment.type,
      progress: updatedProgress,
      justCompletedModule,
      newlyEarnedAchievements,
    });
  } catch (err) {
    next(err);
  }
});

// ---------------------
// POST /api/modules/:id/progress
// Update learner progress for a module
// ---------------------
router.post('/:id/progress', authenticate, requireRole(['LEARNER']), async (req, res, next) => {
  try {
    const moduleId = parseInt(req.params.id, 10);
    if (isNaN(moduleId)) return res.status(400).json({ error: 'Invalid module ID' });

    const learnerId = req.user.profileId;
    if (!learnerId) return res.status(400).json({ error: 'Learner profile not found' });

    const activeSy = await getActiveSchoolYear();
    if (activeSy) {
      const lAssign = await getLearnerSchoolYearAssignment(learnerId, activeSy);
      if (!isLearnerAssignmentActive(lAssign)) {
        return res.status(403).json({
          error: 'You do not have an active assignment for the current school year.',
        });
      }
    }

    const modCheck = await prisma.module.findUnique({ where: { id: moduleId }, select: { id: true, status: true } });
    if (!modCheck) return res.status(404).json({ error: 'Module not found' });
    if (modCheck.status !== 'PUBLISHED') {
      return res.status(403).json({ error: 'This learning module is archived and no longer available.' });
    }

    const { completedPages, currentPage, totalPages, status, pagesRead, viewMode } = req.body;

    const existingProg = await findLearnerProgressForSchoolYear(learnerId, moduleId, activeSy?.id || null);

    const safeTotalPages = Number(totalPages) > 0 ? Number(totalPages) : (existingProg?.totalPages || 29);
    const curPage = Number(currentPage) > 0
      ? Number(currentPage)
      : (Number(completedPages) > 0 ? Number(completedPages) : 1);

    const readingState = saveLearnerReadingState(learnerId, moduleId, {
      currentPage: curPage,
      pagesRead: Array.isArray(pagesRead) ? pagesRead : [],
      viewMode: viewMode || 'long',
      totalPages: safeTotalPages,
      schoolYearId: activeSy?.id || null,
    });

    const validPagesRead = readingState ? readingState.pagesRead : [];
    let newCompletedPages = Math.min(validPagesRead.length, safeTotalPages);
    if (newCompletedPages === 0 && (existingProg?.completedAt || existingProg?.status === 'COMPLETED')) {
      newCompletedPages = safeTotalPages;
    }

    const updateData = {
      completedPages: newCompletedPages,
      totalPages: safeTotalPages,
    };

    if (newCompletedPages >= safeTotalPages) {
      updateData.status = status || 'IN_PROGRESS';
    } else {
      updateData.status = 'IN_PROGRESS';
    }

    const prog = await upsertLearnerProgressForSchoolYear(learnerId, moduleId, activeSy?.id || null, {
      createData: {
        status: status || 'IN_PROGRESS',
        completedPages: newCompletedPages,
        totalPages: safeTotalPages,
      },
      updateData,
    });

    const wasAlreadyCompleted =
      existingProg?.status === 'COMPLETED' || Boolean(existingProg?.completedAt);

    const synced = await syncLearnerModuleProgress(learnerId, moduleId, {
      currentPage: curPage,
      schoolYearId: activeSy?.id || null,
    });
    const justCompletedModule =
      !wasAlreadyCompleted &&
      (synced?.status === 'COMPLETED' || Boolean(synced?.calculation?.completed));

    let newlyEarnedAchievements = [];
    if (justCompletedModule) {
      try {
        const achResult = await evaluateAndAwardAchievements(learnerId, { moduleId });
        newlyEarnedAchievements = achResult.newlyEarned || [];
      } catch (achErr) {
        console.error('[Achievements] Evaluation error after progress:', achErr);
      }
    }

    res.json({
      ...(synced || prog),
      currentPage: curPage,
      viewMode: readingState?.viewMode || 'long',
      highestPageReached: readingState?.highestPageReached || newCompletedPages,
      pagesRead: validPagesRead,
      completedPages: newCompletedPages,
      totalPages: safeTotalPages,
      justCompletedModule,
      newlyEarnedAchievements,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
