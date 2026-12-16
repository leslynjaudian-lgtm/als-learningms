import api from './axios.js';

/**
 * Get all learners.
 */
export function getLearners(params = {}) {
  return api.get('/learners', { params });
}

/**
 * Get a single learner by ID.
 */
export function getLearner(id) {
  return api.get(`/learners/${id}`);
}

/**
 * Register a new learner.
 */
export function registerLearner(data) {
  return api.post('/learners', data);
}

/**
 * Check if an LRN belongs to an existing Program Completed learner eligible for progression.
 */
export function checkLearnerLrn(lrn) {
  return api.get('/learners/check-lrn', { params: { lrn } });
}

/**
 * Update an existing learner.
 */
export function updateLearner(id, data) {
  return api.put(`/learners/${id}`, data);
}

/**
 * Delete a learner.
 */
export function deleteLearner(id, params = {}) {
  return api.delete(`/learners/${id}`, { params });
}

/**
 * Get all archived learners.
 */
export function getArchivedLearners() {
  return api.get('/learners/archived');
}

/**
 * Archive a learner account.
 */
export function archiveLearner(id, data = {}) {
  return api.post(`/learners/${id}/archive`, data);
}

/**
 * Restore an archived learner account.
 */
export function restoreLearner(id, data = {}) {
  return api.post(`/learners/${id}/restore`, data);
}
