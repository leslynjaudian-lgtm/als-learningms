import api from './axios.js';

/**
 * Get all teachers.
 */
export function getTeachers(params = {}) {
  return api.get('/teachers', { params });
}

/**
 * Get a single teacher by ID.
 */
export function getTeacher(id) {
  return api.get(`/teachers/${id}`);
}

/**
 * Register a new teacher.
 */
export function registerTeacher(data) {
  return api.post('/teachers', data);
}

/**
 * Update an existing teacher.
 */
export function updateTeacher(id, data) {
  return api.put(`/teachers/${id}`, data);
}

/**
 * Delete a teacher.
 */
export function deleteTeacher(id, params = {}) {
  return api.delete(`/teachers/${id}`, { params });
}

/**
 * Get all archived teachers.
 */
export function getArchivedTeachers() {
  return api.get('/teachers/archived');
}

/**
 * Archive a teacher account.
 */
export function archiveTeacher(id, data = {}) {
  return api.post(`/teachers/${id}/archive`, data);
}

/**
 * Restore an archived teacher account.
 */
export function restoreTeacher(id, data = {}) {
  return api.post(`/teachers/${id}/restore`, data);
}

/**
 * Get next auto-incrementing teacher username (e.g. als-t1001)
 */
export function getNextTeacherUsername() {
  return api.get('/teachers/next-username');
}

/**
 * Check if a teacher username is available
 */
export function checkTeacherUsername(username, excludeTeacherId) {
  return api.get('/teachers/check-username', {
    params: { username, excludeTeacherId },
  });
}

