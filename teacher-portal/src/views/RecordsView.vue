<template>
  <div class="page-container records-page">
    <!-- ============================================================ -->
    <!-- VIEW 1: MAIN RECORDS LIST (ASSIGNED LEARNERS)                -->
    <!-- ============================================================ -->
    <template v-if="!selectedLearner">
      <!-- Standardized Page Header -->
      <PageHeader
        title="Records"
        description="Learner performance records across all your learning centers."
        :breadcrumbs="[
          { label: 'Dashboard', to: '/dashboard' },
          { label: 'Records' },
        ]"
      />

      <!-- Error Banner -->
      <div v-if="learnersError" class="records-error-banner" role="alert">
        <span>{{ learnersError }}</span>
        <button type="button" class="btn-retry-inline" @click="loadTeacherLearners">Retry</button>
      </div>

      <!-- Separate Filter Container -->
      <div class="records-standalone-filter-card">
        <div class="records-standalone-filter-row">
          <div class="records-sy-wrap">
            <SchoolYearFilter
              v-model="selectedSchoolYearId"
              @active-loaded="(sy) => (activeSchoolYearId = String(sy.id))"
              @change="onSchoolYearChange"
            />
          </div>

          <div class="records-search-field">
            <label class="records-filter-label" for="records-learner-search">Search Learners</label>
            <div class="learners-search-wrap learners-search-wrap-full">
              <svg class="search-input-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="11" cy="11" r="8"/>
                <line x1="21" y1="21" x2="16.65" y2="16.65"/>
              </svg>
              <input
                id="records-learner-search"
                v-model="learnersSearchQuery"
                type="text"
                placeholder="Search learner name or LRN..."
                class="records-search-input with-icon records-search-input-full"
              />
            </div>
          </div>

          <div class="records-clear-action">
            <ClearFiltersButton @click="clearLearnersFilters" />
          </div>
        </div>
      </div>

      <!-- Assigned Learners Container -->
      <div class="records-table-card">
        <div class="table-card-top-bar">
          <div class="section-heading-left">
            <h3 class="records-card-title">Assigned Learners</h3>
          </div>

          <span class="learner-count-badge">
            {{ filteredAssignedLearners.length }} {{ filteredAssignedLearners.length === 1 ? 'Learner' : 'Learners' }}
          </span>
        </div>

        <div class="table-wrapper">
          <table class="data-table assigned-learners-table">
            <thead>
              <tr>
                <th class="col-th-index">#</th>
                <th class="col-th-name">Learner Name</th>
                <th class="col-th-lrn">LRN</th>
                <th class="col-th-level">ALS Level</th>
                <th class="col-th-center">Learning Center</th>
                <th class="col-th-action">Action</th>
              </tr>
            </thead>
            <tbody>
              <template v-if="!loadingLearners && filteredAssignedLearners.length > 0">
                <tr
                  v-for="(learner, idx) in filteredAssignedLearners"
                  :key="learner.id"
                  class="learner-selectable-row"
                  @click="selectLearnerForRecords(learner)"
                >
                  <td class="col-num">{{ idx + 1 }}</td>
                  <td class="col-learner-name">
                    <span class="learner-name-text">{{ learner.name }}</span>
                  </td>
                  <td class="col-lrn-text">{{ learner.lrn || '—' }}</td>
                  <td class="table-cell-als-level">{{ formatAlsLevel(learner.level) }}</td>
                  <td class="col-center-text">{{ learner.learningCenter || '—' }}</td>
                  <td class="col-td-action">
                    <button
                      type="button"
                      class="btn-chevron-action"
                      title="Open Learner Records"
                      aria-label="Open Learner Records"
                      @click.stop="selectLearnerForRecords(learner)"
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                        <polyline points="9 18 15 12 9 6"/>
                      </svg>
                    </button>
                  </td>
                </tr>
              </template>

              <tr v-else>
                <td colspan="6" class="no-records-msg">
                  <div class="empty-table-state">
                    <template v-if="loadingLearners">
                      <span>Loading assigned learners...</span>
                    </template>
                    <template v-else-if="isAnyLearnerFilterActive">
                      <span class="empty-state-heading">No matching learners found</span>
                      <span>No assigned learners match your current filter or search criteria.</span>
                    </template>
                    <template v-else>
                      <span class="empty-state-heading">No assigned learners yet</span>
                      <span>Learners assigned to your learning centers will appear here.</span>
                    </template>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </template>

    <!-- ============================================================ -->
    <!-- VIEW 2: INDIVIDUAL LEARNER RECORDS                           -->
    <!-- ============================================================ -->
    <template v-else>
      <!-- Top Navigation Bar: Breadcrumb + Back to Records -->
      <div class="learner-records-topbar">
        <nav class="page-breadcrumbs" aria-label="Breadcrumb">
          <ol class="breadcrumbs-list">
            <li class="breadcrumb-item">
              <router-link to="/dashboard" class="breadcrumb-link">Dashboard</router-link>
              <span class="breadcrumb-separator">/</span>
            </li>
            <li class="breadcrumb-item">
              <button
                type="button"
                class="breadcrumb-link-btn"
                @click="backToRecordsList"
              >
                Records
              </button>
              <span class="breadcrumb-separator">/</span>
            </li>
            <li class="breadcrumb-item">
              <span class="breadcrumb-current">Learner Records</span>
            </li>
          </ol>
        </nav>

        <div class="records-topbar-actions">
          <button
            v-if="reportReturnPath"
            type="button"
            class="btn-back-to-records"
            @click="backToPreviousReport"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <line x1="19" y1="12" x2="5" y2="12"/>
              <polyline points="12 19 5 12 12 5"/>
            </svg>
            <span>Back to Report</span>
          </button>

          <button
            type="button"
            class="btn-back-to-records"
            @click="backToRecordsList"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <line x1="19" y1="12" x2="5" y2="12"/>
              <polyline points="12 19 5 12 12 5"/>
            </svg>
            <span>Back to Records</span>
          </button>
        </div>
      </div>

      <!-- Learner Information Card with + Add Record at upper-right -->
      <div class="learner-info-header-card">
        <div class="learner-info-top-row">
          <div class="learner-identity-group">
            <div class="learner-identity-text">
              <div class="learner-title-row">
                <h2 class="selected-learner-title">{{ selectedLearner.name }}</h2>
                <span
                  v-if="selectedSchoolYearLabel"
                  class="sy-context-pill"
                  :class="isArchivedSchoolYear ? 'is-archived' : 'is-active'"
                >
                  <span class="sy-pill-dot"></span>
                  <span>{{ selectedSchoolYearLabel }}</span>
                </span>
              </div>
              <p class="selected-learner-subtitle">Individual learning module performance records</p>
            </div>
          </div>

          <button
            v-if="!isArchivedSchoolYear"
            type="button"
            class="btn-add-record"
            @click="openAddRecordModal(selectedLearner)"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <line x1="12" y1="5" x2="12" y2="19"/>
              <line x1="5" y1="12" x2="19" y2="12"/>
            </svg>
            <span>Add Record</span>
          </button>
        </div>

        <div class="learner-meta-strip">
          <div class="learner-meta-item">
            <span class="meta-item-label">LRN</span>
            <span class="meta-item-value">{{ selectedLearner.lrn || '—' }}</span>
          </div>
          <div class="learner-meta-item">
            <span class="meta-item-label">ALS Level</span>
            <span class="meta-item-value">{{ formatAlsLevel(selectedLearner.level) }}</span>
          </div>
          <div class="learner-meta-item">
            <span class="meta-item-label">Learning Center</span>
            <span class="meta-item-value">{{ selectedLearner.learningCenter || '—' }}</span>
          </div>
          <div class="learner-meta-item">
            <span class="meta-item-label">Assigned Teacher</span>
            <span class="meta-item-value">{{ selectedLearner.assignedTeacher || '—' }}</span>
          </div>
        </div>
      </div>

      <!-- Error Banner for Learner Records -->
      <div v-if="recordsError" class="records-error-banner" role="alert">
        <span>{{ recordsError }}</span>
        <button type="button" class="btn-retry-inline" @click="fetchRecordsForSelectedLearner">Retry</button>
      </div>

      <!-- Learning Records Section -->
      <div class="records-table-card">
        <div class="table-card-top-bar">
          <div>
            <h3 class="records-card-title">Learning Records</h3>
          </div>

          <div class="records-filter-bar">
            <div class="learners-search-wrap">
              <svg class="search-input-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="11" cy="11" r="8"/>
                <line x1="21" y1="21" x2="16.65" y2="16.65"/>
              </svg>
              <input
                v-model="recordsSearchQuery"
                type="text"
                placeholder="Search learning strand code or module title..."
                class="records-search-input with-icon"
              />
            </div>

            <span class="learner-count-badge">
              {{ filteredLearnerRecords.length }} {{ filteredLearnerRecords.length === 1 ? 'Record' : 'Records' }}
            </span>
          </div>
        </div>

        <div class="table-wrapper">
          <table class="data-table">
            <thead>
              <tr>
                <th style="width: 50px;">#</th>
                <th style="width: 190px; min-width: 175px; text-align: left; white-space: nowrap;">Learning Strand Code</th>
                <th style="text-align: left;">Module Title</th>
                <th style="width: 130px; text-align: left;">Pre-Test Score</th>
                <th style="width: 130px; text-align: left;">Post-Test Score</th>
                <th style="width: 125px; text-align: left;">Status</th>
                <th style="width: 140px; text-align: left;">Date Completed</th>
                <th style="text-align: right; width: 130px;">Action</th>
              </tr>
            </thead>
            <tbody>
              <template v-if="!loading && filteredLearnerRecords.length > 0">
                <tr v-for="(rec, idx) in filteredLearnerRecords" :key="rec.id">
                  <td class="col-num">{{ idx + 1 }}</td>
                  <td class="col-mod-code">{{ rec.moduleCode || '—' }}</td>
                  <td class="col-mod-title">{{ rec.moduleTitle }}</td>
                  <td>
                    <span class="score-number-val">
                      {{ rec.preTestScore != null ? (rec.preTestTotal ? `${rec.preTestScore}/${rec.preTestTotal}` : `${rec.preTestScore}`) : '—' }}
                    </span>
                  </td>
                  <td>
                    <span class="score-number-val post-val">
                      {{ rec.postTestScore != null ? (rec.postTestTotal ? `${rec.postTestScore}/${rec.postTestTotal}` : `${rec.postTestScore}`) : '—' }}
                    </span>
                  </td>
                  <td>
                    <span class="status-badge-cell" :class="moduleStatusClass(rec.assessment || rec.moduleStatus)">
                      <span class="dot-indicator"></span>
                      <span>{{ rec.assessment || rec.moduleStatus }}</span>
                    </span>
                  </td>
                  <td class="col-date-text">
                    {{ rec.dateFinished || rec.dateCompleted || (rec.dateStarted ? rec.dateStarted : '—') }}
                  </td>
                  <td style="text-align: right;">
                    <div class="record-actions-wrap">
                      <button
                        type="button"
                        class="record-icon-btn btn-view-act"
                        title="View"
                        aria-label="View Record"
                        @click="openViewRecordModal(rec)"
                      >
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                          <circle cx="12" cy="12" r="3" />
                        </svg>
                      </button>
                      <button
                        v-if="!isArchivedSchoolYear"
                        type="button"
                        class="record-icon-btn btn-edit-act"
                        title="Edit"
                        aria-label="Edit Record"
                        @click="openEditRecordModal(rec)"
                      >
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                          <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                          <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                        </svg>
                      </button>
                      <button
                        v-if="!isArchivedSchoolYear"
                        type="button"
                        class="record-icon-btn btn-delete-act"
                        title="Delete"
                        aria-label="Delete Record"
                        @click="confirmDeleteRecord(rec)"
                      >
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                          <polyline points="3 6 5 6 21 6" />
                          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                        </svg>
                      </button>
                    </div>
                  </td>
                </tr>
              </template>

              <tr v-else>
                <td colspan="8" class="no-records-msg">
                  <div class="empty-table-state">
                    <template v-if="loading">
                      <span>Loading learning records...</span>
                    </template>
                    <template v-else-if="recordsSearchQuery.trim()">
                      <span class="empty-state-heading">No matching module records</span>
                      <span>No learning records match "{{ recordsSearchQuery.trim() }}".</span>
                    </template>
                    <template v-else>
                      <span class="empty-state-heading">No learning records yet</span>
                      <span v-if="isArchivedSchoolYear">This learner has no recorded module performance records for this archived school year.</span>
                      <span v-else>This learner does not have any module performance records yet. Click "+ Add Record" above to record one.</span>
                    </template>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </template>

    <!-- ============================================================ -->
    <!-- MODAL: VIEW LEARNER RECORD (READ-ONLY)                       -->
    <!-- ============================================================ -->
    <div v-if="viewingRecord" class="modal-overlay record-view-overlay" @click.self="viewingRecord = null">
      <div class="modal-box record-details-modal">
        <div class="modal-header">
          <div>
            <h2 class="modal-title-text">Learner Record</h2>
            <p class="modal-sub-text">{{ viewingRecord.learnerName }} &bull; {{ viewingRecord.lrn }}</p>
          </div>
          <button type="button" class="modal-close-btn" aria-label="Close" @click="viewingRecord = null">&times;</button>
        </div>

        <div class="record-modal-body">
          <!-- Learner Information -->
          <div class="modal-section-card">
            <h4 class="section-h4">Learner Information</h4>
            <div class="info-two-col">
              <div>
                <span class="summary-label">Name</span>
                <strong class="summary-value">{{ viewingRecord.learnerName }}</strong>
              </div>
              <div>
                <span class="summary-label">LRN</span>
                <span class="summary-value">{{ viewingRecord.lrn || '—' }}</span>
              </div>
              <div>
                <span class="summary-label">Learning Center</span>
                <span class="summary-value">{{ viewingRecord.centerName || viewingRecord.learningCenter || '—' }}</span>
              </div>
              <div v-if="viewingRecord.schoolYearName || selectedSchoolYearObj?.name">
                <span class="summary-label">School Year</span>
                <span class="summary-value">SY {{ viewingRecord.schoolYearName || selectedSchoolYearObj?.name }}</span>
              </div>
            </div>
          </div>

          <!-- Module Information -->
          <div class="modal-section-card">
            <h4 class="section-h4">Module Information</h4>
            <div class="info-two-col">
              <div>
                <span class="summary-label">Module Title</span>
                <strong class="summary-value">{{ viewingRecord.moduleTitle }}</strong>
              </div>
              <div>
                <span class="summary-label">Learning Strand</span>
                <span class="summary-value">{{ viewingRecord.strandName || '—' }}</span>
              </div>
              <div>
                <span class="summary-label">Learning Strand Code</span>
                <strong class="summary-value">{{ viewingRecord.moduleCode || '—' }}</strong>
              </div>
              <div>
                <span class="summary-label">ALS Level</span>
                <span class="summary-value">{{ formatAlsLevel(viewingRecord.level) }}</span>
              </div>
              <div>
                <span class="summary-label">Date Started</span>
                <span class="summary-value">{{ viewingRecord.dateStarted || '—' }}</span>
              </div>
              <div>
                <span class="summary-label">Date Finished</span>
                <span class="summary-value">{{ viewingRecord.dateFinished || viewingRecord.dateCompleted || '—' }}</span>
              </div>
              <div>
                <span class="summary-label">Teacher's Assessment</span>
                <span class="status-badge-cell" :class="moduleStatusClass(viewingRecord.assessment || viewingRecord.moduleStatus)">
                  <span class="dot-indicator"></span>
                  <span>{{ viewingRecord.assessment || viewingRecord.moduleStatus }}</span>
                </span>
              </div>
              <div v-if="viewingRecord.recordedByName">
                <span class="summary-label">Recorded By</span>
                <span class="summary-value">{{ viewingRecord.recordedByName }}</span>
              </div>
              <div v-if="viewingRecord.updatedByName">
                <span class="summary-label">Last Updated By</span>
                <span class="summary-value">{{ viewingRecord.updatedByName }}</span>
              </div>
            </div>
          </div>

          <!-- Assessment Results (NUMBER VALUES: e.g. 8/20, 15/25) -->
          <div class="modal-section-card">
            <h4 class="section-h4">Assessment Results</h4>
            <div class="scores-highlight-grid">
              <div class="score-card-box">
                <span class="score-card-lbl">Pre-Test Score</span>
                <span class="score-card-num pre">
                  {{ viewingRecord.preTestScore != null ? (viewingRecord.preTestTotal ? `${viewingRecord.preTestScore}/${viewingRecord.preTestTotal}` : `${viewingRecord.preTestScore}`) : 'Not taken' }}
                </span>
              </div>
              <div class="score-card-box">
                <span class="score-card-lbl">Post-Test Score</span>
                <span class="score-card-num post">
                  {{ viewingRecord.postTestScore != null ? (viewingRecord.postTestTotal ? `${viewingRecord.postTestScore}/${viewingRecord.postTestTotal}` : `${viewingRecord.postTestScore}`) : 'Not taken' }}
                </span>
              </div>
            </div>
          </div>

          <!-- Other Related Activities Accomplished -->
          <div class="modal-section-card">
            <h4 class="section-h4">Other Related Activities Accomplished</h4>
            <div class="activities-display-card">
              {{ viewingRecord.otherActivities || 'No related activities recorded.' }}
            </div>
          </div>

          <!-- Uploaded Outputs -->
          <div class="modal-section-card">
            <h4 class="section-h4">Uploaded Outputs</h4>
            <div v-if="viewingRecord.uploadedOutputs" class="output-preview-card">
              <div class="output-preview-icon">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#103C78" stroke-width="2">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                  <polyline points="14 2 14 8 20 8"/>
                </svg>
              </div>
              <div class="output-preview-meta">
                <span class="output-name">{{ viewingRecord.uploadedOutputs }}</span>
                <span class="output-sub">Learner submitted worksheet output file</span>
              </div>
            </div>
            <div v-else class="empty-output-box">
              <span>No output image or file uploaded.</span>
            </div>
          </div>

          <!-- Teacher Remarks -->
          <div class="modal-section-card">
            <h4 class="section-h4">Teacher Remarks</h4>
            <div class="remarks-display-bubble">
              {{ viewingRecord.remarks || 'No teacher remarks recorded yet.' }}
            </div>
          </div>
        </div>

        <div class="modal-actions-footer">
          <button type="button" class="btn btn-secondary" @click="viewingRecord = null">
            Close
          </button>
        </div>
      </div>
    </div>

    <!-- ============================================================ -->
    <!-- MODAL: EDIT LEARNER RECORD                                   -->
    <!-- ============================================================ -->
    <EditLearnerRecordModal
      v-if="!isArchivedSchoolYear"
      :record="editingRecord"
      :fallback-learner-name="selectedLearner?.name || ''"
      :saving="savingRecord"
      :error-message="editFormError"
      :school-year-start-date="activeSchoolYearDates.startDate"
      :school-year-end-date="activeSchoolYearDates.endDate"
      @close="editingRecord = null"
      @save="saveEditedRecord"
      @clear-error="editFormError = ''"
      @validation-error="(msg) => { if (msg) showToast(msg, 'error'); }"
    />

    <!-- ============================================================ -->
    <!-- MODAL: ADD LEARNER RECORD                                    -->
    <!-- ============================================================ -->
    <AddLearnerRecordModal
      v-if="!isArchivedSchoolYear"
      v-model="isAddingRecord"
      :mode="addRecordMode"
      :record="newRecord"
      :fallback-learner-name="selectedLearner?.name || ''"
      :saving="savingRecord"
      :error-message="addFormError"
      :school-year-start-date="activeSchoolYearDates.startDate"
      :school-year-end-date="activeSchoolYearDates.endDate"
      @close="closeAddRecordModal"
      @save="saveNewRecord"
      @clear-error="addFormError = ''"
      @validation-error="(msg) => msg && showToast(msg, 'error')"
    />
    <!-- Delete Learner Record Confirmation Card -->
    <DeleteConfirmModal
      v-if="!isArchivedSchoolYear"
      :show="showDeleteRecordModal"
      title="Delete Learner Record"
      :message="deleteRecordConfirmMessage"
      confirm-text="Delete Record"
      :loading="deletingRecordBusy"
      @confirm="executeDeleteRecord"
      @cancel="cancelDeleteRecord"
    />
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted, onBeforeUnmount, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useTeacherSession } from '../composables/useTeacherSession.js';
import { useClcData } from '../composables/useClcData.js';
import { useToast } from '../composables/useToast.js';
import PageHeader from '../components/PageHeader.vue';
import ClearFiltersButton from '../components/ClearFiltersButton.vue';
import AddLearnerRecordModal from '../components/AddLearnerRecordModal.vue';
import EditLearnerRecordModal from '../components/EditLearnerRecordModal.vue';
import DeleteConfirmModal from '../components/DeleteConfirmModal.vue';
import { deriveModuleCodeFromStrand } from '../utils/alsFormatters.js';
import { getAssignedLearners, getLearner } from '../api/learners.js';
import { getSchoolYears } from '../api/schoolYears.js';
import SchoolYearFilter from '../components/SchoolYearFilter.vue';
import { getRecords, getRecordContext, createRecord, updateRecord, deleteRecord } from '../api/records.js';

const route = useRoute();
const router = useRouter();
const { teacherId, assignedCenters, assignedLevelOptions } = useTeacherSession();
const { showToast } = useToast();

// Reactive Filter States (Preserved when navigating into and back from Learner Records)
const filterLearningCenter = ref('');
const filterProgramLevel = ref('');
const filterLearnerId = ref('');
const learnersSearchQuery = ref('');

// When learning center changes or assigned levels change, ensure filterProgramLevel remains valid
watch(filterLearningCenter, () => {
  if (filterProgramLevel.value && !assignedLevelOptions.value.includes(filterProgramLevel.value)) {
    filterProgramLevel.value = '';
  }
});

watch(assignedLevelOptions, (newOpts) => {
  if (filterProgramLevel.value && !newOpts.includes(filterProgramLevel.value)) {
    filterProgramLevel.value = '';
  }
}, { immediate: true });

// Individual Learner Selection & Records State
const selectedLearnerId = ref(null);
const recordsSearchQuery = ref('');
const records = ref([]);
const loading = ref(false);
const recordsError = ref('');

// Assigned Learners State
const assignedLearnersList = ref([]);
const loadingLearners = ref(false);
const learnersError = ref('');
const assignedLearners = computed(() => assignedLearnersList.value);

function formatAlsLevel(levelVal) {
  if (!levelVal) return 'A&E Elementary';
  const norm = String(levelVal).toLowerCase().trim();
  if (norm.includes('junior') || norm.includes('jhs') || norm.includes('sec')) {
    return 'A&E Junior High';
  }
  return 'A&E Elementary';
}

// Available Learning Centers (assigned to logged-in teacher only)
const availableLearningCenters = computed(() => {
  const centers = [];
  const seen = new Set();
  if (Array.isArray(assignedCenters.value)) {
    for (const c of assignedCenters.value) {
      if (c.name && c.name !== '—' && !seen.has(c.name)) {
        seen.add(c.name);
        centers.push({ id: c.id, name: c.name });
      }
    }
  }
  if (Array.isArray(assignedLearnersList.value)) {
    for (const l of assignedLearnersList.value) {
      const cName = l.learningCenter || l.centerName;
      if (cName && cName !== '—' && !seen.has(cName)) {
        seen.add(cName);
        centers.push({ id: l.learningCenterId || cName, name: cName });
      }
    }
  }
  return centers;
});

// Filtered Assigned Learners for the main Records table
const filteredAssignedLearners = computed(() => {
  let list = assignedLearnersList.value || [];

  const q = learnersSearchQuery.value.trim().toLowerCase();
  if (q) {
    list = list.filter(
      (l) =>
        (l.name && l.name.toLowerCase().includes(q)) ||
        (l.lrn && l.lrn.toLowerCase().includes(q))
    );
  }

  return list;
});

const isAnyLearnerFilterActive = computed(() => {
  return Boolean(learnersSearchQuery.value.trim());
});

// Currently selected learner object for Individual Learner Records view
const directLoadedLearner = ref(null);
const selectedLearner = computed(() => {
  if (!selectedLearnerId.value) return null;
  const fromList = assignedLearnersList.value.find(
    (l) => Number(l.id) === Number(selectedLearnerId.value)
  );
  if (fromList) return fromList;
  if (directLoadedLearner.value && Number(directLoadedLearner.value.id) === Number(selectedLearnerId.value)) {
    return directLoadedLearner.value;
  }
  return null;
});

// Aggregate records across all assigned CLCs (for fallback and local sync)
const clcDataInstances = computed(() => {
  const slugs = (assignedCenters.value || []).map((c) => c.slug);
  if (!slugs.includes('_standalone-modules')) {
    slugs.push('_standalone-modules');
  }
  return slugs;
});

function findClcDataForRecord(recordId) {
  for (const slug of clcDataInstances.value) {
    const clcData = useClcData(slug);
    const found = clcData.records.value.find(
      (r) => r.id === recordId || String(r.id) === String(recordId)
    );
    if (found) return clcData;
  }
  const defaultSlug = assignedCenters.value?.[0]?.slug || '_standalone-modules';
  return useClcData(defaultSlug);
}

// Fetch records strictly for the selected learner by unique database ID
async function fetchRecordsForSelectedLearner() {
  if (!selectedLearnerId.value) {
    records.value = [];
    return;
  }

  loading.value = true;
  recordsError.value = '';
  const targetId = Number(selectedLearnerId.value);

  try {
    const tid = teacherId.value;
    const params = {
      teacherId: tid || undefined,
      learnerId: targetId,
      schoolYearId: selectedSchoolYearId.value || undefined,
    };
    const { data } = await getRecords(params);
    if (Array.isArray(data)) {
      // Strictly filter by unique database ID and deduplicate by record ID / module key
      const seenKeys = new Set();
      const uniqueLearnerRecords = [];
      for (const r of data) {
        if (Number(r.learnerId) !== targetId) continue;
        const dedupeKey = r.moduleId
          ? `${targetId}_mod_${r.moduleId}`
          : `${targetId}_title_${String(r.moduleTitle || '').trim().toLowerCase()}_${r.id}`;
        if (!seenKeys.has(dedupeKey)) {
          seenKeys.add(dedupeKey);
          uniqueLearnerRecords.push(r);
        }
      }
      records.value = uniqueLearnerRecords;
    } else {
      records.value = [];
    }
  } catch (err) {
    console.error('Could not fetch records from backend:', err);
    recordsError.value = err.response?.data?.error || 'Unable to load learning records for this learner.';
    records.value = [];
  } finally {
    loading.value = false;
  }
}

// Filtered records for the selected learner
const filteredLearnerRecords = computed(() => {
  if (!selectedLearnerId.value) return [];
  const targetId = Number(selectedLearnerId.value);
  let list = (records.value || []).filter((r) => Number(r.learnerId) === targetId);

  const q = recordsSearchQuery.value.trim().toLowerCase();
  if (q) {
    list = list.filter((r) =>
      (r.moduleTitle && r.moduleTitle.toLowerCase().includes(q)) ||
      (r.moduleCode && r.moduleCode.toLowerCase().includes(q))
    );
  }
  return list;
});

function buildPreservedQuery(extra = {}) {
  const q = {};
  if (selectedSchoolYearId.value) {
    q.schoolYearId = String(selectedSchoolYearId.value);
  }
  const searchVal = learnersSearchQuery.value.trim();
  if (searchVal) {
    q.q = searchVal;
  }
  return { ...q, ...extra };
}

function selectLearnerForRecords(learner) {
  if (!learner || !learner.id) return;
  selectedLearnerId.value = Number(learner.id);
  directLoadedLearner.value = learner;
  recordsSearchQuery.value = '';
  const targetPath = `/dashboard/records/${learner.id}`;
  const query = buildPreservedQuery();
  router.push({ path: targetPath, query }).catch(() => {});
  fetchRecordsForSelectedLearner();
}

function backToRecordsList() {
  selectedLearnerId.value = null;
  directLoadedLearner.value = null;
  recordsSearchQuery.value = '';
  recordsError.value = '';
  const query = buildPreservedQuery();
  router.push({ path: '/dashboard/records', query }).catch(() => {});
}

function clearFilters() {
  learnersSearchQuery.value = '';
}

function moduleStatusClass(status) {
  switch (status) {
    case 'Mastered':
      return 'status-mastered';
    case 'In Progress':
      return 'status-in-progress';
    case 'Not Mastered':
      return 'status-not-mastered';
    case 'Not Started':
    default:
      return 'status-not-started';
  }
}

// View & Edit Modals
const viewingRecord = ref(null);
const editingRecord = ref(null);
const savingRecord = ref(false);
const addFormError = ref('');
const editFormError = ref('');

function showRecordsSuccessBanner(msg) {
  showToast(msg, 'success');
}

function formatScoreDisplay(score, total) {
  if (score === null || score === undefined || score === '') {
    return 'Not Taken';
  }
  if (total !== null && total !== undefined && total !== '') {
    return `${score}/${total}`;
  }
  return `${score}`;
}

function openViewRecordModal(record) {
  viewingRecord.value = { ...record };
}

function openEditRecordModal(record) {
  if (isArchivedSchoolYear.value) {
    showToast('Archived school year records are view-only and cannot be edited.', 'error');
    return;
  }
  editFormError.value = '';
  const initialAssessment =
    record.assessment === 'Mastered' || record.assessment === 'Not Mastered'
      ? record.assessment
      : record.moduleStatus === 'Mastered' || record.moduleStatus === 'Not Mastered'
        ? record.moduleStatus
        : '';

  editingRecord.value = {
    ...record,
    learnerName: record.learnerName || selectedLearner.value?.name || '',
    moduleId: record.moduleId || null,
    learningAreaId: record.learningAreaId || null,
    moduleCode: record.moduleCode || '',
    moduleTitle: record.moduleTitle || '',
    strandName: record.strandName || '',
    selfAssessment: '',
    preTestScore: record.preTestScore != null ? record.preTestScore : null,
    preTestTotal: record.preTestTotal != null ? record.preTestTotal : null,
    postTestScore: record.postTestScore != null ? record.postTestScore : null,
    postTestTotal: record.postTestTotal != null ? record.postTestTotal : null,
    dateStarted: record.dateStarted ? String(record.dateStarted).split('T')[0] : '',
    dateFinished: (record.dateFinished || record.dateCompleted)
      ? String(record.dateFinished || record.dateCompleted).split('T')[0]
      : '',
    otherActivities: record.otherActivities || '',
    assessment: initialAssessment,
    moduleStatus: initialAssessment,
    remarks: record.remarks || '',
  };
}

async function saveEditedRecord() {
  if (!editingRecord.value) return;
  if (isArchivedSchoolYear.value) {
    showToast('Archived school year records are view-only and cannot be updated.', 'error');
    editingRecord.value = null;
    return;
  }

  editFormError.value = '';
  const trimmedTitle = String(editingRecord.value.moduleTitle || '').trim();
  const trimmedStrand = String(editingRecord.value.strandName || '').trim();
  const dStart = String(editingRecord.value.dateStarted || '').trim();
  const dEnd = String(editingRecord.value.dateFinished || '').trim();

  const chosenAssessment = (editingRecord.value.assessment || '').trim();
  if (chosenAssessment !== 'Mastered' && chosenAssessment !== 'Not Mastered') {
    editFormError.value = "Please select the ALS Teacher's Assessment (Mastered or Not Mastered).";
    return;
  }

  savingRecord.value = true;

  const updatePayload = {
    schoolYearId: selectedSchoolYearId.value ? Number(selectedSchoolYearId.value) : undefined,
    moduleId: editingRecord.value.moduleId || null,
    learningAreaId: editingRecord.value.learningAreaId || null,
    moduleCode: editingRecord.value.moduleCode || '',
    moduleTitle: trimmedTitle,
    strandName: trimmedStrand,
    selfAssessment: '',
    preTestScore:
      editingRecord.value.preTestScore != null && editingRecord.value.preTestScore !== ''
        ? Number(editingRecord.value.preTestScore)
        : null,
    preTestTotal:
      editingRecord.value.preTestTotal != null && editingRecord.value.preTestTotal !== ''
        ? Number(editingRecord.value.preTestTotal)
        : null,
    postTestScore:
      editingRecord.value.postTestScore != null && editingRecord.value.postTestScore !== ''
        ? Number(editingRecord.value.postTestScore)
        : null,
    postTestTotal:
      editingRecord.value.postTestTotal != null && editingRecord.value.postTestTotal !== ''
        ? Number(editingRecord.value.postTestTotal)
        : null,
    dateStarted: dStart,
    dateFinished: dEnd,
    dateCompleted: dEnd,
    otherActivities: editingRecord.value.otherActivities ? editingRecord.value.otherActivities.trim() : '',
    assessment: chosenAssessment,
    moduleStatus: chosenAssessment,
    remarks: editingRecord.value.remarks ? editingRecord.value.remarks.trim() : '',
  };

  try {
    await updateRecord(editingRecord.value.id, updatePayload);
  } catch (err) {
    console.warn('API update failed:', err);
    const errMsg = err?.response?.data?.error || 'Failed to update learner record. Please try again.';
    editFormError.value = errMsg;
    showToast(errMsg, 'error');
    savingRecord.value = false;
    return;
  } finally {
    savingRecord.value = false;
  }

  // Also sync local clcData
  const clcData = findClcDataForRecord(editingRecord.value.id);
  if (clcData) {
    clcData.updateRecord(editingRecord.value.id, updatePayload);
  }

  editingRecord.value = null;
  await fetchRecordsForSelectedLearner();
  showToast('Learner record updated successfully.', 'success');
}

const showDeleteRecordModal = ref(false);
const deletingRecordTarget = ref(null);
const deletingRecordBusy = ref(false);

const deleteRecordConfirmMessage = computed(() => {
  const rec = deletingRecordTarget.value;
  if (!rec) return 'Are you sure you want to delete this learner record? This action cannot be undone.';
  const learner = rec.learnerName || selectedLearner.value?.name || 'this learner';
  const mod = rec.moduleTitle || 'module';
  return `Are you sure you want to delete the record for ${learner} (${mod})? This action cannot be undone.`;
});

function confirmDeleteRecord(record) {
  if (!record) return;
  if (isArchivedSchoolYear.value) {
    showToast('Archived school year records are view-only and cannot be deleted.', 'error');
    return;
  }
  deletingRecordTarget.value = record;
  showDeleteRecordModal.value = true;
}

function cancelDeleteRecord() {
  if (deletingRecordBusy.value) return;
  showDeleteRecordModal.value = false;
  deletingRecordTarget.value = null;
}

async function executeDeleteRecord() {
  const record = deletingRecordTarget.value;
  if (!record || deletingRecordBusy.value) return;
  if (isArchivedSchoolYear.value) {
    showToast('Archived school year records are view-only and cannot be deleted.', 'error');
    showDeleteRecordModal.value = false;
    deletingRecordTarget.value = null;
    return;
  }
  deletingRecordBusy.value = true;
  try {
    await deleteRecord(record.id);
    const clcData = findClcDataForRecord(record.id);
    if (clcData) {
      clcData.deleteRecord(record.id);
    }
    showDeleteRecordModal.value = false;
    deletingRecordTarget.value = null;
    await fetchRecordsForSelectedLearner();
    showToast('Learner record deleted successfully.', 'success');
  } catch (err) {
    console.warn('API delete failed:', err);
    showToast(
      err?.response?.data?.error || 'Failed to delete learner record. Please try again.',
      'error'
    );
  } finally {
    deletingRecordBusy.value = false;
  }
}

const schoolYearsList = ref([]);
const selectedSchoolYearId = ref(route.query.schoolYearId ? String(route.query.schoolYearId) : '');
const activeSchoolYearId = ref('');
const manualSchoolYearObj = ref(null);
const schoolYearsInitialized = ref(false);

const selectedSchoolYearObj = computed(() => {
  if (selectedSchoolYearId.value) {
    const found = schoolYearsList.value.find(
      (s) => String(s.id) === String(selectedSchoolYearId.value)
    );
    if (found) return found;
  }
  if (
    manualSchoolYearObj.value &&
    (!selectedSchoolYearId.value || String(manualSchoolYearObj.value.id) === String(selectedSchoolYearId.value))
  ) {
    return manualSchoolYearObj.value;
  }
  return null;
});

const isArchivedSchoolYear = computed(() => selectedSchoolYearObj.value?.status === 'ARCHIVED');

const activeSchoolYearDates = computed(() => {
  const sy =
    (selectedSchoolYearObj.value?.status === 'ACTIVE' ? selectedSchoolYearObj.value : null) ||
    schoolYearsList.value.find((s) => s.status === 'ACTIVE') ||
    null;
  return {
    startDate: sy?.startDate ? String(sy.startDate).slice(0, 10) : '',
    endDate: sy?.endDate ? String(sy.endDate).slice(0, 10) : '',
  };
});

const selectedSchoolYearLabel = computed(() => {
  const sy = selectedSchoolYearObj.value;
  if (!sy || !sy.name) return '';
  if (sy.status === 'ARCHIVED') {
    return `SY ${sy.name} — Archived (View Only)`;
  }
  if (sy.status === 'ACTIVE') {
    return `SY ${sy.name} — Active`;
  }
  return `SY ${sy.name} — ${sy.statusLabel || sy.status}`;
});

function syncSchoolYearQueryParam() {
  if (!selectedSchoolYearId.value) return;
  const currentQ = route.query.schoolYearId ? String(route.query.schoolYearId) : '';
  if (currentQ !== String(selectedSchoolYearId.value)) {
    const nextQuery = { ...route.query, schoolYearId: String(selectedSchoolYearId.value) };
    router.replace({ path: route.path, query: nextQuery }).catch(() => {});
  }
}

function clearLearnersFilters() {
  learnersSearchQuery.value = '';
  if (activeSchoolYearId.value) {
    selectedSchoolYearId.value = activeSchoolYearId.value;
    const activeObj = schoolYearsList.value.find((s) => String(s.id) === String(activeSchoolYearId.value));
    if (activeObj) manualSchoolYearObj.value = activeObj;
  }
  const nextQuery = selectedSchoolYearId.value ? { schoolYearId: String(selectedSchoolYearId.value) } : {};
  router.replace({ path: '/dashboard/records', query: nextQuery }).catch(() => {});
  loadTeacherLearners();
}

function onSchoolYearChange(syObj) {
  if (syObj) {
    manualSchoolYearObj.value = syObj;
    selectedSchoolYearId.value = String(syObj.id);
    if (!schoolYearsList.value.some((s) => String(s.id) === String(syObj.id))) {
      schoolYearsList.value = [...schoolYearsList.value, syObj];
    }
  }
  syncSchoolYearQueryParam();
  loadTeacherLearners();
  if (selectedLearnerId.value) {
    fetchRecordsForSelectedLearner();
  }
}

function mapLearnerItem(l) {
  return {
    id: Number(l.id),
    name: l.name || l.fullName || `${l.firstName || ''} ${l.lastName || ''}`.trim() || 'Learner',
    lrn: l.lrn || '',
    level: l.level === 'Unavailable' ? 'Unavailable' : formatAlsLevel(l.level),
    learningCenter: l.learningCenter && l.learningCenter !== '—' ? l.learningCenter : (l.center ? l.center.name : ''),
    learningCenterId: l.learningCenterId,
    assignedTeacher: l.assignedTeacher && l.assignedTeacher !== '—' ? l.assignedTeacher : (l.teacher && l.teacher !== '—' ? l.teacher : ''),
    assignedTeacherId: l.assignedTeacherId || null,
    profilePhoto: l.profilePhoto || null,
  };
}

async function loadTeacherLearners() {
  loadingLearners.value = true;
  learnersError.value = '';
  try {
    const tid = teacherId.value;
    if (!tid) {
      assignedLearnersList.value = [];
      return;
    }
    const params = { teacherId: tid };
    if (selectedSchoolYearId.value) params.schoolYearId = selectedSchoolYearId.value;
    const { data } = await getAssignedLearners(params);
    if (Array.isArray(data)) {
      assignedLearnersList.value = data.map(mapLearnerItem);
    } else {
      assignedLearnersList.value = [];
    }
  } catch (err) {
    console.error('Could not load assigned learners from API:', err);
    learnersError.value = err.response?.data?.error || 'Unable to load assigned learners.';
    assignedLearnersList.value = [];
  } finally {
    loadingLearners.value = false;
  }
}

async function ensureSelectedLearnerLoaded(lid) {
  if (!lid || isNaN(lid)) return;
  const fromList = assignedLearnersList.value.find((l) => Number(l.id) === Number(lid));
  if (fromList) {
    directLoadedLearner.value = fromList;
    return;
  }
  try {
    const params = {};
    if (selectedSchoolYearId.value) params.schoolYearId = selectedSchoolYearId.value;
    const { data } = await getLearner(lid, params);
    if (data && data.id) {
      directLoadedLearner.value = mapLearnerItem(data);
    }
  } catch (err) {
    console.error('Could not load selected learner for school year:', err);
    const errMsg = err.response?.data?.error || 'Unable to load learner information for the selected school year.';
    recordsError.value = errMsg;
    showToast(errMsg, 'error');
    directLoadedLearner.value = null;
  }
}

async function initializeSchoolYearsContext() {
  try {
    const res = await getSchoolYears();
    const list = Array.isArray(res.data) ? res.data : [];
    schoolYearsList.value = list;
    const activeSy = list.find((s) => s.status === 'ACTIVE') || list[0] || null;
    if (activeSy) {
      activeSchoolYearId.value = String(activeSy.id);
    }

    const querySyId = route.query.schoolYearId ? String(route.query.schoolYearId).trim() : '';
    if (querySyId) {
      const matched = list.find((s) => String(s.id) === querySyId);
      if (matched) {
        selectedSchoolYearId.value = String(matched.id);
        manualSchoolYearObj.value = matched;
      } else {
        // Keep query value so backend validates and surfaces error if invalid
        selectedSchoolYearId.value = querySyId;
        manualSchoolYearObj.value = null;
      }
    } else if (activeSy) {
      selectedSchoolYearId.value = String(activeSy.id);
      manualSchoolYearObj.value = activeSy;
      syncSchoolYearQueryParam();
    }
  } catch (err) {
    console.error('Failed to load school years in RecordsView:', err);
  } finally {
    schoolYearsInitialized.value = true;
  }
}

const reportReturnPath = computed(() => {
  const raw = route.query.returnTo;
  if (!raw || typeof raw !== 'string') return '';
  return raw.startsWith('/dashboard/reports') ? raw : '';
});

function backToPreviousReport() {
  if (reportReturnPath.value) {
    router.push(reportReturnPath.value).catch(() => {});
  }
}

async function handleRouteContextAndOpenModal() {
  const lid = route.params.learnerId ? Number(route.params.learnerId) : null;
  if (!lid || isNaN(lid)) return;

  const mode = String(route.query.mode || '').toLowerCase();
  const qModId = route.query.moduleId ? Number(route.query.moduleId) : null;
  const qSubId = route.query.submissionId ? Number(route.query.submissionId) : null;
  const qRecordId = route.query.recordId ? String(route.query.recordId) : '';
  const qModuleTitle = route.query.moduleTitle ? String(route.query.moduleTitle).trim().toLowerCase() : '';

  if (mode === 'view') {
    const matchedRecord = (records.value || []).find((r) => {
      if (qRecordId && String(r.id) === qRecordId) return true;
      if (qModId && r.moduleId && Number(r.moduleId) === qModId) return true;
      if (qModuleTitle && r.moduleTitle && String(r.moduleTitle).trim().toLowerCase() === qModuleTitle) return true;
      return false;
    });
    if (matchedRecord) {
      openViewRecordModal(matchedRecord);
    }
    return;
  }

  const fromReview = route.query.fromReview === '1' || Boolean(qSubId || (qModId && mode !== 'view'));

  if (fromReview) {
    if (isArchivedSchoolYear.value) {
      showToast('Archived school year records are view-only and cannot be modified.', 'error');
      return;
    }
    await populateAndOpenAddRecordModal({
      learnerId: lid,
      moduleId: qModId || undefined,
      submissionId: qSubId || undefined,
    });
  }
}

function handleSchoolYearUpdatedEvent() {
  initializeSchoolYearsContext();
}

function handleStorageEvent(e) {
  if (e.key === 'als_school_year_updated_at') {
    initializeSchoolYearsContext();
  }
}

onMounted(async () => {
  window.addEventListener('als-school-year-changed', handleSchoolYearUpdatedEvent);
  window.addEventListener('storage', handleStorageEvent);
  if (route.query.q && typeof route.query.q === 'string') {
    learnersSearchQuery.value = route.query.q;
  }
  await initializeSchoolYearsContext();
  await loadTeacherLearners();
  if (route.params.learnerId) {
    const lid = Number(route.params.learnerId);
    if (!isNaN(lid)) {
      selectedLearnerId.value = lid;
      await ensureSelectedLearnerLoaded(lid);
      await fetchRecordsForSelectedLearner();
      await handleRouteContextAndOpenModal();
    }
  }
});

onBeforeUnmount(() => {
  window.removeEventListener('als-school-year-changed', handleSchoolYearUpdatedEvent);
  window.removeEventListener('storage', handleStorageEvent);
});

watch(
  () => teacherId.value,
  async (newTid, oldTid) => {
    if (newTid && newTid !== oldTid && schoolYearsInitialized.value && assignedLearnersList.value.length === 0) {
      await loadTeacherLearners();
    }
  }
);

watch(
  () => [route.params.learnerId, route.query.schoolYearId, route.query.moduleId, route.query.submissionId, route.query.fromReview],
  async ([newLearnerId, newSyId, newModId, newSubId, newFromReview], [oldLearnerId, oldSyId, oldModId, oldSubId, oldFromReview]) => {
    if (!schoolYearsInitialized.value) return;

    let syChanged = false;
    const normalizedNewSy = newSyId ? String(newSyId).trim() : '';
    if (normalizedNewSy && normalizedNewSy !== String(selectedSchoolYearId.value)) {
      selectedSchoolYearId.value = normalizedNewSy;
      const matched = schoolYearsList.value.find((s) => String(s.id) === normalizedNewSy);
      manualSchoolYearObj.value = matched || null;
      syChanged = true;
      await loadTeacherLearners();
    }

    if (!newLearnerId) {
      selectedLearnerId.value = null;
      directLoadedLearner.value = null;
      recordsSearchQuery.value = '';
    } else {
      const lid = Number(newLearnerId);
      if (!isNaN(lid) && (lid !== selectedLearnerId.value || syChanged)) {
        selectedLearnerId.value = lid;
        await ensureSelectedLearnerLoaded(lid);
        await fetchRecordsForSelectedLearner();
      }
      if (
        (newModId && newModId !== oldModId) ||
        (newSubId && newSubId !== oldSubId) ||
        (newFromReview && newFromReview !== oldFromReview)
      ) {
        await handleRouteContextAndOpenModal();
      }
    }
  }
);

// Add Record Modal (Separate 'manual' and 'submission' modes)
const isAddingRecord = ref(false);
const addRecordMode = ref('manual'); // 'manual' | 'submission'

const manualLearningStrandOptions = [
  'Communication Skills (English)',
  'Communication Skills (Filipino)',
  'Scientific & Critical Thinking Skills',
  'Mathematical & Problem Solving Skills',
  'Life and Career Skills',
  'Understanding Self & Society',
  'Digital Citizenship',
];

const newRecord = reactive({
  existingRecordId: null,
  submissionId: null,
  learnerId: '',
  learnerName: '',
  lrn: '',
  level: '',
  learningCenter: '',
  learningCenterId: null,
  moduleId: null,
  moduleTitle: '',
  strandName: '',
  dateStarted: '',
  dateFinished: '',
  preTestScore: '',
  preTestTotal: '',
  postTestScore: '',
  postTestTotal: '',
  otherActivities: '',
  selfAssessment: '',
  assessment: '',
  remarks: '',
});

function clearReviewQueryParams() {
  if (route.query.moduleId || route.query.submissionId || route.query.fromReview) {
    const preserved = {};
    if (route.query.returnTo) preserved.returnTo = route.query.returnTo;
    if (route.query.schoolYearId) preserved.schoolYearId = route.query.schoolYearId;
    if (route.query.q) preserved.q = route.query.q;
    router.replace({ path: route.path, query: preserved }).catch(() => {});
  }
}

function closeAddRecordModal() {
  isAddingRecord.value = false;
  addFormError.value = '';
  clearReviewQueryParams();
}

async function populateAndOpenAddRecordModal({ learnerId, moduleId, submissionId }) {
  if (isArchivedSchoolYear.value) {
    showToast('Archived school year records are view-only and cannot be modified.', 'error');
    return;
  }
  addFormError.value = '';
  addRecordMode.value = 'submission';
  const targetLearner =
    assignedLearnersList.value.find((l) => Number(l.id) === Number(learnerId)) || selectedLearner.value;

  // Set initial learner fields while loading context
  newRecord.existingRecordId = null;
  newRecord.submissionId = submissionId || null;
  newRecord.learnerId = learnerId || targetLearner?.id || '';
  newRecord.learnerName = targetLearner?.name || '';
  newRecord.lrn = targetLearner?.lrn || '';
  newRecord.level = targetLearner ? formatAlsLevel(targetLearner.level) : '';
  newRecord.learningCenter = targetLearner?.learningCenter || '';
  newRecord.learningCenterId = targetLearner?.learningCenterId || null;
  newRecord.moduleId = moduleId || null;
  newRecord.moduleTitle = '';
  newRecord.strandName = '';
  newRecord.dateStarted = '';
  newRecord.dateFinished = '';
  newRecord.preTestScore = null;
  newRecord.preTestTotal = null;
  newRecord.postTestScore = null;
  newRecord.postTestTotal = null;
  newRecord.otherActivities = '';
  newRecord.selfAssessment = '';
  newRecord.assessment = '';
  newRecord.remarks = '';

  isAddingRecord.value = true;

  try {
    const { data: ctx } = await getRecordContext({
      learnerId,
      moduleId,
      submissionId,
    });
    if (ctx) {
      newRecord.existingRecordId = ctx.existingRecordId || null;
      newRecord.learnerId = ctx.learnerId || newRecord.learnerId;
      newRecord.learnerName = ctx.learnerName || newRecord.learnerName;
      newRecord.lrn = ctx.lrn || newRecord.lrn;
      newRecord.level = ctx.level || newRecord.level;
      newRecord.learningCenter = ctx.learningCenter || newRecord.learningCenter;
      newRecord.learningCenterId = ctx.learningCenterId || newRecord.learningCenterId;
      newRecord.moduleId = ctx.moduleId || newRecord.moduleId;
      newRecord.moduleTitle = ctx.moduleTitle || '';
      newRecord.strandName = ctx.strandName || '';
      newRecord.dateStarted = ctx.dateStarted || '';
      newRecord.dateFinished = ctx.dateFinished || '';
      newRecord.preTestScore = ctx.preTestScore != null ? ctx.preTestScore : null;
      newRecord.preTestTotal = ctx.preTestTotal != null ? ctx.preTestTotal : null;
      newRecord.postTestScore = ctx.postTestScore != null ? ctx.postTestScore : null;
      newRecord.postTestTotal = ctx.postTestTotal != null ? ctx.postTestTotal : null;
      newRecord.otherActivities = ctx.otherActivities || '';
      newRecord.assessment =
        ctx.assessment === 'Mastered' || ctx.assessment === 'Not Mastered' ? ctx.assessment : '';
      newRecord.remarks = ctx.remarks || '';
    }
  } catch (err) {
    console.warn('Could not load record context from API, falling back to existing records list:', err);
    const fallbackRec = records.value.find(
      (r) =>
        Number(r.learnerId) === Number(learnerId) &&
        (!moduleId || Number(r.moduleId) === Number(moduleId))
    );
    if (fallbackRec) {
      newRecord.existingRecordId = fallbackRec.id || null;
      newRecord.moduleId = fallbackRec.moduleId || moduleId || null;
      newRecord.moduleTitle = fallbackRec.moduleTitle || '';
      newRecord.strandName = fallbackRec.strandName || '';
      newRecord.dateStarted = fallbackRec.dateStarted || '';
      newRecord.dateFinished = fallbackRec.dateFinished || fallbackRec.dateCompleted || '';
      newRecord.preTestScore = fallbackRec.preTestScore != null ? fallbackRec.preTestScore : null;
      newRecord.preTestTotal = fallbackRec.preTestTotal != null ? fallbackRec.preTestTotal : null;
      newRecord.postTestScore = fallbackRec.postTestScore != null ? fallbackRec.postTestScore : null;
      newRecord.postTestTotal = fallbackRec.postTestTotal != null ? fallbackRec.postTestTotal : null;
      newRecord.otherActivities = fallbackRec.otherActivities || '';
      newRecord.assessment =
        fallbackRec.assessment === 'Mastered' || fallbackRec.assessment === 'Not Mastered'
          ? fallbackRec.assessment
          : '';
      newRecord.remarks = fallbackRec.remarks || '';
    }
  }
}

function openAddRecordModal(preselectedLearner = null) {
  if (isArchivedSchoolYear.value) {
    showToast('Archived school year records are view-only and cannot be modified.', 'error');
    return;
  }
  addFormError.value = '';
  addRecordMode.value = 'manual';
  clearReviewQueryParams();

  const targetLearner =
    preselectedLearner ||
    selectedLearner.value ||
    assignedLearnersList.value.find((l) => Number(l.id) === Number(selectedLearnerId.value));

  newRecord.existingRecordId = null;
  newRecord.submissionId = null;
  newRecord.learnerId = targetLearner ? targetLearner.id : selectedLearnerId.value || '';
  newRecord.learnerName = targetLearner ? targetLearner.name : '';
  newRecord.lrn = targetLearner?.lrn || '';
  newRecord.level = targetLearner ? formatAlsLevel(targetLearner.level) : '';
  newRecord.learningCenter = targetLearner?.learningCenter || '';
  newRecord.learningCenterId = targetLearner?.learningCenterId || null;
  newRecord.moduleId = null;
  newRecord.learningAreaId = null;
  newRecord.moduleCode = '';
  newRecord.moduleTitle = '';
  newRecord.strandName = '';
  newRecord.dateStarted = '';
  newRecord.dateFinished = '';
  newRecord.preTestScore = '';
  newRecord.preTestTotal = '';
  newRecord.postTestScore = '';
  newRecord.postTestTotal = '';
  newRecord.otherActivities = '';
  newRecord.selfAssessment = '';
  newRecord.assessment = '';
  newRecord.remarks = '';

  isAddingRecord.value = true;
}

async function saveNewRecord() {
  if (isArchivedSchoolYear.value) {
    showToast('Archived school year records are view-only and cannot be modified.', 'error');
    isAddingRecord.value = false;
    return;
  }
  if (!newRecord.learnerId || !newRecord.learnerName) {
    addFormError.value = 'Learner information is missing.';
    return;
  }

  if (addRecordMode.value === 'manual') {
    if (!newRecord.moduleTitle || !String(newRecord.moduleTitle).trim()) {
      addFormError.value = 'Please enter the Module Title.';
      return;
    }
    if (!newRecord.strandName || !String(newRecord.strandName).trim()) {
      addFormError.value = 'Please select a Learning Strand.';
      return;
    }
    if (!newRecord.dateStarted) {
      addFormError.value = 'Please select the Date Started.';
      return;
    }
    if (!newRecord.dateFinished) {
      addFormError.value = 'Please select the Date Finished.';
      return;
    }
    if (new Date(newRecord.dateFinished) < new Date(newRecord.dateStarted)) {
      addFormError.value = 'Date Finished cannot be earlier than Date Started.';
      return;
    }

    const hasPreScore = newRecord.preTestScore !== '' && newRecord.preTestScore !== null && newRecord.preTestScore !== undefined;
    const hasPreTotal = newRecord.preTestTotal !== '' && newRecord.preTestTotal !== null && newRecord.preTestTotal !== undefined;
    if (hasPreScore || hasPreTotal) {
      if (!hasPreScore || isNaN(Number(newRecord.preTestScore)) || Number(newRecord.preTestScore) < 0) {
        addFormError.value = 'Please enter a valid Pre-Test Score (0 or higher).';
        return;
      }
      if (!hasPreTotal || isNaN(Number(newRecord.preTestTotal)) || Number(newRecord.preTestTotal) < 1) {
        addFormError.value = 'Please enter a valid Pre-Test Total (1 or higher).';
        return;
      }
      if (Number(newRecord.preTestScore) > Number(newRecord.preTestTotal)) {
        addFormError.value = 'Pre-Test Score cannot exceed the Pre-Test Total.';
        return;
      }
    }

    const hasPostScore = newRecord.postTestScore !== '' && newRecord.postTestScore !== null && newRecord.postTestScore !== undefined;
    const hasPostTotal = newRecord.postTestTotal !== '' && newRecord.postTestTotal !== null && newRecord.postTestTotal !== undefined;
    if (hasPostScore || hasPostTotal) {
      if (!hasPostScore || isNaN(Number(newRecord.postTestScore)) || Number(newRecord.postTestScore) < 0) {
        addFormError.value = 'Please enter a valid Post-Test Score (0 or higher).';
        return;
      }
      if (!hasPostTotal || isNaN(Number(newRecord.postTestTotal)) || Number(newRecord.postTestTotal) < 1) {
        addFormError.value = 'Please enter a valid Post-Test Total (1 or higher).';
        return;
      }
      if (Number(newRecord.postTestScore) > Number(newRecord.postTestTotal)) {
        addFormError.value = 'Post-Test Score cannot exceed the Post-Test Total.';
        return;
      }
    }
  } else {
    if (!newRecord.moduleTitle || !String(newRecord.moduleTitle).trim()) {
      addFormError.value = 'No assigned module found for this learner.';
      return;
    }
  }

  if (newRecord.assessment !== 'Mastered' && newRecord.assessment !== 'Not Mastered') {
    addFormError.value = "Please select the ALS Teacher's Assessment (Mastered or Not Mastered).";
    return;
  }

  savingRecord.value = true;
  addFormError.value = '';

  const tid = teacherId.value;
  const recordPayload = {
    mode: addRecordMode.value,
    schoolYearId: selectedSchoolYearId.value ? Number(selectedSchoolYearId.value) : undefined,
    submissionId: newRecord.submissionId || null,
    teacherId: tid,
    learnerId: Number(newRecord.learnerId),
    learnerName: newRecord.learnerName.trim(),
    lrn: newRecord.lrn,
    level: formatAlsLevel(newRecord.level),
    learningCenter: newRecord.learningCenter || assignedCenters.value?.[0]?.name || '',
    learningCenterId: newRecord.learningCenterId || null,
    moduleId: newRecord.moduleId || null,
    learningAreaId: newRecord.learningAreaId || null,
    moduleCode: newRecord.moduleCode || '',
    moduleTitle: String(newRecord.moduleTitle).trim(),
    strandName: newRecord.strandName || '',
    dateStarted: newRecord.dateStarted || '',
    dateFinished: newRecord.dateFinished || '',
    preTestScore:
      newRecord.preTestScore != null && newRecord.preTestScore !== ''
        ? Number(newRecord.preTestScore)
        : null,
    preTestTotal:
      newRecord.preTestTotal != null && newRecord.preTestTotal !== ''
        ? Number(newRecord.preTestTotal)
        : null,
    postTestScore:
      newRecord.postTestScore != null && newRecord.postTestScore !== ''
        ? Number(newRecord.postTestScore)
        : null,
    postTestTotal:
      newRecord.postTestTotal != null && newRecord.postTestTotal !== ''
        ? Number(newRecord.postTestTotal)
        : null,
    otherActivities: newRecord.otherActivities ? newRecord.otherActivities.trim() : '',
    selfAssessment: '',
    assessment: newRecord.assessment,
    moduleStatus: newRecord.assessment,
    dateCompleted: newRecord.dateFinished || '',
    remarks: newRecord.remarks ? newRecord.remarks.trim() : '',
  };

  let savedRes = null;
  try {
    savedRes = await createRecord(recordPayload);
  } catch (err) {
    console.warn('API create/upsert failed:', err);
    const errMsg =
      err?.response?.data?.error ||
      err?.message ||
      'Failed to save learner record. Please try again.';
    addFormError.value = errMsg;
    showToast(errMsg, 'error');
    savingRecord.value = false;
    return;
  }

  savingRecord.value = false;
  if (savedRes?.data?.id) {
    newRecord.existingRecordId = savedRes.data.id;
  }

  // Also sync to local clcData without creating duplicate local entries
  const defaultSlug = assignedCenters.value?.[0]?.slug || '_standalone-modules';
  const clcData = useClcData(defaultSlug);
  if (newRecord.existingRecordId) {
    clcData.updateRecord(newRecord.existingRecordId, recordPayload);
  } else {
    clcData.addRecord(recordPayload);
  }

  isAddingRecord.value = false;
  clearReviewQueryParams();
  await fetchRecordsForSelectedLearner();
  showToast('Learner record added successfully.', 'success');
}
</script>

<style scoped>
/* Filter Card Design */
.filter-card {
  width: 100%;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 1.25rem 1.5rem;
  margin-bottom: 1.5rem;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
  box-sizing: border-box;
}

.filter-row-four {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) auto;
  gap: 1rem;
  align-items: end;
  width: 100%;
}

@media (max-width: 1024px) {
  .filter-row-four {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .filter-action-cell {
    display: flex;
    justify-content: flex-end;
  }
}

@media (max-width: 640px) {
  .filter-row-four {
    grid-template-columns: 1fr;
    gap: 0.9rem;
  }
  .filter-action-cell .btn-clear-filters {
    width: 100%;
    justify-content: center;
  }
}

.filter-field {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
  min-width: 0;
}

.filter-label {
  font-size: 0.8125rem;
  font-weight: 600;
  color: #334155;
}

.select-wrapper {
  position: relative;
  display: flex;
  align-items: center;
}

.filter-select {
  width: 100%;
  height: 42px;
  min-height: 42px;
  background-color: #ffffff;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  padding: 0 2.25rem 0 0.85rem;
  font-size: 0.875rem;
  font-weight: 400;
  color: #092440;
  outline: none;
  transition: border-color 0.15s ease, box-shadow 0.15s ease, background 0.15s ease;
  appearance: none;
  cursor: pointer;
  box-sizing: border-box;
}

.filter-select:hover {
  background-color: #ffffff;
  border-color: #94a3b8;
}

.filter-select:focus {
  background-color: #ffffff;
  border-color: #103C78;
  box-shadow: 0 0 0 3px rgba(16, 60, 120, 0.12);
}

.select-chevron {
  position: absolute;
  right: 0.85rem;
  pointer-events: none;
  color: #64748b;
  display: flex;
  align-items: center;
}

/* Error Banner */
.records-error-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  background: #fef2f2;
  border: 1px solid #fecaca;
  color: #991b1b;
  padding: 0.85rem 1.25rem;
  border-radius: 10px;
  margin-bottom: 1.25rem;
  font-size: 0.875rem;
  font-weight: 500;
}

.btn-retry-inline {
  background: #ffffff;
  border: 1px solid #fca5a5;
  color: #991b1b;
  font-size: 0.8rem;
  font-weight: 600;
  padding: 0.35rem 0.75rem;
  border-radius: 6px;
  cursor: pointer;
}

/* Records / Assigned Learners Table Card */
.records-table-card {
  width: 100%;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.03);
  overflow: hidden;
}

.table-card-top-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1.15rem 1.5rem;
  border-bottom: 1px solid #f1f5f9;
  flex-wrap: wrap;
  gap: 1rem;
}

.records-card-title {
  font-size: 1.1rem;
  font-weight: 700;
  color: #092440;
  margin: 0;
}

.records-standalone-filter-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 1rem 1.25rem;
  margin-bottom: 1rem;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.04);
}

.records-standalone-filter-row {
  display: flex;
  align-items: flex-end;
  gap: 16px;
  width: 100%;
  flex-wrap: wrap;
}

.records-sy-wrap {
  flex: 0 0 auto;
}

.records-sy-wrap :deep(.sy-filter-item) {
  width: 260px;
  min-width: 250px;
  max-width: 280px;
}

.records-search-field {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  flex: 1;
  min-width: 220px;
}

.records-filter-label {
  font-size: 0.75rem;
  font-weight: 600;
  color: #475569;
  line-height: 1.2;
}

.learners-search-wrap-full {
  width: 100%;
}

.records-clear-action {
  display: flex;
  align-items: flex-end;
  flex-shrink: 0;
}

.records-clear-action :deep(.btn-clear-filters) {
  height: 40px;
  min-height: 40px;
}

.records-filter-bar {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.learners-search-wrap {
  position: relative;
  display: flex;
  align-items: center;
}

.search-input-icon {
  position: absolute;
  left: 0.75rem;
  color: #64748b;
  pointer-events: none;
}

.records-search-input {
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  padding: 0 0.85rem;
  font-size: 0.875rem;
  color: #092440;
  background: #ffffff;
  outline: none;
  width: 340px;
  max-width: 100%;
  height: 42px;
  min-height: 42px;
  box-sizing: border-box;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.records-search-input.with-icon {
  padding-left: 2.2rem;
}

.records-search-input:focus {
  border-color: #103C78;
  box-shadow: 0 0 0 3px rgba(16, 60, 120, 0.12);
}

.records-search-input.records-search-input-full {
  width: 100%;
  height: 40px;
  min-height: 40px;
}

@media (max-width: 640px) {
  .records-sy-wrap {
    width: 100%;
  }
  .records-sy-wrap :deep(.sy-filter-item) {
    width: 100%;
    min-width: 0;
    max-width: 100%;
  }
}

.learner-count-badge {
  display: inline-flex;
  align-items: center;
  font-size: 0.8125rem;
  font-weight: 600;
  color: #475569;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  padding: 0.42rem 0.8rem;
  border-radius: 8px;
  white-space: nowrap;
}

@media (max-width: 640px) {
  .records-standalone-filter-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 1rem 1.25rem;
  margin-bottom: 1rem;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.04);
}

.records-standalone-filter-row {
  display: flex;
  align-items: flex-end;
  gap: 16px;
  width: 100%;
  flex-wrap: wrap;
}

.records-sy-wrap {
  flex: 0 0 auto;
}

.records-sy-wrap :deep(.sy-filter-item) {
  width: 260px;
  min-width: 250px;
  max-width: 280px;
}

.records-search-field {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  flex: 1;
  min-width: 220px;
}

.records-filter-label {
  font-size: 0.75rem;
  font-weight: 600;
  color: #475569;
  line-height: 1.2;
}

.learners-search-wrap-full {
  width: 100%;
}

.records-clear-action {
  display: flex;
  align-items: flex-end;
  flex-shrink: 0;
}

.records-clear-action :deep(.btn-clear-filters) {
  height: 40px;
  min-height: 40px;
}

.records-filter-bar {
    width: 100%;
  }
  .learners-search-wrap {
    flex: 1;
  }
  .records-search-input {
    width: 100%;
  }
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
  background-color: #f8fafc;
  color: #475569;
  font-size: 0.75rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.03em;
  padding: 0.85rem 1.25rem;
  border-bottom: 1px solid #e2e8f0;
  white-space: nowrap;
}

.data-table td {
  padding: 0.85rem 1.25rem;
  border-bottom: 1px solid #f1f5f9;
  font-size: 0.875rem;
  color: #334155;
  vertical-align: middle;
}

.data-table tbody tr:last-child td {
  border-bottom: none;
}

/* Assigned Learners Table Specific Column Widths & Row Styles */
.col-th-index {
  width: 56px;
}

.col-th-name {
  width: 30%;
  min-width: 210px;
}

.col-th-lrn {
  width: 18%;
  min-width: 135px;
}

.col-th-level {
  width: 18%;
  min-width: 145px;
}

.col-th-center {
  width: 22%;
  min-width: 165px;
}

.col-th-action,
.col-td-action {
  width: 80px;
  text-align: center;
}

.learner-selectable-row {
  cursor: pointer;
  transition: background-color 0.12s ease;
}

.learner-selectable-row:hover {
  background-color: #f8fafc;
}

.learner-name-cell-flex {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.learner-avatar-circle {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: #f1f5f9;
  border: 1px solid #e2e8f0;
  color: #475569;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  overflow: hidden;
}

.learner-avatar-circle.lg {
  width: 44px;
  height: 44px;
  background: #eef3fa;
  border-color: #dce6f5;
  color: #103C78;
}

.learner-avatar-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.learner-name-text {
  font-weight: 600;
  color: #092440;
}

.col-center-text {
  color: #475569;
}

.btn-chevron-action {
  width: 32px;
  height: 32px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  color: #64748b;
  cursor: pointer;
  transition: all 0.15s ease;
  padding: 0;
}

.learner-selectable-row:hover .btn-chevron-action,
.btn-chevron-action:hover {
  background: #eef3fa;
  border-color: #bfd2ec;
  color: #103C78;
}

/* ============================================================ */
/* VIEW 2: INDIVIDUAL LEARNER RECORDS STYLES                    */
/* ============================================================ */
.learner-records-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  margin-bottom: 1rem;
  flex-wrap: wrap;
}

.records-breadcrumb-nav {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  font-size: 0.875rem;
}

.breadcrumb-link-btn {
  background: transparent;
  border: none;
  padding: 0;
  font-size: 0.875rem;
  font-weight: 600;
  color: #64748b;
  cursor: pointer;
  transition: color 0.15s ease;
}

.breadcrumb-link-btn:hover {
  color: #103C78;
  text-decoration: underline;
}

.breadcrumb-sep {
  color: #94a3b8;
}

.breadcrumb-current {
  font-weight: 700;
  color: #092440;
}

.records-topbar-actions {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.btn-back-to-records {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  background: #ffffff;
  border: 1px solid #cbd5e1;
  color: #334155;
  font-size: 0.825rem;
  font-weight: 600;
  padding: 0.45rem 0.9rem;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-back-to-records:hover {
  background: #f8fafc;
  border-color: #94a3b8;
  color: #092440;
}

.learner-info-header-card {
  width: 100%;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  padding: 1.35rem 1.5rem;
  margin-bottom: 1.5rem;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.03);
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
}

.learner-info-top-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
}

.learner-identity-group {
  display: flex;
  align-items: center;
  gap: 0.85rem;
}

.learner-title-row {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  flex-wrap: wrap;
  margin-bottom: 0.2rem;
}

.selected-learner-title {
  font-size: 1.3rem;
  font-weight: 700;
  color: #092440;
  margin: 0;
}

.sy-context-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.75rem;
  font-weight: 600;
  padding: 0.24rem 0.65rem;
  border-radius: 9999px;
  line-height: 1.2;
  white-space: nowrap;
}

.sy-context-pill.is-active {
  background: #eff6ff;
  color: #103C78;
  border: 1px solid #bfdbfe;
}

.sy-context-pill.is-active .sy-pill-dot {
  background: #16a34a;
}

.sy-context-pill.is-archived {
  background: #fffbeb;
  color: #92400e;
  border: 1px solid #fde68a;
}

.sy-context-pill.is-archived .sy-pill-dot {
  background: #d97706;
}

.sy-pill-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  flex-shrink: 0;
}

.selected-learner-subtitle {
  font-size: 0.835rem;
  color: #64748b;
  margin: 0;
}

.learner-meta-strip {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 1rem;
  padding-top: 1rem;
  border-top: 1px solid #f1f5f9;
}

@media (max-width: 860px) {
  .learner-meta-strip {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 480px) {
  .learner-meta-strip {
    grid-template-columns: 1fr;
  }
}

.learner-meta-item {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  min-width: 0;
}

.meta-item-label {
  font-size: 0.72rem;
  font-weight: 700;
  color: #64748b;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.meta-item-value {
  font-family: inherit;
  font-size: 0.875rem;
  font-weight: 600;
  color: #092440;
  background: transparent;
  border: none;
  padding: 0;
  border-radius: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.meta-item-value.strong {
  font-weight: 600;
  color: #092440;
}

/* Shared Table Cells */
.col-num {
  color: #94a3b8;
  font-weight: 600;
}

.col-learner-name {
  font-weight: 600;
  color: #092440;
}

.col-lrn-text {
  font-family: monospace;
  color: #64748b;
}

.col-mod-code {
  font-weight: 600;
  color: #092440;
  white-space: nowrap;
}

.col-mod-title {
  font-weight: 400;
  color: #1e293b;
}

.score-number-val {
  font-weight: 400;
  color: #475569;
}

.score-number-val.post-val {
  color: #16a34a;
}

.status-badge-cell {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.25rem 0.65rem;
  border-radius: 9999px;
  font-size: 0.78rem;
  font-weight: 700;
}

.dot-indicator {
  width: 7px;
  height: 7px;
  border-radius: 50%;
}

.status-mastered {
  background-color: #f0fdf4;
  color: #16a34a;
}
.status-mastered .dot-indicator {
  background-color: #22c55e;
}

.status-in-progress {
  background-color: #fffbeb;
  color: #d97706;
}
.status-in-progress .dot-indicator {
  background-color: #f59e0b;
}

.status-not-mastered {
  background-color: #fef2f2;
  color: #dc2626;
}
.status-not-mastered .dot-indicator {
  background-color: #ef4444;
}

.status-not-started {
  background-color: #f1f5f9;
  color: #64748b;
}
.status-not-started .dot-indicator {
  background-color: #94a3b8;
}

.record-actions-wrap {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 0.4rem;
}

.record-icon-btn {
  width: 32px;
  height: 32px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 6px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  cursor: pointer;
  transition: all 0.15s ease;
  padding: 0;
}

.record-icon-btn.btn-view-act {
  background: var(--action-view-bg, #eef3fa) !important;
  color: var(--action-view-color, #4169A8) !important;
  border: 1px solid var(--action-view-border, #DCE7F6) !important;
}

.record-icon-btn.btn-view-act:hover {
  background: var(--action-view-hover-bg, #E0EEFE) !important;
  border-color: var(--action-view-hover-border, #B9D3F4) !important;
  color: var(--action-view-hover-color, #315488) !important;
}

.record-icon-btn.btn-view-act:focus-visible {
  outline: 2px solid var(--action-view-color, #4169A8) !important;
  outline-offset: 1px !important;
  box-shadow: 0 0 0 3px var(--action-view-focus-ring, rgba(65, 105, 168, 0.35)) !important;
}

.record-icon-btn.btn-edit-act {
  background: var(--action-edit-bg, #FFF7E8) !important;
  color: var(--action-edit-color, #946B32) !important;
  border: 1px solid var(--action-edit-border, #F6E6CE) !important;
}

.record-icon-btn.btn-edit-act:hover {
  background: var(--action-edit-hover-bg, #FDEFCF) !important;
  border-color: var(--action-edit-hover-border, #EACD9E) !important;
  color: var(--action-edit-hover-color, #7A5422) !important;
}

.record-icon-btn.btn-edit-act:focus-visible {
  outline: 2px solid var(--action-edit-color, #946B32) !important;
  outline-offset: 1px !important;
  box-shadow: 0 0 0 3px var(--action-edit-focus-ring, rgba(148, 107, 50, 0.35)) !important;
}

.record-icon-btn.btn-delete-act {
  background: var(--action-delete-bg, #FFF1F1) !important;
  color: var(--action-delete-color, #B65B60) !important;
  border: 1px solid var(--action-delete-border, #F9D6D8) !important;
}

.record-icon-btn.btn-delete-act:hover {
  background: var(--action-delete-hover-bg, #FDE4E4) !important;
  border-color: var(--action-delete-hover-border, #F2B8BA) !important;
  color: var(--action-delete-hover-color, #994247) !important;
}

.record-icon-btn.btn-delete-act:focus-visible {
  outline: 2px solid var(--action-delete-color, #B65B60) !important;
  outline-offset: 1px !important;
  box-shadow: 0 0 0 3px var(--action-delete-focus-ring, rgba(182, 91, 96, 0.35)) !important;
}

.no-records-msg {
  text-align: center;
  padding: 2.5rem !important;
  color: #94a3b8;
}

.empty-table-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  padding: 2rem 1rem;
  color: #64748b;
  font-size: 0.875rem;
}

.empty-state-heading {
  font-size: 0.95rem;
  font-weight: 700;
  color: #334155;
}

/* Modals */
.modal-overlay {
  position: fixed;
  inset: 0;
  background-color: rgba(15, 23, 42, 0.55);
  display: flex;
  align-items: flex-start;
  justify-content: center;
  z-index: 999;
  padding: 1.5rem 1rem;
  overflow-y: auto;
}

.modal-box {
  background: #ffffff;
  border-radius: 16px;
  width: 100%;
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.2);
  margin: 1.5rem auto 2.5rem;
  position: relative;
}

.modal-overlay.record-edit-overlay {
  align-items: center;
  justify-content: center;
  padding: 1rem;
  overflow: hidden;
}

.record-edit-modal {
  width: 100%;
  max-width: 620px;
  max-height: 90vh;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-sizing: border-box;
}

.record-edit-modal .modal-header {
  flex-shrink: 0;
  background: #ffffff;
}

.record-edit-modal .modal-actions-footer {
  flex-shrink: 0;
  background: #ffffff;
}

.record-modal-scroll-body {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 1.25rem 1.75rem;
  -webkit-overflow-scrolling: touch;
  scrollbar-gutter: stable;
  scrollbar-width: thin;
  scrollbar-color: #94a3b8 #f1f5f9;
}

.record-modal-scroll-body::-webkit-scrollbar {
  width: 6px;
}

.record-modal-scroll-body::-webkit-scrollbar-track {
  background: #f1f5f9;
  border-radius: 999px;
  margin: 6px 0;
}

.record-modal-scroll-body::-webkit-scrollbar-thumb {
  background-color: #94a3b8;
  border-radius: 999px;
}

.record-modal-scroll-body::-webkit-scrollbar-thumb:hover {
  background-color: #64748b;
}

.form-group-last {
  margin-bottom: 0.25rem;
}

.score-input-split {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.score-num-in {
  flex: 1;
  min-width: 0;
  text-align: center;
}

.slash-div {
  font-weight: 700;
  color: #64748b;
  font-size: 1rem;
}

.modal-overlay.record-view-overlay {
  position: fixed;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.25rem 1rem;
  overflow: hidden;
  box-sizing: border-box;
}

.record-details-modal {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  justify-content: flex-start;
  width: 100%;
  max-width: 780px;
  max-height: 88vh;
  margin: 0 auto;
  padding: 0;
  overflow: hidden;
  box-sizing: border-box;
}

.record-details-modal .modal-header {
  flex-shrink: 0;
  width: 100%;
  box-sizing: border-box;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  padding: 1.25rem 1.75rem 1rem;
  border-bottom: 1px solid #f1f5f9;
  background: #ffffff;
}

.record-details-modal .modal-header > div {
  min-width: 0;
  text-align: left;
}

.record-details-modal .modal-close-btn {
  flex-shrink: 0;
  width: 32px;
  height: 32px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.record-details-modal .modal-close-btn:hover {
  background-color: #f1f5f9;
  color: #092440;
}

.record-details-modal .record-modal-body {
  display: block;
  flex: 1 1 auto;
  min-height: 0;
  width: 100%;
  box-sizing: border-box;
  padding: 1.25rem 1.75rem;
  overflow-y: auto;
  overflow-x: hidden;
  -webkit-overflow-scrolling: touch;
  scrollbar-gutter: stable;
  scrollbar-width: thin;
  scrollbar-color: #cbd5e1 #f8fafc;
}

.record-details-modal .record-modal-body::-webkit-scrollbar {
  width: 8px;
}

.record-details-modal .record-modal-body::-webkit-scrollbar-track {
  background: #f8fafc;
  border-radius: 9999px;
}

.record-details-modal .record-modal-body::-webkit-scrollbar-thumb {
  background: #cbd5e1;
  border-radius: 9999px;
  border: 2px solid #f8fafc;
}

.record-details-modal .record-modal-body::-webkit-scrollbar-thumb:hover {
  background: #94a3b8;
}

.record-details-modal .modal-section-card {
  width: 100%;
  box-sizing: border-box;
  margin-bottom: 1.25rem;
}

.record-details-modal .modal-section-card:last-child {
  margin-bottom: 0;
}

.record-details-modal .info-two-col {
  width: 100%;
  box-sizing: border-box;
}

.record-details-modal .info-two-col > div {
  min-width: 0;
}

.record-details-modal .summary-value {
  display: block;
  word-break: break-word;
}

.record-details-modal .modal-actions-footer {
  flex-shrink: 0;
  width: 100%;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 0.75rem;
  padding: 1rem 1.75rem 1.15rem;
  border-top: 1px solid #f1f5f9;
  background: #ffffff;
}

@media (max-width: 640px) {
  .modal-overlay.record-view-overlay {
    padding: 0.75rem;
  }

  .record-details-modal {
    max-width: 100%;
    max-height: 90vh;
    border-radius: 12px;
  }

  .record-details-modal .modal-header {
    padding: 1rem 1.25rem 0.75rem;
  }

  .record-details-modal .record-modal-body {
    padding: 1rem 1.25rem;
  }

  .record-details-modal .modal-actions-footer {
    padding: 0.85rem 1.25rem 1rem;
  }

  .record-details-modal .info-two-col,
  .record-details-modal .scores-highlight-grid {
    grid-template-columns: 1fr;
  }
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  padding: 1.25rem 1.75rem 0.85rem;
  border-bottom: 1px solid #f1f5f9;
}

.modal-title-text {
  font-size: 1.25rem;
  font-weight: 700;
  color: #092440;
  margin: 0;
}

.modal-sub-text {
  font-size: 0.85rem;
  color: #64748b;
  margin: 0.25rem 0 0;
}

.modal-close-btn {
  background: transparent;
  border: none;
  font-size: 1.5rem;
  color: #94a3b8;
  cursor: pointer;
  line-height: 1;
}

.record-edit-form {
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-height: 0;
  overflow: hidden;
  margin: 0;
  padding: 0;
}

.modal-section-card {
  margin-bottom: 1.35rem;
}

.section-h4 {
  font-size: 0.9rem;
  font-weight: 700;
  color: #334155;
  margin: 0 0 0.5rem 0;
  text-transform: uppercase;
  letter-spacing: 0.02em;
}

.info-two-col {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.85rem;
  background: #f8fafc;
  padding: 1rem 1.25rem;
  border-radius: 10px;
}

.summary-label {
  display: block;
  font-size: 0.72rem;
  text-transform: uppercase;
  color: #64748b;
  font-weight: 600;
  margin-bottom: 0.15rem;
}

.summary-value {
  font-size: 0.92rem;
  color: #092440;
}

.scores-highlight-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
}

.score-card-box {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 1rem;
  text-align: center;
}

.score-card-lbl {
  display: block;
  font-size: 0.75rem;
  text-transform: uppercase;
  color: #64748b;
  font-weight: 700;
  margin-bottom: 0.35rem;
}

.score-card-num {
  font-size: 1.5rem;
  font-weight: 800;
}

.score-card-num.pre {
  color: #475569;
}

.score-card-num.post {
  color: #16a34a;
}

.output-preview-card {
  display: flex;
  align-items: center;
  gap: 1rem;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 0.85rem 1.15rem;
}

.output-preview-meta {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.output-name {
  font-size: 0.9rem;
  font-weight: 600;
  color: #092440;
}

.output-sub {
  font-size: 0.78rem;
  color: #64748b;
}

.empty-output-box {
  background: #f8fafc;
  border: 1px dashed #cbd5e1;
  padding: 1.25rem;
  text-align: center;
  border-radius: 10px;
  color: #94a3b8;
  font-size: 0.88rem;
}

.remarks-display-bubble {
  background: #eef3fa;
  border-left: 3.5px solid #103C78;
  padding: 0.85rem 1.15rem;
  border-radius: 0 8px 8px 0;
  font-size: 0.9rem;
  color: #092440;
  line-height: 1.5;
}

.activities-display-card {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 0.85rem 1.15rem;
  font-size: 0.9rem;
  color: #334155;
  white-space: pre-wrap;
  line-height: 1.5;
}

.form-group {
  margin-bottom: 0.95rem;
}

.form-label {
  display: block;
  font-size: 0.85rem;
  font-weight: 600;
  color: #334155;
  margin-bottom: 0.35rem;
}

.form-grid-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1.25rem;
}

.score-input-split {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.score-num-in {
  flex: 1;
  min-width: 0;
  text-align: center;
  font-weight: 600;
}

.slash-div {
  font-size: 1.15rem;
  font-weight: 700;
  color: #94a3b8;
  user-select: none;
}

.form-input,
.form-select,
.form-textarea {
  width: 100%;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  padding: 0.65rem 0.85rem;
  font-size: 0.9rem;
  outline: none;
  box-sizing: border-box;
}

.form-input:focus,
.form-select:focus,
.form-textarea:focus {
  border-color: #103C78;
  box-shadow: 0 0 0 3px rgba(16, 60, 120, 0.12);
}

.form-select:disabled {
  background: #f8fafc;
  color: #334155;
  cursor: default;
}

.form-input.is-readonly-field {
  background-color: #f8fafc;
  border-color: #cbd5e1;
  color: #092440;
  font-weight: 500;
  cursor: default;
}

.form-input.is-readonly-field:focus {
  border-color: #cbd5e1;
  box-shadow: none;
}

.form-input.score-readonly-input {
  font-weight: 600;
}

.modal-validation-error {
  margin: 0.45rem 0 0;
  font-size: 0.82rem;
  font-weight: 500;
  color: #dc2626;
}

.records-success-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  background-color: #f0fdf4;
  border: 1px solid #bbf7d0;
  color: #166534;
  padding: 0.85rem 1.25rem;
  border-radius: 10px;
  margin-bottom: 1.25rem;
  font-size: 0.9rem;
  font-weight: 600;
}

.records-success-content {
  display: flex;
  align-items: center;
  gap: 0.6rem;
}

.btn-dismiss-banner {
  background: transparent;
  border: none;
  color: #166534;
  font-size: 1.25rem;
  line-height: 1;
  cursor: pointer;
  padding: 0 0.25rem;
}

.custom-select-arrow {
  appearance: none;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='%2364748b' stroke-width='2'%3E%3Cpath stroke-linecap='round' stroke-linejoin='round' d='M19 9l-7 7-7-7'%3E%3C/path%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 0.85rem center;
  background-size: 1.1rem;
  padding-right: 2.25rem;
  cursor: pointer;
}

.date-input {
  color: #334155;
  cursor: pointer;
}

.assessment-cards-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
}

.assessment-card {
  display: flex;
  align-items: flex-start;
  gap: 0.75rem;
  padding: 0.85rem 1rem;
  border-radius: 10px;
  cursor: pointer;
  transition: all 0.15s ease;
  user-select: none;
  border: 1.5px solid transparent;
}

.assessment-card.card-mastered {
  background-color: #f0fdf4;
  border-color: #bbf7d0;
}

.assessment-card.card-mastered:hover {
  border-color: #86efac;
}

.assessment-card.card-mastered.is-selected {
  border-color: #16a34a;
  box-shadow: 0 0 0 2px rgba(22, 163, 74, 0.2);
}

.assessment-card.card-not-mastered {
  background-color: #fef2f2;
  border-color: #fecaca;
}

.assessment-card.card-not-mastered:hover {
  border-color: #fca5a5;
}

.assessment-card.card-not-mastered.is-selected {
  border-color: #dc2626;
  box-shadow: 0 0 0 2px rgba(220, 38, 38, 0.2);
}

.assessment-radio-circle {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  margin-top: 2px;
  transition: all 0.15s ease;
}

.card-mastered .assessment-radio-circle {
  border: 2px solid #22c55e;
}

.card-not-mastered .assessment-radio-circle {
  border: 2px solid #ef4444;
}

.assessment-radio-circle .radio-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
}

.card-mastered .assessment-radio-circle .radio-dot {
  background-color: #16a34a;
}

.card-not-mastered .assessment-radio-circle .radio-dot {
  background-color: #dc2626;
}

.assessment-card-info {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}

.assessment-card-title {
  font-size: 0.92rem;
  font-weight: 700;
  color: #092440;
}

.assessment-card-desc {
  font-size: 0.78rem;
  color: #475569;
  line-height: 1.35;
}

.modal-actions-footer {
  display: flex;
  justify-content: flex-end;
  gap: 0.75rem;
  padding: 1rem 1.75rem 1.5rem;
  border-top: 1px solid #f1f5f9;
}

.btn {
  padding: 0.6rem 1.25rem;
  border-radius: 8px;
  font-weight: 600;
  font-size: 0.9rem;
  cursor: pointer;
  border: none;
}

.btn-secondary {
  background: #f1f5f9;
  border: 1px solid #cbd5e1;
  color: #475569;
}

.btn-primary {
  background: var(--btn-primary-bg, #103C78);
  color: #ffffff;
}

.btn-primary:hover {
  background: var(--btn-primary-hover, #0D3163);
}

.btn-add-record {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  background-color: var(--btn-primary-bg, #103C78);
  color: #ffffff;
  border: 1px solid var(--btn-primary-border, #103C78);
  padding: 0.55rem 1.15rem;
  border-radius: 8px;
  font-size: 0.88rem;
  font-weight: 600;
  cursor: pointer;
  box-shadow: 0 1px 3px rgba(16, 60, 120, 0.18);
  transition: all 0.15s ease-in-out;
  white-space: nowrap;
}

.btn-add-record:hover {
  background-color: var(--btn-primary-hover, #0D3163);
  border-color: var(--btn-primary-hover, #0D3163);
  transform: translateY(-1px);
  /* standardized without glow */
}

.btn-add-record:active {
  transform: translateY(0);
}

.btn-add-record svg {
  flex-shrink: 0;
}

.req {
  color: #ef4444;
}

@media (max-width: 640px) {
  .learner-info-top-row .btn-add-record {
    width: 100%;
    justify-content: center;
  }
}
</style>
