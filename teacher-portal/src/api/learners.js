import api from './axios.js';

/**
 * Get assigned learners for the current teacher.
 * Supports query params: { teacherId, learningCenterId, level }
 * @param {Object} params
 */
export function getAssignedLearners(params = {}) {
  return api.get('/learners', { params });
}

/**
 * Get a single learner by ID.
 * Supports optional query params: { schoolYearId }
 * @param {number|string} id
 * @param {Object} params
 */
export function getLearner(id, params = {}) {
  return api.get(`/learners/${id}`, { params });
}
