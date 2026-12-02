<template>
  <div class="sy-indicator" aria-live="polite">
    <div v-if="loading" class="sy-indicator-row sy-muted">
      <svg class="sy-cal-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
        <line x1="16" y1="2" x2="16" y2="6" />
        <line x1="8" y1="2" x2="8" y2="6" />
        <line x1="3" y1="10" x2="21" y2="10" />
      </svg>
      <span>Loading S.Y...</span>
    </div>

    <div v-else-if="loadError" class="sy-indicator-row sy-error">
      <span>Unable to load school year</span>
    </div>

    <div v-else-if="activeSchoolYear" class="sy-indicator-row">
      <svg class="sy-cal-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
        <line x1="16" y1="2" x2="16" y2="6" />
        <line x1="8" y1="2" x2="8" y2="6" />
        <line x1="3" y1="10" x2="21" y2="10" />
      </svg>
      <span class="sy-text">S.Y. {{ activeSchoolYear.name }}</span>
      <span class="sy-active-badge">Active</span>
    </div>

    <div v-else class="sy-indicator-row sy-muted">
      <svg class="sy-cal-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
        <line x1="16" y1="2" x2="16" y2="6" />
        <line x1="8" y1="2" x2="8" y2="6" />
        <line x1="3" y1="10" x2="21" y2="10" />
      </svg>
      <span>No active school year</span>
    </div>

    <div class="sy-date-text">{{ formattedManilaDate }}</div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue';
import { getActiveSchoolYear } from '../api/schoolYears.js';

const props = defineProps({
  refreshSignal: {
    type: Boolean,
    default: false,
  },
});

const loading = ref(true);
const loadError = ref(false);
const activeSchoolYear = ref(null);
const now = ref(new Date());
let dateTimer = null;

const formattedManilaDate = computed(() => {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Manila',
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(now.value);
});

async function fetchActiveSchoolYear() {
  loading.value = true;
  loadError.value = false;
  try {
    const res = await getActiveSchoolYear();
    activeSchoolYear.value = res.data || null;
  } catch (err) {
    loadError.value = true;
    activeSchoolYear.value = null;
  } finally {
    loading.value = false;
  }
}

function handleVisibilityOrFocus() {
  now.value = new Date();
  if (document.visibilityState !== 'hidden') {
    fetchActiveSchoolYear();
  }
}

watch(
  () => props.refreshSignal,
  (val) => {
    if (val) {
      now.value = new Date();
      fetchActiveSchoolYear();
    }
  }
);

onMounted(() => {
  fetchActiveSchoolYear();
  dateTimer = setInterval(() => {
    now.value = new Date();
  }, 60 * 1000);
  window.addEventListener('focus', handleVisibilityOrFocus);
  window.addEventListener('als-school-year-changed', fetchActiveSchoolYear);
  document.addEventListener('visibilitychange', handleVisibilityOrFocus);
});

onBeforeUnmount(() => {
  if (dateTimer) clearInterval(dateTimer);
  window.removeEventListener('focus', handleVisibilityOrFocus);
  document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
});
</script>

<style scoped>
.sy-indicator {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 0.15rem;
  text-align: right;
}

.sy-indicator-row {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  font-size: 0.875rem;
  font-weight: 700;
  color: #092440;
}

.sy-cal-icon {
  color: #103C78;
  flex-shrink: 0;
}

.sy-active-badge {
  display: inline-flex;
  align-items: center;
  padding: 0.12rem 0.5rem;
  border-radius: 999px;
  font-size: 0.7rem;
  font-weight: 700;
  background: #dcfce7;
  color: #166534;
}

.sy-date-text {
  font-size: 0.8rem;
  font-weight: 500;
  color: #64748b;
}

.sy-muted {
  color: #64748b;
  font-weight: 600;
}

.sy-error {
  color: #b91c1c;
  font-weight: 600;
}

@media (max-width: 640px) {
  .sy-indicator {
    align-items: flex-start;
    text-align: left;
  }
}
</style>
