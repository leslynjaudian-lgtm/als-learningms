<template>
  <div class="page-container">
    <!-- Standardized Page Header -->
    <PageHeader
      title="Teachers"
      description="Manage ALS teachers."
      :breadcrumbs="[
        { label: 'Dashboard', to: '/dashboard' },
        { label: 'Teachers' },
      ]"
    >
      <template #actions>
        <div v-if="!isArchivedSchoolYear" class="header-action-group">
          <router-link to="/dashboard/teachers/archive" class="btn btn-archive-outline">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <polyline points="21 8 21 21 3 21 3 8" />
              <rect x="1" y="3" width="22" height="5" rx="1" />
              <line x1="10" y1="12" x2="14" y2="12" />
            </svg>
            <span>Archive</span>
          </router-link>
          <button class="btn btn-primary" @click="openAddModal">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
            </svg>
            <span>Add Teacher</span>
          </button>
        </div>
      </template>
    </PageHeader>

    <!-- Filter Card -->
    <div class="std-filter-card">
      <div class="std-filter-row">
        <SchoolYearFilter
          v-model="selectedSchoolYearId"
          @active-loaded="onActiveSchoolYearLoaded"
          @change="onSchoolYearChange"
        />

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
          <label class="std-filter-label">Status</label>
          <select v-model="selectedStatus" class="std-filter-select">
            <option value="">All</option>
            <template v-if="isArchivedSchoolYear">
              <option value="Continuing">Continuing</option>
              <option value="Not Continuing">Not Continuing</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </template>
            <template v-else>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </template>
          </select>
        </div>

        <div class="std-filter-field std-filter-search">
          <label class="std-filter-label" for="teachers-search-input">Search</label>
          <div class="std-search-wrap">
            <svg class="std-search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
            </svg>
            <input
              id="teachers-search-input"
              v-model="searchQuery"
              type="text"
              class="std-search-input"
              placeholder="Search teachers..."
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
        <p>Loading teachers…</p>
      </div>
    </div>

    <!-- Error State -->
    <div v-else-if="loadError" class="table-card">
      <div class="empty-state-box">
        <div class="empty-state-graphic" style="background: var(--color-error-light); color: var(--color-error);">
          <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/>
          </svg>
        </div>
        <h3>Failed to load teachers</h3>
        <p>{{ loadError }}</p>
        <button class="btn btn-secondary" style="margin-top: 1rem;" @click="loadTeachers">Try Again</button>
      </div>
    </div>

    <!-- Notice for existing teachers assigned to "Both" (manual reassignment) -->
    <div v-if="!loading && !loadError && !isArchivedSchoolYear && teachersWithBothLevel.length > 0" class="both-level-warning-banner">
      <div class="both-warning-content">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
          <line x1="12" y1="9" x2="12" y2="13"/>
          <line x1="12" y1="17" x2="12.01" y2="17"/>
        </svg>
        <div>
          <strong>Action Required:</strong>
          {{ teachersWithBothLevel.length }}
          {{ teachersWithBothLevel.length === 1 ? 'teacher is' : 'teachers are' }}
          currently assigned to "Both" ALS Levels and should be manually reassigned to a single ALS Level:
          <span class="both-teacher-chips">
            <button
              v-for="t in teachersWithBothLevel"
              :key="t.id"
              type="button"
              class="both-teacher-chip"
              @click="openEditModal(t)"
            >
              {{ t.name }} (Reassign)
            </button>
          </span>
        </div>
      </div>
    </div>

    <!-- Table Card -->
    <div v-else class="table-card">
      <div class="table-wrapper">
        <table class="data-table teachers-data-table">
          <thead>
            <tr>
              <th class="col-teacher-no">No.</th>
              <th class="col-teacher-name">Name</th>
              <th class="col-teacher-username">Username</th>
              <th class="col-teacher-clc">Learning Center</th>
              <th class="col-teacher-level">Assigned ALS Level</th>
              <th class="col-teacher-status">Status</th>
              <th class="th-actions col-teacher-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(teacher, idx) in filteredTeachers" :key="teacher.id">
              <td class="col-teacher-no">{{ idx + 1 }}</td>
              <td class="table-cell-name col-teacher-name">{{ teacher.name }}</td>
              <td class="col-teacher-username teacher-username-cell">
                {{ teacher.username || '—' }}
              </td>
              <td class="col-teacher-clc">{{ teacher.learningCenter || '—' }}</td>
              <td class="col-teacher-level">
                <div v-if="getAssignedAlsLevels(teacher).length > 0" class="als-level-list">
                  <span
                    v-for="lvl in getAssignedAlsLevels(teacher)"
                    :key="lvl"
                    class="als-level-text"
                  >
                    {{ lvl }}
                  </span>
                </div>
                <span v-else class="als-level-unassigned">Not Assigned</span>
              </td>
              <td class="col-teacher-status">
                <span class="badge" :class="getTeacherStatusBadgeClass(teacher.status)">
                  {{ formatTeacherStatusDisplay(teacher.status) }}
                </span>
              </td>
              <td class="td-actions col-teacher-actions">
                <div class="cell-actions">
                  <button type="button" class="btn-icon btn-icon-view" title="View" aria-label="View Teacher" @click="openViewModal(teacher)">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                      <circle cx="12" cy="12" r="3"/>
                    </svg>
                  </button>
                  <button
                    v-if="!isArchivedSchoolYear"
                    type="button"
                    class="btn-icon btn-icon-edit"
                    title="Edit"
                    aria-label="Edit Teacher"
                    @click="openEditModal(teacher)"
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/>
                    </svg>
                  </button>
                  <button
                    v-if="!isArchivedSchoolYear"
                    type="button"
                    class="btn-icon btn-icon-archive"
                    title="Archive Teacher"
                    aria-label="Archive Teacher"
                    @click="openArchiveModal(teacher)"
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <polyline points="21 8 21 21 3 21 3 8" />
                      <rect x="1" y="3" width="22" height="5" rx="1" />
                      <line x1="10" y1="12" x2="14" y2="12" />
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
            <path d="M16 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="8.5" cy="7" r="4"/><polyline points="17 11 19 13 23 9"/>
          </svg>
        </div>
        <h3>No ALS Teachers registered yet.</h3>
        <p>Only display teachers that are added through the Add Teacher form.</p>
      </div>
    </div>

    <!-- Register New Teacher Modal -->
    <div v-if="showAddModal" class="modal-overlay" @click.self="closeModal">
      <div class="modal modal-register-teacher">
        <!-- Modal Header -->
        <div class="modal-header">
          <div>
            <h2 class="modal-title">{{ editingTeacher ? 'Edit Teacher' : 'Register New Teacher' }}</h2>
            <p class="modal-subtitle">{{ editingTeacher ? 'Update ALS teacher information.' : 'Add a new ALS teacher/implementor to the system.' }}</p>
          </div>
          <button type="button" class="modal-close" @click="closeModal" title="Close" aria-label="Close modal">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>

        <!-- Modal Body Form -->
        <form class="modal-form" @submit.prevent="handleRegisterTeacher">
          <div class="modal-body-scroll">
            <!-- 1. PERSONAL INFORMATION -->
            <div class="form-section-header">
              <span class="section-title">PERSONAL INFORMATION</span>
              <div class="section-line"></div>
            </div>

            <div class="form-grid-2">
              <div class="field-group">
                <label class="field-label">First Name <span class="required">*</span></label>
                <input
                  v-model="teacherForm.firstName"
                  type="text"
                  class="field-input"
                  placeholder="Enter first name"
                  required
                  autocomplete="given-name"
                />
              </div>

              <div class="field-group">
                <label class="field-label">Last Name <span class="required">*</span></label>
                <input
                  v-model="teacherForm.lastName"
                  type="text"
                  class="field-input"
                  placeholder="Enter last name"
                  required
                  autocomplete="family-name"
                />
              </div>
            </div>

            <div class="form-grid-2">
              <div class="field-group">
                <label class="field-label">Contact Number</label>
                <input
                  v-model="teacherForm.contactNumber"
                  type="tel"
                  class="field-input"
                  placeholder="Enter contact number"
                  autocomplete="tel"
                />
              </div>

              <div class="field-group">
                <label class="field-label">Email Address</label>
                <input
                  v-model="teacherForm.email"
                  type="email"
                  class="field-input"
                  placeholder="Enter email address"
                  autocomplete="email"
                />
              </div>
            </div>

            <!-- 2. ASSIGNMENT -->
            <div class="form-section-header">
              <span class="section-title">ASSIGNMENT</span>
              <div class="section-line"></div>
            </div>

            <div class="form-grid-2">
              <div class="field-group">
                <label class="field-label">Learning Center <span class="required">*</span></label>
                <div class="select-wrapper">
                  <select v-model="teacherForm.learningCenterId" class="field-select" required>
                    <option value="" disabled>Select learning center</option>
                    <option v-for="center in learningCenters" :key="center.id" :value="center.id">
                      {{ center.name }}
                    </option>
                  </select>
                </div>
              </div>

              <div class="field-group">
                <label class="field-label">Assigned ALS Level <span class="required">*</span></label>
                <div class="select-wrapper">
                  <select v-model="teacherForm.programLevel" class="field-select" required>
                    <option value="" disabled>Select ALS Level</option>
                    <option value="A&E Elementary">A&amp;E Elementary</option>
                    <option value="A&E Junior High">A&amp;E Junior High</option>
                  </select>
                </div>
                <span
                  v-if="editingTeacher && String(editingTeacher.programLevel || editingTeacher.specialization || '').trim().toLowerCase() === 'both' && !teacherForm.programLevel"
                  class="field-hint"
                  style="font-size: 0.775rem; color: #b45309; margin-top: 0.35rem; display: block;"
                >
                  Previously assigned to "Both". Please select a single ALS Level.
                </span>
              </div>
            </div>

            <div class="form-grid-2">
              <div class="field-group">
                <label class="field-label">Status</label>
                <div class="select-wrapper">
                  <select v-model="teacherForm.status" class="field-select">
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
              </div>
            </div>

            <!-- 3. SYSTEM LOGIN CREDENTIALS -->
            <div class="form-section-header">
              <span class="section-title">SYSTEM LOGIN CREDENTIALS</span>
              <div class="section-line"></div>
            </div>

            <div class="form-grid-2">
              <div class="field-group">
                <label class="field-label">Username <span class="required">*</span></label>
                <input
                  v-model="teacherForm.username"
                  type="text"
                  class="field-input"
                  placeholder="e.g. als-t1001"
                  required
                  autocomplete="off"
                  @input="handleUsernameInput"
                />
                <span class="field-hint" style="font-size: 0.775rem; color: #64748b; margin-top: 0.35rem; display: block;">
                  Auto-generated format: <code>als-t1001</code>. You can edit this username before saving.
                </span>
              </div>

              <div class="field-group">
                <label class="field-label">Password <span v-if="!editingTeacher" class="required">*</span></label>
                <div class="input-with-action">
                  <input
                    v-model="teacherForm.password"
                    :type="showPassword ? 'text' : 'password'"
                    class="field-input password-input"
                    :placeholder="editingTeacher ? 'Enter new password' : 'Enter password'"
                    :required="!editingTeacher"
                    autocomplete="new-password"
                    @input="teacherForm.passwordModified = true"
                  />
                  <button
                    type="button"
                    class="toggle-pwd-btn"
                    :title="showPassword ? 'Hide password' : 'Show password'"
                    aria-label="Toggle password visibility"
                    @click="showPassword = !showPassword"
                  >
                    <!-- Eye Off (visible) -->
                    <svg v-if="showPassword" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                      <circle cx="12" cy="12" r="3"/>
                    </svg>
                    <!-- Eye Slashed (hidden) -->
                    <svg v-else width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/>
                      <line x1="1" y1="1" x2="23" y2="23"/>
                    </svg>
                  </button>
                </div>
              </div>
            </div>

            <!-- Informational box -->
            <div class="info-alert-box">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="info-alert-icon">
                <circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>
              </svg>
              <div v-if="!editingTeacher" class="info-alert-content">
                <strong>Default Password:</strong> The teacher's username will be used as their initial password. The teacher can change the password after logging in.
              </div>
              <div v-else class="info-alert-content">
                <strong>Password Update:</strong> Leave the password field blank to keep the teacher's current password unchanged.
              </div>
            </div>

            <!-- Error banner inside modal -->
            <div v-if="formError" class="form-error-banner">
              {{ formError }}
            </div>
          </div>

          <!-- Modal Footer -->
          <div class="modal-footer">
            <button type="button" class="btn btn-modal-cancel" :disabled="submitting" @click="closeModal">
              Cancel
            </button>
            <button type="submit" class="btn btn-primary" :disabled="submitting">
              <span>{{ submitting ? (editingTeacher ? 'Saving…' : 'Registering…') : (editingTeacher ? 'Save Changes' : 'Register Teacher') }}</span>
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- View Teacher Details Modal -->
    <div v-if="showViewModal" class="modal-overlay" @click.self="showViewModal = false">
      <div class="modal" style="max-width: 580px; width: 90%; background: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: var(--shadow-lg);">
        <div class="modal-header" style="border-bottom: 1px solid var(--color-border); padding: 1.25rem 1.5rem; display: flex; align-items: center; justify-content: space-between;">
          <div>
            <h2 class="modal-title" style="font-size: 1.2rem; font-weight: 700; color: var(--color-text);">Teacher Information</h2>
            <p class="modal-subtitle" style="font-size: 0.85rem; color: var(--color-text-secondary);">ALS Implementor and Teacher Profile</p>
          </div>
          <button type="button" class="modal-close" @click="showViewModal = false" title="Close" aria-label="Close modal">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>
        <div class="modal-body-scroll" style="padding: 1.5rem; max-height: 70vh; overflow-y: auto;">
          <div class="details-grid">
            <div class="detail-item">
              <span class="detail-label">Full Name</span>
              <span class="detail-value" style="font-weight: 600; color: var(--color-primary);">{{ viewingTeacher?.name }}</span>
            </div>
            <div class="detail-item">
              <span class="detail-label">Position / Role</span>
              <span class="detail-value">{{ viewingTeacher?.position || 'ALS Teacher' }}</span>
            </div>
            <div class="detail-item">
              <span class="detail-label">Learning Center</span>
              <span class="detail-value">{{ viewingTeacher?.learningCenter || '—' }}</span>
            </div>
            <div class="detail-item">
              <span class="detail-label">Assigned ALS Level</span>
              <span class="detail-value">{{ formatAssignedAlsLevelDisplay(viewingTeacher) }}</span>
            </div>
            <div class="detail-item">
              <span class="detail-label">Status</span>
              <span class="detail-value">
                <span class="badge" :class="getTeacherStatusBadgeClass(viewingTeacher?.status)">
                  {{ formatTeacherStatusDisplay(viewingTeacher?.status) }}
                </span>
              </span>
            </div>
            <div class="detail-item">
              <span class="detail-label">Username</span>
              <span class="detail-value" style="font-family: monospace;">{{ viewingTeacher?.username || '—' }}</span>
            </div>
            <div class="detail-item">
              <span class="detail-label">Email Address</span>
              <span class="detail-value">{{ viewingTeacher?.email || '—' }}</span>
            </div>
            <div class="detail-item details-full-width">
              <span class="detail-label">Contact Number</span>
              <span class="detail-value">{{ viewingTeacher?.contactNumber || viewingTeacher?.contactNo || '—' }}</span>
            </div>
          </div>
        </div>
        <div class="modal-footer" style="border-top: 1px solid var(--color-border); padding: 1rem 1.5rem; display: flex; justify-content: flex-end; background: #f8fafc;">
          <button type="button" class="btn btn-secondary" @click="showViewModal = false">Close</button>
        </div>
      </div>
    </div>

    <!-- Archive Confirmation Modal (Soft Delete -> Archive) -->
    <AccountActionConfirmModal
      :show="showArchiveModal"
      variant="archive"
      title="Archive Teacher?"
      message="Are you sure you want to archive this teacher? The teacher will be removed from the current list, but their information and associated records will be preserved. You can restore this teacher from the Archive."
      cancel-text="Cancel"
      confirm-text="Archive Teacher"
      loading-text="Archiving…"
      :loading="archiving"
      @confirm="confirmArchiveTeacher"
      @cancel="closeArchiveModal"
    />
  </div>
</template>

<script setup>
import { ref, reactive, computed, watch, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import PageHeader from '../components/PageHeader.vue';
import { useToast } from '../composables/useToast.js';
import AccountActionConfirmModal from '../components/AccountActionConfirmModal.vue';
import { getLearningCenters } from '../api/learningCenters.js';
import SchoolYearFilter from '../components/SchoolYearFilter.vue';
import ClearFiltersButton from '../components/ClearFiltersButton.vue';
import {
  getTeachers,
  registerTeacher,
  updateTeacher,
  archiveTeacher,
  getNextTeacherUsername,
  checkTeacherUsername,
} from '../api/teachers.js';

// Archive Modal state
const showArchiveModal = ref(false);
const archivingTeacher = ref(null);
const archiving = ref(false);

function openArchiveModal(teacher) {
  if (isArchivedSchoolYear.value) {
    showToast('Archived school years are view-only.', 'error');
    return;
  }
  archivingTeacher.value = teacher;
  showArchiveModal.value = true;
}

function closeArchiveModal() {
  if (archiving.value) return;
  showArchiveModal.value = false;
  archivingTeacher.value = null;
}

async function confirmArchiveTeacher() {
  if (!archivingTeacher.value) return;
  if (isArchivedSchoolYear.value) {
    showToast('Archived school years are view-only.', 'error');
    showArchiveModal.value = false;
    archivingTeacher.value = null;
    return;
  }
  archiving.value = true;
  const id = archivingTeacher.value.id;
  try {
    const payload = selectedSchoolYearId.value ? { schoolYearId: Number(selectedSchoolYearId.value) } : {};
    await archiveTeacher(id, payload);
    showToast('Teacher archived successfully.');
    showArchiveModal.value = false;
    archivingTeacher.value = null;
    await loadTeachers();
  } catch (err) {
    console.error('Failed to archive teacher:', err);
    showToast(
      err.response?.data?.error || 'Failed to archive teacher. Please try again.',
      'error'
    );
    showArchiveModal.value = false;
    archivingTeacher.value = null;
  } finally {
    archiving.value = false;
  }
}

// Table filters & state
const searchQuery = ref('');
const selectedCenter = ref('');
const selectedStatus = ref('');
const loading = ref(false);
const loadError = ref(null);

const teachers = ref([]);
const learningCenters = ref([]);

// Modal & form state
const showAddModal = ref(false);
const showViewModal = ref(false);
const viewingTeacher = ref(null);
const editingTeacher = ref(null);
const showPassword = ref(false);
const submitting = ref(false);
const formError = ref('');

const teacherForm = reactive({
  firstName: '',
  lastName: '',
  contactNumber: '',
  email: '',
  learningCenterId: '',
  programLevel: '',
  status: 'Active',
  username: '',
  password: '',
  passwordModified: false,
});

// Toast notification system (shared portal toast)
const toasts = ref([]);
const { showToast } = useToast();

function normalizeTeacherStatus(rawStatus) {
  const norm = String(rawStatus || 'Active').trim().toLowerCase();
  return norm === 'inactive' ? 'Inactive' : 'Active';
}

function formatTeacherStatusDisplay(rawStatus) {
  const norm = String(rawStatus || 'Active').trim().toLowerCase();
  if (norm === 'not continuing' || norm === 'inactive_dropped') return 'Not Continuing';
  if (norm === 'continuing') return 'Continuing';
  if (norm === 'inactive') return 'Inactive';
  return 'Active';
}

function getTeacherStatusBadgeClass(rawStatus) {
  const label = formatTeacherStatusDisplay(rawStatus);
  return label === 'Active' || label === 'Continuing' ? 'badge-success' : 'badge-muted';
}

function getAssignedAlsLevels(teacher) {
  const rawVal = teacher?.assignedAlsLevel ?? teacher?.programLevel ?? teacher?.specialization ?? '';
  const trimmed = String(rawVal || '').trim();
  if (!trimmed || trimmed === '—' || trimmed.toLowerCase() === 'not assigned' || trimmed.toLowerCase() === 'unassigned') {
    return [];
  }
  const lower = trimmed.toLowerCase();
  if (lower === 'both') {
    return ['A&E Elementary', 'A&E Junior High'];
  }
  const levels = [];
  if (lower.includes('elem')) levels.push('A&E Elementary');
  if (lower.includes('junior') || lower.includes('jhs') || lower.includes('sec')) levels.push('A&E Junior High');
  if (levels.length > 0) return levels;
  return [trimmed];
}

function formatAssignedAlsLevelDisplay(teacher) {
  const levels = getAssignedAlsLevels(teacher);
  return levels.length > 0 ? levels.join(', ') : 'Not Assigned';
}

const teachersWithBothLevel = computed(() =>
  teachers.value.filter(
    (t) => String(t.programLevel || t.specialization || '').trim().toLowerCase() === 'both'
  )
);

// Filtered teachers computed property
const filteredTeachers = computed(() => {
  return teachers.value.filter((teacher) => {
    const query = searchQuery.value.toLowerCase().trim();
    const levelDisplay = formatAssignedAlsLevelDisplay(teacher).toLowerCase();
    const matchesQuery =
      !query ||
      (teacher.name && teacher.name.toLowerCase().includes(query)) ||
      (teacher.username && teacher.username.toLowerCase().includes(query)) ||
      (teacher.email && teacher.email.toLowerCase().includes(query)) ||
      (teacher.learningCenter && teacher.learningCenter.toLowerCase().includes(query)) ||
      levelDisplay.includes(query);

    const matchesCenter =
      !selectedCenter.value || teacher.learningCenter === selectedCenter.value;

    const matchesStatus =
      !selectedStatus.value || formatTeacherStatusDisplay(teacher.status) === selectedStatus.value;

    return matchesQuery && matchesCenter && matchesStatus;
  });
});

// Automatically set default password when username changes during registration if not manually modified
function handleUsernameInput() {
  if (!editingTeacher.value && !teacherForm.passwordModified) {
    teacherForm.password = teacherForm.username;
  }
}

function openViewModal(teacher) {
  viewingTeacher.value = teacher;
  showViewModal.value = true;
}

function openEditModal(teacher) {
  if (isArchivedSchoolYear.value) {
    showToast('Archived school years are view-only.', 'error');
    return;
  }
  editingTeacher.value = teacher;
  formError.value = '';
  showPassword.value = true;

  const nameParts = (teacher.name || '').split(' ');
  const firstName = teacher.firstName || nameParts[0] || '';
  const lastName = teacher.lastName || nameParts.slice(1).join(' ') || '';

  const matchedCenter = learningCenters.value.find(
    (c) => c.name === teacher.learningCenter || c.id === teacher.learningCenterId
  );

  teacherForm.firstName = firstName;
  teacherForm.lastName = lastName;
  teacherForm.contactNumber = teacher.contactNumber || teacher.contactNo || '';
  teacherForm.email = teacher.email || '';
  teacherForm.learningCenterId = matchedCenter?.id || learningCenters.value[0]?.id || '';
  const rawLevel = String(teacher.programLevel || teacher.specialization || '').trim();
  teacherForm.programLevel =
    rawLevel === 'A&E Elementary' || rawLevel === 'A&E Junior High' ? rawLevel : '';
  teacherForm.status = teacher.status || 'Active';
  teacherForm.username = teacher.username || '';
  teacherForm.password = '';
  teacherForm.passwordModified = false;
  showAddModal.value = true;
}

async function openAddModal() {
  if (isArchivedSchoolYear.value) {
    showToast('Archived school years are view-only.', 'error');
    return;
  }
  editingTeacher.value = null;
  formError.value = '';
  showPassword.value = false;
  teacherForm.firstName = '';
  teacherForm.lastName = '';
  teacherForm.contactNumber = '';
  teacherForm.email = '';
  teacherForm.learningCenterId = learningCenters.value[0]?.id || '';
  teacherForm.programLevel = '';
  teacherForm.status = 'Active';
  teacherForm.password = '';
  teacherForm.passwordModified = false;

  // Auto-generate username in format als-t1001, als-t1002, ...
  try {
    const { data } = await getNextTeacherUsername();
    teacherForm.username = data?.nextUsername || 'als-t1001';
  } catch (err) {
    teacherForm.username = 'als-t1001';
  }
  teacherForm.password = teacherForm.username;

  showAddModal.value = true;
}

function closeModal() {
  if (submitting.value) return;
  showAddModal.value = false;
  editingTeacher.value = null;
  formError.value = '';
}

// Data loading functions
async function loadCenters() {
  try {
    const { data } = await getLearningCenters();
    learningCenters.value = data;
  } catch (err) {
    console.error('Failed to load learning centers:', err);
  }
}

const route = useRoute();
const router = useRouter();
const selectedSchoolYearId = ref(route.query.schoolYearId ? String(route.query.schoolYearId) : '');
const activeSchoolYearId = ref('');
const activeSchoolYearObj = ref(null);
const selectedSchoolYearObj = ref(null);
const isArchivedSchoolYear = computed(() => selectedSchoolYearObj.value?.status === 'ARCHIVED');

function syncSchoolYearQuery(syId) {
  if (!syId) return;
  const cur = route.query.schoolYearId ? String(route.query.schoolYearId) : '';
  if (cur !== String(syId)) {
    router.replace({ path: route.path, query: { ...route.query, schoolYearId: String(syId) } }).catch(() => {});
  }
}

function onActiveSchoolYearLoaded(sy) {
  activeSchoolYearId.value = String(sy.id);
  activeSchoolYearObj.value = sy;
  if (!selectedSchoolYearObj.value && (!selectedSchoolYearId.value || String(selectedSchoolYearId.value) === String(sy.id))) {
    selectedSchoolYearObj.value = sy;
  }
}

function onSchoolYearChange(syObj) {
  selectedSchoolYearObj.value = syObj || null;
  if (syObj?.id) {
    selectedSchoolYearId.value = String(syObj.id);
    syncSchoolYearQuery(syObj.id);
  }
  selectedCenter.value = '';
  selectedStatus.value = '';
  loadTeachers();
}

function clearFilters() {
  searchQuery.value = '';
  selectedCenter.value = '';
  selectedStatus.value = '';
  if (activeSchoolYearId.value) {
    selectedSchoolYearId.value = activeSchoolYearId.value;
    selectedSchoolYearObj.value = activeSchoolYearObj.value;
    syncSchoolYearQuery(activeSchoolYearId.value);
  }
  loadTeachers();
}

async function loadTeachers() {
  loading.value = true;
  loadError.value = null;
  try {
    const params = selectedSchoolYearId.value ? { schoolYearId: selectedSchoolYearId.value } : {};
    const { data } = await getTeachers(params);
    teachers.value = data;
  } catch (err) {
    console.error('Failed to load teachers:', err);
    loadError.value =
      err.response?.data?.error ||
      'Could not connect to the server. Make sure the backend is running.';
  } finally {
    loading.value = false;
  }
}

// Register Teacher submission
async function handleRegisterTeacher() {
  formError.value = '';
  if (isArchivedSchoolYear.value) {
    showToast('Archived school years are view-only.', 'error');
    showAddModal.value = false;
    return;
  }

  // Validation
  if (!teacherForm.firstName.trim()) {
    formError.value = 'First name is required.';
    return;
  }
  if (!teacherForm.lastName.trim()) {
    formError.value = 'Last name is required.';
    return;
  }
  if (!teacherForm.learningCenterId) {
    formError.value = 'Please select a learning center.';
    return;
  }
  if (!teacherForm.programLevel || !['A&E Elementary', 'A&E Junior High'].includes(teacherForm.programLevel)) {
    formError.value = 'Please select an ALS Level.';
    return;
  }
  if (!teacherForm.username.trim()) {
    formError.value = 'Username is required.';
    return;
  }
  if (teacherForm.username.trim().length < 3) {
    formError.value = 'Username must be at least 3 characters long.';
    return;
  }

  // If creating new teacher and password was not modified or is empty, use username as default password
  if (!editingTeacher.value && (!teacherForm.passwordModified || !teacherForm.password.trim())) {
    teacherForm.password = teacherForm.username.trim();
  }

  if (!editingTeacher.value && !teacherForm.password.trim()) {
    formError.value = 'Password is required.';
    return;
  }
  if (teacherForm.password.trim() && teacherForm.password.trim().length < 6) {
    formError.value = 'Password must be at least 6 characters long.';
    return;
  }
  if (teacherForm.email && teacherForm.email.trim()) {
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailPattern.test(teacherForm.email.trim())) {
      formError.value = 'Please enter a valid email address.';
      return;
    }
  }

  submitting.value = true;

  if (editingTeacher.value) {
    try {
      const fullName = `${teacherForm.firstName.trim()} ${teacherForm.lastName.trim()}`;
      const payload = {
        schoolYearId: selectedSchoolYearId.value ? Number(selectedSchoolYearId.value) : undefined,
        firstName: teacherForm.firstName.trim(),
        lastName: teacherForm.lastName.trim(),
        contactNumber: teacherForm.contactNumber.trim(),
        email: teacherForm.email.trim() || undefined,
        learningCenterId: teacherForm.learningCenterId,
        programLevel: teacherForm.programLevel,
        status: teacherForm.status,
        username: teacherForm.username.trim().toLowerCase(),
      };
      if (teacherForm.password && teacherForm.password !== '••••••••' && teacherForm.password.trim()) {
        payload.password = teacherForm.password.trim();
      }

      const { data } = await updateTeacher(editingTeacher.value.id, payload);
      const idx = teachers.value.findIndex((t) => t.id === editingTeacher.value.id);
      if (idx !== -1) {
        teachers.value[idx] = data;
      }
      showToast(`Teacher "${fullName}" updated successfully.`);
      showAddModal.value = false;
      editingTeacher.value = null;
    } catch (err) {
      formError.value = err.response?.data?.error || 'Failed to update teacher.';
    } finally {
      submitting.value = false;
    }
    return;
  }

  try {
    const payload = {
      schoolYearId: selectedSchoolYearId.value ? Number(selectedSchoolYearId.value) : undefined,
      firstName: teacherForm.firstName.trim(),
      lastName: teacherForm.lastName.trim(),
      contactNumber: teacherForm.contactNumber.trim(),
      email: teacherForm.email.trim() || undefined,
      learningCenterId: teacherForm.learningCenterId,
      programLevel: teacherForm.programLevel,
      status: teacherForm.status,
      username: teacherForm.username.trim().toLowerCase(),
      password: teacherForm.password.trim(),
    };

    const { data } = await registerTeacher(payload);
    showToast(`Teacher "${data.name}" registered successfully.`);
    showAddModal.value = false;
    await loadTeachers();
  } catch (err) {
    formError.value =
      err.response?.data?.error || 'Failed to register teacher. Please try again.';
  } finally {
    submitting.value = false;
  }
}

function applyTeacherRouteQuery() {
  if (route.query.add === 'true' || route.query.add === '1') {
    openAddModal();
  }
  if (route.query.search) {
    searchQuery.value = String(route.query.search);
  }
  if (route.query.view) {
    const targetId = Number(route.query.view);
    const found = teachers.value.find((t) => Number(t.id) === targetId);
    if (found) {
      viewingTeacher.value = found;
      showViewModal.value = true;
    }
  }
}

watch(
  () => [route.query.add, route.query.search, route.query.view],
  () => {
    applyTeacherRouteQuery();
  }
);

onMounted(async () => {
  await Promise.all([loadCenters(), loadTeachers()]);
  applyTeacherRouteQuery();
});
</script>

<style scoped>
/* Teachers Table Column Sizing & Assigned ALS Level Formatting */
.teachers-data-table .col-teacher-no {
  width: 56px;
  white-space: nowrap;
}

.teachers-data-table .col-teacher-name {
  min-width: 170px;
}

.teachers-data-table .col-teacher-username {
  width: 135px;
  white-space: nowrap;
}

.teacher-username-cell {
  font-family: monospace;
  font-size: 0.85rem;
  font-weight: 400;
  color: var(--color-text);
}

.teachers-data-table .col-teacher-clc {
  min-width: 155px;
}

.teachers-data-table .col-teacher-level {
  min-width: 165px;
}

.teachers-data-table .col-teacher-status {
  width: 115px;
  white-space: nowrap;
}

.teachers-data-table .col-teacher-actions {
  width: 120px;
  white-space: nowrap;
}

.als-level-list {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}

.als-level-text {
  color: var(--color-text);
  font-size: 0.875rem;
  font-weight: 500;
  line-height: 1.35;
  white-space: nowrap;
}

.als-level-unassigned {
  color: #64748b;
  font-size: 0.85rem;
  font-style: italic;
}

/* Modal Specific Styles matching reference image */
.modal-register-teacher {
  max-width: 640px;
  width: 100%;
  max-height: 90vh;
  border-radius: 16px;
  background: #ffffff;
  box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25);
  overflow: hidden !important;
  overflow-y: hidden !important;
  display: flex;
  flex-direction: column;
}

.modal-header {
  padding: 1.5rem 1.75rem 1.25rem;
  border-bottom: 1px solid #f1f5f9;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  flex-shrink: 0;
  background: #ffffff;
}

.modal-title {
  font-size: 1.25rem;
  font-weight: 700;
  color: #092440;
  line-height: 1.2;
}

.modal-subtitle {
  font-size: 0.85rem;
  color: #64748b;
  margin-top: 0.25rem;
}

.modal-form {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

.modal-body-scroll {
  padding: 1.25rem 1.75rem;
  flex: 1;
  min-height: 0;
  overflow-y: auto;
}

/* Section Dividers */
.form-section-header {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  margin: 1.25rem 0 0.85rem;
}

.form-section-header:first-child {
  margin-top: 0;
}

.section-title {
  font-size: 0.725rem;
  font-weight: 700;
  color: #64748b;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  white-space: nowrap;
}

.section-line {
  flex: 1;
  height: 1px;
  background: #e2e8f0;
}

/* 2-Column Responsive Grid */
.form-grid-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
  margin-bottom: 0.85rem;
}

@media (max-width: 600px) {
  .form-grid-2 {
    grid-template-columns: 1fr;
    gap: 0.75rem;
  }
}

/* Form Fields */
.field-group {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.field-label {
  font-size: 0.8125rem;
  font-weight: 600;
  color: #334155;
}

.required {
  color: #ef4444;
}

.field-input,
.field-select {
  width: 100%;
  padding: 0.625rem 0.85rem;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  font-size: 0.875rem;
  color: #092440;
  background: #ffffff;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
  outline: none;
}

.field-input:focus,
.field-select:focus {
  border-color: #103C78;
  box-shadow: 0 0 0 3px rgba(16, 60, 120, 0.12);
}

.field-input::placeholder {
  color: #94a3b8;
}

.select-wrapper {
  position: relative;
}

.field-select {
  appearance: none;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%2364748b' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 0.75rem center;
  background-size: 16px 16px;
  padding-right: 2.25rem;
  cursor: pointer;
}

/* Password with eye icon */
.input-with-action {
  position: relative;
  display: flex;
  align-items: center;
}

.password-input {
  padding-right: 2.5rem;
}

.toggle-pwd-btn {
  position: absolute;
  right: 0.65rem;
  background: none;
  border: none;
  color: #94a3b8;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  padding: 4px;
  border-radius: 4px;
  transition: color 0.15s ease;
}

.toggle-pwd-btn:hover {
  color: #475569;
}

/* Information Box */
.info-alert-box {
  background: #eef3fa;
  border: 1px solid #bfd2ec;
  border-radius: 8px;
  padding: 0.75rem 1rem;
  margin-top: 0.85rem;
  display: flex;
  align-items: flex-start;
  gap: 0.75rem;
  font-size: 0.8125rem;
  line-height: 1.45;
}

.info-alert-icon {
  color: #103C78;
  flex-shrink: 0;
  margin-top: 2px;
}

.info-alert-content {
  color: #0D3163;
}

.info-alert-content strong {
  color: #103C78;
  font-weight: 600;
}

/* Form Error Banner */
.form-error-banner {
  margin-top: 1rem;
  padding: 0.65rem 0.85rem;
  background: #fef2f2;
  border: 1px solid #fecaca;
  color: #dc2626;
  border-radius: 8px;
  font-size: 0.8125rem;
  font-weight: 500;
}

/* Modal Footer */
.modal-footer {
  padding: 1rem 1.75rem;
  border-top: 1px solid #f1f5f9;
  background: #ffffff;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 0.75rem;
  flex-shrink: 0;
}

.btn-modal-cancel {
  background: #ffffff;
  border: 1px solid #cbd5e1;
  color: #092440;
  border-radius: 8px;
  padding: 0.625rem 1.25rem;
  font-weight: 600;
  font-size: 0.875rem;
  cursor: pointer;
  transition: background 0.15s ease, border-color 0.15s ease, color 0.15s ease;
}

.btn-modal-cancel:hover:not(:disabled) {
  background: #f8fafc;
  border-color: #94a3b8;
  color: #103C78;
}

.btn-modal-cancel:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.modal-footer .btn-primary {
  padding: 0.625rem 1.25rem;
  font-weight: 600;
  font-size: 0.875rem;
  border-radius: 8px;
}

@media (max-width: 600px) {
  .modal-register-teacher {
    max-height: 92vh;
    border-radius: 12px;
  }

  .modal-header {
    padding: 1.125rem 1.25rem;
  }

  .modal-body-scroll {
    padding: 1rem 1.25rem;
  }

  .modal-footer {
    padding: 0.875rem 1.25rem;
  }
}

.both-level-warning-banner {
  background: #fffbeb;
  border: 1px solid #fde68a;
  color: #92400e;
  border-radius: 10px;
  padding: 0.85rem 1.1rem;
  margin-bottom: 1rem;
  font-size: 0.84rem;
  line-height: 1.45;
}

.both-warning-content {
  display: flex;
  align-items: flex-start;
  gap: 0.65rem;
}

.both-warning-content svg {
  flex-shrink: 0;
  margin-top: 2px;
  color: #d97706;
}

.both-teacher-chips {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  margin-left: 0.4rem;
}

.both-teacher-chip {
  border: 1px solid #f59e0b;
  background: #ffffff;
  color: #92400e;
  border-radius: 6px;
  padding: 0.15rem 0.55rem;
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
  font-family: inherit;
}

.both-teacher-chip:hover {
  background: #fef3c7;
}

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
.header-action-group {
  display: inline-flex;
  align-items: center;
  gap: 0.65rem;
}
.btn-archive-outline {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  background: #ffffff;
  color: #092440;
  border: 1px solid #cbd5e1;
  text-decoration: none;
  font-weight: 600;
  transition: background-color 0.15s ease, border-color 0.15s ease;
}
.btn-archive-outline:hover {
  background: #f8fafc;
  border-color: #94a3b8;
  color: #092440;
}
</style>
