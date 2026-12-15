<template>
  <div class="schedule-page">
    <!-- Page Header -->
    <div class="page-header-block">
      <h1 class="page-title">My Schedule</h1>
      <p class="page-subtitle">Tan-awa imong mga schedule.</p>
    </div>

    <!-- View Mode Switcher (List View / Calendar View) -->
    <div class="view-switcher" role="group" aria-label="View mode">
      <button
        type="button"
        class="view-switch-btn"
        :class="{ active: viewMode === 'list' }"
        :aria-pressed="viewMode === 'list'"
        @click="viewMode = 'list'"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <line x1="8" y1="6" x2="21" y2="6" />
          <line x1="8" y1="12" x2="21" y2="12" />
          <line x1="8" y1="18" x2="21" y2="18" />
          <line x1="3" y1="6" x2="3.01" y2="6" />
          <line x1="3" y1="12" x2="3.01" y2="12" />
          <line x1="3" y1="18" x2="3.01" y2="18" />
        </svg>
        <span>List View</span>
      </button>
      <button
        type="button"
        class="view-switch-btn"
        :class="{ active: viewMode === 'calendar' }"
        :aria-pressed="viewMode === 'calendar'"
        @click="viewMode = 'calendar'"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
          <line x1="16" y1="2" x2="16" y2="6" />
          <line x1="8" y1="2" x2="8" y2="6" />
          <line x1="3" y1="10" x2="21" y2="10" />
        </svg>
        <span>Calendar View</span>
      </button>
    </div>

    <!-- Three Clickable Filter Cards -->
    <div class="filter-row" role="tablist" aria-label="Schedule category filter">
      <button
        type="button"
        role="tab"
        :aria-selected="activeFilter === 'all'"
        class="filter-btn"
        :class="{ active: activeFilter === 'all' }"
        @click="activeFilter = 'all'"
      >
        <span class="filter-btn-title">All</span>
        <span class="filter-btn-desc">Tanan nimong schedule.</span>
      </button>
      <button
        type="button"
        role="tab"
        :aria-selected="activeFilter === 'sessions'"
        class="filter-btn"
        :class="{ active: activeFilter === 'sessions' }"
        @click="activeFilter = 'sessions'"
      >
        <span class="filter-btn-title">Sessions</span>
        <span class="filter-btn-desc">Imong mga learning session.</span>
      </button>
      <button
        type="button"
        role="tab"
        :aria-selected="activeFilter === 'modules'"
        class="filter-btn"
        :class="{ active: activeFilter === 'modules' }"
        @click="activeFilter = 'modules'"
      >
        <span class="filter-btn-title">Learning Modules</span>
        <span class="filter-btn-desc">Schedule sa imong learning modules.</span>
      </button>
    </div>

    <!-- Loading State -->
    <div v-if="loading" class="state-card">
      <div class="spinner" aria-hidden="true"></div>
      <p class="state-title">Nag-load sa imong mga schedule...</p>
    </div>

    <!-- Error State -->
    <div v-else-if="errorMessage" class="state-card state-error" role="alert">
      <div class="state-icon error-icon" aria-hidden="true">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="8" x2="12" y2="12" />
          <line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
      </div>
      <p class="state-title">{{ errorMessage }}</p>
      <button type="button" class="btn-retry" @click="loadAllScheduleData">Sulayi Pag-usab</button>
    </div>

    <!-- LIST VIEW -->
    <template v-else-if="viewMode === 'list'">
      <div v-if="listItems.length === 0" class="state-card">
        <div class="state-icon" aria-hidden="true">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
            <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
            <line x1="16" y1="2" x2="16" y2="6" />
            <line x1="8" y1="2" x2="8" y2="6" />
            <line x1="3" y1="10" x2="21" y2="10" />
          </svg>
        </div>
        <h2 class="state-title">{{ emptyStateContent.title }}</h2>
        <p class="state-desc">{{ emptyStateContent.desc }}</p>
      </div>

      <div v-else class="schedule-cards-list">
        <template v-for="item in listItems" :key="item.key">
          <!-- Learning Session Card -->
          <article
            v-if="item.kind === 'session'"
            class="schedule-card session-card"
            :class="{ 'is-ongoing': item.session.status === 'Ongoing' }"
          >
            <div class="card-top-row">
              <div class="card-category-tag tag-session">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                </svg>
                <span>Learning Session</span>
              </div>
              <span class="status-pill" :class="getSessionStatusClass(item.session.status)">
                <span v-if="item.session.status === 'Ongoing'" class="ongoing-dot" aria-hidden="true"></span>
                {{ item.session.status }}
              </span>
            </div>

            <h2 class="card-item-title">{{ item.session.title }}</h2>

            <div class="card-meta-list">
              <div class="card-meta-row">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                  <line x1="16" y1="2" x2="16" y2="6" />
                  <line x1="8" y1="2" x2="8" y2="6" />
                  <line x1="3" y1="10" x2="21" y2="10" />
                </svg>
                <span>{{ formatSessionDateRange(item.session) }}</span>
              </div>
              <div class="card-meta-row">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
                <span>{{ formatSessionTime(item.session.startTime, item.session.endTime) }}</span>
              </div>
              <div v-if="item.session.venue" class="card-meta-row">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                  <circle cx="12" cy="10" r="3" />
                </svg>
                <span>{{ item.session.venue }}</span>
              </div>
            </div>

            <div class="card-footer-row">
              <button type="button" class="btn-card-action btn-action-session" @click="openSessionDetails(item.session)">
                <span>View Details</span>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <polyline points="9 18 15 12 9 6" />
                </svg>
              </button>
            </div>
          </article>

          <!-- Learning Module Card -->
          <article v-else class="schedule-card module-card">
            <div class="card-top-row">
              <div class="card-category-tag tag-module">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                  <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
                </svg>
                <span>Learning Module</span>
              </div>
              <span class="status-pill" :class="getModuleStatusClass(item.mod)">
                {{ item.mod.completionStatus }}
              </span>
            </div>

            <h2 class="card-item-title">{{ item.mod.title }}</h2>
            <p class="card-strand-sub">{{ item.mod.strand }}</p>

            <div v-if="item.mod.hasSchedule" class="module-schedule-grid">
              <div class="mod-sched-cell">
                <span class="mod-sched-label">Start Date</span>
                <span class="mod-sched-val">{{ item.mod.startDate ? formatDateShort(item.mod.startDate) : 'Walay start date' }}</span>
              </div>
              <div class="mod-sched-cell">
                <span class="mod-sched-label">Deadline</span>
                <span class="mod-sched-val">{{ item.mod.deadline ? formatDateShort(item.mod.deadline) : 'Walay deadline' }}</span>
              </div>
              <div class="mod-sched-cell">
                <span class="mod-sched-label">Duration</span>
                <span class="mod-sched-val">{{ item.mod.durationLabel }}</span>
              </div>
              <div class="mod-sched-cell">
                <span class="mod-sched-label">Time Remaining</span>
                <span class="mod-sched-val" :class="`tone-${item.mod.remainingTone}`">
                  {{ item.mod.remainingLabel }}
                </span>
              </div>
            </div>
            <p v-else class="module-no-sched-note">
              Walay naka-set nga schedule para ani nga module.
            </p>

            <!-- Progress Bar -->
            <div class="module-progress-block">
              <div class="module-progress-top">
                <span class="module-progress-label">Progress</span>
                <span class="module-progress-pct">{{ item.mod.progress }}%</span>
              </div>
              <div class="progress-track">
                <div class="progress-fill" :style="{ width: `${item.mod.progress}%` }"></div>
              </div>
            </div>

            <div class="card-footer-row">
              <router-link :to="`/modules/${item.mod.id}`" class="btn-card-action btn-action-module">
                <span>Open Module</span>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <polyline points="9 18 15 12 9 6" />
                </svg>
              </router-link>
            </div>
          </article>
        </template>
      </div>
    </template>

    <!-- CALENDAR VIEW -->
    <template v-else>
      <section class="calendar-card" aria-label="Monthly schedule calendar">
        <!-- Calendar Header Controls -->
        <div class="calendar-header">
          <div class="calendar-nav-group">
            <button type="button" class="cal-nav-btn" aria-label="Previous Month" @click="prevMonth">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="15 18 9 12 15 6" />
              </svg>
            </button>
            <h2 class="calendar-month-title">{{ currentMonthLabel }}</h2>
            <button type="button" class="cal-nav-btn" aria-label="Next Month" @click="nextMonth">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </button>
          </div>
          <button type="button" class="cal-today-btn" @click="jumpToToday">Today</button>
        </div>

        <!-- Legend (Color + Shape/Text, never color alone) -->
        <div class="calendar-legend" aria-label="Calendar legend">
          <span v-if="activeFilter !== 'modules'" class="legend-item">
            <span class="legend-marker marker-session" aria-hidden="true">S</span>
            <span>Learning Session</span>
          </span>
          <span v-if="activeFilter !== 'sessions'" class="legend-item">
            <span class="legend-marker marker-module-edge" aria-hidden="true">M</span>
            <span>Module Start / Deadline</span>
          </span>
          <span v-if="activeFilter !== 'sessions'" class="legend-item">
            <span class="legend-marker marker-module-span" aria-hidden="true"></span>
            <span>Module Duration</span>
          </span>
        </div>

        <!-- Weekday Header -->
        <div class="calendar-weekdays">
          <span v-for="wd in WEEKDAYS" :key="wd" class="cal-weekday">{{ wd }}</span>
        </div>

        <!-- Calendar Matrix -->
        <div class="calendar-grid">
          <button
            v-for="cell in calendarCells"
            :key="cell.dateKey"
            type="button"
            class="cal-cell"
            :class="{
              'is-outside': !cell.isCurrentMonth,
              'is-today': cell.isToday,
              'is-selected': cell.dateKey === selectedDateKey,
              'has-module-span': cell.hasModuleSpan,
            }"
            :aria-label="cell.ariaLabel"
            :aria-pressed="cell.dateKey === selectedDateKey"
            @click="selectedDateKey = cell.dateKey"
          >
            <span class="cal-day-num">{{ cell.dayNumber }}</span>
            <div class="cal-dots-row" aria-hidden="true">
              <span v-if="cell.sessionCount > 0" class="cal-dot dot-session"></span>
              <span v-if="cell.moduleEdgeCount > 0" class="cal-dot dot-module"></span>
            </div>
          </button>
        </div>
      </section>

      <!-- Selected Date Details Below Calendar -->
      <section class="selected-date-panel" aria-label="Selected date schedules">
        <div class="selected-date-header">
          <h2 class="selected-date-title">{{ formatDateShort(selectedDateKey) }}</h2>
          <span class="selected-date-count">
            {{ selectedDateSchedules.length }} {{ selectedDateSchedules.length === 1 ? 'schedule' : 'schedules' }}
          </span>
        </div>

        <div v-if="selectedDateSchedules.length === 0" class="state-card state-compact">
          <h3 class="state-title">No schedules for this date.</h3>
          <p class="state-desc">Walay schedule ani nga adlaw.</p>
        </div>

        <div v-else class="schedule-cards-list">
          <template v-for="item in selectedDateSchedules" :key="item.key">
            <article v-if="item.kind === 'session'" class="schedule-card session-card">
              <div class="card-top-row">
                <div class="card-category-tag tag-session">
                  <span>Learning Session</span>
                </div>
                <span class="status-pill" :class="getSessionStatusClass(item.session.status)">
                  {{ item.session.status }}
                </span>
              </div>
              <h3 class="card-item-title">{{ item.session.title }}</h3>
              <div class="card-meta-list">
                <div class="card-meta-row">
                  <span>{{ formatSessionTime(item.session.startTime, item.session.endTime) }}</span>
                </div>
                <div v-if="item.session.venue" class="card-meta-row">
                  <span>Venue: {{ item.session.venue }}</span>
                </div>
              </div>
              <div class="card-footer-row">
                <button type="button" class="btn-card-action btn-action-session" @click="openSessionDetails(item.session)">
                  <span>View Details</span>
                </button>
              </div>
            </article>

            <article v-else class="schedule-card module-card">
              <div class="card-top-row">
                <div class="card-category-tag tag-module">
                  <span>{{ item.dateRoleLabel }}</span>
                </div>
                <span class="status-pill" :class="getModuleStatusClass(item.mod)">
                  {{ item.mod.completionStatus }}
                </span>
              </div>
              <h3 class="card-item-title">{{ item.mod.title }}</h3>
              <p class="card-strand-sub">{{ item.mod.strand }}</p>
              <div class="module-schedule-grid">
                <div class="mod-sched-cell">
                  <span class="mod-sched-label">Start Date</span>
                  <span class="mod-sched-val">{{ item.mod.startDate ? formatDateShort(item.mod.startDate) : '—' }}</span>
                </div>
                <div class="mod-sched-cell">
                  <span class="mod-sched-label">Deadline</span>
                  <span class="mod-sched-val">{{ item.mod.deadline ? formatDateShort(item.mod.deadline) : '—' }}</span>
                </div>
                <div class="mod-sched-cell">
                  <span class="mod-sched-label">Duration</span>
                  <span class="mod-sched-val">{{ item.mod.durationLabel }}</span>
                </div>
                <div class="mod-sched-cell">
                  <span class="mod-sched-label">Progress</span>
                  <span class="mod-sched-val">{{ item.mod.progress }}%</span>
                </div>
              </div>
              <div class="card-footer-row">
                <router-link :to="`/modules/${item.mod.id}`" class="btn-card-action btn-action-module">
                  <span>Open Module</span>
                </router-link>
              </div>
            </article>
          </template>
        </div>
      </section>
    </template>

    <!-- Learning Session Details Modal -->
    <Teleport to="body">
      <div v-if="selectedSession" class="modal-overlay" @click.self="closeSessionDetails">
        <div class="session-modal-card" role="dialog" aria-modal="true" aria-labelledby="session-detail-title">
          <div class="session-modal-header">
            <div class="session-modal-head-text">
              <span class="status-pill" :class="getSessionStatusClass(selectedSession.status)">
                {{ selectedSession.status }}
              </span>
              <h2 id="session-detail-title" class="session-modal-title">{{ selectedSession.title }}</h2>
            </div>
            <button type="button" class="modal-close-btn" aria-label="Close details" @click="closeSessionDetails">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>

          <div class="session-modal-body">
            <div class="detail-item">
              <span class="detail-label">Schedule Type</span>
              <span class="detail-val">Learning Session</span>
            </div>
            <div class="detail-item">
              <span class="detail-label">Date</span>
              <span class="detail-val">{{ formatSessionDateRange(selectedSession) }}</span>
            </div>
            <div class="detail-item">
              <span class="detail-label">Time</span>
              <span class="detail-val">{{ formatSessionTime(selectedSession.startTime, selectedSession.endTime) }}</span>
            </div>
            <div v-if="selectedSession.venue" class="detail-item">
              <span class="detail-label">Venue</span>
              <span class="detail-val">{{ selectedSession.venue }}</span>
            </div>
            <div v-if="selectedSession.teacher && selectedSession.teacher !== '—'" class="detail-item">
              <span class="detail-label">Teacher</span>
              <span class="detail-val">{{ selectedSession.teacher }}</span>
            </div>
            <div class="detail-item">
              <span class="detail-label">Description</span>
              <p class="detail-desc">
                {{ selectedSession.description || 'Walay dugang detalye nga gihatag.' }}
              </p>
            </div>
          </div>

          <div class="session-modal-footer">
            <button type="button" class="btn-modal-close" @click="closeSessionDetails">Close</button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import api from '../api/axios';
import {
  getManilaTodayKey,
  toDateKey,
  formatDateShort,
  formatMonthYearLabel,
  formatSessionDateRange,
  formatSessionTime,
  buildModuleScheduleInfo,
} from '../utils/scheduleHelpers.js';

const props = defineProps({
  demoMode: { type: Boolean, default: false },
  demoState: { type: Object, default: null },
});

const route = useRoute();
const router = useRouter();

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const viewMode = ref('list'); // 'list' | 'calendar'
const activeFilter = ref('all'); // 'all' | 'sessions' | 'modules'
const loading = ref(true);
const errorMessage = ref('');

const sessions = ref([]);
const rawModules = ref([]);
const selectedSession = ref(null);

const todayKey = ref(getManilaTodayKey());
const selectedDateKey = ref(todayKey.value);
const calYear = ref(parseInt(todayKey.value.slice(0, 4), 10));
const calMonth = ref(parseInt(todayKey.value.slice(5, 7), 10) - 1);

const currentMonthLabel = computed(() => formatMonthYearLabel(calYear.value, calMonth.value));

function prevMonth() {
  if (calMonth.value === 0) {
    calMonth.value = 11;
    calYear.value -= 1;
  } else {
    calMonth.value -= 1;
  }
}

function nextMonth() {
  if (calMonth.value === 11) {
    calMonth.value = 0;
    calYear.value += 1;
  } else {
    calMonth.value += 1;
  }
}

function jumpToToday() {
  const tk = getManilaTodayKey();
  todayKey.value = tk;
  selectedDateKey.value = tk;
  calYear.value = parseInt(tk.slice(0, 4), 10);
  calMonth.value = parseInt(tk.slice(5, 7), 10) - 1;
}

const moduleSchedules = computed(() => {
  return rawModules.value
    .filter(
      (m) =>
        m &&
        m.code !== 'LS2-MOCK-001' &&
        (!m.status || String(m.status).toUpperCase() === 'PUBLISHED')
    )
    .map((m) => buildModuleScheduleInfo(m, todayKey.value));
});

const listItems = computed(() => {
  const result = [];

  if (activeFilter.value === 'all' || activeFilter.value === 'sessions') {
    for (const s of sessions.value) {
      const startKey = toDateKey(s.startDate || s.date);
      result.push({
        key: `session-${s.id}`,
        kind: 'session',
        sortDate: startKey || '9999-12-31',
        sortTime: String(s.startTime || '00:00'),
        isOngoing: s.status === 'Ongoing',
        session: s,
      });
    }
  }

  if (activeFilter.value === 'all' || activeFilter.value === 'modules') {
    for (const mod of moduleSchedules.value) {
      result.push({
        key: `module-${mod.id}`,
        kind: 'module',
        sortDate: mod.startDate || mod.deadline || '9999-12-31',
        sortTime: '23:59',
        isOngoing: false,
        mod,
      });
    }
  }

  return result.sort((a, b) => {
    if (a.isOngoing && !b.isOngoing) return -1;
    if (b.isOngoing && !a.isOngoing) return 1;
    if (a.sortDate !== b.sortDate) return a.sortDate.localeCompare(b.sortDate);
    return a.sortTime.localeCompare(b.sortTime);
  });
});

const emptyStateContent = computed(() => {
  if (activeFilter.value === 'sessions') {
    return {
      title: 'No learning sessions.',
      desc: 'Wala pay naka-schedule nga session.',
    };
  }
  if (activeFilter.value === 'modules') {
    return {
      title: 'No learning module schedules.',
      desc: 'Wala pay schedule sa imong learning modules.',
    };
  }
  return {
    title: 'No schedules found.',
    desc: 'Wala pay schedule nga makita.',
  };
});

function getSchedulesForDate(dateKey) {
  const items = [];

  if (activeFilter.value === 'all' || activeFilter.value === 'sessions') {
    for (const s of sessions.value) {
      const sStart = toDateKey(s.startDate || s.date);
      const sEnd = toDateKey(s.endDate || sStart);
      if (sStart && dateKey >= sStart && dateKey <= sEnd) {
        items.push({
          key: `cal-sess-${s.id}`,
          kind: 'session',
          session: s,
        });
      }
    }
  }

  if (activeFilter.value === 'all' || activeFilter.value === 'modules') {
    for (const mod of moduleSchedules.value) {
      if (!mod.hasSchedule) continue;
      const isStart = mod.startDate === dateKey;
      const isDeadline = mod.deadline === dateKey;
      const isWithinSpan =
        mod.startDate && mod.deadline && dateKey >= mod.startDate && dateKey <= mod.deadline;

      if (isStart || isDeadline || isWithinSpan) {
        let dateRoleLabel = 'Ongoing Module';
        if (isStart && isDeadline) dateRoleLabel = 'Module Start & Deadline';
        else if (isStart) dateRoleLabel = 'Module Start Date';
        else if (isDeadline) dateRoleLabel = 'Module Deadline';

        items.push({
          key: `cal-mod-${mod.id}`,
          kind: 'module',
          isEdge: isStart || isDeadline,
          dateRoleLabel,
          mod,
        });
      }
    }
  }

  return items;
}

const calendarCells = computed(() => {
  const year = calYear.value;
  const month = calMonth.value;
  const firstDayIdx = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const daysInPrev = new Date(year, month, 0).getDate();
  const pad2 = (n) => String(n).padStart(2, '0');

  const cells = [];

  const pushCell = (y, mZero, d, isCurrentMonth) => {
    const dk = `${y}-${pad2(mZero + 1)}-${pad2(d)}`;
    const dayItems = getSchedulesForDate(dk);
    const sessionCount = dayItems.filter((i) => i.kind === 'session').length;
    const moduleEdgeCount = dayItems.filter((i) => i.kind === 'module' && i.isEdge).length;
    const hasModuleSpan = dayItems.some((i) => i.kind === 'module');

    cells.push({
      dayNumber: d,
      dateKey: dk,
      isCurrentMonth,
      isToday: dk === todayKey.value,
      sessionCount,
      moduleEdgeCount,
      hasModuleSpan,
      ariaLabel: `${formatDateShort(dk)}${dayItems.length ? `, ${dayItems.length} schedule(s)` : ''}`,
    });
  };

  for (let i = firstDayIdx - 1; i >= 0; i--) {
    const pm = month === 0 ? 11 : month - 1;
    const py = month === 0 ? year - 1 : year;
    pushCell(py, pm, daysInPrev - i, false);
  }

  for (let d = 1; d <= daysInMonth; d++) {
    pushCell(year, month, d, true);
  }

  const totalCells = cells.length <= 35 ? 35 : 42;
  const remaining = totalCells - cells.length;
  for (let d = 1; d <= remaining; d++) {
    const nm = month === 11 ? 0 : month + 1;
    const ny = month === 11 ? year + 1 : year;
    pushCell(ny, nm, d, false);
  }

  return cells;
});

const selectedDateSchedules = computed(() => getSchedulesForDate(selectedDateKey.value));

function getSessionStatusClass(status) {
  if (status === 'Ongoing') return 'pill-ongoing';
  if (status === 'Completed') return 'pill-completed';
  if (status === 'Cancelled') return 'pill-cancelled';
  return 'pill-upcoming';
}

function getModuleStatusClass(mod) {
  if (mod.completed) return 'pill-completed';
  if (mod.completionStatus === 'In Progress') return 'pill-ongoing';
  return 'pill-upcoming';
}

function openSessionDetails(session) {
  selectedSession.value = session;
}

function closeSessionDetails() {
  selectedSession.value = null;
  if (route.query.id) {
    router.replace({ path: route.path, query: {} }).catch(() => {});
  }
}

function checkQuerySession() {
  const qId = route.query.id ? Number(route.query.id) : null;
  if (!qId || sessions.value.length === 0) return;
  const found = sessions.value.find((s) => Number(s.id) === qId);
  if (found) {
    selectedSession.value = found;
  }
}

async function loadAllScheduleData() {
  if (props.demoMode) {
    sessions.value = Array.isArray(props.demoState?.sessions) ? props.demoState.sessions : [];
    rawModules.value = Array.isArray(props.demoState?.modules) ? props.demoState.modules : [];
    viewMode.value = props.demoState?.viewMode || 'list';
    activeFilter.value = props.demoState?.activeFilter || 'all';
    errorMessage.value = '';
    loading.value = false;
    return;
  }
  loading.value = true;
  errorMessage.value = '';
  try {
    const [schedRes, modRes] = await Promise.all([
      api.get('/schedules'),
      api.get('/modules'),
    ]);
    const schedList = Array.isArray(schedRes.data?.data)
      ? schedRes.data.data
      : Array.isArray(schedRes.data)
        ? schedRes.data
        : [];
    // Defense-in-depth: learners only ever see Learning Sessions
    sessions.value = schedList.filter((s) => s.activityType === 'Learning Session');

    const modList = Array.isArray(modRes.data?.data)
      ? modRes.data.data
      : Array.isArray(modRes.data)
        ? modRes.data
        : [];
    rawModules.value = modList;

    checkQuerySession();
  } catch (err) {
    console.error('Failed to load learner schedules:', err);
    errorMessage.value = err.response?.data?.error || 'Dili ma-load ang imong mga schedule karon.';
  } finally {
    loading.value = false;
  }
}

watch(() => route.query.id, checkQuerySession);

watch(
  () => props.demoState,
  () => {
    if (props.demoMode) loadAllScheduleData();
  },
  { deep: true }
);

onMounted(() => {
  loadAllScheduleData();
  if (!props.demoMode) {
    window.addEventListener('als-progress-updated', loadAllScheduleData);
  }
});

onUnmounted(() => {
  window.removeEventListener('als-progress-updated', loadAllScheduleData);
});
</script>

<style scoped>
.schedule-page {
  display: flex;
  flex-direction: column;
  gap: 0.95rem;
  width: 100%;
}

.page-header-block {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}

.page-title {
  font-size: 1.35rem;
  font-weight: 800;
  color: #0b1e36;
  margin: 0;
  letter-spacing: -0.015em;
}

.page-subtitle {
  font-size: 0.92rem;
  color: #475569;
  margin: 0;
  line-height: 1.45;
}

/* View Switcher (visually separate from category filter cards) */
.view-switcher {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.45rem;
  padding: 0.3rem;
  background: #f1f5f9;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
}

.view-switch-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  min-height: 40px;
  padding: 0.45rem 0.75rem;
  border: none;
  border-radius: 9px;
  background: transparent;
  color: #475569;
  font-size: 0.88rem;
  font-weight: 700;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease, box-shadow 0.15s ease;
}

.view-switch-btn.active {
  background: #ffffff;
  color: #165dfc;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.08);
}

/* Three Clickable Filter Cards (matching MyModulesView filter design) */
.filter-row {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.5rem;
  align-items: stretch;
}

.filter-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.22rem;
  height: 100%;
  min-height: 74px;
  padding: 0.65rem 0.45rem;
  background: #ffffff;
  border: 1px solid #cbd5e1;
  border-radius: 12px;
  text-align: center;
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
  -webkit-tap-highlight-color: transparent;
}

.filter-btn:hover {
  background: #f8fafc;
  border-color: #94a3b8;
}

.filter-btn-title {
  font-size: 0.86rem;
  font-weight: 700;
  color: #0f172a;
  line-height: 1.2;
  overflow-wrap: break-word;
  max-width: 100%;
}

.filter-btn-desc {
  font-size: 0.7rem;
  font-weight: 400;
  color: #64748b;
  line-height: 1.3;
  overflow-wrap: break-word;
  max-width: 100%;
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

/* State Cards */
.state-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 0.55rem;
  padding: 2rem 1.25rem;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
}

.state-card.state-compact {
  padding: 1.35rem 1rem;
}

.state-icon {
  width: 50px;
  height: 50px;
  border-radius: 14px;
  background: #eff6ff;
  color: #165dfc;
  display: flex;
  align-items: center;
  justify-content: center;
}

.state-icon.error-icon {
  background: #fef2f2;
  color: #dc2626;
}

.state-title {
  font-size: 0.98rem;
  font-weight: 700;
  color: #0b1e36;
  margin: 0;
}

.state-desc {
  font-size: 0.875rem;
  color: #64748b;
  margin: 0;
  line-height: 1.45;
}

.btn-retry {
  margin-top: 0.35rem;
  padding: 0.55rem 1.15rem;
  border-radius: 10px;
  border: none;
  background: #165dfc;
  color: #ffffff;
  font-size: 0.875rem;
  font-weight: 600;
  cursor: pointer;
}

.spinner {
  width: 28px;
  height: 28px;
  border: 3px solid #dbeafe;
  border-top-color: #165dfc;
  border-radius: 50%;
  animation: spin 0.75s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

/* Schedule Cards */
.schedule-cards-list {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.schedule-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  padding: 1rem 1.05rem;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.04);
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.schedule-card.is-ongoing {
  border-color: #93c5fd;
  background: #f8fbff;
}

.card-top-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.card-category-tag {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.2rem 0.55rem;
  border-radius: 9999px;
  font-size: 0.73rem;
  font-weight: 700;
}

.tag-session {
  background: #eff6ff;
  color: #1d4ed8;
  border: 1px solid #bfdbfe;
}

.tag-module {
  background: #fff7ed;
  color: #c2410c;
  border: 1px solid #fed7aa;
}

.status-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.2rem 0.55rem;
  border-radius: 9999px;
  font-size: 0.73rem;
  font-weight: 700;
  white-space: nowrap;
}

.pill-upcoming {
  background: #eff6ff;
  color: #1d4ed8;
}

.pill-ongoing {
  background: #fef3c7;
  color: #b45309;
}

.pill-completed {
  background: #ecfdf5;
  color: #15803d;
}

.pill-cancelled {
  background: #fef2f2;
  color: #b91c1c;
}

.ongoing-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #d97706;
}

.card-item-title {
  font-size: 1.02rem;
  font-weight: 800;
  color: #0b1e36;
  margin: 0;
  line-height: 1.3;
  word-break: break-word;
}

.card-strand-sub {
  font-size: 0.82rem;
  font-weight: 600;
  color: #64748b;
  margin: -0.3rem 0 0;
}

.card-meta-list {
  display: flex;
  flex-direction: column;
  gap: 0.38rem;
}

.card-meta-row {
  display: flex;
  align-items: center;
  gap: 0.48rem;
  font-size: 0.87rem;
  color: #475569;
  font-weight: 500;
}

.card-meta-row svg {
  color: #165dfc;
  flex-shrink: 0;
}

/* Module Schedule Details Grid */
.module-schedule-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.55rem 0.75rem;
  padding: 0.65rem 0.75rem;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
}

.mod-sched-cell {
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
  min-width: 0;
}

.mod-sched-label {
  font-size: 0.7rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.03em;
  color: #64748b;
}

.mod-sched-val {
  font-size: 0.84rem;
  font-weight: 700;
  color: #0f172a;
}

.mod-sched-val.tone-completed {
  color: #15803d;
}

.mod-sched-val.tone-urgent,
.mod-sched-val.tone-overdue {
  color: #b91c1c;
}

.mod-sched-val.tone-soon {
  color: #c2410c;
}

.module-no-sched-note {
  margin: 0;
  padding: 0.55rem 0.75rem;
  background: #f8fafc;
  border: 1px dashed #cbd5e1;
  border-radius: 10px;
  font-size: 0.82rem;
  color: #64748b;
}

.module-progress-block {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}

.module-progress-top {
  display: flex;
  justify-content: space-between;
  font-size: 0.8rem;
  font-weight: 700;
  color: #334155;
}

.progress-track {
  height: 8px;
  background: #e2e8f0;
  border-radius: 999px;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  background: #165dfc;
  border-radius: 999px;
  transition: width 0.25s ease;
}

.card-footer-row {
  display: flex;
  justify-content: flex-end;
  padding-top: 0.3rem;
  border-top: 1px solid #f1f5f9;
}

.btn-card-action {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.48rem 0.9rem;
  border-radius: 10px;
  font-size: 0.84rem;
  font-weight: 700;
  text-decoration: none;
  cursor: pointer;
}

.btn-action-session {
  border: 1px solid #bfdbfe;
  background: #eff6ff;
  color: #165dfc;
}

.btn-action-module {
  border: none;
  background: #165dfc;
  color: #ffffff;
}

/* Calendar View */
.calendar-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  padding: 0.9rem;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.04);
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
}

.calendar-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.calendar-nav-group {
  display: flex;
  align-items: center;
  gap: 0.4rem;
}

.cal-nav-btn {
  width: 34px;
  height: 34px;
  border-radius: 9px;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  color: #334155;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.calendar-month-title {
  margin: 0;
  font-size: 0.98rem;
  font-weight: 800;
  color: #0b1e36;
  min-width: 132px;
  text-align: center;
}

.cal-today-btn {
  padding: 0.4rem 0.8rem;
  border-radius: 9px;
  border: 1px solid #bfdbfe;
  background: #eff6ff;
  color: #165dfc;
  font-size: 0.8rem;
  font-weight: 700;
  cursor: pointer;
}

.calendar-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 0.65rem 1rem;
  padding: 0.45rem 0.65rem;
  background: #f8fafc;
  border-radius: 10px;
  font-size: 0.74rem;
  font-weight: 600;
  color: #475569;
}

.legend-item {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
}

.legend-marker {
  width: 16px;
  height: 16px;
  border-radius: 4px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 0.65rem;
  font-weight: 800;
}

.marker-session {
  background: #2563eb;
  color: #ffffff;
}

.marker-module-edge {
  background: #d97706;
  color: #ffffff;
}

.marker-module-span {
  background: #fef3c7;
  border: 1px solid #fcd34d;
}

.calendar-weekdays {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 0.25rem;
  text-align: center;
}

.cal-weekday {
  font-size: 0.72rem;
  font-weight: 700;
  color: #64748b;
  padding: 0.2rem 0;
}

.calendar-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 0.28rem;
}

.cal-cell {
  min-height: 44px;
  padding: 0.3rem 0.15rem;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  background: #ffffff;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;
  cursor: pointer;
  transition: border-color 0.12s ease, background-color 0.12s ease;
}

.cal-cell.has-module-span {
  background: #fffbeb;
  border-color: #fde68a;
}

.cal-cell.is-outside {
  opacity: 0.45;
}

.cal-cell.is-today {
  border-color: #165dfc;
  box-shadow: inset 0 0 0 1px #165dfc;
}

.cal-cell.is-selected {
  background: #165dfc;
  border-color: #165dfc;
  color: #ffffff;
}

.cal-day-num {
  font-size: 0.82rem;
  font-weight: 700;
  line-height: 1.1;
}

.cal-dots-row {
  display: flex;
  align-items: center;
  gap: 3px;
  min-height: 7px;
}

.cal-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
}

.dot-session {
  background: #2563eb;
}

.dot-module {
  background: #d97706;
}

.cal-cell.is-selected .dot-session,
.cal-cell.is-selected .dot-module {
  background: #ffffff;
}

.selected-date-panel {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.selected-date-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.selected-date-title {
  margin: 0;
  font-size: 1rem;
  font-weight: 800;
  color: #0b1e36;
}

.selected-date-count {
  font-size: 0.8rem;
  font-weight: 700;
  color: #64748b;
}

/* Modal */
.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.52);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
  z-index: 1000;
}

.session-modal-card {
  width: 100%;
  max-width: 440px;
  background: #ffffff;
  border-radius: 18px;
  box-shadow: 0 20px 45px rgba(15, 23, 42, 0.2);
  overflow: hidden;
  display: flex;
  flex-direction: column;
  max-height: 88vh;
}

.session-modal-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 1.1rem 1.2rem 0.9rem;
  border-bottom: 1px solid #f1f5f9;
}

.session-modal-head-text {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.45rem;
}

.session-modal-title {
  font-size: 1.12rem;
  font-weight: 800;
  color: #0b1e36;
  margin: 0;
  line-height: 1.3;
}

.modal-close-btn {
  background: #f1f5f9;
  border: none;
  width: 34px;
  height: 34px;
  border-radius: 10px;
  color: #475569;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
}

.session-modal-body {
  padding: 1rem 1.2rem;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.detail-item {
  display: flex;
  flex-direction: column;
  gap: 0.18rem;
}

.detail-label {
  font-size: 0.74rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: #64748b;
}

.detail-val {
  font-size: 0.94rem;
  font-weight: 600;
  color: #0f172a;
}

.detail-desc {
  font-size: 0.92rem;
  color: #334155;
  line-height: 1.5;
  margin: 0;
  white-space: pre-wrap;
}

.session-modal-footer {
  padding: 0.85rem 1.2rem 1.1rem;
  border-top: 1px solid #f1f5f9;
}

.btn-modal-close {
  width: 100%;
  padding: 0.7rem 1rem;
  border-radius: 12px;
  border: none;
  background: #165dfc;
  color: #ffffff;
  font-size: 0.95rem;
  font-weight: 700;
  cursor: pointer;
}
</style>
