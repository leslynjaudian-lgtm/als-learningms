import api from './axios.js';

/**
 * Fetch submissions list with optional filters.
 * @param {Object} params - { moduleId, learnerId, teacherId }
 */
export function getSubmissions(params = {}) {
  return api.get('/submissions', { params: { _t: Date.now(), ...params } });
}

/**
 * Fetch a single submission by ID (includes grouped files and scores).
 * @param {number|string} id
 */
export function getSubmissionById(id) {
  return api.get(`/submissions/${id}`, { params: { _t: Date.now() } });
}

/**
 * Update/review a submission.
 * @param {number|string} id
 * @param {Object} data - { teacherRemarks, status, grade }
 */
export function updateSubmission(id, data) {
  return api.put(`/submissions/${id}`, data);
}

/**
 * Fetch actual module assessment scores for a specific learner & module.
 * @param {number|string} moduleId
 * @param {number|string} learnerId
 */
export function getLearnerAssessmentScores(moduleId, learnerId, options = {}) {
  return api.get('/submissions/scores', {
    params: {
      _t: Date.now(),
      moduleId,
      learnerId,
      ...(options.includeDetails ? { includeDetails: '1' } : {}),
    },
  });
}

/**
 * Fetch detailed learner module progress & completed/incomplete activities breakdown.
 * @param {number|string} moduleId
 * @param {number|string} learnerId
 */
export function getLearnerModuleProgressBreakdown(moduleId, learnerId) {
  return api.get('/submissions/learner-progress', { params: { _t: Date.now(), moduleId, learnerId } });
}

