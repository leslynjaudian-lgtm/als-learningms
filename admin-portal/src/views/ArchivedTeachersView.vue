<template>
  <div class="page-container">
    <!-- Standardized Page Header -->
    <PageHeader
      title="Archived Teachers"
      description="View, restore, or permanently delete archived teachers."
      :breadcrumbs="[
        { label: 'Dashboard', to: '/dashboard' },
        { label: 'Teachers', to: '/dashboard/teachers' },
        { label: 'Archive' },
      ]"
    >
      <template #actions>
        <router-link to="/dashboard/teachers" class="btn btn-back-outline">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <line x1="19" y1="12" x2="5" y2="12" />
            <polyline points="12 19 5 12 12 5" />
          </svg>
          <span>Back to Teachers</span>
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
          <label class="std-filter-label">Assigned ALS Level</label>
          <select v-model="selectedLevel" class="std-filter-select">
            <option value="">All</option>
            <option value="A&E Elementary">A&amp;E Elementary</option>
            <option value="A&E Junior High">A&amp;E Junior High</option>
          </select>
        </div>

        <div class="std-filter-field std-filter-search">
          <label class="std-filter-label" for="archived-teachers-search">Search</label>
          <div class="std-search-wrap">
            <svg class="std-search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
            </svg>
            <input
              id="archived-teachers-search"
              v-model="searchQuery"
              type="text"
              class="std-search-input"
              placeholder="Search archived teachers..."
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
        <p>Loading archived teachers…</p>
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
              <th>Username</th>
              <th>Learning Center</th>
              <th>Assigned ALS Level</th>
              <th>Date Archived</th>
              <th class="th-actions" style="width: 140px;">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(teacher, idx) in filteredTeachers" :key="teacher.id">
              <td>{{ idx + 1 }}</td>
              <td class="table-cell-name">{{ teacher.name }}</td>
              <td>{{ teacher.username || '—' }}</td>
              <td>{{ teacher.learningCenter || '—' }}</td>
              <td>{{ formatAlsLevel(teacher.assignedAlsLevel || teacher.specialization) }}</td>
              <td>{{ formatArchivedDate(teacher.archivedAt) }}</td>
              <td class="td-actions">
                <div class="cell-actions">
                  <button
                    type="button"
                    class="btn-icon btn-icon-view"
                    title="View Teacher"
                    aria-label="View Teacher"
                    @click="openViewModal(teacher)"
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                      <circle cx="12" cy="12" r="3"/>
                    </svg>
                  </button>
                  <button
                    type="button"
                    class="btn-icon btn-icon-restore"
                    title="Restore Teacher"
                    aria-label="Restore Teacher"
                    @click="openRestoreModal(teacher)"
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
                    @click="openPermanentDeleteModal(teacher)"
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
      <div v-if="filteredTeachers.length === 0" class="empty-state-box">
        <div class="empty-state-graphic">
          <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="21 8 21 21 3 21 3 8" />
            <rect x="1" y="3" width="22" height="5" rx="1" />
            <line x1="10" y1="12" x2="14" y2="12" />
          </svg>
        </div>
        <h3>No archived teachers found.</h3>
        <p>Archived teacher accounts will appear here and can be restored at any time.</p>
      </div>
    </div>

    <!-- Read-Only View Teacher Modal -->
    <div v-if="viewingTeacher" class="modal-overlay" @click.self="viewingTeacher = null">
      <div class="modal view-details-modal" role="dialog" aria-modal="true">
        <div class="modal-header">
          <div>
            <h2 class="modal-title">Archived Teacher Details</h2>
            <p class="modal-subtitle">Read-only archived account information.</p>
          </div>
          <button type="button" class="modal-close" aria-label="Close" @click="viewingTeacher = null">&times;</button>
        </div>
        <div class="modal-body details-grid">
          <div class="detail-item">
            <span class="detail-label">Full Name</span>
            <span class="detail-value">{{ viewingTeacher.name || '—' }}</span>
          </div>
          <div class="detail-item">
            <span class="detail-label">Username</span>
            <span class="detail-value">{{ viewingTeacher.username || '—' }}</span>
          </div>
          <div class="detail-item">
            <span class="detail-label">Email</span>
            <span class="detail-value">{{ viewingTeacher.email || '—' }}</span>
          </div>
          <div class="detail-item">
            <span class="detail-label">Contact Number</span>
            <span class="detail-value">{{ viewingTeacher.contactNumber || '—' }}</span>
          </div>
          <div class="detail-item">
            <span class="detail-label">Learning Center</span>
            <span class="detail-value">{{ viewingTeacher.learningCenter || '—' }}</span>
          </div>
          <div class="detail-item">
            <span class="detail-label">Assigned ALS Level</span>
            <span class="detail-value">{{ formatAlsLevel(viewingTeacher.assignedAlsLevel || viewingTeacher.specialization) }}</span>
          </div>
          <div class="detail-item">
            <span class="detail-label">Account Status (Before Archive)</span>
            <span class="detail-value">{{ viewingTeacher.status || 'Active' }}</span>
          </div>
          <div class="detail-item">
            <span class="detail-label">Date Archived</span>
            <span class="detail-value">{{ formatArchivedDate(viewingTeacher.archivedAt) }}</span>
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" @click="viewingTeacher = null">Close</button>
        </div>
      </div>
    </div>

    <!-- Restore Confirmation Modal -->
    <AccountActionConfirmModal
      :show="showRestoreModal"
      variant="restore"
      title="Restore Teacher?"
      message="Are you sure you want to restore this teacher? The teacher will be returned to the Teachers list and their existing information and records will be retained."
      cancel-text="Cancel"
      confirm-text="Restore"
      loading-text="Restoring…"
      :loading="restoring"
      @confirm="confirmRestoreTeacher"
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
          <label class="reassign-label">Assigned ALS Level *</label>
          <select v-model="restoreForm.specialization" class="std-filter-select">
            <option value="">Select ALS Level</option>
            <option value="A&E Elementary">A&amp;E Elementary</option>
            <option value="A&E Junior High">A&amp;E Junior High</option>
          </select>
        </div>
      </template>
    </AccountActionConfirmModal>

    <!-- Permanent Delete Confirmation Modal -->
    <AccountActionConfirmModal
      :show="showPermanentDeleteModal"
      variant="delete"
      title="Permanently Delete Teacher?"
      message="Are you sure you want to permanently delete this account? This action cannot be undone, and the account can no longer be restored."
      cancel-text="Cancel"
      confirm-text="Delete Permanently"
      loading-text="Deleting…"
      :loading="permanentlyDeleting"
      @confirm="confirmPermanentDeleteTeacher"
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
import { getArchivedTeachers, restoreTeacher, deleteTeacher } from '../api/teachers.js';

const { toasts, showToast } = useToast();

const archivedTeachers = ref([]);
const learningCenters = ref([]);
const loading = ref(true);

const selectedCenter = ref('');
const selectedLevel = ref('');
const searchQuery = ref('');

const viewingTeacher = ref(null);
const showRestoreModal = ref(false);
const restoringTeacher = ref(null);
const restoring = ref(false);
const showPermanentDeleteModal = ref(false);
const deletingTeacher = ref(null);
const permanentlyDeleting = ref(false);
const needsReassignment = ref(false);
const reassignPromptMessage = ref('');
const restoreForm = reactive({
  learningCenterId: '',
  specialization: '',
});

function formatAlsLevel(val) {
  if (!val) return 'Not Assigned';
  const s = String(val).trim();
  if (s.toLowerCase() === 'both') return 'A&E Elementary, A&E Junior High';
  return s;
}

function formatArchivedDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', { timeZone: 'Asia/Manila', month: 'short', day: 'numeric', year: 'numeric' });
}

const filteredTeachers = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  return archivedTeachers.value.filter((t) => {
    if (selectedCenter.value && t.learningCenter !== selectedCenter.value) return false;
    if (selectedLevel.value) {
      const lvl = String(t.assignedAlsLevel || t.specialization || '').toLowerCase();
      if (!lvl.includes(selectedLevel.value.toLowerCase()) && lvl !== 'both') return false;
    }
    if (q) {
      const hay = `${t.name || ''} ${t.username || ''} ${t.learningCenter || ''} ${t.assignedAlsLevel || ''}`.toLowerCase();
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

function openViewModal(teacher) {
  viewingTeacher.value = teacher;
}

function openRestoreModal(teacher) {
  restoringTeacher.value = teacher;
  needsReassignment.value = false;
  reassignPromptMessage.value = '';
  restoreForm.learningCenterId = teacher.learningCenterId ? String(teacher.learningCenterId) : '';
  restoreForm.specialization = teacher.assignedAlsLevel || teacher.specialization || '';
  showRestoreModal.value = true;
}

function closeRestoreModal() {
  if (restoring.value) return;
  showRestoreModal.value = false;
  restoringTeacher.value = null;
  needsReassignment.value = false;
}

function openPermanentDeleteModal(teacher) {
  deletingTeacher.value = teacher;
  showPermanentDeleteModal.value = true;
}

function closePermanentDeleteModal() {
  if (permanentlyDeleting.value) return;
  showPermanentDeleteModal.value = false;
  deletingTeacher.value = null;
}

async function confirmPermanentDeleteTeacher() {
  if (!deletingTeacher.value) return;
  permanentlyDeleting.value = true;
  try {
    await deleteTeacher(deletingTeacher.value.id);
    showToast('Teacher permanently deleted.');
    showPermanentDeleteModal.value = false;
    deletingTeacher.value = null;
    await loadData();
  } catch (err) {
    console.error('Failed to permanently delete teacher:', err);
    showToast(
      err.response?.data?.error || 'Failed to permanently delete teacher.',
      'error'
    );
    showPermanentDeleteModal.value = false;
    deletingTeacher.value = null;
  } finally {
    permanentlyDeleting.value = false;
  }
}

async function confirmRestoreTeacher() {
  if (!restoringTeacher.value) return;
  if (needsReassignment.value && (!restoreForm.learningCenterId || !restoreForm.specialization)) {
    showToast('Please select a valid Learning Center and Assigned ALS Level.', 'error');
    return;
  }

  restoring.value = true;
  try {
    const payload = needsReassignment.value
      ? {
          learningCenterId: Number(restoreForm.learningCenterId),
          specialization: restoreForm.specialization,
        }
      : {};
    await restoreTeacher(restoringTeacher.value.id, payload);
    showToast('Teacher restored successfully.');
    showRestoreModal.value = false;
    restoringTeacher.value = null;
    needsReassignment.value = false;
    await loadData();
  } catch (err) {
    const data = err.response?.data || {};
    if (data.requiresAssignment) {
      needsReassignment.value = true;
      reassignPromptMessage.value = data.error || 'Please provide a valid assignment to restore this teacher.';
      showToast(reassignPromptMessage.value, 'error');
    } else {
      showToast(data.error || 'Failed to restore teacher.', 'error');
    }
  } finally {
    restoring.value = false;
  }
}

async function loadData() {
  loading.value = true;
  try {
    const [archRes, centersRes] = await Promise.all([
      getArchivedTeachers(),
      getLearningCenters(),
    ]);
    archivedTeachers.value = Array.isArray(archRes.data) ? archRes.data : [];
    const rawCenters = Array.isArray(centersRes.data) ? centersRes.data : [];
    learningCenters.value = rawCenters.filter((c) => String(c.status || 'active').toLowerCase() !== 'inactive');
  } catch (err) {
    console.error('Failed to load archived teachers:', err);
    showToast('Failed to load archived teachers.', 'error');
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
