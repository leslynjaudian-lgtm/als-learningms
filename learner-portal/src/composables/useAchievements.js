import { ref, reactive } from 'vue';
import api from '../api/axios';

const achievements = ref([]);
const recentEarned = ref([]);
const earnedCount = ref(0);
const totalCount = ref(6);
const loading = ref(false);
const activeSchoolYear = ref(null);

const celebrationState = reactive({
  visible: false,
  moduleId: null,
  moduleTitle: '',
  learnerFirstName: 'Learner',
  newlyEarnedAchievements: [],
});

const toastQueue = ref([]);
const activeAchievementToast = ref(null);
let toastTimer = null;

function getStoredLearner() {
  try {
    const raw = localStorage.getItem('als_learner_user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function getLearnerId() {
  const user = getStoredLearner();
  return user?.profileId || user?.learnerId || user?.id || 'guest';
}

function getLearnerFirstName() {
  const user = getStoredLearner();
  if (!user) return 'Learner';
  const explicitFirst = user.firstName || user.profile?.firstName;
  if (explicitFirst && String(explicitFirst).trim()) {
    return String(explicitFirst).trim();
  }
  const full = String(user.fullName || user.name || '').trim();
  if (!full) return 'Learner';
  if (full.includes(',')) {
    const afterComma = full.split(',')[1]?.trim();
    if (afterComma) return afterComma.split(/\s+/)[0];
  }
  return full.split(/\s+/)[0] || 'Learner';
}

function getCelebratedKey() {
  return `als_learner_celebrated_modules_${getLearnerId()}`;
}

function hasCelebratedModule(moduleId) {
  if (!moduleId) return false;
  try {
    const raw = localStorage.getItem(getCelebratedKey());
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) && list.includes(String(moduleId));
  } catch {
    return false;
  }
}

function markModuleCelebrated(moduleId) {
  if (!moduleId) return;
  try {
    const raw = localStorage.getItem(getCelebratedKey());
    const list = raw ? JSON.parse(raw) : [];
    const next = Array.isArray(list) ? list : [];
    const key = String(moduleId);
    if (!next.includes(key)) {
      next.push(key);
      localStorage.setItem(getCelebratedKey(), JSON.stringify(next));
    }
  } catch {
    // ignore storage errors
  }
}

function showNextAchievementToast() {
  if (activeAchievementToast.value || toastQueue.value.length === 0) return;
  const next = toastQueue.value.shift();
  activeAchievementToast.value = next;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    dismissAchievementToast();
  }, 4500);
}

function dismissAchievementToast() {
  if (toastTimer) {
    clearTimeout(toastTimer);
    toastTimer = null;
  }
  activeAchievementToast.value = null;
  if (toastQueue.value.length > 0) {
    setTimeout(showNextAchievementToast, 250);
  }
}

function enqueueAchievementToasts(badges) {
  if (!Array.isArray(badges) || badges.length === 0) return;
  for (const badge of badges) {
    if (!badge || !badge.code) continue;
    const alreadyQueued =
      activeAchievementToast.value?.code === badge.code ||
      toastQueue.value.some((b) => b.code === badge.code);
    if (!alreadyQueued) {
      toastQueue.value.push(badge);
    }
  }
  showNextAchievementToast();
}

function closeCelebration() {
  celebrationState.visible = false;
  celebrationState.newlyEarnedAchievements = [];
}

/**
 * Handles engagement responses returned by backend endpoints
 * (POST /modules/:id/attempt, POST /modules/:id/progress, POST /submissions).
 */
function handleEngagementPayload({
  moduleId,
  moduleTitle,
  justCompletedModule = false,
  newlyEarnedAchievements = [],
} = {}) {
  const newBadges = Array.isArray(newlyEarnedAchievements) ? newlyEarnedAchievements : [];

  if (justCompletedModule && moduleId && !hasCelebratedModule(moduleId)) {
    markModuleCelebrated(moduleId);
    celebrationState.moduleId = moduleId;
    celebrationState.moduleTitle = moduleTitle || 'Learning Module';
    celebrationState.learnerFirstName = getLearnerFirstName();
    celebrationState.newlyEarnedAchievements = newBadges;
    celebrationState.visible = true;
  } else if (newBadges.length > 0) {
    enqueueAchievementToasts(newBadges);
  }

  if (justCompletedModule || newBadges.length > 0) {
    fetchMyAchievements().catch(() => {});
  }
}

async function fetchMyAchievements() {
  loading.value = achievements.value.length === 0;
  try {
    const res = await api.get('/achievements/me');
    const data = res.data || {};
    achievements.value = Array.isArray(data.achievements) ? data.achievements : [];
    recentEarned.value = Array.isArray(data.recentEarned) ? data.recentEarned : [];
    earnedCount.value = Number(data.earnedCount ?? recentEarned.value.length);
    totalCount.value = Number(data.totalCount ?? (achievements.value.length || 6));
    activeSchoolYear.value = data.activeSchoolYear || null;
  } catch (err) {
    console.error('[useAchievements] Failed to load achievements:', err);
  } finally {
    loading.value = false;
  }
}

function resetAchievementsState() {
  achievements.value = [];
  recentEarned.value = [];
  earnedCount.value = 0;
  totalCount.value = 6;
  activeSchoolYear.value = null;
  closeCelebration();
  toastQueue.value = [];
  dismissAchievementToast();
}

export function useAchievements() {
  return {
    achievements,
    recentEarned,
    earnedCount,
    totalCount,
    loading,
    activeSchoolYear,
    celebrationState,
    activeAchievementToast,
    fetchMyAchievements,
    handleEngagementPayload,
    closeCelebration,
    dismissAchievementToast,
    resetAchievementsState,
  };
}
