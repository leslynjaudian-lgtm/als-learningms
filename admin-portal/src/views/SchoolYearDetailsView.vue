<template>
  <div class="page-container sy-details-page">
    <PageHeader
      :title="detailsData?.schoolYear?.name ? `School Year ${detailsData.schoolYear.name}` : 'School Year Details'"
      description="View school year summary, assigned teachers, and learner enrollment records."
      :breadcrumbs="[
        { label: 'Dashboard', to: '/dashboard' },
        { label: 'School Year', to: '/dashboard/school-years' },
        { label: detailsData?.schoolYear?.name || 'Details' },
      ]"
    >
      <template #actions>
        <router-link to="/dashboard/school-years" class="btn btn-back-outline">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <line x1="19" y1="12" x2="5" y2="12" />
            <polyline points="12 19 5 12 12 5" />
          </svg>
          <span>Back to School Year</span>
        </router-link>
      </template>
    </PageHeader>

    <!-- Loading State -->
    <div v-if="loading" class="table-card">
      <div class="loading-state">
        <div class="spinner spinner-lg"></div>
        <p>Loading school year details…</p>
      </div>
    </div>

    <!-- Error State -->
    <div v-else-if="loadError" class="table-card">
      <div class="empty-state-box" style="padding: 3.5rem 1.5rem;">
        <div class="empty-state-graphic" style="background: var(--color-error-light); color: var(--color-error);">
          <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/>
          </svg>
        </div>
        <h3>Unable to Load School Year Details</h3>
        <p>{{ loadError }}</p>
        <div style="display: flex; gap: 0.75rem; margin-top: 1.25rem; flex-wrap: wrap; justify-content: center;">
          <button type="button" class="btn btn-secondary" @click="loadDetails">Try Again</button>
          <router-link to="/dashboard/school-years" class="btn btn-outline">Back to School Year</router-link>
        </div>
      </div>
    </div>

    <!-- Main School Year Details Content -->
    <template v-else-if="detailsData">
      <!-- School Year Summary Card -->
      <div class="sy-card">
        <div class="details-meta-grid">
          <div class="details-meta-item">
            <span class="sy-stat-label">School Year</span>
            <strong>{{ detailsData.schoolYear.name }}</strong>
          </div>
          <div class="details-meta-item">
            <span class="sy-stat-label">Status</span>
            <span
              class="badge"
              :class="{
                'badge-success': detailsData.schoolYear.status === 'ACTIVE',
                'badge-info': detailsData.schoolYear.status === 'UPCOMING',
                'badge-muted': detailsData.schoolYear.status === 'ARCHIVED',
              }"
            >
              {{ detailsData.schoolYear.statusLabel }}
            </span>
          </div>
          <div class="details-meta-item">
            <span class="sy-stat-label">Start Date</span>
            <strong>{{ formatDisplayDate(detailsData.schoolYear.startDate) }}</strong>
          </div>
          <div class="details-meta-item">
            <span class="sy-stat-label">End Date</span>
            <strong>{{ formatDisplayDate(detailsData.schoolYear.endDate) }}</strong>
          </div>
          <div class="details-meta-item">
            <span class="sy-stat-label">Assigned Teachers</span>
            <strong>{{ teacherAssignments.length }}</strong>
          </div>
          <div class="details-meta-item">
            <span class="sy-stat-label">Total Learners</span>
            <strong>{{ learnerAssignments.length }}</strong>
          </div>
          <div class="details-meta-item" v-if="detailsData.schoolYear.activatedAt">
            <span class="sy-stat-label">Activated On</span>
            <strong>{{ formatDisplayDate(detailsData.schoolYear.activatedAt) }}</strong>
          </div>
          <div class="details-meta-item" v-if="detailsData.schoolYear.archivedAt">
            <span class="sy-stat-label">Archived On</span>
            <strong>{{ formatDisplayDate(detailsData.schoolYear.archivedAt) }}</strong>
          </div>
        </div>
      </div>

      <!-- Tabs -->
      <div class="sy-filter-tabs sy-details-tabs" role="tablist" aria-label="School year records">
        <button
          type="button"
          role="tab"
          :aria-selected="activeTab === 'teachers'"
          class="sy-filter-tab"
          :class="{ active: activeTab === 'teachers' }"
          @click="activeTab = 'teachers'"
        >
          <span>Assigned Teachers</span>
          <span class="sy-tab-count">{{ teacherAssignments.length }}</span>
        </button>
        <button
          type="button"
          role="tab"
          :aria-selected="activeTab === 'learners'"
          class="sy-filter-tab"
          :class="{ active: activeTab === 'learners' }"
          @click="activeTab = 'learners'"
        >
          <span>Learners</span>
          <span class="sy-tab-count">{{ learnerAssignments.length }}</span>
        </button>
      </div>

      <!-- ====================================================== -->
      <!-- ASSIGNED TEACHERS TAB                                  -->
      <!-- ====================================================== -->
      <template v-if="activeTab === 'teachers'">
        <!-- Teachers Filter Card -->
        <div class="std-filter-card">
          <div class="std-filter-row">
            <div class="std-filter-field">
              <label class="std-filter-label" for="sy-teacher-center-filter">Learning Center</label>
              <select id="sy-teacher-center-filter" v-model="teacherCenterFilter" class="std-filter-select">
                <option value="">All</option>
                <option v-for="center in teacherCenterOptions" :key="center" :value="center">
                  {{ center }}
                </option>
              </select>
            </div>

            <div class="std-filter-field">
              <label class="std-filter-label" for="sy-teacher-level-filter">Handled ALS Level</label>
              <select id="sy-teacher-level-filter" v-model="teacherLevelFilter" class="std-filter-select">
                <option value="">All</option>
                <option v-for="level in teacherLevelOptions" :key="level" :value="level">
                  {{ level }}
                </option>
              </select>
            </div>

            <div class="std-filter-field">
              <label class="std-filter-label" for="sy-teacher-status-filter">Status</label>
              <select id="sy-teacher-status-filter" v-model="teacherStatusFilter" class="std-filter-select">
                <option value="">All</option>
                <option v-for="status in teacherStatusOptions" :key="status" :value="status">
                  {{ status }}
                </option>
              </select>
            </div>

            <div class="std-filter-field std-filter-search">
              <label class="std-filter-label" for="sy-teachers-search-input">Search</label>
              <div class="std-search-wrap">
                <svg class="std-search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
                </svg>
                <input
                  id="sy-teachers-search-input"
                  v-model="teacherSearchQuery"
                  type="text"
                  class="std-search-input"
                  placeholder="Search teacher name..."
                />
              </div>
            </div>

            <div class="std-filter-action">
              <ClearFiltersButton @click="clearTeacherFilters" />
            </div>
          </div>
        </div>

        <!-- Teachers Table Card -->
        <div class="table-card">
          <div class="sy-details-table-meta">
            <span class="sy-details-count-label">
              Showing {{ filteredTeachers.length }} of {{ teacherAssignments.length }} assigned teacher{{ teacherAssignments.length === 1 ? '' : 's' }}
            </span>
          </div>

          <div v-if="filteredTeachers.length > 0" class="table-wrapper">
            <table class="data-table sy-table sy-table-compact">
              <thead>
                <tr>
                  <th>Teacher Name</th>
                  <th>Assigned Learning Center</th>
                  <th>Handled ALS Level</th>
                  <th class="col-status text-center">Status</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="ta in paginatedTeachers" :key="ta.id">
                  <td class="font-semibold">{{ ta.teacherName }}</td>
                  <td>{{ ta.learningCenterName }}</td>
                  <td>{{ ta.alsLevel }}</td>
                  <td class="col-status text-center">
                    <span
                      class="sy-cont-badge"
                      :class="formatTeacherDetailsStatus(ta) === 'Active' ? 'sy-cont-active' : 'sy-cont-inactive'"
                    >
                      {{ formatTeacherDetailsStatus(ta) }}
                    </span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <!-- Empty State -->
          <div v-else class="empty-state-box" style="padding: 3rem 1.5rem;">
            <div class="empty-state-graphic">
              <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
                <circle cx="9" cy="7" r="4"/>
                <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
                <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
              </svg>
            </div>
            <h3>{{ hasActiveTeacherFilters ? 'No matching teachers found' : 'No assigned teachers recorded' }}</h3>
            <p>
              {{
                hasActiveTeacherFilters
                  ? 'Try adjusting your search or filter criteria to view assigned teachers for this school year.'
                  : 'No teacher assignments were recorded for this school year.'
              }}
            </p>
            <ClearFiltersButton
              v-if="hasActiveTeacherFilters"
              style="margin-top: 1rem;"
              @click="clearTeacherFilters"
            />
          </div>

          <!-- Pagination Footer -->
          <div class="table-pagination-row">
            <div>
              Showing {{ filteredTeachers.length === 0 ? 0 : (teacherPage - 1) * teacherRowsPerPage + 1 }}
              to {{ Math.min(teacherPage * teacherRowsPerPage, filteredTeachers.length) }}
              of {{ filteredTeachers.length }} entries
            </div>

            <div class="pagination-controls">
              <div class="pagination-rows-select">
                <span>Rows per page:</span>
                <select v-model.number="teacherRowsPerPage" class="filter-select" style="padding: 0.25rem 1.5rem 0.25rem 0.5rem;">
                  <option :value="10">10</option>
                  <option :value="25">25</option>
                  <option :value="50">50</option>
                </select>
              </div>

              <div class="pagination-nav-group">
                <button
                  type="button"
                  class="pagination-btn"
                  :disabled="teacherPage <= 1"
                  @click="teacherPage--"
                >
                  &lt; Previous
                </button>
                <button
                  type="button"
                  class="pagination-btn"
                  :disabled="teacherPage >= teacherTotalPages"
                  @click="teacherPage++"
                >
                  Next &gt;
                </button>
              </div>
            </div>
          </div>
        </div>
      </template>

      <!-- ====================================================== -->
      <!-- LEARNERS TAB                                           -->
      <!-- ====================================================== -->
      <template v-else>
        <!-- Learners Filter Card -->
        <div class="std-filter-card">
          <div class="std-filter-row">
            <div class="std-filter-field">
              <label class="std-filter-label" for="sy-learner-center-filter">Learning Center</label>
              <select id="sy-learner-center-filter" v-model="learnerCenterFilter" class="std-filter-select">
                <option value="">All</option>
                <option v-for="center in learnerCenterOptions" :key="center" :value="center">
                  {{ center }}
                </option>
              </select>
            </div>

            <div class="std-filter-field">
              <label class="std-filter-label" for="sy-learner-level-filter">ALS Level</label>
              <select id="sy-learner-level-filter" v-model="learnerLevelFilter" class="std-filter-select">
                <option value="">All</option>
                <option v-for="level in learnerLevelOptions" :key="level" :value="level">
                  {{ level }}
                </option>
              </select>
            </div>

            <div class="std-filter-field">
              <label class="std-filter-label" for="sy-learner-teacher-filter">Assigned Teacher</label>
              <select id="sy-learner-teacher-filter" v-model="learnerTeacherFilter" class="std-filter-select">
                <option value="">All</option>
                <option v-for="teacher in learnerTeacherOptions" :key="teacher" :value="teacher">
                  {{ teacher }}
                </option>
              </select>
            </div>

            <div class="std-filter-field">
              <label class="std-filter-label" for="sy-learner-status-filter">Status</label>
              <select id="sy-learner-status-filter" v-model="learnerStatusFilter" class="std-filter-select">
                <option value="">All</option>
                <option v-for="status in learnerStatusOptions" :key="status" :value="status">
                  {{ status }}
                </option>
              </select>
            </div>

            <div class="std-filter-field std-filter-search">
              <label class="std-filter-label" for="sy-learners-search-input">Search</label>
              <div class="std-search-wrap">
                <svg class="std-search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
                </svg>
                <input
                  id="sy-learners-search-input"
                  v-model="learnerSearchQuery"
                  type="text"
                  class="std-search-input"
                  placeholder="Search learner name or LRN..."
                />
              </div>
            </div>

            <div class="std-filter-action">
              <ClearFiltersButton @click="clearLearnerFilters" />
            </div>
          </div>
        </div>

        <!-- Learners Table Card -->
        <div class="table-card">
          <div class="sy-details-table-meta">
            <span class="sy-details-count-label">
              Showing {{ filteredLearners.length }} of {{ learnerAssignments.length }} learner{{ learnerAssignments.length === 1 ? '' : 's' }}
            </span>
          </div>

          <div v-if="filteredLearners.length > 0" class="table-wrapper">
            <table class="data-table sy-table sy-table-compact sy-details-learner-table">
              <thead>
                <tr>
                  <th class="col-learner">Learner Name</th>
                  <th class="col-lrn">LRN</th>
                  <th class="col-level">ALS Level</th>
                  <th class="col-clc">Learning Center</th>
                  <th class="col-teacher">Assigned Teacher</th>
                  <th class="col-status text-center">STATUS</th>
                  <th v-if="isArchivedSchoolYear" class="col-actions text-center">Actions</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="la in paginatedLearners" :key="la.id">
                  <td class="col-learner font-semibold">{{ la.learnerName }}</td>
                  <td class="col-lrn">{{ la.lrn }}</td>
                  <td class="col-level">{{ la.level }}</td>
                  <td class="col-clc">{{ la.learningCenterName }}</td>
                  <td class="col-teacher">{{ la.teacherName }}</td>
                  <td class="col-status text-center">
                    <span
                      class="sy-cont-badge"
                      :class="getLearnerDetailsBadgeClass(la, detailsData.schoolYear.status)"
                    >
                      {{ formatLearnerDetailsStatus(la, detailsData.schoolYear.status) }}
                    </span>
                  </td>
                  <td v-if="isArchivedSchoolYear" class="col-actions text-center">
                    <span v-if="la.isEnrolledInActiveSchoolYear" class="sy-enrolled-pill">
                      Already Enrolled
                    </span>
                    <button
                      v-else-if="isEligibleForIndividualRestore(la)"
                      type="button"
                      class="btn-restore-inline"
                      title="Restore Learner"
                      aria-label="Restore Learner"
                      @click="openRestoreLearnerModal(la)"
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                        <path d="M3 3v5h5" />
                      </svg>
                      <span>Restore</span>
                    </button>
                    <span v-else class="text-muted">—</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <!-- Empty State -->
          <div v-else class="empty-state-box" style="padding: 3rem 1.5rem;">
            <div class="empty-state-graphic">
              <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
                <path d="M22 10v6M2 10l10-5 10 5-10 5z"/>
                <path d="M6 12v5c3 3 9 3 12 0v-5"/>
              </svg>
            </div>
            <h3>{{ hasActiveLearnerFilters ? 'No matching learners found' : 'No learner enrollments recorded' }}</h3>
            <p>
              {{
                hasActiveLearnerFilters
                  ? 'Try adjusting your search or filter criteria to view learners enrolled in this school year.'
                  : 'No learner assignments were recorded for this school year.'
              }}
            </p>
            <ClearFiltersButton
              v-if="hasActiveLearnerFilters"
              style="margin-top: 1rem;"
              @click="clearLearnerFilters"
            />
          </div>

          <!-- Pagination Footer -->
          <div class="table-pagination-row">
            <div>
              Showing {{ filteredLearners.length === 0 ? 0 : (learnerPage - 1) * learnerRowsPerPage + 1 }}
              to {{ Math.min(learnerPage * learnerRowsPerPage, filteredLearners.length) }}
              of {{ filteredLearners.length }} entries
            </div>

            <div class="pagination-controls">
              <div class="pagination-rows-select">
                <span>Rows per page:</span>
                <select v-model.number="learnerRowsPerPage" class="filter-select" style="padding: 0.25rem 1.5rem 0.25rem 0.5rem;">
                  <option :value="10">10</option>
                  <option :value="25">25</option>
                  <option :value="50">50</option>
                </select>
              </div>

              <div class="pagination-nav-group">
                <button
                  type="button"
                  class="pagination-btn"
                  :disabled="learnerPage <= 1"
                  @click="learnerPage--"
                >
                  &lt; Previous
                </button>
                <button
                  type="button"
                  class="pagination-btn"
                  :disabled="learnerPage >= learnerTotalPages"
                  @click="learnerPage++"
                >
                  Next &gt;
                </button>
              </div>
            </div>
          </div>
        </div>
      </template>
    </template>

    <!-- Restore Learner Confirmation Modal -->
    <AccountActionConfirmModal
      :show="showRestoreModal"
      variant="restore"
      title="Restore Learner?"
      message="Are you sure you want to restore this learner to the current active school year? All previous school year records and learning history will be preserved."
      cancel-text="Cancel"
      confirm-text="Restore Learner"
      loading-text="Restoring…"
      :loading="restoringLearnerBusy"
      @confirm="confirmRestoreLearner"
      @cancel="closeRestoreLearnerModal"
    >
      <template v-if="restoringLearner" #extra>
        <div class="restore-info-grid">
          <div class="restore-info-item">
            <span class="restore-info-label">Learner Name</span>
            <strong class="restore-info-val">{{ restoringLearner.learnerName }}</strong>
          </div>
          <div class="restore-info-item">
            <span class="restore-info-label">LRN</span>
            <strong class="restore-info-val">{{ restoringLearner.lrn }}</strong>
          </div>
          <div class="restore-info-item">
            <span class="restore-info-label">Previous School Year</span>
            <strong class="restore-info-val">{{ detailsData?.schoolYear?.name || '—' }}</strong>
          </div>
          <div class="restore-info-item">
            <span class="restore-info-label">Current Active School Year</span>
            <strong class="restore-info-val">{{ detailsData?.activeSchoolYear?.name || 'None' }}</strong>
          </div>
        </div>

        <div class="restore-assignment-section">
          <div class="restore-section-title">New School Year Assignment</div>

          <div class="restore-field">
            <label class="restore-field-label" for="restore-center-select">Learning Center *</label>
            <select
              id="restore-center-select"
              v-model="restoreForm.learningCenterId"
              class="std-filter-select"
              @change="onRestoreCenterOrLevelChange"
            >
              <option value="">Select Learning Center</option>
              <option
                v-for="center in activeLearningCenters"
                :key="center.id"
                :value="String(center.id)"
              >
                {{ center.name }}
              </option>
            </select>
          </div>

          <div class="restore-field">
            <label class="restore-field-label" for="restore-level-select">ALS Level *</label>
            <select
              id="restore-level-select"
              v-model="restoreForm.level"
              class="std-filter-select"
              @change="onRestoreCenterOrLevelChange"
            >
              <option value="A&E Elementary">A&amp;E Elementary</option>
              <option value="A&E Junior High">A&amp;E Junior High</option>
            </select>
          </div>

          <div class="restore-field">
            <label class="restore-field-label" for="restore-teacher-select">Assigned Teacher *</label>
            <select
              id="restore-teacher-select"
              v-model="restoreForm.teacherId"
              class="std-filter-select"
            >
              <option value="">Select Teacher</option>
              <option
                v-for="t in eligibleRestoreTeachers"
                :key="t.teacherId"
                :value="String(t.teacherId)"
              >
                {{ t.teacherName }}
              </option>
            </select>
            <p v-if="restoreForm.learningCenterId && eligibleRestoreTeachers.length === 0" class="restore-field-hint">
              No eligible active teacher found for the selected Learning Center and ALS Level in {{ detailsData?.activeSchoolYear?.name }}.
            </p>
          </div>

          <p v-if="restoreFormError" class="restore-form-error">{{ restoreFormError }}</p>
        </div>
      </template>
    </AccountActionConfirmModal>
  </div>
</template>

<script setup>
import { ref, reactive, computed, watch, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import PageHeader from '../components/PageHeader.vue';
import ClearFiltersButton from '../components/ClearFiltersButton.vue';
import AccountActionConfirmModal from '../components/AccountActionConfirmModal.vue';
import { getSchoolYearDetails, restoreLearnerFromArchivedSchoolYear } from '../api/schoolYears.js';
import { useToast } from '../composables/useToast.js';

const route = useRoute();
const { showToast } = useToast();

const loading = ref(true);
const loadError = ref('');
const detailsData = ref(null);
const activeTab = ref('teachers');

// Assigned Teachers filter & pagination state
const teacherSearchQuery = ref('');
const teacherCenterFilter = ref('');
const teacherLevelFilter = ref('');
const teacherStatusFilter = ref('');
const teacherPage = ref(1);
const teacherRowsPerPage = ref(10);

// Learners filter & pagination state
const learnerSearchQuery = ref('');
const learnerCenterFilter = ref('');
const learnerLevelFilter = ref('');
const learnerTeacherFilter = ref('');
const learnerStatusFilter = ref('');
const learnerPage = ref(1);
const learnerRowsPerPage = ref(10);

function formatDisplayDate(val) {
  if (!val) return '—';
  const str = String(val).trim();
  const ymd = str.match(/^(\d{4}-\d{2}-\d{2})(?:T00:00:00(?:\.0+)?Z)?$/);
  if (ymd) {
    const d = new Date(`${ymd[1]}T12:00:00.000Z`);
    return d.toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric' });
  }
  const d = new Date(val);
  if (isNaN(d.getTime())) return String(val);
  return d.toLocaleDateString('en-US', { timeZone: 'Asia/Manila', month: 'short', day: 'numeric', year: 'numeric' });
}

function formatTeacherDetailsStatus(ta) {
  const raw = String(ta?.status ?? ta?.assignmentStatus ?? 'Active').trim().toLowerCase();
  return raw === 'inactive' ? 'Inactive' : 'Active';
}

function formatLearnerDetailsStatus(la, schoolYearStatus) {
  if (schoolYearStatus === 'ACTIVE') {
    const raw = String(la?.currentStatus || la?.displayStatus || la?.enrollmentStatus || 'Active')
      .trim()
      .toLowerCase();
    return raw === 'active' ? 'Active' : 'Inactive';
  }
  const code = String(la?.continuationStatus || '').toUpperCase();
  if (code === 'CONTINUING') return 'Continuing';
  if (code === 'PROGRAM_COMPLETER') return 'Program Completer';
  return 'Not Continuing';
}

function getLearnerDetailsBadgeClass(la, schoolYearStatus) {
  const label = formatLearnerDetailsStatus(la, schoolYearStatus);
  if (label === 'Active') return 'sy-cont-active';
  if (label === 'Continuing') return 'sy-cont-continuing';
  if (label === 'Program Completer') return 'sy-cont-completer';
  return 'sy-cont-inactive';
}

const isArchivedSchoolYear = computed(() => detailsData.value?.schoolYear?.status === 'ARCHIVED');
const activeLearningCenters = computed(() => detailsData.value?.activeLearningCenters || []);
const activeTeachers = computed(() => detailsData.value?.activeTeachers || []);

function isEligibleForIndividualRestore(la) {
  if (!isArchivedSchoolYear.value) return false;
  if (!detailsData.value?.activeSchoolYear?.id) return false;
  if (la?.isArchived || la?.isEnrolledInActiveSchoolYear) return false;
  const code = String(la?.continuationStatus || '').trim().toUpperCase();
  return code === 'INACTIVE_DROPPED';
}

// Restore Learner Modal State
const showRestoreModal = ref(false);
const restoringLearner = ref(null);
const restoringLearnerBusy = ref(false);
const restoreFormError = ref('');
const restoreForm = reactive({
  learningCenterId: '',
  level: 'A&E Junior High',
  teacherId: '',
});

const eligibleRestoreTeachers = computed(() => {
  if (!restoreForm.learningCenterId || !restoreForm.level) return [];
  return activeTeachers.value.filter(
    (t) =>
      String(t.learningCenterId) === String(restoreForm.learningCenterId) &&
      t.alsLevel === restoreForm.level
  );
});

function onRestoreCenterOrLevelChange() {
  restoreFormError.value = '';
  const stillValid = eligibleRestoreTeachers.value.some(
    (t) => String(t.teacherId) === String(restoreForm.teacherId)
  );
  if (!stillValid) {
    restoreForm.teacherId =
      eligibleRestoreTeachers.value.length === 1
        ? String(eligibleRestoreTeachers.value[0].teacherId)
        : '';
  }
}

function openRestoreLearnerModal(la) {
  restoringLearner.value = la;
  restoreFormError.value = '';

  const hasValidCenter = activeLearningCenters.value.some(
    (c) => Number(c.id) === Number(la.learningCenterId)
  );
  restoreForm.learningCenterId = hasValidCenter ? String(la.learningCenterId) : '';
  restoreForm.level = la.level === 'A&E Elementary' ? 'A&E Elementary' : 'A&E Junior High';

  const matchingPrevTeacher = activeTeachers.value.find(
    (t) =>
      Number(t.teacherId) === Number(la.teacherId) &&
      String(t.learningCenterId) === String(restoreForm.learningCenterId) &&
      t.alsLevel === restoreForm.level
  );
  if (matchingPrevTeacher) {
    restoreForm.teacherId = String(matchingPrevTeacher.teacherId);
  } else {
    restoreForm.teacherId = '';
    onRestoreCenterOrLevelChange();
  }

  showRestoreModal.value = true;
}

function closeRestoreLearnerModal() {
  if (restoringLearnerBusy.value) return;
  showRestoreModal.value = false;
  restoringLearner.value = null;
  restoreFormError.value = '';
}

async function confirmRestoreLearner() {
  if (restoringLearnerBusy.value || !restoringLearner.value) return;
  restoreFormError.value = '';

  if (!detailsData.value?.activeSchoolYear?.id) {
    restoreFormError.value = 'No active school year exists. Please activate a school year first.';
    return;
  }
  if (!restoreForm.learningCenterId) {
    restoreFormError.value = 'Please select a Learning Center.';
    return;
  }
  if (!restoreForm.level) {
    restoreFormError.value = 'Please select an ALS Level.';
    return;
  }
  if (!restoreForm.teacherId) {
    restoreFormError.value = 'Please select an Assigned Teacher.';
    return;
  }
  const teacherValid = eligibleRestoreTeachers.value.some(
    (t) => String(t.teacherId) === String(restoreForm.teacherId)
  );
  if (!teacherValid) {
    restoreFormError.value = 'Selected teacher is not eligible for the selected Learning Center and ALS Level.';
    return;
  }

  restoringLearnerBusy.value = true;
  try {
    const res = await restoreLearnerFromArchivedSchoolYear(
      detailsData.value.schoolYear.id,
      restoringLearner.value.learnerId,
      {
        learningCenterId: Number(restoreForm.learningCenterId),
        level: restoreForm.level,
        teacherId: Number(restoreForm.teacherId),
      }
    );
    showToast(res.data?.message || 'Learner restored to current active school year.');
    showRestoreModal.value = false;
    restoringLearner.value = null;
    await loadDetails();
  } catch (err) {
    restoreFormError.value = err.response?.data?.error || 'Failed to restore learner.';
  } finally {
    restoringLearnerBusy.value = false;
  }
}

const teacherAssignments = computed(() => detailsData.value?.teacherAssignments || []);
const learnerAssignments = computed(() => detailsData.value?.learnerAssignments || []);

function buildUniqueSortedOptions(list, extractor) {
  const set = new Set();
  for (const item of list) {
    const val = String(extractor(item) || '').trim();
    if (val) set.add(val);
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b));
}

// Dynamic filter options for Assigned Teachers
const teacherCenterOptions = computed(() =>
  buildUniqueSortedOptions(teacherAssignments.value, (ta) => ta.learningCenterName)
);
const teacherLevelOptions = computed(() =>
  buildUniqueSortedOptions(teacherAssignments.value, (ta) => ta.alsLevel)
);
const teacherStatusOptions = computed(() =>
  buildUniqueSortedOptions(teacherAssignments.value, (ta) => formatTeacherDetailsStatus(ta))
);

// Dynamic filter options for Learners
const learnerCenterOptions = computed(() =>
  buildUniqueSortedOptions(learnerAssignments.value, (la) => la.learningCenterName)
);
const learnerLevelOptions = computed(() =>
  buildUniqueSortedOptions(learnerAssignments.value, (la) => la.level)
);
const learnerTeacherOptions = computed(() =>
  buildUniqueSortedOptions(learnerAssignments.value, (la) => la.teacherName)
);
const learnerStatusOptions = computed(() => {
  const syStatus = detailsData.value?.schoolYear?.status;
  return buildUniqueSortedOptions(learnerAssignments.value, (la) => formatLearnerDetailsStatus(la, syStatus));
});

const hasActiveTeacherFilters = computed(() =>
  Boolean(
    teacherSearchQuery.value.trim() ||
    teacherCenterFilter.value ||
    teacherLevelFilter.value ||
    teacherStatusFilter.value
  )
);

const hasActiveLearnerFilters = computed(() =>
  Boolean(
    learnerSearchQuery.value.trim() ||
    learnerCenterFilter.value ||
    learnerLevelFilter.value ||
    learnerTeacherFilter.value ||
    learnerStatusFilter.value
  )
);

const filteredTeachers = computed(() => {
  const q = teacherSearchQuery.value.trim().toLowerCase();
  return teacherAssignments.value.filter((ta) => {
    if (q && !String(ta.teacherName || '').toLowerCase().includes(q)) return false;
    if (teacherCenterFilter.value && ta.learningCenterName !== teacherCenterFilter.value) return false;
    if (teacherLevelFilter.value && ta.alsLevel !== teacherLevelFilter.value) return false;
    if (teacherStatusFilter.value && formatTeacherDetailsStatus(ta) !== teacherStatusFilter.value) return false;
    return true;
  });
});

const teacherTotalPages = computed(() =>
  Math.max(1, Math.ceil(filteredTeachers.value.length / teacherRowsPerPage.value))
);

const paginatedTeachers = computed(() => {
  const start = (teacherPage.value - 1) * teacherRowsPerPage.value;
  return filteredTeachers.value.slice(start, start + teacherRowsPerPage.value);
});

const filteredLearners = computed(() => {
  const q = learnerSearchQuery.value.trim().toLowerCase();
  const syStatus = detailsData.value?.schoolYear?.status;
  return learnerAssignments.value.filter((la) => {
    if (q) {
      const nameMatch = String(la.learnerName || '').toLowerCase().includes(q);
      const lrnMatch = String(la.lrn || '').toLowerCase().includes(q);
      if (!nameMatch && !lrnMatch) return false;
    }
    if (learnerCenterFilter.value && la.learningCenterName !== learnerCenterFilter.value) return false;
    if (learnerLevelFilter.value && la.level !== learnerLevelFilter.value) return false;
    if (learnerTeacherFilter.value && la.teacherName !== learnerTeacherFilter.value) return false;
    if (learnerStatusFilter.value && formatLearnerDetailsStatus(la, syStatus) !== learnerStatusFilter.value) return false;
    return true;
  });
});

const learnerTotalPages = computed(() =>
  Math.max(1, Math.ceil(filteredLearners.value.length / learnerRowsPerPage.value))
);

const paginatedLearners = computed(() => {
  const start = (learnerPage.value - 1) * learnerRowsPerPage.value;
  return filteredLearners.value.slice(start, start + learnerRowsPerPage.value);
});

function clearTeacherFilters() {
  teacherSearchQuery.value = '';
  teacherCenterFilter.value = '';
  teacherLevelFilter.value = '';
  teacherStatusFilter.value = '';
  teacherPage.value = 1;
}

function clearLearnerFilters() {
  learnerSearchQuery.value = '';
  learnerCenterFilter.value = '';
  learnerLevelFilter.value = '';
  learnerTeacherFilter.value = '';
  learnerStatusFilter.value = '';
  learnerPage.value = 1;
}

watch(
  [teacherSearchQuery, teacherCenterFilter, teacherLevelFilter, teacherStatusFilter, teacherRowsPerPage],
  () => {
    teacherPage.value = 1;
  }
);

watch(
  [learnerSearchQuery, learnerCenterFilter, learnerLevelFilter, learnerTeacherFilter, learnerStatusFilter, learnerRowsPerPage],
  () => {
    learnerPage.value = 1;
  }
);

async function loadDetails() {
  loading.value = true;
  loadError.value = '';
  try {
    const res = await getSchoolYearDetails(route.params.id);
    detailsData.value = res.data;
    if (res.data?.schoolYear?.name) {
      document.title = `School Year ${res.data.schoolYear.name} | ALS LMS Admin`;
    }
  } catch (err) {
    detailsData.value = null;
    loadError.value = err.response?.data?.error || 'Failed to load school year details.';
  } finally {
    loading.value = false;
  }
}

watch(
  () => route.params.id,
  (newId, oldId) => {
    if (newId && newId !== oldId) {
      activeTab.value = 'teachers';
      clearTeacherFilters();
      clearLearnerFilters();
      loadDetails();
    }
  }
);

onMounted(() => {
  loadDetails();
});
</script>

<style scoped>
.sy-details-page {
  padding-bottom: 2.5rem;
}

.btn-back-outline {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  background: #ffffff;
  color: #092440;
  border: 1px solid #cbd5e1;
  text-decoration: none;
  font-weight: 600;
}

.btn-back-outline:hover {
  background: #f8fafc;
  border-color: #94a3b8;
  color: #092440;
}

.sy-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 1.35rem 1.5rem;
  margin-bottom: 1.25rem;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.04);
}

.details-meta-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
  gap: 0.75rem;
}

.details-meta-item {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 0.7rem 0.9rem;
}

.sy-stat-label {
  display: block;
  font-size: 0.76rem;
  color: #64748b;
  font-weight: 600;
  margin-bottom: 0.25rem;
}

.sy-details-tabs {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
  margin-bottom: 1rem;
}

.sy-filter-tab {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.45rem 0.9rem;
  border: 1px solid transparent;
  border-radius: 8px;
  background: #f1f5f9;
  color: #475569;
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s ease;
}

.sy-filter-tab:hover {
  background: #e2e8f0;
  color: #092440;
}

.sy-filter-tab.active {
  background: #103C78;
  color: #ffffff;
}

.sy-tab-count {
  font-size: 0.72rem;
  font-weight: 700;
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.08);
  color: inherit;
}

.sy-filter-tab.active .sy-tab-count {
  background: rgba(255, 255, 255, 0.25);
  color: #ffffff;
}

/* Common Filter Card (Matches TeachersView & LearnersView) */
.std-filter-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 1rem 1.25rem;
  margin-bottom: 1.25rem;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.04);
}

.std-filter-row {
  display: flex;
  align-items: flex-end;
  gap: 14px;
  flex-wrap: wrap;
  width: 100%;
}

.std-filter-field {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  min-width: 165px;
}

.std-filter-search {
  flex: 1;
  min-width: 220px;
}

.std-filter-label {
  font-size: 0.75rem;
  font-weight: 600;
  color: #475569;
  line-height: 1.2;
}

.std-filter-select,
.std-search-input {
  width: 100%;
  height: 42px;
  min-height: 42px;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  font-size: 0.875rem;
  color: #092440;
  background-color: #ffffff;
  box-sizing: border-box;
}

.std-filter-select {
  padding: 0 2rem 0 0.75rem;
}

.std-search-wrap {
  position: relative;
  display: flex;
  align-items: center;
  width: 100%;
}

.std-search-icon {
  position: absolute;
  left: 0.75rem;
  color: #64748b;
  pointer-events: none;
}

.std-search-input {
  padding: 0 0.75rem 0 2.2rem;
}

.std-filter-action {
  display: flex;
  align-items: flex-end;
  flex-shrink: 0;
}

.std-filter-action :deep(.btn-clear-filters) {
  height: 40px;
  min-height: 40px;
}

.sy-details-table-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.75rem 1.25rem;
  border-bottom: 1px solid var(--color-border-light);
  background: #ffffff;
}

.sy-details-count-label {
  font-size: 0.825rem;
  font-weight: 500;
  color: var(--color-text-secondary);
}

.sy-details-learner-table th,
.sy-details-learner-table td {
  vertical-align: middle;
}

.sy-details-learner-table .col-learner {
  min-width: 200px;
}

.sy-details-learner-table .col-lrn {
  width: 125px;
  white-space: nowrap;
}

.sy-details-learner-table .col-level {
  width: 145px;
  white-space: nowrap;
}

.sy-details-learner-table .col-clc {
  min-width: 140px;
}

.sy-details-learner-table .col-teacher {
  min-width: 165px;
  white-space: nowrap;
}

.sy-details-learner-table .col-status {
  width: 155px;
  white-space: nowrap;
}

.sy-cont-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0.22rem 0.65rem;
  border-radius: 9999px;
  font-size: 0.75rem;
  font-weight: 600;
  white-space: nowrap;
}

.sy-cont-active,
.sy-cont-continuing {
  background: #dcfce7;
  color: #166534;
}

.sy-cont-completer {
  background: #dbeafe;
  color: #1e40af;
}

.sy-cont-inactive {
  background: #f1f5f9;
  color: #475569;
}

.sy-details-learner-table .col-actions {
  width: 145px;
  white-space: nowrap;
}

.btn-restore-inline {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  padding: 0.3rem 0.7rem;
  border-radius: 7px;
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
  background: #ecfdf5;
  color: #16a34a;
  border: 1px solid #bbf7d0;
  transition: background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease;
}

.btn-restore-inline:hover {
  background: #dcfce7;
  color: #15803d;
  border-color: #86efac;
}

.sy-enrolled-pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0.22rem 0.65rem;
  border-radius: 9999px;
  font-size: 0.75rem;
  font-weight: 600;
  background: #f1f5f9;
  color: #475569;
  white-space: nowrap;
}

.restore-info-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.6rem;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 0.75rem;
  margin-bottom: 0.85rem;
  text-align: left;
}

@media (max-width: 520px) {
  .restore-info-grid {
    grid-template-columns: 1fr;
  }
}

.restore-info-item {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}

.restore-info-label {
  font-size: 0.7rem;
  font-weight: 600;
  color: #64748b;
  text-transform: uppercase;
  letter-spacing: 0.03em;
}

.restore-info-val {
  font-size: 0.84rem;
  color: #092440;
}

.restore-assignment-section {
  text-align: left;
}

.restore-section-title {
  font-size: 0.8rem;
  font-weight: 700;
  color: #092440;
  margin-bottom: 0.55rem;
}

.restore-field {
  margin-bottom: 0.65rem;
}

.restore-field-label {
  display: block;
  font-size: 0.78rem;
  font-weight: 600;
  color: #475569;
  margin-bottom: 0.25rem;
}

.restore-field-hint {
  margin: 0.3rem 0 0;
  font-size: 0.76rem;
  color: #b45309;
}

.restore-form-error {
  margin: 0.5rem 0 0;
  font-size: 0.8rem;
  font-weight: 600;
  color: #dc2626;
}
</style>
