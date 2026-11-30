import api from './axios.js';

export function getSchoolYears() {
  return api.get('/school-years');
}

export function getActiveSchoolYear() {
  return api.get('/school-years/active');
}

export function getTeacherArchiveList() {
  return api.get('/school-years/teacher/archive');
}

export function getTeacherArchiveDetail(id) {
  return api.get(`/school-years/teacher/archive/${id}`);
}

export function getTeacherLearningCentersBySchoolYear() {
  return api.get('/school-years/teacher/learning-centers');
}
