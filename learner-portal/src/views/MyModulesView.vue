<template>
  <div class="my-modules-page">
    <!-- Page Header -->
    <div class="modules-header">
      <h1 class="page-title">My Learning Modules</h1>
      <p class="page-subtitle">Pilia ang module nga gusto nimong tun-an.</p>
    </div>

    <!-- Four Simple Filter Buttons -->
    <div class="filter-row" role="tablist" aria-label="Filter sa mga Module">
      <button
        type="button"
        role="tab"
        :aria-selected="currentFilter === 'all'"
        class="filter-btn"
        :class="{ active: currentFilter === 'all' }"
        @click="currentFilter = 'all'"
      >
        <span class="filter-btn-title">All</span>
        <span class="filter-btn-desc">Tanan nimong modules.</span>
      </button>
      <button
        type="button"
        role="tab"
        :aria-selected="currentFilter === 'not_started'"
        class="filter-btn"
        :class="{ active: currentFilter === 'not_started' }"
        @click="currentFilter = 'not_started'"
      >
        <span class="filter-btn-title">Not Started</span>
        <span class="filter-btn-desc">Wala pa nasugdan.</span>
      </button>
      <button
        type="button"
        role="tab"
        :aria-selected="currentFilter === 'in_progress'"
        class="filter-btn"
        :class="{ active: currentFilter === 'in_progress' }"
        @click="currentFilter = 'in_progress'"
      >
        <span class="filter-btn-title">In Progress</span>
        <span class="filter-btn-desc">Wala pa nahuman.</span>
      </button>
      <button
        type="button"
        role="tab"
        :aria-selected="currentFilter === 'completed'"
        class="filter-btn"
        :class="{ active: currentFilter === 'completed' }"
        @click="currentFilter = 'completed'"
      >
        <span class="filter-btn-title">Completed</span>
        <span class="filter-btn-desc">Nahuman na nimo.</span>
      </button>
    </div>

    <!-- Loading State -->
    <div v-if="loading" class="state-card">
      <p class="state-title">Nagkarga sa mga module...</p>
    </div>

    <!-- Empty State: No Learning Center / ALS Level / Teacher assignment -->
    <div v-else-if="!hasActiveAssignment" class="state-card">
      <div class="state-icon" aria-hidden="true">
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="8" x2="12" y2="12" />
          <line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
      </div>
      <h2 class="state-title">Wala Pay Assignment</h2>
      <p class="state-desc">Active na ang imong account, pero wala pa kay assignment para sa current school year. Palihog kontaka ang inyong ALS District Coordinator.</p>
    </div>

    <!-- Empty State: No modules assigned -->
    <div v-else-if="allModules.length === 0" class="state-card">
      <div class="state-icon" aria-hidden="true">
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
          <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
        </svg>
      </div>
      <h2 class="state-title">Wala Pay Assigned Modules</h2>
      <p class="state-desc">Wala pa kay assigned learning modules para sa current school year. Palihog hulata ang assignment gikan sa imong teacher.</p>
    </div>

    <!-- Empty State: Filtered list is empty -->
    <div v-else-if="filteredModules.length === 0" class="state-card">
      <h2 class="state-title">
        {{
          currentFilter === 'completed'
            ? 'Wala pay nahuman nga module'
            : currentFilter === 'not_started'
              ? 'Walay module nga wala pa nasugdan'
              : 'Wala pay gipadayon nga module'
        }}
      </h2>
      <p class="state-desc">
        {{
          currentFilter === 'completed'
            ? 'Kung mahuman nimo ang usa ka module, makita nimo kini dinhi.'
            : currentFilter === 'not_started'
              ? 'Nasugdan o nahuman na nimo ang tanang module.'
              : 'Pindota ang All aron makita ug masugdan ang imong mga module.'
        }}
      </p>
      <button type="button" class="state-action-btn" @click="currentFilter = 'all'">
        Tan-awa ang All
      </button>
    </div>

    <!-- Module Cards List -->
    <div v-else class="modules-list">
      <router-link
        v-for="mod in filteredModules"
        :key="mod.id"
        :to="`/modules/${mod.id}`"
        class="module-card"
      >
        <div class="module-thumb-wrap">
          <ModuleThumbnail
            :file-url="mod.fileUrl"
            :cover-image-url="mod.coverImageUrl"
            :title="mod.title"
            :module-id="mod.id"
          />
        </div>

        <div class="module-info-col">
          <h2 class="module-title">{{ mod.title }}</h2>
          <p v-if="getModuleDescription(mod)" class="module-desc">
            {{ getModuleDescription(mod) }}
          </p>
          <p class="module-strand">{{ getModuleStrandName(mod) }}</p>

          <div class="module-badges-row">
            <span v-if="getModuleStrandCode(mod)" class="strand-code-badge">
              {{ getModuleStrandCode(mod) }}
            </span>
            <span class="status-badge" :class="getStatusClass(mod)">
              {{ getStatusLabel(mod) }}
            </span>
          </div>
        </div>

        <div class="module-chevron" aria-hidden="true">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="9 18 15 12 9 6" />
          </svg>
        </div>
      </router-link>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import api from '../api/axios';
import ModuleThumbnail from '../components/ModuleThumbnail.vue';
import { formatStrandCode, formatStrandName } from '../utils/formatStrand.js';
import { stripRichTextToPlain } from '../utils/sanitizeRichText.js';

const props = defineProps({
  demoMode: { type: Boolean, default: false },
  demoState: { type: Object, default: null },
});

const currentFilter = ref('all');
const rawModules = ref([]);
const loading = ref(false);
const hasActiveAssignment = ref(readStoredAssignmentStatus());

function readStoredAssignmentStatus() {
  try {
    const raw = localStorage.getItem('als_learner_user');
    if (!raw) return true;
    const u = JSON.parse(raw);
    if (u?.hasActiveAssignment === false || u?.profile?.hasActiveAssignment === false) return false;
    if (u?.hasActiveAssignment === true || u?.profile?.hasActiveAssignment === true) return true;
    const lcId = u?.learningCenterId ?? u?.profile?.learningCenterId;
    const teacherId = u?.assignedTeacherId ?? u?.profile?.assignedTeacherId;
    const lvl = u?.level ?? u?.program ?? u?.profile?.level;
    return Boolean(lcId && teacherId && lvl);
  } catch {
    return true;
  }
}

const allModules = computed(() => {
  const list = Array.isArray(rawModules.value) ? rawModules.value : [];
  return list.filter(
    (m) =>
      m &&
      typeof m === 'object' &&
      m.code !== 'LS2-MOCK-001' &&
      m.id !== 'ls2-mock-001' &&
      (!m.status || String(m.status).toUpperCase() === 'PUBLISHED')
  );
});

function isModuleCompleted(mod) {
  if (!mod || typeof mod !== 'object') return false;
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

const filteredModules = computed(() => {
  const list = allModules.value;
  if (currentFilter.value === 'not_started') {
    return list.filter((m) => !isModuleCompleted(m) && !isModuleInProgress(m));
  }
  if (currentFilter.value === 'in_progress') {
    return list.filter((m) => isModuleInProgress(m));
  }
  if (currentFilter.value === 'completed') {
    return list.filter((m) => isModuleCompleted(m));
  }
  return list;
});

function getModuleDescription(mod) {
  if (!mod || typeof mod !== 'object') return '';
  const raw = mod.instructions || mod.description || '';
  return stripRichTextToPlain(raw);
}

function getModuleStrandCode(mod) {
  if (!mod || typeof mod !== 'object') return '';
  return formatStrandCode(mod.learningArea?.code || mod.strandCode || mod.strand?.code || '');
}

function getModuleStrandName(mod) {
  if (!mod || typeof mod !== 'object') return 'General Strand';
  const code = getModuleStrandCode(mod);
  const rawName = mod.learningArea?.name || mod.strand?.name || mod.strand || 'General Strand';
  return formatStrandName(rawName, code) || 'General Strand';
}

function getStatusLabel(mod) {
  if (isModuleCompleted(mod)) return 'Completed';
  if (isModuleInProgress(mod)) return 'In Progress';
  return 'Not Started';
}

function getStatusClass(mod) {
  if (isModuleCompleted(mod)) return 'status-completed';
  if (isModuleInProgress(mod)) return 'status-in-progress';
  return 'status-not-started';
}

async function loadModules() {
  if (props.demoMode) {
    rawModules.value = Array.isArray(props.demoState?.modules) ? props.demoState.modules : [];
    currentFilter.value = props.demoState?.filter || 'all';
    loading.value = false;
    return;
  }
  loading.value = rawModules.value.length === 0;
  try {
    const [modRes, meRes] = await Promise.all([
      api.get('/modules'),
      api.get('/learners/me').catch(() => null),
    ]);
    if (meRes?.data) {
      const me = meRes.data?.data || meRes.data;
      if (me && typeof me.hasActiveAssignment === 'boolean') {
        hasActiveAssignment.value = me.hasActiveAssignment;
      } else if (me) {
        hasActiveAssignment.value = Boolean(me.learningCenterId && me.assignedTeacherId && me.level);
      }
    }
    const data = modRes.data?.data || modRes.data || [];
    rawModules.value = Array.isArray(data) ? data : [];
  } catch (err) {
    console.error('Failed to load backend modules:', err);
    rawModules.value = [];
  } finally {
    loading.value = false;
  }
}

function resetModulesState() {
  rawModules.value = [];
}

watch(
  () => props.demoState,
  () => {
    if (props.demoMode) loadModules();
  },
  { deep: true }
);

onMounted(() => {
  loadModules();
  if (!props.demoMode) {
    window.addEventListener('als-progress-updated', loadModules);
    window.addEventListener('als-learner-session-changed', resetModulesState);
    window.addEventListener('focus', loadModules);
  }
});

onUnmounted(() => {
  window.removeEventListener('als-progress-updated', loadModules);
  window.removeEventListener('als-learner-session-changed', resetModulesState);
  window.removeEventListener('focus', loadModules);
});
</script>

<style scoped>
.my-modules-page {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  padding-bottom: 1.5rem;
}

.modules-header {
  margin-bottom: 0.1rem;
}

.page-title {
  font-size: 1.4rem;
  font-weight: 800;
  color: #0b1e36;
  margin: 0;
  line-height: 1.25;
  overflow-wrap: break-word;
}

.page-subtitle {
  font-size: 0.925rem;
  color: #475569;
  margin: 0.25rem 0 0;
  line-height: 1.4;
}

/* Four Simple Filter Buttons */
.filter-row {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.45rem;
  align-items: stretch;
}

.filter-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.2rem;
  height: 100%;
  min-height: 68px;
  padding: 0.6rem 0.35rem;
  background: #ffffff;
  border: 1px solid #cbd5e1;
  border-radius: 12px;
  text-align: center;
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
  -webkit-tap-highlight-color: transparent;
}

.filter-btn-title {
  font-size: 0.84rem;
  font-weight: 700;
  color: #0f172a;
  line-height: 1.2;
  overflow-wrap: break-word;
  max-width: 100%;
}

.filter-btn-desc {
  font-size: 0.68rem;
  font-weight: 400;
  color: #64748b;
  line-height: 1.28;
  overflow-wrap: break-word;
  max-width: 100%;
}

.filter-btn:hover {
  background: #f8fafc;
  border-color: #94a3b8;
}

.filter-btn.active {
  background: #165dfc;
  border-color: #165dfc;
}

.filter-btn.active .filter-btn-title {
  color: #ffffff;
}

.filter-btn.active .filter-btn-desc {
  color: #dbeafe;
}

@media (max-width: 420px) {
  .page-title {
    font-size: 1.28rem;
  }
  .filter-row {
    gap: 0.35rem;
  }
  .filter-btn {
    min-height: 62px;
    padding: 0.5rem 0.25rem;
    border-radius: 10px;
  }
  .filter-btn-title {
    font-size: 0.76rem;
  }
  .filter-btn-desc {
    font-size: 0.63rem;
    line-height: 1.22;
  }
}

@media (max-width: 339px) {
  .filter-row {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.45rem;
  }
  .filter-btn {
    min-height: 60px;
    padding: 0.55rem 0.45rem;
  }
  .filter-btn-title {
    font-size: 0.84rem;
  }
  .filter-btn-desc {
    font-size: 0.68rem;
  }
}

/* State Cards */
.state-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  padding: 2rem 1.25rem;
  text-align: center;
}

.state-icon {
  width: 52px;
  height: 52px;
  margin: 0 auto 0.75rem;
  border-radius: 12px;
  background: #eff6ff;
  color: #165dfc;
  display: flex;
  align-items: center;
  justify-content: center;
}

.state-title {
  font-size: 1.05rem;
  font-weight: 800;
  color: #0b1e36;
  margin: 0 0 0.35rem;
}

.state-desc {
  font-size: 0.9rem;
  color: #64748b;
  margin: 0;
  line-height: 1.45;
}

.state-action-btn {
  margin-top: 1rem;
  min-height: 44px;
  padding: 0.6rem 1.25rem;
  background: var(--btn-primary-bg, #165dfc);
  color: #ffffff;
  font-size: 0.95rem;
  font-weight: 700;
  border-radius: 12px;
}

/* Module Cards List */
.modules-list {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.module-card {
  display: flex;
  align-items: center;
  gap: 0.9rem;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  padding: 0.95rem 1rem;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.04);
  text-decoration: none;
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease, transform 0.12s ease;
  -webkit-tap-highlight-color: transparent;
}

.module-card:hover {
  background: #f8fafc;
  border-color: #cbd5e1;
  box-shadow: 0 4px 12px rgba(15, 23, 42, 0.06);
}

.module-card:active {
  background: #eff6ff;
  border-color: #93c5fd;
  transform: scale(0.99);
}

.module-thumb-wrap {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  align-self: center;
}

.module-thumb-wrap :deep(.module-thumb-box) {
  width: 68px;
  min-width: 68px;
  max-width: 68px;
  height: 92px;
  aspect-ratio: 3 / 4;
  border-radius: 10px;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.08);
}

.module-info-col {
  flex: 1;
  min-width: 0;
  min-height: 92px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 0.25rem;
}

.module-title {
  font-size: 0.96rem;
  font-weight: 800;
  color: #0b1e36;
  line-height: 1.25;
  margin: 0;
  word-break: break-word;
}

.module-desc {
  font-size: 0.8rem;
  font-weight: 400;
  color: #475569;
  line-height: 1.38;
  margin: 0;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  overflow: hidden;
  overflow-wrap: anywhere;
  text-overflow: ellipsis;
}

.module-strand {
  font-size: 0.75rem;
  font-weight: 600;
  color: #64748b;
  line-height: 1.25;
  margin: 0.1rem 0 0;
}

.module-badges-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.4rem;
  margin-top: 0.15rem;
}

.strand-code-badge {
  display: inline-flex;
  align-items: center;
  padding: 2px 7px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 700;
  line-height: 1.25;
  background: #f1f5f9;
  color: #334155;
  border: 1px solid #e2e8f0;
}

.status-badge {
  display: inline-flex;
  align-items: center;
  padding: 2px 7px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 700;
  line-height: 1.25;
}

.status-not-started {
  background: #f1f5f9;
  color: #475569;
  border: 1px solid #e2e8f0;
}

.status-in-progress {
  background: #eff6ff;
  color: #165dfc;
  border: 1px solid #bfdbfe;
}

.status-completed {
  background: #f0fdf4;
  color: #16a34a;
  border: 1px solid #bbf7d0;
}

.module-chevron {
  display: flex;
  align-items: center;
  justify-content: center;
  align-self: center;
  color: #94a3b8;
  flex-shrink: 0;
  transition: transform 0.15s ease, color 0.15s ease;
}

.module-card:hover .module-chevron {
  color: #165dfc;
  transform: translateX(2px);
}

@media (max-width: 359px) {
  .module-card {
    gap: 0.7rem;
    padding: 0.85rem;
  }
  .module-info-col {
    min-height: 80px;
  }
  .module-thumb-wrap :deep(.module-thumb-box) {
    width: 60px;
    min-width: 60px;
    max-width: 60px;
    height: 80px;
    aspect-ratio: 3 / 4;
  }
}
</style>
