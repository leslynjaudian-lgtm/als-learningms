/**
 * Authoritative 4-step module progress calculation shared across:
 * - Learner Home (DashboardView.vue)
 * - My Modules (MyModulesView.vue)
 * - Module Details (MockModuleStudyView.vue)
 * - Learner Progress (ProgressView.vue)
 *
 * Each step contributes up to 25%:
 * 1. Pre-Test: 25%
 * 2. Read the Module: 25% distributed proportionally across unique PDF pages reached
 * 3. Post-Test: 25%
 * 4. Submit Your Activity: 25%
 *
 * Priority Rules:
 * - If Step 4 is submitted: 100%
 * - If Step 3 (Post-Test) is completed/submitted: at least 75%
 * - If Step 1 (Pre-Test) is not completed: 0%
 * - Otherwise (reading in progress): Math.round(25 + (highestPageReached / totalPages) * 25)
 */

/**
 * Calculates reading progress percentage (0 - 25) based on unique pages read.
 * @param {number} pagesReadCount
 * @param {number} totalPages
 * @returns {number} floating-point percentage in range [0, 25]
 */
export function calculateReadingProgressPercent(pagesReadCount, totalPages) {
  const total = Number(totalPages) || 0;
  const count = Number(pagesReadCount) || 0;
  if (total <= 0) return 0;
  if (count >= total) return 25;
  if (count <= 0) return 0;
  return Math.min(25, (count / total) * 25);
}

/**
 * Checks whether Step 2 (Read the Module) is completed.
 * Completed when all required PDF pages have been viewed, when post-test is completed,
 * or if legitimate historical completion exists.
 * @param {number} pagesReadCount
 * @param {number} totalPages
 * @param {boolean} isLegitimateFullCompletion
 * @param {boolean} postTestCompleted
 * @returns {boolean}
 */
export function isReadingStepCompleted(
  pagesReadCount,
  totalPages,
  isLegitimateFullCompletion = false,
  postTestCompleted = false
) {
  if (isLegitimateFullCompletion || postTestCompleted) return true;
  const total = Number(totalPages) || 0;
  const count = Number(pagesReadCount) || 0;
  return Boolean(total > 0 && count >= total);
}

/**
 * Calculates overall module progress percentage (0 - 100).
 * Dynamic reading progress before Post-Test based on current reading page;
 * locked to >= 75% once Post-Test is submitted; and 100% once Step 4 activity is submitted.
 *
 * @param {Object} params
 * @param {boolean} [params.preTestCompleted]
 * @param {boolean} [params.preTestDone]
 * @param {number} [params.currentPage]
 * @param {number} [params.highestPageReached]
 * @param {number} [params.pagesReadCount]
 * @param {number} [params.totalPages=29]
 * @param {boolean} [params.postTestCompleted]
 * @param {boolean} [params.postTestDone]
 * @param {boolean} [params.activitySubmitted]
 * @param {boolean} [params.activityDone]
 * @param {boolean} [params.isLegitimateFullCompletion]
 * @returns {number} whole-number percentage [0, 100]
 */
export function calculateOverallModuleProgress({
  preTestCompleted,
  preTestDone = false,
  currentPage,
  highestPageReached,
  pagesReadCount = 0,
  totalPages = 29,
  postTestCompleted,
  postTestDone = false,
  activitySubmitted,
  activityDone = false,
  isLegitimateFullCompletion = false
} = {}) {
  const isActSubmitted = Boolean(activitySubmitted ?? activityDone);
  const isPostCompleted = Boolean(postTestCompleted ?? postTestDone);
  const isPreCompleted = Boolean(preTestCompleted ?? preTestDone);

  if (isLegitimateFullCompletion || isActSubmitted) {
    return 100;
  }

  if (isPostCompleted) {
    return 75;
  }

  if (!isPreCompleted) {
    return 0;
  }

  const safeTotal = Math.max(0, Number(totalPages) || 29);

  // If currentPage is provided (> 0), use it as the current reading position.
  // Otherwise fall back to highestPageReached or pagesReadCount.
  const pageNum = (currentPage !== undefined && currentPage !== null && Number(currentPage) > 0)
    ? Number(currentPage)
    : Math.max(Number(highestPageReached) || 0, Number(pagesReadCount) || 0);

  const safePage = Math.max(0, Math.min(pageNum, safeTotal));
  const readingProgress = safeTotal > 0 ? (safePage / safeTotal) * 25 : 0;

  return Math.min(100, Math.max(0, Math.round(25 + readingProgress)));
}

import { getManilaTodayKey, toDateKey } from './manilaTime.js';

/**
 * Alias matching the exact signature requested:
 * calculateModuleProgress({ preTestCompleted, postTestCompleted, activitySubmitted, highestPageReached, totalPages })
 */
export function calculateModuleProgress(params) {
  return calculateOverallModuleProgress(params);
}

/**
 * Authoritative module completion check.
 * A module is Completed ONLY when all required learning steps are finished —
 * never solely because its deadline has passed.
 */
export function isModuleCompleted(mod) {
  if (!mod || typeof mod !== 'object') return false;

  if (mod.steps && typeof mod.steps === 'object') {
    const { preTest, reading, postTest, activity } = mod.steps;
    return Boolean(preTest && reading && postTest && activity);
  }

  if (mod.completed === true || mod.progressStatus === 'COMPLETED') {
    return true;
  }
  if (mod.completed === false || mod.progressStatus === 'IN_PROGRESS' || mod.progressStatus === 'NOT_STARTED') {
    return false;
  }

  const pct = Number(mod.progress ?? 0);
  const hasSavedCompletedRecord =
    Array.isArray(mod.learnerProgress) &&
    mod.learnerProgress.some((lp) => lp && (lp.status === 'COMPLETED' || Boolean(lp.completedAt)));

  return Boolean(Boolean(mod.completedAt) || hasSavedCompletedRecord || pct >= 100);
}

/**
 * Checks whether a learner has started a module without completing all required steps.
 * Started + unfinished modules remain In Progress even after their deadline has passed.
 */
export function isModuleInProgress(mod) {
  if (!mod || isModuleCompleted(mod)) return false;
  if (mod.progressStatus === 'IN_PROGRESS') return true;
  const pct = Number(mod.progress ?? 0);
  if (pct > 0) return true;

  const hasReadingActivity = Boolean(
    (mod.completedPages != null && Number(mod.completedPages) > 0) ||
      (Array.isArray(mod.pagesRead) && mod.pagesRead.length > 0) ||
      (Number(mod.highestPageReached) > 0 && Array.isArray(mod.pagesRead) && mod.pagesRead.length > 0) ||
      mod.readingStarted === true
  );

  const hasAssessmentActivity = Boolean(
    mod.preTestScore != null ||
      mod.postTestScore != null ||
      mod.hasPreTestAttempt === true ||
      (Array.isArray(mod.assessments) && mod.assessments.some((a) => Array.isArray(a.attempts) && a.attempts.length > 0))
  );

  const validSubmissions = Array.isArray(mod.submissions)
    ? mod.submissions.filter((sub) => {
        if (!sub || sub.hasSubmitted === false) return false;
        const st = String(sub.status || '').trim().toUpperCase();
        return st !== 'DRAFT' && st !== 'PENDING' && st !== 'PLACEHOLDER' && st !== 'IN_PROGRESS';
      })
    : [];

  const hasSubmissionActivity = Boolean(validSubmissions.length > 0 || mod.activitySubmitted === true);

  return hasReadingActivity || hasAssessmentActivity || hasSubmissionActivity;
}

/**
 * Checks whether an unfinished module has exceeded its deadline in Asia/Manila (UTC+8).
 * Completed modules are never marked Overdue.
 */
export function isModuleOverdue(mod, referenceDate = new Date()) {
  if (!mod || isModuleCompleted(mod)) return false;
  if (mod.isOverdue === true || mod.isSubmissionClosed === true) return true;

  const rawDeadline = mod.submissionDeadline || mod.effectiveDeadline || mod.dueDate || mod.dateEnded || null;
  const deadlineKey = toDateKey(rawDeadline);
  if (!deadlineKey) return false;

  const todayKey = getManilaTodayKey(referenceDate);
  return todayKey > deadlineKey;
}

/**
 * Returns the canonical filter bucket ('completed' | 'in_progress' | 'not_started')
 * for My Learning Modules filtering.
 */
export function getModuleFilterBucket(mod) {
  if (isModuleCompleted(mod)) return 'completed';
  if (isModuleInProgress(mod)) return 'in_progress';
  return 'not_started';
}

export function getModuleStatusLabel(mod) {
  if (isModuleCompleted(mod)) return 'Completed';
  if (isModuleInProgress(mod)) return 'In Progress';
  return 'Not Started';
}


