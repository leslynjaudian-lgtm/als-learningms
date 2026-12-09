import api from './axios.js';

export function getSchoolYears() {
  return api.get('/school-years');
}

export function getActiveSchoolYear() {
  return api.get('/school-years/active');
}

export function createSchoolYear(data) {
  return api.post('/school-years', data);
}

export function updateSchoolYear(id, data) {
  return api.put(`/school-years/${id}`, data);
}

export function getSchoolYearDetails(id) {
  return api.get(`/school-years/${id}/details`);
}

export function getTransitionPreview(id) {
  return api.get(`/school-years/${id}/transition-preview`);
}

export function activateSchoolYear(id, payload) {
  return api.post(`/school-years/${id}/activate`, payload);
}

export function deleteSchoolYear(id) {
  return api.delete(`/school-years/${id}`);
}

export function restoreSchoolYear(id) {
  return api.post(`/school-years/${id}/restore`);
}

export function restoreLearnerFromArchivedSchoolYear(schoolYearId, learnerId, payload) {
  return api.post(`/school-years/${schoolYearId}/learners/${learnerId}/restore`, payload);
}
