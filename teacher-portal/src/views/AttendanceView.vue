<template>
  <div class="page-container attendance-page">
    <!-- Standardized Page Header -->
    <PageHeader
      title="Take Attendance"
      description="Record attendance for your learners."
      :breadcrumbs="[
        { label: 'Dashboard', to: '/dashboard' },
        { label: 'Attendance', to: '/dashboard/attendance' },
        { label: 'Take Attendance' },
      ]"
    >
      <template #actions>
        <router-link to="/dashboard/attendance/history" class="btn-link-history">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="10"/>
            <polyline points="12 6 12 12 16 14"/>
          </svg>
          <span>View Attendance History</span>
        </router-link>
      </template>
    </PageHeader>

    <!-- Error Alert (page-level validation/load only when needed) -->
    <div v-if="errorMessage" class="attendance-alert-error">
      <div class="alert-icon-error">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="10"/>
          <line x1="12" y1="8" x2="12" y2="12"/>
          <line x1="12" y1="16" x2="12.01" y2="16"/>
        </svg>
      </div>
      <div class="alert-body">
        <strong>Incomplete Information:</strong>
        <span>{{ errorMessage }}</span>
      </div>
      <button type="button" class="alert-dismiss-btn" @click="errorMessage = ''">&times;</button>
    </div>

    <!-- No Active Assignment Banner -->
    <div v-if="!hasActiveAssignment" class="attendance-alert-error" style="background: #fffbeb; border-color: #fde68a; color: #92400e;" role="status">
      <div class="alert-icon-error" style="color: #d97706;">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="10"/>
          <line x1="12" y1="8" x2="12" y2="12"/>
          <line x1="12" y1="16" x2="12.01" y2="16"/>
        </svg>
      </div>
      <div class="alert-body">
        <strong>No Active Assignment:</strong>
        <span>Your account is active, but you have not been assigned to a Learning Center or ALS Level for the current school year. Please contact your ALS District Coordinator.</span>
      </div>
    </div>

    <!-- Session Information Card (Learning Center, ALS Level, Date) -->
    <div v-if="hasActiveAssignment" class="session-info-card">
      <div class="card-header-section">
        <div class="card-title-wrap">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <rect x="3" y="4" width="18" height="18" rx="2"/>
            <line x1="16" y1="2" x2="16" y2="6"/>
            <line x1="8" y1="2" x2="8" y2="6"/>
            <line x1="3" y1="10" x2="21" y2="10"/>
          </svg>
          <h2 class="card-section-title">Session Information</h2>
        </div>
        <span class="required-note"><span class="required-star">*</span> Required fields</span>
      </div>

      <div class="session-form-grid">
        <!-- Attendance Type * -->
        <div class="form-group">
          <label class="form-label" for="session-attendance-type">
            Attendance Type <span class="required-star">*</span>
          </label>
          <select
            id="session-attendance-type"
            v-model="attendanceType"
            class="form-select-control"
            @change="onAttendanceTypeChange"
          >
            <option value="MANUAL">Manual Attendance</option>
            <option value="SCHEDULED">Scheduled Learning Session</option>
          </select>
        </div>

        <!-- School Year (Read-Only Active SY) -->
        <div class="form-group">
          <label class="form-label" for="session-school-year">School Year</label>
          <LockedFieldTooltip
            message="Automatically set to the active school year. Cannot be edited."
            :custom-tooltip="true"
          >
            <input
              id="session-school-year"
              type="text"
              class="form-control-readonly"
              :value="activeSchoolYear ? `${activeSchoolYear.name} (Current)` : 'No active school year'"
              readonly
            />
          </LockedFieldTooltip>
        </div>

        <!-- Learning Center (Active SY Assignment) -->
        <div class="form-group">
          <label class="form-label" for="session-center">Learning Center</label>
          <select
            v-if="activeCenterOptions.length > 1"
            id="session-center"
            v-model="selectedCenterId"
            class="form-control-readonly"
          >
            <option v-for="c in activeCenterOptions" :key="c.learningCenterId" :value="String(c.learningCenterId)">
              {{ c.name }}
            </option>
          </select>
          <LockedFieldTooltip
            v-else
            message="Based on your assigned learning center. Cannot be edited."
            :custom-tooltip="true"
          >
            <input
              id="session-center"
              type="text"
              class="form-control-readonly"
              :value="activeCenterOptions[0]?.name || 'Unassigned'"
              readonly
            />
          </LockedFieldTooltip>
        </div>

        <!-- ALS Level -->
        <div class="form-group">
          <label class="form-label" for="session-level">ALS Level</label>
          <LockedFieldTooltip
            message="Based on your assigned ALS level. Cannot be edited."
            :custom-tooltip="true"
          >
            <input
              id="session-level"
              type="text"
              class="form-control-readonly"
              :value="teacherAssignedLevel || 'All Assigned Levels'"
              readonly
            />
          </LockedFieldTooltip>
        </div>

        <!-- Learning Session Dropdown (Scheduled Mode Only) -->
        <div v-if="attendanceType === 'SCHEDULED'" class="form-group session-select-span">
          <label class="form-label" for="session-learning-select">
            Learning Session <span class="required-star">*</span>
          </label>
          <select
            v-if="eligibleSessions.length > 0"
            id="session-learning-select"
            v-model="selectedSessionId"
            class="form-select-control"
            :disabled="loadingSessions"
            @change="onLearningSessionSelected"
          >
            <option value="" disabled>Select a Learning Session...</option>
            <option v-for="s in eligibleSessions" :key="s.id" :value="String(s.id)">
              {{ s.title }} — {{ formatSessionDateLabel(s.startDate || s.date) }} ({{ formatSessionTimeSpan(s.startTime, s.endTime) }})
            </option>
          </select>
          <div v-else class="session-empty-notice" role="status">
            {{ loadingSessions ? 'Loading eligible Learning Sessions...' : 'No eligible Learning Sessions available yet. Sessions must have started and not be cancelled.' }}
          </div>
        </div>

        <!-- Date * -->
        <div class="form-group">
          <label class="form-label" for="session-date">
            Attendance Date <span class="required-star">*</span>
          </label>
          <input
            v-if="attendanceType === 'SCHEDULED'"
            id="session-date"
            type="text"
            class="form-control-readonly"
            :value="attendanceDate ? formatSessionDateLabel(attendanceDate) : 'Select a Learning Session'"
            readonly
          />
          <CustomDatePicker
            v-else
            id="session-date"
            v-model="attendanceDate"
            aria-label="Attendance Date"
            placeholder="MM/DD/YYYY"
            :min-date="activeSchoolYear?.startDate || ''"
            :max-date="activeSchoolYear?.endDate || ''"
            @change="onSessionFieldChange"
          />
        </div>

        <!-- Session Time (Scheduled Mode Only, Read-Only) -->
        <div v-if="attendanceType === 'SCHEDULED'" class="form-group">
          <label class="form-label" for="session-time-display">Session Time</label>
          <input
            id="session-time-display"
            type="text"
            class="form-control-readonly"
            :value="selectedSessionTimeDisplay || 'Select a Learning Session'"
            readonly
          />
        </div>
      </div>

      <!-- Save Success / Existing Attendance Notice -->
      <div v-if="saveSuccessMessage" class="attendance-save-success" role="status">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
          <polyline points="22 4 12 14.01 9 11.01"/>
        </svg>
        <span>{{ saveSuccessMessage }}</span>
      </div>
      <div v-else-if="attendanceType === 'SCHEDULED' && existingDateRecordsCount > 0" class="existing-date-warning" role="status">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="10"/>
          <line x1="12" y1="8" x2="12" y2="12"/>
          <line x1="12" y1="16" x2="12.01" y2="16"/>
        </svg>
        <span>
          Existing attendance loaded for <strong>{{ existingDateRecordsCount }}</strong> learner{{ existingDateRecordsCount === 1 ? '' : 's' }} in this Learning Session. Saving will update existing statuses without creating duplicates.
        </span>
      </div>
      <div v-else-if="attendanceType === 'MANUAL' && existingDateRecordsCount > 0 && !justSavedManualAttendance" class="existing-date-warning" role="status">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="10"/>
          <line x1="12" y1="8" x2="12" y2="12"/>
          <line x1="12" y1="16" x2="12.01" y2="16"/>
        </svg>
        <span>
          Manual attendance has already been recorded for <strong>{{ existingDateRecordsCount }}</strong> learner{{ existingDateRecordsCount === 1 ? '' : 's' }} on <strong>{{ attendanceDate }}</strong>. Previously saved records will be preserved and not duplicated.
        </span>
      </div>
    </div>

    <!-- Learner Attendance Recording Section -->
    <div class="attendance-table-container">
      <div class="table-card attendance-table-card">
        <!-- Table Toolbar: Learners Title, Sort By, Search -->
        <div class="table-toolbar">
          <div class="toolbar-title-wrap">
            <h3 class="toolbar-section-title">Learners</h3>
            <p class="toolbar-section-desc">Check the boxes to select the learners you want to mark for attendance.</p>
          </div>

          <div class="toolbar-controls-wrap">
            <!-- Sort By Dropdown -->
            <div class="sort-select-wrapper">
              <select v-model="sortOrder" class="sort-select" aria-label="Sort learners">
                <option value="asc">Learner Name (A-Z)</option>
                <option value="desc">Learner Name (Z-A)</option>
              </select>
              <span class="select-chevron">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25"><polyline points="6 9 12 15 18 9"/></svg>
              </span>
            </div>

            <!-- Search Field -->
            <div class="toolbar-search-wrapper">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
              </svg>
              <input
                v-model="searchInput"
                type="text"
                class="search-input"
                placeholder="Search learner name..."
                @keydown.enter.prevent
              />
              <button
                v-if="searchInput"
                type="button"
                class="clear-search-btn"
                @click="clearSearch"
                aria-label="Clear search"
              >
                &times;
              </button>
            </div>
          </div>
        </div>

        <!-- Quick Batch Actions Toolbar Sub-Row -->
        <div class="batch-action-bar" v-if="filteredLearners.length > 0">
          <span class="batch-lbl">Quick mark:</span>
          <button
            type="button"
            class="btn-batch-action btn-batch-present"
            :disabled="selectedCount === 0"
            :title="selectedCount === 0 ? 'Select at least one learner first.' : 'Mark selected learners as Present'"
            @click="markAll('Present')"
          >
            Mark All Present
          </button>
          <button
            type="button"
            class="btn-batch-action btn-batch-absent"
            :disabled="selectedCount === 0"
            :title="selectedCount === 0 ? 'Select at least one learner first.' : 'Mark all selected learners as Absent'"
            @click="markAll('Absent')"
          >
            Mark All Absent
          </button>
          <span class="batch-selected-count" :class="{ 'has-selected': selectedCount > 0 }">
            {{ selectedCount }} selected
          </span>
          <span class="batch-count">
            Showing <strong>{{ filteredLearners.length }}</strong> learner{{ filteredLearners.length === 1 ? '' : 's' }}
          </span>
        </div>

        <!-- Loading State -->
        <div v-if="loading" class="state-container">
          <div class="state-spinner"></div>
          <p class="state-text">Loading assigned learners...</p>
        </div>

        <!-- Empty State: No learners found -->
        <div v-else-if="filteredLearners.length === 0" class="empty-state-box">
          <div class="empty-state-graphic">
            <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
              <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87"/><path d="M16 3.13a4 4 0 010 7.75"/>
            </svg>
          </div>
          <h3 class="empty-state-title">No learners found.</h3>
          <p class="empty-state-desc">
            {{
              searchInput.trim()
                ? 'No assigned learners match your search.'
                : 'No assigned learners are currently available for attendance recording.'
            }}
          </p>
        </div>

        <!-- Table View: Assigned Learners -->
        <div v-else class="table-wrapper">
          <table class="data-table">
            <thead>
              <tr>
                <th class="col-th-no" style="width: 85px;">
                  <div class="attendance-number-cell">
                    <input
                      ref="selectAllCheckboxRef"
                      type="checkbox"
                      class="attendance-checkbox select-all-checkbox"
                      :checked="isAllSelected"
                      :indeterminate.prop="isIndeterminate"
                      @change="toggleSelectAll"
                      aria-label="Select all displayed learners"
                      title="Select all displayed learners"
                    />
                    <span class="th-no-label">No.</span>
                  </div>
                </th>
                <th>Learner Name</th>
                <th style="width: 220px;">ALS Level</th>
                <th style="width: 200px;">Learning Center</th>
                <th style="width: 250px; text-align: center;">Attendance Status</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="(learner, idx) in filteredLearners"
                :key="learner.id"
                :class="{
                  'row-absent': learner.status === 'Absent',
                  'row-selected': selectedLearnerIds.has(learner.id)
                }"
              >
                <td class="col-index col-td-no">
                  <div class="attendance-number-cell">
                    <input
                      :id="`select-learner-${learner.id}`"
                      type="checkbox"
                      class="attendance-checkbox"
                      :checked="selectedLearnerIds.has(learner.id)"
                      @change="toggleSelectLearner(learner.id)"
                      :aria-label="`Select ${learner.name}`"
                    />
                    <label :for="`select-learner-${learner.id}`" class="row-num-label">
                      {{ idx + 1 }}
                    </label>
                  </div>
                </td>
                <td class="col-name">
                  <span class="learner-name-text">{{ learner.name }}</span>
                  <span v-if="learner.lrn" class="learner-lrn-sub">LRN: {{ learner.lrn }}</span>
                </td>
                <td class="col-level table-cell-als-level">
                  {{ formatAlsLevel(learner.level || selectedProgramLevel) }}
                </td>
                <td class="col-center">
                  {{ learner.learningCenter || selectedCenter }}
                </td>
                <td class="col-status" style="text-align: center;">
                  <div class="attendance-radio-group">
                    <!-- Present Option -->
                    <label class="radio-option radio-present" :class="{ active: learner.status === 'Present' }">
                      <input
                        type="radio"
                        :name="`attendance_${learner.id}`"
                        value="Present"
                        v-model="learner.status"
                      />
                      <span class="radio-custom-circle"></span>
                      <span class="radio-text">Present</span>
                    </label>

                    <!-- Absent Option -->
                    <label class="radio-option radio-absent" :class="{ active: learner.status === 'Absent' }">
                      <input
                        type="radio"
                        :name="`attendance_${learner.id}`"
                        value="Absent"
                        v-model="learner.status"
                      />
                      <span class="radio-custom-circle"></span>
                      <span class="radio-text">Absent</span>
                    </label>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Save Attendance Action Footer Bar -->
        <div class="attendance-footer-bar">
          <div class="footer-summary-counts">
            <span class="summary-pill pill-present">
              Present: <strong>{{ countPresent }}</strong>
            </span>
            <span class="summary-pill pill-absent">
              Absent: <strong>{{ countAbsent }}</strong>
            </span>
            <span class="summary-pill pill-unmarked">
              Unmarked: <strong>{{ countUnmarked }}</strong>
            </span>
            <span class="summary-pill pill-total">
              Total: <strong>{{ filteredLearners.length }}</strong>
            </span>
          </div>

          <div class="footer-save-wrap">
            <span v-if="!isValidDate" class="save-date-helper">
              Please select a date before saving attendance.
            </span>
            <button
              type="button"
              class="btn btn-save-attendance"
              @click="handleSaveClick"
              :disabled="!canSaveAttendance"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/>
                <polyline points="17 21 17 13 7 13 7 21"/>
                <polyline points="7 3 7 8 15 8"/>
              </svg>
              <span>{{ savingAttendance ? 'Saving...' : 'Save Attendance' }}</span>
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Confirmation Modal for Partial Attendance (Unmarked Learners) -->
    <div
      v-if="showUnmarkedConfirmModal"
      class="attendance-modal-backdrop"
      @click.self="showUnmarkedConfirmModal = false"
    >
      <div class="attendance-modal-card" role="dialog" aria-modal="true" aria-labelledby="unmarked-modal-title">
        <div class="attendance-modal-header">
          <h3 id="unmarked-modal-title" class="attendance-modal-title">Save Attendance?</h3>
          <button
            type="button"
            class="attendance-modal-close"
            aria-label="Close modal"
            @click="showUnmarkedConfirmModal = false"
          >
            &times;
          </button>
        </div>
        <div class="attendance-modal-body">
          <p class="attendance-modal-message">
            Some learners have not been marked. Only learners marked as Present or Absent will be saved.
          </p>
        </div>
        <div class="attendance-modal-footer">
          <button
            type="button"
            class="btn-modal-cancel"
            @click="showUnmarkedConfirmModal = false"
          >
            Cancel
          </button>
          <button
            type="button"
            class="btn btn-save-attendance"
            @click="confirmSavePartialAttendance"
          >
            Save Attendance
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import PageHeader from '../components/PageHeader.vue';
import CustomDatePicker from '../components/CustomDatePicker.vue';
import LockedFieldTooltip from '../components/LockedFieldTooltip.vue';
import { useTeacherSession } from '../composables/useTeacherSession.js';
import { useToast } from '../composables/useToast.js';
import { getAssignedLearners } from '../api/learners.js';
import { getAttendanceRecords, recordAttendanceBatch } from '../api/attendance.js';
import { getEligibleLearningSessions } from '../api/schedules.js';
import { getTeacherLearningCentersBySchoolYear } from '../api/schoolYears.js';
import { formatDisplayDate, formatTime12h, toDateKey } from '../utils/manilaTime.js';

const route = useRoute();
const router = useRouter();
const { currentTeacher, teacherId, assignedCenters, assignedLevelOptions, hasActiveAssignment } = useTeacherSession();

function formatAlsLevel(val) {
  if (!val) return '—';
  const s = String(val).toUpperCase();
  if (s.includes('ELEM')) return 'A&E Elementary';
  if (s.includes('JUN') || s.includes('LOWER_SEC') || s.includes('SEC')) return 'A&E Junior High';
  return String(val).trim();
}

// School Year & Session Date
const activeSchoolYear = ref(null);
const activeCenterOptions = ref([]);
const selectedCenterId = ref('');
const attendanceType = ref('MANUAL'); // 'MANUAL' or 'SCHEDULED'
const eligibleSessions = ref([]);
const loadingSessions = ref(false);
const selectedSessionId = ref('');
const attendanceDate = ref('');
const existingRecordsLearnerIds = ref(new Set());
const existingDateRecordsCount = computed(() => existingRecordsLearnerIds.value.size);
const checkingExistingDate = ref(false);
const savingAttendance = ref(false);
const showUnmarkedConfirmModal = ref(false);

const selectedSession = computed(() => {
  if (attendanceType.value !== 'SCHEDULED' || !selectedSessionId.value) return null;
  return eligibleSessions.value.find((s) => String(s.id) === String(selectedSessionId.value)) || null;
});

const selectedSessionTimeDisplay = computed(() => {
  if (!selectedSession.value) return '';
  return formatSessionTimeSpan(selectedSession.value.startTime, selectedSession.value.endTime);
});

function formatSessionDateLabel(dateStr) {
  return formatDisplayDate(dateStr);
}

function formatSessionTimeSpan(startTime, endTime) {
  const s = formatTime12h(startTime);
  const e = formatTime12h(endTime);
  if (s && e) return `${s} – ${e}`;
  return s || e || '';
}

// UI state
const sortOrder = ref('asc');
const searchInput = ref('');
const loading = ref(false);
const saveSuccessMessage = ref('');
const justSavedManualAttendance = ref(false);
const errorMessage = ref('');
const { showToast } = useToast();
const learners = ref([]);

// Learner Checkbox Selection State
const selectedLearnerIds = ref(new Set());
const selectAllCheckboxRef = ref(null);
const selectedCount = computed(() => selectedLearnerIds.value.size);

// Teacher's assigned ALS level from profile/session (null if Both)
const teacherAssignedLevel = computed(() => {
  const raw = String(
    currentTeacher.value?.programLevel || currentTeacher.value?.specialization || ''
  ).trim();
  if (!raw || raw.toLowerCase() === 'both') {
    if (assignedLevelOptions.value && assignedLevelOptions.value.length === 1) {
      return assignedLevelOptions.value[0];
    }
    return '';
  }
  return formatAlsLevel(raw);
});

const isValidDate = computed(() =>
  Boolean(attendanceDate.value && /^\d{4}-\d{2}-\d{2}$/.test(String(attendanceDate.value).trim()))
);

const markedLearners = computed(() =>
  learners.value.filter((l) => l.status === 'Present' || l.status === 'Absent')
);

const unmarkedLearnersCount = computed(() =>
  learners.value.filter((l) => l.status !== 'Present' && l.status !== 'Absent').length
);

const isDateInActiveSchoolYear = computed(() => {
  if (!activeSchoolYear.value || !isValidDate.value) return false;
  const d = String(attendanceDate.value).trim();
  const s = activeSchoolYear.value.startDate;
  const e = activeSchoolYear.value.endDate;
  if (s && d < s) return false;
  if (e && d > e) return false;
  return true;
});

const canSaveAttendance = computed(() => {
  const hasSessionIfRequired =
    attendanceType.value !== 'SCHEDULED' || Boolean(selectedSession.value);
  return (
    Boolean(activeSchoolYear.value) &&
    hasSessionIfRequired &&
    isValidDate.value &&
    isDateInActiveSchoolYear.value &&
    markedLearners.value.length > 0 &&
    !savingAttendance.value
  );
});

function resolveLearnerCenterId(l) {
  if (l?.learningCenterId) return Number(l.learningCenterId);
  if (l?.learningCenterDetails?.id) return Number(l.learningCenterDetails.id);
  const cName = (l?.learningCenter || l?.learningCenterDetails?.name || '').trim().toLowerCase();
  if (cName) {
    const matched = (assignedCenters.value || []).find(
      (c) => (c.name || '').trim().toLowerCase() === cName
    );
    if (matched?.id) return Number(matched.id);
  }
  return currentTeacher.value?.learningCenterId ? Number(currentTeacher.value.learningCenterId) : null;
}

// Load real assigned learners from API based on authenticated teacher's assignments
async function loadLearners() {
  selectedLearnerIds.value = new Set();
  loading.value = true;
  try {
    const tid = teacherId.value || currentTeacher.value?.id;
    const params = {};
    if (tid) params.teacherId = tid;
    if (teacherAssignedLevel.value) params.level = teacherAssignedLevel.value;

    const { data } = await getAssignedLearners(params);
    if (Array.isArray(data) && data.length > 0) {
      const targetLvl = teacherAssignedLevel.value;
      const allowedCenterIds = new Set(
        (assignedCenters.value || []).map((c) => Number(c.id)).filter(Boolean)
      );
      const allowedCenterNames = new Set(
        (assignedCenters.value || []).map((c) => (c.name || '').trim().toLowerCase()).filter(Boolean)
      );

      learners.value = data
        .filter((l) => {
          if (targetLvl) {
            const lLvl = formatAlsLevel(l.level);
            if (lLvl !== targetLvl) return false;
          }
          if (allowedCenterIds.size > 0 || allowedCenterNames.size > 0) {
            const lCenterId = resolveLearnerCenterId(l);
            const lCenterName = (l.learningCenter || l.learningCenterDetails?.name || '').trim().toLowerCase();
            const idMatch = lCenterId && allowedCenterIds.has(lCenterId);
            const nameMatch = lCenterName && allowedCenterNames.has(lCenterName);
            if (!idMatch && !nameMatch) return false;
          }
          return true;
        })
        .map((l) => ({
          id: l.id,
          firstName: l.firstName || '',
          lastName: l.lastName || '',
          name: l.name || (l.lastName && l.firstName ? `${l.lastName}, ${l.firstName}${l.middleName ? ' ' + l.middleName : ''}` : (l.fullName || 'Learner')),
          lrn: l.lrn || '',
          level: formatAlsLevel(l.level) || targetLvl || 'A&E Elementary',
          learningCenter: l.learningCenter || l.learningCenterDetails?.name || assignedCenters.value?.[0]?.name || '—',
          learningCenterId: resolveLearnerCenterId(l),
          status: '',
        }));
    } else {
      learners.value = [];
    }
  } catch (err) {
    console.warn('Could not load assigned learners:', err);
    learners.value = [];
  } finally {
    loading.value = false;
  }
}

async function loadEligibleSessions() {
  loadingSessions.value = true;
  try {
    const { data } = await getEligibleLearningSessions();
    eligibleSessions.value = Array.isArray(data) ? data : [];
  } catch (err) {
    console.warn('Could not load eligible Learning Sessions:', err);
    eligibleSessions.value = [];
  } finally {
    loadingSessions.value = false;
  }
}

function resetLearnerStatuses() {
  learners.value.forEach((l) => {
    l.status = '';
  });
}

async function onAttendanceTypeChange() {
  errorMessage.value = '';
  saveSuccessMessage.value = '';
  justSavedManualAttendance.value = false;
  existingRecordsLearnerIds.value = new Set();
  resetLearnerStatuses();

  if (attendanceType.value === 'SCHEDULED') {
    selectedSessionId.value = '';
    attendanceDate.value = '';
    if (eligibleSessions.value.length === 0) {
      await loadEligibleSessions();
    }
  } else {
    selectedSessionId.value = '';
    attendanceDate.value = '';
  }
}

async function onLearningSessionSelected() {
  errorMessage.value = '';
  saveSuccessMessage.value = '';
  justSavedManualAttendance.value = false;
  resetLearnerStatuses();
  existingRecordsLearnerIds.value = new Set();

  const sess = selectedSession.value;
  if (!sess) {
    attendanceDate.value = '';
    return;
  }

  attendanceDate.value = toDateKey(sess.startDate || sess.date);
  if (sess.learningCenterId && activeCenterOptions.value.some((c) => Number(c.learningCenterId) === Number(sess.learningCenterId))) {
    selectedCenterId.value = String(sess.learningCenterId);
  }
  await loadExistingAttendanceForSession(sess.id);
}

async function loadExistingAttendanceForSession(scheduleId) {
  if (!scheduleId) {
    existingRecordsLearnerIds.value = new Set();
    return;
  }
  checkingExistingDate.value = true;
  try {
    const tid = teacherId.value || currentTeacher.value?.id;
    const { data } = await getAttendanceRecords({
      teacherId: tid || undefined,
      scheduleId: Number(scheduleId),
      portal: 'teacher',
    });

    const matched = Array.isArray(data)
      ? data.filter((r) => Number(r.scheduleId) === Number(scheduleId))
      : [];

    const existingStatusMap = new Map();
    const idSet = new Set();
    for (const r of matched) {
      const lid = Number(r.learnerId);
      if (!lid) continue;
      idSet.add(lid);
      const st = String(r.status || '').trim().toUpperCase();
      if (st === 'PRESENT' || st === 'LATE') {
        existingStatusMap.set(lid, 'Present');
      } else if (st === 'ABSENT' || st === 'EXCUSED') {
        existingStatusMap.set(lid, 'Absent');
      }
    }

    existingRecordsLearnerIds.value = idSet;
    learners.value.forEach((l) => {
      if (existingStatusMap.has(Number(l.id))) {
        l.status = existingStatusMap.get(Number(l.id));
      } else {
        l.status = '';
      }
    });
  } catch (err) {
    console.warn('Could not load existing attendance for session:', err);
    existingRecordsLearnerIds.value = new Set();
  } finally {
    checkingExistingDate.value = false;
  }
}

async function checkExistingAttendanceForDate(dateStr) {
  if (attendanceType.value === 'SCHEDULED') {
    return;
  }
  const cleanDate = String(dateStr || '').trim();
  if (!cleanDate || !/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) {
    existingRecordsLearnerIds.value = new Set();
    return;
  }

  checkingExistingDate.value = true;
  try {
    const tid = teacherId.value || currentTeacher.value?.id;
    const { data } = await getAttendanceRecords({
      teacherId: tid || undefined,
      fromDate: cleanDate,
      toDate: cleanDate,
      attendanceType: 'MANUAL',
      portal: 'teacher',
    });

    const matched = Array.isArray(data)
      ? data.filter((r) => (r.sessionDate || r.date) === cleanDate && !r.scheduleId)
      : [];
    existingRecordsLearnerIds.value = new Set(
      matched.map((r) => Number(r.learnerId)).filter(Boolean)
    );
  } catch (err) {
    console.warn('Could not check existing attendance for date:', err);
    existingRecordsLearnerIds.value = new Set();
  } finally {
    checkingExistingDate.value = false;
  }
}

function onSessionFieldChange() {
  errorMessage.value = '';
  saveSuccessMessage.value = '';
  justSavedManualAttendance.value = false;
  checkExistingAttendanceForDate(attendanceDate.value);
}

watch(attendanceDate, (newDate) => {
  errorMessage.value = '';
  saveSuccessMessage.value = '';
  justSavedManualAttendance.value = false;
  if (attendanceType.value === 'MANUAL') {
    checkExistingAttendanceForDate(newDate);
  }
});

watch(teacherId, (newTid, oldTid) => {
  if (newTid && newTid !== oldTid && learners.value.length === 0) {
    loadLearners();
  }
});

onMounted(async () => {
  try {
    const syRes = await getTeacherLearningCentersBySchoolYear();
    activeSchoolYear.value = syRes.data?.activeSchoolYear || null;
    activeCenterOptions.value = Array.isArray(syRes.data?.currentAssignments)
      ? syRes.data.currentAssignments
      : [];
    if (activeCenterOptions.value.length > 0) {
      selectedCenterId.value = String(activeCenterOptions.value[0].learningCenterId);
    }
  } catch (err) {
    console.error('Failed to load active school year for Take Attendance:', err);
  }

  const querySessionId = route.query.sessionId ? String(route.query.sessionId) : '';
  if (querySessionId) {
    attendanceType.value = 'SCHEDULED';
    await Promise.all([loadLearners(), loadEligibleSessions()]);
    const match = eligibleSessions.value.find((s) => String(s.id) === querySessionId);
    if (match) {
      selectedSessionId.value = querySessionId;
      await onLearningSessionSelected();
    } else {
      errorMessage.value = 'The selected Learning Session is not eligible for attendance recording (it may not have started yet or was cancelled).';
    }
    router.replace({ path: route.path, query: {} }).catch(() => {});
  } else {
    await Promise.all([loadLearners(), loadEligibleSessions()]);
  }
});

function clearSearch() {
  searchInput.value = '';
}

function getLearnerSortParts(learner) {
  const last = String(learner.lastName || '').trim();
  const first = String(learner.firstName || '').trim();
  if (last || first) {
    return { last: last.toLowerCase(), first: first.toLowerCase() };
  }
  const raw = String(learner.name || '').trim();
  if (raw.includes(',')) {
    const [lPart, fPart] = raw.split(',');
    return {
      last: (lPart || '').trim().toLowerCase(),
      first: (fPart || '').trim().toLowerCase(),
    };
  }
  const parts = raw.split(/\s+/).filter(Boolean);
  if (parts.length > 1) {
    return {
      last: parts[parts.length - 1].toLowerCase(),
      first: parts.slice(0, -1).join(' ').toLowerCase(),
    };
  }
  return { last: raw.toLowerCase(), first: '' };
}

const filteredLearners = computed(() => {
  let list = [...learners.value];

  // 1. Real-time case-insensitive search by learner name
  const query = searchInput.value.trim().toLowerCase();
  if (query) {
    list = list.filter((l) => (l.name || '').toLowerCase().includes(query));
  }

  // 2. Automatic sorting by last name, followed by first name
  list.sort((a, b) => {
    const partsA = getLearnerSortParts(a);
    const partsB = getLearnerSortParts(b);
    let cmp = partsA.last.localeCompare(partsB.last);
    if (cmp === 0) {
      cmp = partsA.first.localeCompare(partsB.first);
    }
    return sortOrder.value === 'desc' ? -cmp : cmp;
  });

  return list;
});

// Selection computations based on filtered learners
const displayedIds = computed(() => filteredLearners.value.map((l) => l.id));

const selectedDisplayedCount = computed(() => {
  if (displayedIds.value.length === 0) return 0;
  return displayedIds.value.filter((id) => selectedLearnerIds.value.has(id)).length;
});

const isAllSelected = computed(() => {
  return displayedIds.value.length > 0 && selectedDisplayedCount.value === displayedIds.value.length;
});

const isIndeterminate = computed(() => {
  return selectedDisplayedCount.value > 0 && selectedDisplayedCount.value < displayedIds.value.length;
});

watch([isIndeterminate], () => {
  if (selectAllCheckboxRef.value) {
    selectAllCheckboxRef.value.indeterminate = isIndeterminate.value;
  }
});

function toggleSelectLearner(id) {
  const next = new Set(selectedLearnerIds.value);
  if (next.has(id)) {
    next.delete(id);
  } else {
    next.add(id);
  }
  selectedLearnerIds.value = next;
}

function toggleSelectAll() {
  const next = new Set(selectedLearnerIds.value);
  if (isAllSelected.value) {
    // Deselect all currently displayed learners
    displayedIds.value.forEach((id) => next.delete(id));
  } else {
    // Select all currently displayed learners (preserving any selections outside current filter)
    displayedIds.value.forEach((id) => next.add(id));
  }
  selectedLearnerIds.value = next;
}

const countPresent = computed(() => {
  return filteredLearners.value.filter((l) => l.status === 'Present').length;
});

const countAbsent = computed(() => {
  return filteredLearners.value.filter((l) => l.status === 'Absent').length;
});

const countUnmarked = computed(() => {
  return filteredLearners.value.filter(
    (l) => l.status !== 'Present' && l.status !== 'Absent'
  ).length;
});

function markAll(status) {
  if (selectedLearnerIds.value.size === 0) return;
  learners.value.forEach((l) => {
    if (selectedLearnerIds.value.has(l.id)) {
      l.status = status;
    }
  });
}

function handleSaveClick() {
  if (attendanceType.value === 'SCHEDULED' && !selectedSession.value) {
    errorMessage.value = 'Please select an eligible Learning Session before saving attendance.';
    return;
  }

  if (!isValidDate.value) {
    errorMessage.value = 'Please select a date before saving attendance.';
    return;
  }

  if (markedLearners.value.length === 0) {
    errorMessage.value = 'Please mark at least one learner as Present or Absent before saving.';
    return;
  }

  if (unmarkedLearnersCount.value > 0) {
    showUnmarkedConfirmModal.value = true;
    return;
  }

  executeSaveAttendance();
}

function confirmSavePartialAttendance() {
  showUnmarkedConfirmModal.value = false;
  executeSaveAttendance();
}

async function executeSaveAttendance() {
  if (attendanceType.value === 'SCHEDULED' && !selectedSession.value) {
    errorMessage.value = 'Please select an eligible Learning Session before saving attendance.';
    return;
  }

  if (!isValidDate.value) {
    errorMessage.value = 'Please select a date before saving attendance.';
    return;
  }

  const eligibleMarked = markedLearners.value;
  if (eligibleMarked.length === 0) {
    errorMessage.value = 'Please mark at least one learner as Present or Absent before saving.';
    return;
  }

  const isScheduled = attendanceType.value === 'SCHEDULED';
  // In Scheduled mode, allow saving/updating all marked learners for this Learning Session;
  // in Manual mode, only save learners not already recorded on this date.
  const recordsToSave = isScheduled
    ? eligibleMarked
    : eligibleMarked.filter((l) => !existingRecordsLearnerIds.value.has(Number(l.id)));

  if (recordsToSave.length === 0) {
    errorMessage.value = `Attendance has already been recorded for the marked learner(s) on ${attendanceDate.value}. Duplicate records were prevented.`;
    return;
  }

  errorMessage.value = '';
  savingAttendance.value = true;

  const tid = teacherId.value || currentTeacher.value?.id;
  const levelLabel = teacherAssignedLevel.value || recordsToSave[0]?.level || 'ALS';
  const primaryCenterName =
    recordsToSave[0]?.learningCenter || assignedCenters.value?.[0]?.name || 'Assigned Center';
  const primaryCenterId =
    recordsToSave[0]?.learningCenterId || assignedCenters.value?.[0]?.id || null;

  const newlySavedLearnersPayload = recordsToSave.map((l) => ({
    id: l.id,
    name: l.name,
    level: l.level || levelLabel,
    learningCenter: l.learningCenter || primaryCenterName,
    status: l.status,
    remarks: l.status === 'Present' ? '-' : 'Absent',
  }));

  try {
    // 1. Sync to backend API (/api/attendance/batch)
    const groupedByCenter = new Map();
    for (const l of recordsToSave) {
      const cKey = l.learningCenterId || primaryCenterId || 'default';
      if (!groupedByCenter.has(cKey)) {
        groupedByCenter.set(cKey, {
          learningCenterId: l.learningCenterId || primaryCenterId || undefined,
          records: [],
        });
      }
      groupedByCenter.get(cKey).records.push({
        learnerId: l.id,
        status: l.status.toUpperCase(),
        remarks: l.status === 'Present' ? '-' : 'Absent',
      });
    }

    for (const group of groupedByCenter.values()) {
      await recordAttendanceBatch({
        learningCenterId: group.learningCenterId,
        teacherId: tid,
        schoolYearId: activeSchoolYear.value?.id,
        attendanceType: isScheduled ? 'SCHEDULED' : 'MANUAL',
        scheduleId: isScheduled ? Number(selectedSession.value.id) : undefined,
        sessionDate: attendanceDate.value,
        records: group.records,
      });
    }

    // 2. Merge newly saved learners into teacher-scoped localStorage session without overwriting existing learners
    const mergeSessionLearners = (existingList = [], incomingList = []) => {
      const byId = new Map();
      for (const item of existingList) {
        if (item?.id != null) byId.set(Number(item.id), item);
      }
      for (const item of incomingList) {
        if (item?.id != null && !byId.has(Number(item.id))) {
          byId.set(Number(item.id), item);
        }
      }
      return Array.from(byId.values());
    };

    const historyKey = tid ? `als_attendance_sessions_${tid}` : 'als_attendance_sessions';
    const rawHistory = localStorage.getItem(historyKey);
    const historySessions = rawHistory ? JSON.parse(rawHistory) : [];

    const sessionKeyId = isScheduled ? `sched_${selectedSession.value.id}` : null;
    const existingIdx = historySessions.findIndex((s) =>
      isScheduled
        ? s.scheduleId === Number(selectedSession.value.id)
        : !s.scheduleId &&
          s.date === attendanceDate.value &&
          s.learningCenter === primaryCenterName &&
          s.programLevel === levelLabel
    );

    if (existingIdx !== -1) {
      historySessions[existingIdx] = {
        ...historySessions[existingIdx],
        learners: isScheduled
          ? newlySavedLearnersPayload
          : mergeSessionLearners(historySessions[existingIdx].learners, newlySavedLearnersPayload),
      };
    } else {
      historySessions.unshift({
        id: sessionKeyId || `sess_${Date.now()}`,
        scheduleId: isScheduled ? Number(selectedSession.value.id) : null,
        attendanceType: isScheduled ? 'SCHEDULED' : 'MANUAL',
        sessionTitle: isScheduled ? selectedSession.value.title : `${levelLabel} Attendance Session`,
        teacherId: tid,
        learningCenter: primaryCenterName,
        learningCenterId: primaryCenterId,
        programLevel: levelLabel,
        date: attendanceDate.value,
        time: isScheduled ? selectedSessionTimeDisplay.value : '—',
        timestamp: Date.now(),
        learners: newlySavedLearnersPayload,
      });
    }

    localStorage.setItem(historyKey, JSON.stringify(historySessions));

    try {
      const rawGlobal = localStorage.getItem('als_attendance_sessions');
      const allGlobal = rawGlobal ? JSON.parse(rawGlobal) : [];
      const gIdx = allGlobal.findIndex(
        (s) =>
          s.date === attendanceDate.value &&
          s.learningCenter === primaryCenterName &&
          s.programLevel === levelLabel &&
          s.teacherId === tid
      );
      if (gIdx !== -1) {
        allGlobal[gIdx] = {
          ...allGlobal[gIdx],
          learners: mergeSessionLearners(allGlobal[gIdx].learners, newlySavedLearnersPayload),
        };
      } else {
        allGlobal.unshift({
          id: `sess_${Date.now()}`,
          sessionTitle: `${levelLabel} Attendance Session`,
          teacherId: tid,
          learningCenter: primaryCenterName,
          learningCenterId: primaryCenterId,
          programLevel: levelLabel,
          date: attendanceDate.value,
          time: '—',
          timestamp: Date.now(),
          learners: newlySavedLearnersPayload,
        });
      }
      localStorage.setItem('als_attendance_sessions', JSON.stringify(allGlobal));
    } catch {
      // ignore
    }

    const updatedSet = new Set(existingRecordsLearnerIds.value);
    for (const l of recordsToSave) {
      updatedSet.add(Number(l.id));
    }
    existingRecordsLearnerIds.value = updatedSet;

    const savedCount = recordsToSave.length;
    const savedPresent = recordsToSave.filter((l) => l.status === 'Present').length;
    const savedAbsent = recordsToSave.filter((l) => l.status === 'Absent').length;
    const skippedCount = eligibleMarked.length - savedCount;
    const skippedNote =
      skippedCount > 0
        ? ` (${skippedCount} already-recorded learner${skippedCount === 1 ? '' : 's'} preserved)`
        : '';

    const dateKey = toDateKey(attendanceDate.value);
    const formattedLongDate = dateKey
      ? new Date(`${dateKey}T12:00:00.000Z`).toLocaleDateString('en-US', {
          timeZone: 'UTC',
          month: 'long',
          day: 'numeric',
          year: 'numeric',
        })
      : attendanceDate.value;

    if (!isScheduled) {
      justSavedManualAttendance.value = true;
    }
    saveSuccessMessage.value = `Attendance has been successfully recorded for ${savedCount} ${savedCount === 1 ? 'learner' : 'learners'} on ${formattedLongDate}.`;

    showToast(
      `Attendance saved successfully for ${savedCount} learner(s) on ${attendanceDate.value} (${savedPresent} Present, ${savedAbsent} Absent)${skippedNote}.`,
      'success'
    );
  } catch (err) {
    console.error('Error saving attendance:', err);
    const apiErr = err?.response?.data?.error;
    const msg = apiErr || 'Failed to save attendance record. Please try again.';
    errorMessage.value = msg;
    showToast(msg, 'error');
  } finally {
    savingAttendance.value = false;
  }
}
</script>

<style scoped>
.attendance-page {
  padding-bottom: 3.5rem;
}

/* Breadcrumb */
.breadcrumb-nav {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.85rem;
  color: #64748b;
  margin-bottom: 1.25rem;
}

.breadcrumb-link {
  color: #103C78;
  text-decoration: none;
  font-weight: 500;
}

.breadcrumb-link:hover {
  text-decoration: underline;
}

.breadcrumb-link-muted {
  color: #64748b;
}

.breadcrumb-separator {
  color: #cbd5e1;
}

.breadcrumb-current {
  color: #092440;
  font-weight: 600;
}

/* Page Header */
.page-header-row {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  margin-bottom: 1.5rem;
  flex-wrap: wrap;
  gap: 1rem;
}

.page-title {
  font-size: 1.75rem;
  font-weight: 800;
  color: #092440;
  margin: 0;
  letter-spacing: -0.02em;
}

.page-subtitle {
  font-size: 0.92rem;
  color: #64748b;
  margin: 0.25rem 0 0 0;
}

.btn-link-history {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.55rem 1rem;
  background: #ffffff;
  border: 1px solid #cbd5e1;
  color: #334155;
  border-radius: 8px;
  font-size: 0.86rem;
  font-weight: 600;
  text-decoration: none;
  transition: all 0.15s ease;
}

.btn-link-history:hover {
  background: #f8fafc;
  border-color: #94a3b8;
  color: #092440;
}

/* Alerts */
.attendance-alert-success {
  display: flex;
  align-items: center;
  gap: 0.85rem;
  background: #f0fdf4;
  border: 1px solid #bbf7d0;
  border-radius: 10px;
  padding: 0.95rem 1.25rem;
  margin-bottom: 1.25rem;
  color: #166534;
}

.alert-icon {
  width: 28px;
  height: 28px;
  background: #dcfce7;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  color: #16a34a;
}

.attendance-alert-error {
  display: flex;
  align-items: center;
  gap: 0.85rem;
  background: #fef2f2;
  border: 1px solid #fecaca;
  border-radius: 10px;
  padding: 0.95rem 1.25rem;
  margin-bottom: 1.25rem;
  color: #991b1b;
}

.alert-icon-error {
  width: 28px;
  height: 28px;
  background: #fee2e2;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  color: #dc2626;
}

.alert-body {
  flex: 1;
  font-size: 0.9rem;
}

.alert-body strong {
  margin-right: 0.4rem;
}

.alert-dismiss-btn {
  background: transparent;
  border: none;
  font-size: 1.3rem;
  color: currentColor;
  opacity: 0.7;
  cursor: pointer;
  line-height: 1;
}

.alert-dismiss-btn:hover {
  opacity: 1;
}

/* Session Information Card */
.session-info-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 1.25rem 1.5rem;
  margin-bottom: 1.5rem;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
}

.card-header-section {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1.15rem;
  padding-bottom: 0.75rem;
  border-bottom: 1px solid #f1f5f9;
}

.card-title-wrap {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  color: #1e293b;
}

.card-section-title {
  font-size: 1.05rem;
  font-weight: 700;
  margin: 0;
}

.required-note {
  font-size: 0.78rem;
  color: #64748b;
}

.required-star {
  color: #dc2626;
  font-weight: bold;
}

/* Single Date Selector Layout */
.session-form-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(170px, 1fr));
  gap: 1.15rem;
  align-items: end;
}

.session-select-span {
  grid-column: span 2;
}

.form-select-control {
  width: 100%;
  height: 40px;
  padding: 0 0.75rem;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  font-size: 0.875rem;
  font-weight: 500;
  color: #092440;
  background: #ffffff;
  box-sizing: border-box;
  cursor: pointer;
}

.form-select-control:focus {
  outline: none;
  border-color: #2563eb;
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.12);
}

.session-empty-notice {
  min-height: 40px;
  display: flex;
  align-items: center;
  padding: 0.5rem 0.75rem;
  background: #f8fafc;
  border: 1px dashed #cbd5e1;
  border-radius: 8px;
  font-size: 0.82rem;
  color: #64748b;
}

@media (max-width: 900px) {
  .session-form-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .session-select-span {
    grid-column: span 2;
  }
}

@media (max-width: 560px) {
  .session-form-grid {
    grid-template-columns: 1fr;
  }
  .session-select-span {
    grid-column: span 1;
  }
}

.form-control-readonly {
  width: 100%;
  height: 40px;
  padding: 0 0.75rem;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  font-size: 0.875rem;
  font-weight: 500;
  color: #092440;
  background: #f8fafc;
  box-sizing: border-box;
}

.form-group {
  display: flex;
  flex-direction: column;
}

.form-label {
  font-size: 0.8125rem;
  font-weight: 600;
  color: #334155;
  margin-bottom: 0.35rem;
}

.select-wrapper {
  position: relative;
  display: flex;
  align-items: center;
}

.form-select,
.form-input {
  width: 100%;
  height: 42px;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  padding: 0 0.85rem;
  font-size: 0.9rem;
  color: #092440;
  background: #ffffff;
  outline: none;
  box-sizing: border-box;
  transition: all 0.15s ease;
}

.form-select {
  appearance: none;
  padding-right: 2rem;
  cursor: pointer;
}

.select-chevron {
  position: absolute;
  right: 0.75rem;
  pointer-events: none;
  color: #64748b;
  display: flex;
  align-items: center;
}

.form-select:focus,
.form-input:focus {
  border-color: #103C78;
  box-shadow: 0 0 0 3px rgba(16, 60, 120, 0.12);
}

/* Incomplete Session Prompt (Empty State) */
.incomplete-session-prompt {
  background: #ffffff;
  border: 2px dashed #cbd5e1;
  border-radius: 12px;
  padding: 3.5rem 1.5rem;
  text-align: center;
  margin-bottom: 1.5rem;
}

.prompt-icon {
  width: 54px;
  height: 54px;
  background: #eef3fa;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto 1rem;
  color: #103C78;
}

.prompt-title {
  font-size: 1.15rem;
  font-weight: 700;
  color: #092440;
  margin: 0 0 0.4rem 0;
}

.prompt-desc {
  font-size: 0.9rem;
  color: #64748b;
  max-width: 500px;
  margin: 0 auto;
  line-height: 1.5;
}

/* Table Card */
.attendance-table-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  overflow: hidden;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
}

.table-toolbar {
  padding: 1rem 1.25rem;
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-bottom: 1px solid #e2e8f0;
  background: #f8fafc;
  flex-wrap: wrap;
  gap: 0.85rem;
}

.toolbar-title-wrap {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}

.toolbar-section-title {
  font-size: 1.05rem;
  font-weight: 700;
  color: #092440;
  margin: 0;
}

.toolbar-section-desc {
  font-size: 0.8125rem;
  color: #64748b;
  margin: 0;
  line-height: 1.35;
}

.toolbar-controls-wrap {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  flex-wrap: wrap;
}

.sort-select-wrapper {
  position: relative;
  display: flex;
  align-items: center;
  width: 190px;
}

.sort-select-wrapper .select-chevron {
  color: #ffffff;
}

.sort-select {
  width: 100%;
  height: 42px;
  min-height: 42px;
  border: 1px solid var(--btn-primary-bg, #103C78);
  border-radius: 8px;
  padding: 0 2rem 0 0.85rem;
  font-size: 0.875rem;
  font-weight: 600;
  color: #ffffff;
  background: var(--btn-primary-bg, #103C78);
  outline: none;
  appearance: none;
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease;
  box-sizing: border-box;
}

.sort-select option {
  background: #ffffff;
  color: #092440;
}

.sort-select:hover {
  background: var(--btn-primary-hover, #0D3163);
  border-color: var(--btn-primary-hover, #0D3163);
}

.sort-select:focus {
  border-color: var(--btn-primary-hover, #0D3163);
  box-shadow: none;
}

.toolbar-search-wrapper {
  position: relative;
  display: flex;
  align-items: center;
  width: 250px;
}

.toolbar-search-wrapper svg {
  position: absolute;
  left: 0.75rem;
  color: #94a3b8;
  pointer-events: none;
}

.toolbar-search-wrapper .search-input {
  width: 100%;
  height: 42px;
  min-height: 42px;
  padding-left: 2.25rem;
  padding-right: 2rem;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  font-size: 0.875rem;
  outline: none;
  box-sizing: border-box;
  transition: all 0.15s ease;
}

.toolbar-search-wrapper .search-input:focus {
  border-color: #103C78;
  box-shadow: 0 0 0 3px rgba(16, 60, 120, 0.12);
}

.clear-search-btn {
  position: absolute;
  right: 0.5rem;
  background: transparent;
  border: none;
  color: #94a3b8;
  font-size: 1.1rem;
  cursor: pointer;
  padding: 0 0.25rem;
  line-height: 1;
}

.clear-search-btn:hover {
  color: #475569;
}

.batch-action-bar {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  padding: 0.75rem 1.25rem;
  background: #ffffff;
  border-bottom: 1px solid #f1f5f9;
  flex-wrap: wrap;
}

.batch-count {
  margin-left: auto;
  font-size: 0.82rem;
  color: #64748b;
}

.btn-batch-action {
  padding: 0.35rem 0.75rem;
  border-radius: 6px;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-batch-present {
  background: #eef3fa;
  border: 1px solid #bfd2ec;
  color: #103C78;
}

.btn-batch-present:hover:not(:disabled) {
  background: #dce6f5;
}

.btn-batch-absent {
  background: #fef2f2;
  border: 1px solid #fecaca;
  color: #dc2626;
}

.btn-batch-absent:hover:not(:disabled) {
  background: #fee2e2;
}

.btn-batch-action:disabled {
  opacity: 0.45;
  cursor: not-allowed;
  pointer-events: auto;
  box-shadow: none;
}

.batch-selected-count {
  font-size: 0.8125rem;
  font-weight: 500;
  color: #64748b;
  margin-left: 0.35rem;
  white-space: nowrap;
}

.batch-selected-count.has-selected {
  color: #0D3163;
  font-weight: 600;
}

.table-wrapper {
  overflow-x: auto;
}

.data-table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
}

.data-table th {
  background: #f8fafc;
  padding: 0.85rem 1.25rem;
  font-size: 0.78rem;
  font-weight: 700;
  text-transform: uppercase;
  color: #475569;
  letter-spacing: 0.03em;
  border-bottom: 1px solid #e2e8f0;
}

.data-table td {
  padding: 0.95rem 1.25rem;
  font-size: 0.88rem;
  color: #1e293b;
  border-bottom: 1px solid #f1f5f9;
  vertical-align: middle;
}

.data-table tr:last-child td {
  border-bottom: none;
}

.row-absent {
  background-color: #fffbfb;
}

.row-selected {
  background-color: #f8faff;
}

.row-absent.row-selected {
  background-color: #fef5f5;
}

.col-th-no,
.col-td-no {
  width: 85px;
  min-width: 85px;
  text-align: left;
  padding-left: 1.25rem;
  padding-right: 0.75rem;
}

.attendance-number-cell,
.th-checkbox-wrap,
.row-checkbox-wrap {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 10px;
  line-height: 1;
}

.attendance-number-cell input[type="checkbox"],
.attendance-checkbox {
  width: 16px;
  height: 16px;
  min-width: 16px;
  min-height: 16px;
  flex-shrink: 0;
  accent-color: #103C78;
  cursor: pointer;
  margin: 0;
  vertical-align: middle;
  border-radius: 4px;
}

.attendance-number-cell span,
.attendance-number-cell label {
  line-height: 1;
}

.th-no-label {
  font-size: 0.78rem;
  font-weight: 700;
  color: #475569;
  letter-spacing: 0.03em;
  user-select: none;
  line-height: 1;
}

.row-num-label {
  cursor: pointer;
  user-select: none;
  font-weight: 600;
  color: #64748b;
  margin: 0;
  font-size: 0.88rem;
  line-height: 1;
}

.col-index {
  color: #64748b;
  font-weight: 600;
}

.col-name {
  font-weight: 600;
}

.learner-name-text {
  display: block;
  color: #092440;
}

.learner-lrn-sub {
  display: block;
  font-size: 0.75rem;
  color: #64748b;
  font-weight: normal;
  margin-top: 0.15rem;
}

.level-badge {
  display: inline-flex;
  align-items: center;
  padding: 0.25rem 0.65rem;
  border-radius: 6px;
  font-size: 0.775rem;
  font-weight: 600;
  white-space: nowrap;
}

.badge-elem {
  background: #fef3c7;
  color: #92400e;
  border: 1px solid #fde68a;
}

.badge-jhs {
  background: #e0e7ff;
  color: #3730a3;
  border: 1px solid #c7d2fe;
}

.col-center {
  color: #475569;
}

/* Radio Group: Present / Absent */
.attendance-radio-group {
  display: inline-flex;
  align-items: center;
  gap: 0.75rem;
}

.radio-option {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.4rem 0.85rem;
  border-radius: 9999px;
  border: 1.5px solid #cbd5e1;
  background: #ffffff;
  cursor: pointer;
  user-select: none;
  font-size: 0.84rem;
  font-weight: 600;
  transition: all 0.15s ease;
}

.radio-option input[type="radio"] {
  display: none;
}

.radio-custom-circle {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  border: 2px solid #cbd5e1;
  display: inline-block;
  transition: all 0.15s ease;
}

.radio-present.active {
  background: #f0fdf4;
  border-color: #22c55e;
  color: #15803d;
}

.radio-present.active .radio-custom-circle {
  border-color: #22c55e;
  background: #22c55e;
  box-shadow: inset 0 0 0 2.5px #ffffff;
}

.radio-absent.active {
  background: #fef2f2;
  border-color: #ef4444;
  color: #b91c1c;
}

.radio-absent.active .radio-custom-circle {
  border-color: #ef4444;
  background: #ef4444;
  box-shadow: inset 0 0 0 2.5px #ffffff;
}

/* States */
.state-container {
  padding: 3rem 2rem;
  text-align: center;
}

.state-spinner {
  width: 32px;
  height: 32px;
  border: 3px solid #e2e8f0;
  border-top-color: #103C78;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
  margin: 0 auto 1rem;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.state-text {
  color: #64748b;
  font-size: 0.9rem;
}

.empty-state-box {
  padding: 3rem 1.5rem;
  text-align: center;
}

.empty-state-graphic {
  width: 54px;
  height: 54px;
  background: #f1f5f9;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto 0.85rem;
  color: #94a3b8;
}

.empty-state-title {
  font-size: 1.1rem;
  font-weight: 700;
  color: #1e293b;
  margin-bottom: 0.35rem;
}

.empty-state-desc {
  font-size: 0.88rem;
  color: #64748b;
}

/* Save Attendance Footer Bar */
.attendance-footer-bar {
  padding: 1.15rem 1.5rem;
  background: #f8fafc;
  border-top: 1px solid #e2e8f0;
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 1rem;
}

.footer-summary-counts {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.summary-pill {
  padding: 0.35rem 0.75rem;
  border-radius: 6px;
  font-size: 0.82rem;
  font-weight: 500;
}

.pill-present {
  background: #f0fdf4;
  color: #166534;
  border: 1px solid #bbf7d0;
}

.pill-absent {
  background: #fef2f2;
  color: #991b1b;
  border: 1px solid #fecaca;
}

.pill-unmarked {
  background: #fffbeb;
  color: #92400e;
  border: 1px solid #fde68a;
}

.pill-total {
  background: #f1f5f9;
  color: #334155;
  border: 1px solid #e2e8f0;
}

.footer-save-wrap {
  display: flex;
  align-items: center;
  gap: 0.85rem;
  flex-wrap: wrap;
}

.save-date-helper {
  font-size: 0.8125rem;
  font-weight: 500;
  color: #64748b;
}

.attendance-save-success {
  margin-top: 0.85rem;
  padding: 0.7rem 0.95rem;
  border-radius: 8px;
  border: 1px solid #a7f3d0;
  background: #ecfdf5;
  color: #065f46;
  font-size: 0.825rem;
  font-weight: 500;
  display: flex;
  align-items: center;
  gap: 0.55rem;
}

.attendance-save-success svg {
  flex-shrink: 0;
  color: #059669;
}

.existing-date-warning {
  margin-top: 0.85rem;
  padding: 0.7rem 0.95rem;
  border-radius: 8px;
  border: 1px solid #fde68a;
  background: #fffbeb;
  color: #92400e;
  font-size: 0.825rem;
  display: flex;
  align-items: center;
  gap: 0.55rem;
}

.existing-date-warning svg {
  flex-shrink: 0;
  color: #d97706;
}

.btn-save-attendance {
  display: inline-flex;
  align-items: center;
  gap: 0.55rem;
  padding: 0.65rem 1.35rem;
  background: var(--btn-primary-bg, #103C78);
  color: #ffffff;
  border: none;
  border-radius: 8px;
  font-size: 0.9rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s ease;
  box-shadow: 0 1px 3px rgba(16, 60, 120, 0.25);
}

.btn-save-attendance:hover:not(:disabled) {
  background: var(--btn-primary-hover, #0D3163);
  transform: translateY(-1px);
}

.btn-save-attendance:disabled {
  background: #94a3b8;
  cursor: not-allowed;
  opacity: 0.7;
  box-shadow: none;
  transform: none;
}

/* Unmarked Confirmation Modal */
.attendance-modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
  z-index: 1000;
}

.attendance-modal-card {
  width: 100%;
  max-width: 440px;
  background: #ffffff;
  border-radius: 12px;
  border: 1px solid #e2e8f0;
  box-shadow: 0 12px 30px rgba(15, 23, 42, 0.16);
  overflow: hidden;
}

.attendance-modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 1rem 1.25rem;
  border-bottom: 1px solid #e2e8f0;
}

.attendance-modal-title {
  margin: 0;
  font-size: 1.05rem;
  font-weight: 700;
  color: #092440;
}

.attendance-modal-close {
  background: transparent;
  border: none;
  font-size: 1.35rem;
  line-height: 1;
  color: #64748b;
  cursor: pointer;
  padding: 0.15rem 0.35rem;
}

.attendance-modal-close:hover {
  color: #092440;
}

.attendance-modal-body {
  padding: 1.15rem 1.25rem;
}

.attendance-modal-message {
  margin: 0;
  font-size: 0.9rem;
  line-height: 1.5;
  color: #334155;
}

.attendance-modal-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 0.65rem;
  padding: 0.9rem 1.25rem;
  background: #f8fafc;
  border-top: 1px solid #e2e8f0;
}

.btn-modal-cancel {
  padding: 0.6rem 1.1rem;
  border-radius: 8px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #334155;
  font-size: 0.875rem;
  font-weight: 600;
  cursor: pointer;
}

.btn-modal-cancel:hover {
  background: #f1f5f9;
}

/* Responsive adjustments */
@media (max-width: 768px) {
  .session-form-grid {
    grid-template-columns: 1fr;
  }
}
</style>
