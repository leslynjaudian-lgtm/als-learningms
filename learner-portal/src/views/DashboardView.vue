<template>
  <div class="home-page">
    <!-- Welcome Section -->
    <section class="welcome-card" aria-label="Pagtimbaya">
      <div class="welcome-text-col">
        <h1 class="welcome-title">Hello, {{ learnerFirstName }}! 👋</h1>
        <p class="welcome-subtitle">{{ friendlyGreetingSubtitle }}</p>
        <span v-if="activeSchoolYearName" class="sy-subtle-badge">SY {{ activeSchoolYearName }}</span>
      </div>
      <div class="welcome-illustration" aria-hidden="true">
        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
          <path d="M2 5h6a4 4 0 0 1 4 4v11a3 3 0 0 0-3-3H2z" />
          <path d="M22 10v7h-7a3 3 0 0 0-3 3V9a4 4 0 0 1 4-4h1" />
          <path d="M18.5 2.5a1.8 1.8 0 0 1 2.5 2.5L13.5 12.5l-3.5 1 1-3.5z" fill="#eff6ff" />
        </svg>
      </div>
    </section>

    <!-- No Active Assignment Notice -->
    <section v-if="!hasActiveAssignment" class="learner-card no-assignment-card" role="status" aria-label="Assignment Status">
      <div class="no-assignment-icon" aria-hidden="true">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="8" x2="12" y2="12" />
          <line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
      </div>
      <div class="no-assignment-body">
        <h2 class="no-assignment-title">Wala Pay Assignment</h2>
        <p class="no-assignment-desc">
          Active na ang imong account, pero wala pa kay assignment para sa current school year. Palihog kontaka ang inyong ALS District Coordinator.
        </p>
      </div>
    </section>

    <!-- Quick Access Menu (3-column grid) -->
    <section class="quick-access-section" aria-label="Options">
      <div class="quick-access-header">
        <h2 class="quick-access-heading">Options</h2>
        <p class="quick-access-subtitle">Pili lang sa mga options sa ubos.</p>
      </div>
      <div class="quick-access-grid">
        <!-- Option 1: My Learning Modules (BookOpen) -->
        <router-link to="/modules" class="quick-access-card">
          <div class="quick-icon-wrap icon-blue" aria-hidden="true">
            <svg class="quick-option-svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 7v14" />
              <path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z" />
            </svg>
          </div>
          <div class="quick-card-text">
            <span class="quick-card-label">My Learning Modules</span>
            <span class="quick-card-desc">Tan-awa imong mga modules.</span>
          </div>
        </router-link>

        <!-- Option 2: Schedule (Calendar) -->
        <router-link to="/schedule" class="quick-access-card">
          <div class="quick-icon-wrap icon-blue" aria-hidden="true">
            <svg class="quick-option-svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
              <line x1="16" y1="2" x2="16" y2="6" />
              <line x1="8" y1="2" x2="8" y2="6" />
              <line x1="3" y1="10" x2="21" y2="10" />
            </svg>
          </div>
          <div class="quick-card-text">
            <span class="quick-card-label">My Schedule</span>
            <span class="quick-card-desc">Tan-awa imong mga schedule.</span>
          </div>
        </router-link>

        <!-- Option 3: Notifications (Bell) -->
        <router-link to="/notifications" class="quick-access-card">
          <div class="quick-icon-wrap icon-blue" aria-hidden="true">
            <svg class="quick-option-svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M10.268 21a2 2 0 0 0 3.464 0" />
              <path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326" />
            </svg>
            <span v-if="unreadCount > 0" class="quick-unread-dot" aria-hidden="true"></span>
          </div>
          <div class="quick-card-text">
            <span class="quick-card-label">Notifications</span>
            <span class="quick-card-desc">Tan-awa ang mga updates.</span>
          </div>
        </router-link>

        <!-- Option 4: Help / Guide (CircleHelp) -->
        <router-link to="/help" class="quick-access-card">
          <div class="quick-icon-wrap icon-blue" aria-hidden="true">
            <svg class="quick-option-svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="12" cy="12" r="10" />
              <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
              <path d="M12 17h.01" />
            </svg>
          </div>
          <div class="quick-card-text">
            <span class="quick-card-label">Help / Guide</span>
            <span class="quick-card-desc">Guide sa paggamit sa LMS.</span>
          </div>
        </router-link>
      </div>
    </section>

    <!-- Upcoming Schedule Section -->
    <section class="upcoming-session-section" aria-label="Upcoming Schedule">
      <div class="section-header-row">
        <div class="section-heading-group">
          <h2 class="section-title">Upcoming Schedule</h2>
          <p class="section-subtitle">Tan-awa imong mga upcoming schedule.</p>
        </div>
        <router-link to="/schedule" class="section-link">
          View All
        </router-link>
      </div>

      <div v-if="loadingSessions && loadingModules" class="learner-card empty-module-card">
        <p class="empty-module-main-text">Nag-load sa mga schedule...</p>
      </div>

      <div v-else-if="upcomingSchedulePreview.length > 0" class="upcoming-schedule-list">
        <router-link
          v-for="item in upcomingSchedulePreview"
          :key="item.key"
          :to="item.to"
          class="learner-card upcoming-session-card upcoming-schedule-link"
        >
          <div class="upcoming-session-top">
            <div
              class="upcoming-session-icon"
              :class="item.category === 'module' ? 'icon-amber' : ''"
              aria-hidden="true"
            >
              <svg v-if="item.category === 'module'" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/>
                <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>
              </svg>
              <svg v-else width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
                <line x1="16" y1="2" x2="16" y2="6"/>
                <line x1="8" y1="2" x2="8" y2="6"/>
                <line x1="3" y1="10" x2="21" y2="10"/>
              </svg>
            </div>
            <div class="upcoming-session-info">
              <div class="upcoming-session-title-row">
                <h3 class="upcoming-session-title">{{ item.title }}</h3>
                <span
                  class="upcoming-type-badge"
                  :class="item.isOngoing ? 'badge-ongoing' : (item.category === 'module' ? 'badge-module' : 'badge-session')"
                >
                  {{ item.badgeLabel }}
                </span>
              </div>
              <div class="upcoming-session-meta">
                <span>{{ item.formattedDate }}</span>
                <span v-if="item.timeText" aria-hidden="true">&bull;</span>
                <span v-if="item.timeText">{{ item.timeText }}</span>
              </div>
              <div v-if="item.venue" class="upcoming-session-venue">
                Venue: {{ item.venue }}
              </div>
            </div>
          </div>
        </router-link>
      </div>

      <div v-else class="learner-card empty-module-card">
        <p class="empty-module-main-text">No upcoming schedules.</p>
        <p class="empty-module-sub-text">Wala pa kay upcoming schedule.</p>
      </div>
    </section>

    <!-- New Learning Modules Section -->
    <section class="continue-learning-section" aria-label="New Learning Modules">
      <div class="section-header-row">
        <div class="section-heading-group">
          <h2 class="section-title">New Learning Modules</h2>
          <p class="section-subtitle">Tan-awa imong mga bag-ong learning modules.</p>
        </div>
        <router-link to="/modules" class="section-link">
          View All ({{ newLearningModules.length }})
        </router-link>
      </div>

      <!-- Loading State -->
      <div v-if="loadingModules" class="learner-card empty-module-card">
        <p class="empty-module-main-text">Nag-load sa mga modules...</p>
      </div>

      <!-- Unfinished / New Modules -->
      <template v-else-if="newLearningModules.length > 0">
        <div
          v-for="mod in newLearningModules"
          :key="mod.id"
          class="learner-card active-module-card"
        >
          <div class="active-module-header">
            <ModuleThumbnail
              :file-url="mod.fileUrl"
              :cover-image-url="mod.coverImageUrl"
              :title="mod.title"
              :module-id="mod.id"
            />
            <div class="active-module-info">
              <div class="active-module-text-top">
                <h3 class="active-module-title">
                  {{ mod.title }}
                </h3>
                <p v-if="getModuleInstructions(mod)" class="active-module-instructions">
                  {{ getModuleInstructions(mod) }}
                </p>
              </div>

              <div class="active-module-meta-bottom">
                <div class="active-module-strand-row">
                  <div class="active-module-strand">
                    {{ getModuleStrand(mod) }}
                  </div>
                  <div class="active-module-progress-text">
                    {{ mod.progress || 0 }}%
                  </div>
                </div>

                <div class="progress-bar-track">
                  <div class="progress-bar-fill" :style="{ width: `${mod.progress || 0}%` }"></div>
                </div>
              </div>
            </div>
          </div>

          <!-- Progress-Based Motivational Message -->
          <div
            class="module-motivation-box"
            :style="{
              backgroundColor: getMotivationalBanner(mod).bg,
              borderColor: getMotivationalBanner(mod).border,
            }"
          >
            <div
              class="module-motivation-icon"
              :style="{ color: getMotivationalBanner(mod).color }"
              aria-hidden="true"
            >
              <svg v-if="getMotivationalBanner(mod).icon === 'check'" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                <polyline points="22 4 12 14.01 9 11.01" />
              </svg>
              <svg v-else-if="getMotivationalBanner(mod).icon === 'spark'" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
              </svg>
              <svg v-else-if="getMotivationalBanner(mod).icon === 'bolt'" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
                <polyline points="16 7 22 7 22 13" />
              </svg>
              <svg v-else width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="12" r="10" />
                <polygon points="10 8 16 12 10 16 10 8" />
              </svg>
            </div>
            <div class="module-motivation-text">
              <p
                class="module-motivation-msg"
                :style="{ color: getMotivationalBanner(mod).color }"
              >
                {{ getMotivationalBanner(mod).message }}
              </p>
              <p class="module-motivation-steps">
                {{ getCompletedStepsCount(mod) }} of 4 steps completed.
              </p>
            </div>
          </div>

          <router-link :to="`/modules/${mod.id}`" class="btn-primary continue-btn">
            <span>{{ getModuleActionLabel(mod) }}</span>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <line x1="5" y1="12" x2="19" y2="12" />
              <polyline points="12 5 19 12 12 19" />
            </svg>
          </router-link>
        </div>
      </template>

      <!-- Empty State -->
      <div v-else class="learner-card empty-module-card">
        <div class="empty-module-icon" aria-hidden="true">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/>
            <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>
          </svg>
        </div>
        <p class="empty-module-main-text">No new learning modules.</p>
        <p class="empty-module-sub-text">
          {{
            assignedModules.length > 0
              ? 'Nahuman na nimo tanan nga modules! Tan-awa ang Completed sa My Learning Modules.'
              : 'Wala pay gi-add nga new modules ang imong teacher.'
          }}
        </p>
      </div>
    </section>
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import api from '../api/axios';
import ModuleThumbnail from '../components/ModuleThumbnail.vue';
import { useNotifications } from '../composables/useNotifications.js';
import { formatStrandName } from '../utils/formatStrand.js';
import { stripRichTextToPlain } from '../utils/sanitizeRichText.js';
import { getUpcomingScheduleItems } from '../utils/scheduleHelpers.js';

const props = defineProps({
  demoMode: { type: Boolean, default: false },
  demoState: { type: Object, default: null },
});

const { unreadCount: liveUnreadCount, fetchNotifications } = useNotifications();
const unreadCount = computed(() =>
  props.demoMode ? Number(props.demoState?.unreadCount ?? 2) : liveUnreadCount.value
);

const GREETING_SUBTITLES = [
  "Ready na mag-study? Let's go!",
  "Let's continue learning!",
  'Ready na? Start na ta!',
  'Keep learning. Kaya ra na!',
];

const friendlyGreetingSubtitle = computed(() => {
  const hasInProgress = newLearningModules.value.some((m) => isModuleInProgress(m));
  if (hasInProgress) {
    return GREETING_SUBTITLES[1]; // "Let's continue learning!"
  }
  const hasAnyCompleted = assignedModules.value.some((m) => isModuleCompleted(m));
  if (hasAnyCompleted) {
    return GREETING_SUBTITLES[3]; // "Keep learning. Kaya ra na!"
  }
  return GREETING_SUBTITLES[0]; // "Ready na mag-study? Let's go!"
});

function getCompletedStepsCount(mod) {
  if (!mod) return 0;
  if (isModuleCompleted(mod) || Number(mod.progress || 0) >= 100) return 4;
  if (mod.steps && typeof mod.steps === 'object') {
    return [
      Boolean(mod.steps.preTest),
      Boolean(mod.steps.reading),
      Boolean(mod.steps.postTest),
      Boolean(mod.steps.activity),
    ].filter(Boolean).length;
  }
  const pct = Number(mod.progress || 0);
  if (pct >= 75) return 3;
  if (pct >= 50) return 2;
  if (pct >= 25) return 1;
  return 0;
}

function getMotivationalBanner(mod) {
  const pct = Math.min(100, Math.max(0, Math.round(Number(mod?.progress || 0))));
  if (pct >= 100 || isModuleCompleted(mod)) {
    return {
      message: 'Great job! Nahuman na nimo!',
      bg: '#EAF6EE',
      color: '#15803D',
      border: '#BBF7D0',
      icon: 'check',
    };
  }
  if (pct >= 75) {
    return {
      message: 'Almost done! Gamay na lang.',
      bg: '#FFF1E6',
      color: '#C2410C',
      border: '#FED7AA',
      icon: 'spark',
    };
  }
  if (pct >= 50) {
    return {
      message: 'Halfway na! Keep going!',
      bg: '#FFF7E0',
      color: '#B45309',
      border: '#FDE68A',
      icon: 'bolt',
    };
  }
  if (pct > 0) {
    return {
      message: 'Nice! Nakasugod na ka.',
      bg: '#EAF2FF',
      color: '#1D4ED8',
      border: '#BFDBFE',
      icon: 'step',
    };
  }
  return {
    message: "Ready na? Let's start!",
    bg: '#EAF2FF',
    color: '#1D4ED8',
    border: '#BFDBFE',
    icon: 'play',
  };
}

function loadStoredUser() {
  try {
    const raw = localStorage.getItem('als_learner_user');
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

const userStored = ref(loadStoredUser());
const modules = ref([]);
const loadingModules = ref(true);
const learningSessions = ref([]);
const loadingSessions = ref(true);
const activeSchoolYearName = ref('');

const hasActiveAssignment = computed(() => {
  if (props.demoMode) return true;
  const u = userStored.value;
  if (!u) return true;
  if (u.hasActiveAssignment === false || u.profile?.hasActiveAssignment === false) return false;
  if (u.hasActiveAssignment === true || u.profile?.hasActiveAssignment === true) return true;
  const lcId = u.learningCenterId ?? u.profile?.learningCenterId;
  const teacherId = u.assignedTeacherId ?? u.profile?.assignedTeacherId;
  const lvl = u.level ?? u.program ?? u.profile?.level;
  return Boolean(lcId && teacherId && lvl);
});

function extractFirstName(userObj) {
  if (!userObj || typeof userObj !== 'object') return 'Learner';
  const explicitFirst = userObj.firstName || userObj.profile?.firstName;
  if (explicitFirst && String(explicitFirst).trim()) {
    return String(explicitFirst).trim();
  }
  const full = String(userObj.fullName || userObj.name || '').trim();
  if (!full) return 'Learner';
  if (full.includes(',')) {
    const afterComma = full.split(',')[1]?.trim();
    if (afterComma) return afterComma.split(/\s+/)[0];
  }
  return full.split(/\s+/)[0] || 'Learner';
}

const learnerFirstName = computed(() => extractFirstName(userStored.value));

function isModuleCompleted(mod) {
  if (!mod) return false;
  const pct = Number(mod.progress ?? 0);
  const hasSavedCompletedRecord =
    Array.isArray(mod.learnerProgress) &&
    mod.learnerProgress.some((lp) => lp && (lp.status === 'COMPLETED' || Boolean(lp.completedAt)));
  return Boolean(
    mod.completed === true ||
      mod.progressStatus === 'COMPLETED' ||
      Boolean(mod.completedAt) ||
      hasSavedCompletedRecord ||
      pct >= 100
  );
}

function isModuleInProgress(mod) {
  if (!mod || isModuleCompleted(mod)) return false;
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

  const hasSubmissionActivity = Boolean(
    (Array.isArray(mod.submissions) && mod.submissions.length > 0) ||
      mod.activitySubmitted === true
  );

  return hasReadingActivity || hasAssessmentActivity || hasSubmissionActivity;
}

function getModuleActionLabel(mod) {
  return isModuleInProgress(mod) ? 'Continue' : 'Start';
}

function getModuleStrand(mod) {
  if (!mod) return 'General Curriculum';
  const raw = mod.strand?.name || mod.strand || mod.learningArea?.name || 'General Curriculum';
  return formatStrandName(raw, mod.strand?.code || mod.code || mod.learningArea?.code);
}

function getModuleInstructions(mod) {
  if (!mod) return '';
  const raw = mod.instructions || mod.description || '';
  return stripRichTextToPlain(raw);
}

const assignedModules = computed(() => {
  return modules.value.filter(
    (m) =>
      m &&
      m.code !== 'LS2-MOCK-001' &&
      m.id !== 'ls2-mock-001' &&
      (!m.status || String(m.status).toUpperCase() === 'PUBLISHED')
  );
});

const newLearningModules = computed(() => {
  return assignedModules.value.filter((mod) => !isModuleCompleted(mod));
});

const upcomingSchedulePreview = computed(() => {
  return getUpcomingScheduleItems(learningSessions.value, modules.value).slice(0, 3);
});

async function loadLearnerData() {
  if (props.demoMode) {
    userStored.value = props.demoState?.user || { firstName: 'Juan', fullName: 'Juan Dela Cruz' };
    modules.value = Array.isArray(props.demoState?.modules) ? props.demoState.modules : [];
    learningSessions.value = Array.isArray(props.demoState?.sessions) ? props.demoState.sessions : [];
    activeSchoolYearName.value = props.demoState?.schoolYearName || '2025–2026';
    loadingModules.value = false;
    loadingSessions.value = false;
    return;
  }
  loadingModules.value = modules.value.length === 0;
  try {
    const meRes = await api.get('/learners/me');
    const d = meRes.data?.data || meRes.data;
    if (d) {
      userStored.value = {
        ...userStored.value,
        ...d,
      };
    }
  } catch (err) {
    console.error('Failed to load profile details:', err);
  }

  try {
    const modulesRes = await api.get('/modules');
    const mods = modulesRes.data?.data || modulesRes.data || [];
    modules.value = Array.isArray(mods) ? mods : [];
    api.get('/school-years/active').then((syRes) => {
      if (syRes.data?.name) activeSchoolYearName.value = syRes.data.name;
    }).catch(() => {});
  } catch (err) {
    console.error('Failed to load modules:', err);
    modules.value = [];
  } finally {
    loadingModules.value = false;
  }

  loadingSessions.value = learningSessions.value.length === 0;
  try {
    const schedRes = await api.get('/schedules');
    const list = Array.isArray(schedRes.data?.data) ? schedRes.data.data : Array.isArray(schedRes.data) ? schedRes.data : [];
    learningSessions.value = list.filter((s) => s.activityType === 'Learning Session');
  } catch (err) {
    console.warn('Failed to load learning sessions:', err);
    learningSessions.value = [];
  } finally {
    loadingSessions.value = false;
  }

  try {
    await fetchNotifications();
  } catch {
    // ignore refresh error
  }
}

function resetDashboardState() {
  modules.value = [];
  userStored.value = loadStoredUser();
}

watch(
  () => props.demoState,
  () => {
    if (props.demoMode) loadLearnerData();
  },
  { deep: true }
);

onMounted(() => {
  loadLearnerData();
  if (!props.demoMode) {
    window.addEventListener('als-progress-updated', loadLearnerData);
    window.addEventListener('als-learner-session-changed', resetDashboardState);
    window.addEventListener('focus', loadLearnerData);
  }
});

onUnmounted(() => {
  window.removeEventListener('als-progress-updated', loadLearnerData);
  window.removeEventListener('als-learner-session-changed', resetDashboardState);
  window.removeEventListener('focus', loadLearnerData);
});
</script>

<style scoped>
.home-page {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
  width: 100%;
  background: transparent;
  padding: 0;
}

/* Welcome Section */
.welcome-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.9rem;
  padding: 1.15rem 1.2rem;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.05);
}

.welcome-text-col {
  flex: 1;
  min-width: 0;
}

.welcome-title {
  font-size: 1.35rem;
  font-weight: 800;
  color: #0b1e36;
  line-height: 1.25;
  letter-spacing: -0.015em;
  margin: 0;
  word-break: break-word;
}

.welcome-subtitle {
  font-size: 0.93rem;
  color: #475569;
  margin: 0.28rem 0 0;
  line-height: 1.45;
}

.welcome-illustration {
  width: 50px;
  height: 50px;
  border-radius: 14px;
  background: #eff6ff;
  color: #165dfc;
  border: 1px solid #dbeafe;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

/* Quick Access Menu (3-column grid) */
.quick-access-section {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.quick-access-header {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  text-align: left;
}

.quick-access-heading {
  font-size: 1.05rem;
  font-weight: 800;
  color: #0b1e36;
  letter-spacing: -0.01em;
  margin: 0;
}

.quick-access-subtitle {
  font-size: 0.9rem;
  color: #475569;
  margin: 0;
  line-height: 1.4;
}

.quick-access-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.75rem;
  align-items: stretch;
}

.quick-access-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-start;
  gap: 0.65rem;
  height: 100%;
  min-width: 44px;
  min-height: 136px;
  padding: 1.05rem 0.65rem;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.04);
  text-decoration: none;
  text-align: center;
  cursor: pointer;
  user-select: none;
  transition: background-color 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease, transform 0.12s ease;
  -webkit-tap-highlight-color: transparent;
}

.quick-access-card:hover {
  background: #f8fafc;
  border-color: #93c5fd;
  box-shadow: 0 4px 12px rgba(15, 23, 42, 0.06);
}

.quick-access-card:active {
  background: #eff6ff;
  border-color: #165dfc;
  transform: scale(0.98);
}

.quick-access-card:focus-visible {
  outline: 2px solid #165dfc;
  outline-offset: 2px;
  border-color: #165dfc;
}

.quick-icon-wrap {
  position: relative;
  width: 52px;
  height: 52px;
  border-radius: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.quick-option-svg {
  width: 28px;
  height: 28px;
  display: block;
  flex-shrink: 0;
}

.icon-blue {
  background: #eff6ff;
  color: #165dfc;
  border: 1px solid #dbeafe;
}

.quick-unread-dot {
  position: absolute;
  top: 7px;
  right: 7px;
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: #ef4444;
  border: 2px solid #eff6ff;
}

.quick-card-text {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.25rem;
  width: 100%;
}

.quick-card-label {
  font-size: 0.88rem;
  font-weight: 700;
  color: #0b1e36;
  line-height: 1.25;
  text-align: center;
  overflow-wrap: break-word;
  max-width: 100%;
}

.quick-card-desc {
  font-size: 0.75rem;
  font-weight: 400;
  color: #64748b;
  line-height: 1.3;
  text-align: center;
  overflow-wrap: break-word;
  max-width: 100%;
}

@media (max-width: 420px) {
  .quick-access-grid {
    gap: 0.6rem;
  }
  .quick-access-card {
    padding: 0.9rem 0.45rem;
  }
  .quick-card-label {
    font-size: 0.82rem;
  }
  .quick-card-desc {
    font-size: 0.7rem;
  }
}

@media (max-width: 359px) {
  .quick-access-grid {
    gap: 0.5rem;
  }
  .quick-access-card {
    min-height: 126px;
    padding: 0.8rem 0.35rem;
  }
  .quick-icon-wrap {
    width: 48px;
    height: 48px;
  }
  .quick-option-svg {
    width: 26px;
    height: 26px;
  }
  .quick-card-label {
    font-size: 0.76rem;
  }
  .quick-card-desc {
    font-size: 0.66rem;
  }
}

@media (max-width: 319px) {
  .quick-access-grid {
    grid-template-columns: 1fr;
  }
  .quick-access-card {
    min-height: 96px;
    padding: 0.85rem 0.75rem;
  }
}

/* New Learning Modules */
.continue-learning-section {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  margin-top: 0.15rem;
}

.section-header-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
}

.section-heading-group {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  min-width: 0;
}

.section-title {
  font-size: 1.05rem;
  font-weight: 800;
  color: #0b1e36;
  letter-spacing: -0.01em;
  margin: 0;
}

.section-subtitle {
  font-size: 0.9rem;
  color: #475569;
  margin: 0;
  line-height: 1.4;
}

.section-link {
  font-size: 0.825rem;
  font-weight: 700;
  color: #165dfc;
  text-decoration: none;
  white-space: nowrap;
}

.section-link:hover {
  text-decoration: underline;
}

.active-module-card {
  display: flex;
  flex-direction: column;
  justify-content: flex-start;
  gap: 0.75rem;
  padding: 1.15rem;
  height: auto;
}

.active-module-header {
  display: flex;
  gap: 0.85rem;
  align-items: stretch;
  width: 100%;
}

.active-module-header :deep(.module-thumb-box) {
  align-self: flex-start;
}

.active-module-info {
  flex: 1;
  min-width: 0;
  min-height: 110px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 0.35rem;
}

.active-module-text-top {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.active-module-title {
  font-size: 0.95rem;
  font-weight: 800;
  color: #0f172a;
  line-height: 1.25;
  margin: 0;
  word-break: break-word;
}

.active-module-instructions {
  font-size: 0.8125rem;
  font-weight: 400;
  color: #475569;
  line-height: 1.45;
  margin: 0.25rem 0 0;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  overflow: hidden;
  overflow-wrap: anywhere;
  text-overflow: ellipsis;
}

.active-module-meta-bottom {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 0;
  padding: 0;
}

.active-module-strand-row {
  width: 100%;
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 0.5rem;
  margin: 0;
  padding: 0;
}

.active-module-strand {
  flex: 1;
  min-width: 0;
  font-size: 0.775rem;
  font-weight: 600;
  color: #64748b;
  margin: 0;
  padding: 0;
  line-height: 1.2;
  word-break: break-word;
  overflow-wrap: anywhere;
}

.active-module-progress-text {
  flex-shrink: 0;
  font-size: 0.78rem;
  font-weight: 700;
  color: #165dfc;
  line-height: 1.2;
  margin: 0;
  padding: 0;
  white-space: nowrap;
}

.active-module-meta-bottom .progress-bar-track {
  width: 100%;
  margin-top: 0;
}

@media (max-width: 480px) {
  .active-module-info {
    min-height: 94px;
  }
}

.continue-btn {
  width: 100%;
  min-height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  text-align: center;
  margin-top: 0;
  box-shadow: none;
}

.continue-btn:hover {
  transform: none;
}

.empty-module-card {
  padding: 1.75rem 1rem;
  text-align: center;
}

.empty-module-icon {
  width: 44px;
  height: 44px;
  margin: 0 auto 0.75rem;
  border-radius: 12px;
  background: #f1f5f9;
  color: #94a3b8;
  display: flex;
  align-items: center;
  justify-content: center;
}

.empty-module-main-text {
  font-size: 0.875rem;
  font-weight: 600;
  color: #475569;
  margin: 0;
}

.empty-module-sub-text {
  font-size: 0.75rem;
  color: #94a3b8;
  margin: 4px 0 0;
}

.sy-subtle-badge {
  display: inline-block;
  margin-top: 8px;
  padding: 3px 10px;
  border-radius: 999px;
  font-size: 0.72rem;
  font-weight: 700;
  color: #1e40af;
  background: #dbeafe;
}

/* Progress-Based Motivational Banner */
.module-motivation-box {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.6rem 0.75rem;
  border-radius: 10px;
  border: 1px solid transparent;
  margin-top: 0.15rem;
}

.module-motivation-icon {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.module-motivation-text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.module-motivation-msg {
  margin: 0;
  font-size: 0.82rem;
  font-weight: 700;
  line-height: 1.3;
}

.module-motivation-steps {
  margin: 0.1rem 0 0;
  font-size: 0.74rem;
  font-weight: 500;
  color: #475569;
  line-height: 1.25;
}

/* Upcoming Learning Session Card */
.upcoming-session-section {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.upcoming-session-card {
  padding: 1rem 1.1rem;
  border-radius: 16px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.04);
}

.upcoming-session-top {
  display: flex;
  align-items: flex-start;
  gap: 0.85rem;
}

.upcoming-session-icon {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  background: #eff6ff;
  color: #165dfc;
  border: 1px solid #dbeafe;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.upcoming-session-info {
  flex: 1;
  min-width: 0;
}

.upcoming-session-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.upcoming-session-title {
  margin: 0;
  font-size: 1rem;
  font-weight: 800;
  color: #0b1e36;
  line-height: 1.3;
  word-break: break-word;
}

.upcoming-schedule-list {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.upcoming-schedule-link {
  text-decoration: none;
  color: inherit;
  display: block;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.upcoming-schedule-link:hover {
  border-color: #93c5fd;
  background: #f8fafc;
}

.upcoming-session-icon.icon-amber {
  background: #fff7ed;
  color: #c2410c;
  border-color: #fed7aa;
}

.upcoming-type-badge {
  padding: 0.15rem 0.5rem;
  border-radius: 999px;
  font-size: 0.7rem;
  font-weight: 700;
  flex-shrink: 0;
  white-space: nowrap;
}

.upcoming-type-badge.badge-session {
  background: #eff6ff;
  color: #1d4ed8;
  border: 1px solid #bfdbfe;
}

.upcoming-type-badge.badge-module {
  background: #fff7ed;
  color: #c2410c;
  border: 1px solid #fed7aa;
}

.upcoming-type-badge.badge-ongoing {
  background: #fef3c7;
  color: #b45309;
  border: 1px solid #fde68a;
}

.upcoming-ongoing-badge {
  padding: 0.15rem 0.5rem;
  border-radius: 999px;
  font-size: 0.72rem;
  font-weight: 700;
  background: #fef3c7;
  color: #b45309;
  border: 1px solid #fde68a;
  flex-shrink: 0;
}

.upcoming-session-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.4rem;
  margin-top: 0.3rem;
  font-size: 0.85rem;
  font-weight: 600;
  color: #475569;
}

.upcoming-session-venue {
  margin-top: 0.25rem;
  font-size: 0.82rem;
  color: #64748b;
  font-weight: 500;
}

.no-assignment-card {
  display: flex;
  align-items: flex-start;
  gap: 0.85rem;
  padding: 1rem 1.15rem;
  margin-bottom: 1.25rem;
  background: #fffbeb;
  border: 1px solid #fde68a;
}

.no-assignment-icon {
  flex-shrink: 0;
  width: 36px;
  height: 36px;
  border-radius: 10px;
  background: #fef3c7;
  color: #d97706;
  display: flex;
  align-items: center;
  justify-content: center;
}

.no-assignment-title {
  margin: 0 0 0.2rem;
  font-size: 0.98rem;
  font-weight: 800;
  color: #78350f;
}

.no-assignment-desc {
  margin: 0;
  font-size: 0.85rem;
  line-height: 1.45;
  color: #92400e;
}
</style>
