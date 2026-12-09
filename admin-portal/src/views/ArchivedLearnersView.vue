<template>
  <div class="page-container">
    <!-- Standardized Page Header -->
    <PageHeader
      title="Archived Learners"
      description="View, restore, or permanently delete archived learners."
      :breadcrumbs="[
        { label: 'Dashboard', to: '/dashboard' },
        { label: 'Learners', to: '/dashboard/learners' },
        { label: 'Archive' },
      ]"
    >
      <template #actions>
        <router-link to="/dashboard/learners" class="btn btn-back-outline">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <line x1="19" y1="12" x2="5" y2="12" />
            <polyline points="12 19 5 12 12 5" />
          </svg>
          <span>Back to Learners</span>
        </router-link>
      </template>
    </PageHeader>

    <!-- Filter Card -->
    <div class="std-filter-card">
      <div class="std-filter-row">
        <div class="std-filter-field">
          <label class="std-filter-label">Learning Center</label>
          <select v-model="selectedCenter" class="std-filter-select">
            <option value="">All</option>
            <option v-for="center in learningCenters" :key="center.id" :value="center.name">
              {{ center.name }}
            </option>
          </select>
        </div>

        <div class="std-filter-field">
          <label class="std-filter-label">ALS Level</label>
          <select v-model="selectedLevel" class="std-filter-select">
            <option value="">All</option>
            <option value="A&E Elementary">A&amp;E Elementary</option>
            <option value="A&E Junior High">A&amp;E Junior High</option>
          </select>
        </div>

        <div class="std-filter-field std-filter-search">
          <label class="std-filter-label" for="archived-learners-search">Search</label>
          <div class="std-search-wrap">
            <svg class="std-search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
            </svg>
            <input
              id="archived-learners-search"
              v-model="searchQuery"
              type="text"
              class="std-search-input"
              placeholder="Search archived learners..."
            />
          </div>
        </div>

        <div class="std-filter-action">
          <ClearFiltersButton @click="clearFilters" />
        </div>
      </div>
    </div>

    <!-- Loading State -->
    <div v-if="loading" class="table-card">
      <div class="loading-state">
        <div class="spinner spinner-lg"></div>
        <p>Loading archived learners…</p>
      </div>
    </div>

    <!-- Table Card -->
    <div v-else class="table-card">
      <div class="table-wrapper">
        <table class="data-table">
          <thead>
            <tr>
              <th style="width: 60px;">No.</th>
              <th>Name</th>
              <th>LRN</th>
              <th>ALS Level</th>
              <th>Learning Center</th>
              <th>Assigned Teacher</th>
              <th>Date Archived</th>
              <th class="th-actions" style="width: 140px;">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(learner, idx) in filteredLearners" :key="learner.id">
              <td>{{ idx + 1 }}</td>
              <td class="table-cell-name">{{ learner.name }}</td>
              <td>{{ learner.lrn || '—' }}</td>
              <td>{{ formatAlsLevel(learner.level) }}</td>
              <td>{{ learner.learningCenter || '—' }}</td>
              <td>{{ learner.assignedTeacher || '—' }}</td>
              <td>{{ formatArchivedDate(learner.archivedAt) }}</td>
              <td class="td-actions">
                <div class="cell-actions">
                  <button
                    type="button"
                    class="btn-icon btn-icon-view"
                    title="View Learner"
                    aria-label="View Learner"
                    @click="openViewModal(learner)"
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                      <circle cx="12" cy="12" r="3"/>
                    </svg>
                  </button>
                  <button
                    type="button"
                    class="btn-icon btn-icon-restore"
                    title="Restore Learner"
                    aria-label="Restore Learner"
                    @click="openRestoreModal(learner)"
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                      <path d="M3 3v5h5" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    class="btn-icon btn-icon-danger"
                    title="Delete Permanently"
                    aria-label="Delete Permanently"
                    @click="openPermanentDeleteModal(learner)"
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <polyline points="3 6 5 6 21 6" />
                      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                      <line x1="10" y1="11" x2="10" y2="17" />
                      <line x1="14" y1="11" x2="14" y2="17" />
                    </svg>
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Empty State -->
      <div v-if="filteredLearners.length === 0" class="empty-state-box">
        <div class="empty-state-graphic">
          <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="21 8 21 21 3 21 3 8" />
            <rect x="1" y="3" width="22" height="5" rx="1" />
            <line x1="10" y1="12" x2="14" y2="12" />
          </svg>
        </div>
        <h3>No archived learners found.</h3>
        <p>Archived learner accounts will appear here and can be restored at any time.</p>
      </div>
    </div>

    <!-- Read-Only View Learner Modal -->
    <div v-if="viewingLearner" class="modal-overlay" @click.self="viewingLearner = null">
      <div class="modal view-details-modal" role="dialog" aria-modal="true">
        <div class="modal-header">
          <div>
            <h2 class="modal-title">Archived Learner Details</h2>
            <p class="modal-subtitle">Read-only archived account information.</p>
          </div>
          <button type="button" class="modal-close" aria-label="Close" @click="viewingLearner = null">&times;</button>
        </div>
        <div class="modal-body details-grid">
          <div class="detail-item">
            <span class="detail-label">Full Name</span>
            <span class="detail-value">{{ viewingLearner.name || '—' }}</span>
          </div>
          <div class="detail-item">
            <span class="detail-label">LRN</span>
            <span class="detail-value">{{ viewingLearner.lrn || '—' }}</span>
          </div>
          <div class="detail-item">
            <span class="detail-label">ALS Level</span>
            <span class="detail-value">{{ formatAlsLevel(viewingLearner.level) }}</span>
          </div>
          <div class="detail-item">
            <span class="detail-label">Learning Center</span>
            <span class="detail-value">{{ viewingLearner.learningCenter || '—' }}</span>
          </div>
          <div class="detail-item">
            <span class="detail-label">Assigned Teacher</span>
            <span class="detail-value">{{ viewingLearner.assignedTeacher || '—' }}</span>
          </div>
          <div class="detail-item">
            <span class="detail-label">Contact Number</span>
            <span class="detail-value">{{ viewingLearner.contactNumber || '—' }}</span>
          </div>
          <div class="detail-item">
            <span class="detail-label">Status (Before Archive)</span>
            <span class="detail-value">{{ viewingLearner.status || 'Active' }}</span>
          </div>
          <div class="detail-item">
            <span class="detail-label">Date Archived</span>
            <span class="detail-value">{{ formatArchivedDate(viewingLearner.archivedAt) }}</span>
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" @click="viewingLearner = null">Close</button>
        </div>
      </div>
    </div>

    <!-- Restore Confirmation Modal -->
    <AccountActionConfirmModal
      :show="showRestoreModal"
      variant="restore"
      title="Restore Learner?"
      message="Are you sure you want to restore this learner? The learner will be returned to the Learners list and their existing information and learning records will be retained."
      cancel-text="Cancel"
      confirm-text="Restore"
      loading-text="Restoring…"
      :loading="restoring"
      @confirm="confirmRestoreLearner"
      @cancel="closeRestoreModal"
    >
      <template v-if="needsReassignment" #extra>
        <p class="reassign-note">{{ reassignPromptMessage }}</p>
        <div class="reassign-field">
          <label class="reassign-label">Learning Center *</label>
          <select v-model="restoreForm.learningCenterId" class="std-filter-select">
            <option value="">Select Learning Center</option>
            <option v-for="center in learningCenters" :key="center.id" :value="String(center.id)">
              {{ center.name }}
            </option>
          </select>
        </div>
        <div class="reassign-field" style="margin-top: 0.65rem;">
          <label class="reassign-label">ALS Level *</label>
          <select v-model="restoreForm.level" class="std-filter-select">
            <option value="A&E Elementary">A&amp;E Elementary</option>
            <option value="A&E Junior High">A&amp;E Junior High</option>
          </select>
        </div>
        <div class="reassign-field" style="margin-top: 0.65rem;">
          <label class="reassign-label">Assigned Teacher *</label>
          <select v-model="restoreForm.assignedTeacherId" class="std-filter-select">
            <option value="">Select Teacher</option>
            <option v-for="t in activeTeachers" :key="t.id" :value="String(t.id)">
              {{ t.name }} ({{ t.learningCenter }})
            </option>
          </select>
        </div>
      </template>
    </AccountActionConfirmModal>

    <!-- Permanent Delete Confirmation Modal -->
    <AccountActionConfirmModal
      :show="showPermanentDeleteModal"
      variant="delete"
      title="Permanently Delete Learner?"
      message="Are you sure you want to permanently delete this account? This action cannot be undone, and the account can no longer be restored."
      cancel-text="Cancel"
      confirm-text="Delete Permanently"
      loading-text="Deleting…"
      :loading="permanentlyDeleting"
      @confirm="confirmPermanentDeleteLearner"
      @cancel="closePermanentDeleteModal"
    />
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue';
import PageHeader from '../components/PageHeader.vue';
import ClearFiltersButton from '../components/ClearFiltersButton.vue';
import AccountActionConfirmModal from '../components/AccountActionConfirmModal.vue';
import { useToast } from '../composables/useToast.js';
import { getLearningCenters } from '../api/learningCenters.js';
import { getArchivedLearners, restoreLearner, deleteLearner } from '../api/learners.js';
import { getTeachers } from '../api/teachers.js';
import { formatAlsLevel, formatShortDate as formatArchivedDate } from '../utils/alsFormatters.js';

const { toasts, showToast } = useToast();

const archivedLearners = ref([]);
const learningCenters = ref([]);
const activeTeachers = ref([]);
const loading = ref(true);

const selectedCenter = ref('');
const selectedLevel = ref('');
const searchQuery = ref('');

const viewingLearner = ref(null);
const showRestoreModal = ref(false);
const restoringLearner = ref(null);
const restoring = ref(false);
const showPermanentDeleteModal = ref(false);
const deletingLearner = ref(null);
const permanentlyDeleting = ref(false);
const needsReassignment = ref(false);
const reassignPromptMessage = ref('');
const restoreForm = reactive({
  learningCenterId: '',
  level: 'A&E Elementary',
  assignedTeacherId: '',
});

const filteredLearners = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  return archivedLearners.value.filter((l) => {
    if (selectedCenter.value && l.learningCenter !== selectedCenter.value) return false;
    if (selectedLevel.value && formatAlsLevel(l.level) !== selectedLevel.value) return false;
    if (q) {
      const hay = `${l.name || ''} ${l.lrn || ''} ${l.learningCenter || ''} ${l.assignedTeacher || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
});

function clearFilters() {
  selectedCenter.value = '';
  selectedLevel.value = '';
  searchQuery.value = '';
}

function openViewModal(learner) {
  viewingLearner.value = learner;
}

function openRestoreModal(learner) {
  restoringLearner.value = learner;
  needsReassignment.value = false;
  reassignPromptMessage.value = '';
  restoreForm.learningCenterId = learner.learningCenterId ? String(learner.learningCenterId) : '';
  restoreForm.level = formatAlsLevel(learner.level);
  restoreForm.assignedTeacherId = learner.assignedTeacherId ? String(learner.assignedTeacherId) : '';
  showRestoreModal.value = true;
}

function closeRestoreModal() {
  if (restoring.value) return;
  showRestoreModal.value = false;
  restoringLearner.value = null;
  needsReassignment.value = false;
}

function openPermanentDeleteModal(learner) {
  deletingLearner.value = learner;
  showPermanentDeleteModal.value = true;
}

function closePermanentDeleteModal() {
  if (permanentlyDeleting.value) return;
  showPermanentDeleteModal.value = false;
  deletingLearner.value = null;
}

async function confirmPermanentDeleteLearner() {
  if (!deletingLearner.value) return;
  permanentlyDeleting.value = true;
  try {
    await deleteLearner(deletingLearner.value.id);
    showToast('Learner permanently deleted.');
    showPermanentDeleteModal.value = false;
    deletingLearner.value = null;
    await loadData();
  } catch (err) {
    console.error('Failed to permanently delete learner:', err);
    showToast(
      err.response?.data?.error || 'Failed to permanently delete learner.',
      'error'
    );
    showPermanentDeleteModal.value = false;
    deletingLearner.value = null;
  } finally {
    permanentlyDeleting.value = false;
  }
}

async function confirmRestoreLearner() {
  if (!restoringLearner.value) return;
  if (needsReassignment.value && (!restoreForm.learningCenterId || !restoreForm.assignedTeacherId)) {
    showToast('Please select a valid Learning Center and Assigned Teacher.', 'error');
    return;
  }

  restoring.value = true;
  try {
    const payload = needsReassignment.value
      ? {
          learningCenterId: Number(restoreForm.learningCenterId),
          level: restoreForm.level,
          assignedTeacherId: Number(restoreForm.assignedTeacherId),
        }
      : {};
    await restoreLearner(restoringLearner.value.id, payload);
    showToast('Learner restored successfully.');
    showRestoreModal.value = false;
    restoringLearner.value = null;
    needsReassignment.value = false;
    await loadData();
  } catch (err) {
    const data = err.response?.data || {};
    if (data.requiresAssignment) {
      needsReassignment.value = true;
      reassignPromptMessage.value = data.error || 'Please provide a valid assignment to restore this learner.';
      showToast(reassignPromptMessage.value, 'error');
    } else {
      showToast(data.error || 'Failed to restore learner.', 'error');
    }
  } finally {
    restoring.value = false;
  }
}

async function loadData() {
  loading.value = true;
  try {
    const [archRes, centersRes, teachersRes] = await Promise.all([
      getArchivedLearners(),
      getLearningCenters(),
      getTeachers(),
    ]);
    archivedLearners.value = Array.isArray(archRes.data) ? archRes.data : [];
    const rawCenters = Array.isArray(centersRes.data) ? centersRes.data : [];
    learningCenters.value = rawCenters.filter((c) => String(c.status || 'active').toLowerCase() !== 'inactive');
    activeTeachers.value = Array.isArray(teachersRes.data) ? teachersRes.data : [];
  } catch (err) {
    console.error('Failed to load archived learners:', err);
    showToast('Failed to load archived learners.', 'error');
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  loadData();
});
</script>

<style scoped>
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
}
.btn-icon-restore {
  background: #ecfdf5;
  color: #16a34a;
  border: 1px solid #bbf7d0;
}
.btn-icon-restore:hover {
  background: #dcfce7;
  color: #15803d;
}
.view-details-modal {
  width: 100%;
  max-width: 560px;
}
.details-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
  padding: 1.25rem 1.5rem;
}
.detail-item {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}
.detail-label {
  font-size: 0.76rem;
  font-weight: 600;
  color: #64748b;
  text-transform: uppercase;
  letter-spacing: 0.02em;
}
.detail-value {
  font-size: 0.9rem;
  font-weight: 600;
  color: #092440;
}
.reassign-note {
  margin: 0 0 0.75rem;
  font-size: 0.82rem;
  color: #b45309;
  font-weight: 500;
}
.reassign-label {
  display: block;
  font-size: 0.8rem;
  font-weight: 600;
  color: #334155;
  margin-bottom: 0.3rem;
}
.std-filter-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 1rem 1.25rem;
  margin-bottom: 1.25rem;
}
.std-filter-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.9rem;
  align-items: flex-end;
}
.std-filter-field {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  min-width: 180px;
  flex: 1;
}
.std-filter-search {
  flex: 1.4;
}
.std-filter-label {
  font-size: 0.78rem;
  font-weight: 600;
  color: #475569;
}
.std-filter-select,
.std-search-input {
  height: 40px;
  padding: 0 0.75rem;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  font-size: 0.875rem;
  color: #092440;
  background: #ffffff;
  width: 100%;
  box-sizing: border-box;
}
.std-search-wrap {
  position: relative;
  display: flex;
  align-items: center;
}
.std-search-icon {
  position: absolute;
  left: 0.75rem;
  color: #64748b;
  pointer-events: none;
}
.std-search-input {
  padding-left: 2.2rem;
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
@media (max-width: 640px) {
  .details-grid {
    grid-template-columns: 1fr;
  }
}
</style>
