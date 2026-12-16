<template>
  <div class="page-container">
    <!-- Standardized Page Header -->
    <PageHeader
      title="Learners"
      description="Manage all learners enrolled in the ALS program."
      :breadcrumbs="[
        { label: 'Dashboard', to: '/dashboard' },
        { label: 'Learners' },
      ]"
    >
      <template #actions>
        <div v-if="!isArchivedSchoolYear" class="header-action-group">
          <router-link to="/dashboard/learners/archive" class="btn btn-archive-outline">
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
            <span>Add Learner</span>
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
          <label class="std-filter-label">ALS Level</label>
          <select v-model="selectedLevel" class="std-filter-select">
            <option value="">All</option>
            <option value="A&E Elementary">A&amp;E Elementary</option>
            <option value="A&E Junior High">A&amp;E Junior High</option>
          </select>
        </div>

        <div class="std-filter-field">
          <label class="std-filter-label">Status</label>
          <select v-model="selectedStatus" class="std-filter-select">
            <option value="">All</option>
            <template v-if="isArchivedSchoolYear">
              <option value="Continuing">Continuing</option>
              <option value="Program Completed">Program Completed</option>
              <option value="Not Continuing">Not Continuing</option>
            </template>
            <template v-else>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </template>
          </select>
        </div>

        <div class="std-filter-field std-filter-search">
          <label class="std-filter-label" for="learners-search-input">Search</label>
          <div class="std-search-wrap">
            <svg class="std-search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
            </svg>
            <input
              id="learners-search-input"
              v-model="searchQuery"
              type="text"
              class="std-search-input"
              placeholder="Search learners..."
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
        <p>Loading learners…</p>
      </div>
    </div>

    <!-- Table Card -->
    <div v-else class="table-card">
      <div class="table-wrapper">
        <table class="data-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Name</th>
              <th>LRN</th>
              <th>Level</th>
              <th>Learning Center</th>
              <th>Assigned Teacher</th>
              <th class="text-center">Status</th>
              <th class="th-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(learner, idx) in filteredLearners" :key="learner.id">
              <td>{{ idx + 1 }}</td>
              <td class="table-cell-name">{{ learner.name }}</td>
              <td>{{ learner.lrn || '—' }}</td>
              <td class="table-cell-als-level">{{ formatAlsLevel(learner.level) }}</td>
              <td>{{ learner.learningCenter }}</td>
              <td>
                <span v-if="learner.assignedTeacher && learner.assignedTeacher !== '—'" class="table-cell-name">
                  {{ learner.assignedTeacher }}
                </span>
                <span v-else style="color: #94a3b8; font-style: italic;">
                  Unassigned
                </span>
              </td>
              <td class="text-center">
                <span class="badge" :class="getLearnerStatusBadgeClass(learner.status)">
                  {{ learner.status }}
                </span>
              </td>
              <td class="td-actions">
                <div class="cell-actions">
                  <button type="button" class="btn-icon btn-icon-view" title="View" aria-label="View Learner" @click="openViewModal(learner)">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                      <circle cx="12" cy="12" r="3"/>
                    </svg>
                  </button>
                  <button v-if="!isArchivedSchoolYear" type="button" class="btn-icon btn-icon-edit" title="Edit" aria-label="Edit Learner" @click="openEditModal(learner)">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/>
                    </svg>
                  </button>
                  <button v-if="!isArchivedSchoolYear" type="button" class="btn-icon btn-icon-archive" title="Archive Learner" aria-label="Archive Learner" @click="openArchiveModal(learner)">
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
      <div v-if="filteredLearners.length === 0" class="empty-state-box">
        <div class="empty-state-graphic">
          <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
            <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87"/><path d="M16 3.13a4 4 0 010 7.75"/>
          </svg>
        </div>
        <h3>No learners registered yet.</h3>
        <p>Only display learners registered by the Admin.</p>
      </div>
    </div>

    <!-- Register New Learner Modal -->
    <div v-if="showAddModal && !isArchivedSchoolYear" class="modal-overlay" @click.self="closeAddModal">
      <div class="modal modal-register-learner">
        <!-- Fixed Modal Header -->
        <div class="modal-header-fixed">
          <div>
            <h2 class="modal-title">{{ editingLearner ? 'Edit Learner' : 'Register New Learner' }}</h2>
            <p class="modal-subtitle">{{ editingLearner ? 'Update learner information in the system.' : 'Add a new ALS learner to the system.' }}</p>
          </div>
          <button
            type="button"
            class="modal-close-btn"
            @click="closeAddModal"
            title="Close"
            aria-label="Close modal"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>

        <!-- Modal Form Wrapper -->
        <form class="modal-form-wrapper" @submit.prevent="handleRegisterLearner">
          <!-- Scrollable Modal Body -->
          <div class="modal-body-scrollable">
            <!-- 1. PERSONAL INFORMATION -->
            <div class="form-section-header">
              <span class="section-title">PERSONAL INFORMATION</span>
              <div class="section-line"></div>
            </div>

            <div class="form-grid-2">
              <div class="field-group">
                <label class="field-label" for="learner-first-name">
                  First Name <span class="required">*</span>
                </label>
                <input
                  id="learner-first-name"
                  v-model="learnerForm.firstName"
                  type="text"
                  class="field-input"
                  placeholder="Enter first name"
                  required
                  autocomplete="given-name"
                />
              </div>

              <div class="field-group">
                <label class="field-label" for="learner-middle-name">
                  Middle Name
                </label>
                <input
                  id="learner-middle-name"
                  v-model="learnerForm.middleName"
                  type="text"
                  class="field-input"
                  placeholder="Enter middle name"
                  autocomplete="additional-name"
                />
              </div>
            </div>

            <div class="field-group" style="margin-bottom: 0.85rem;">
              <label class="field-label" for="learner-last-name">
                Last Name <span class="required">*</span>
              </label>
              <input
                id="learner-last-name"
                v-model="learnerForm.lastName"
                type="text"
                class="field-input"
                placeholder="Enter last name"
                required
                autocomplete="family-name"
              />
            </div>

            <div class="form-grid-2">
              <div class="field-group">
                <label class="field-label" for="learner-lrn">
                  LRN
                </label>
                <input
                  id="learner-lrn"
                  v-model="learnerForm.lrn"
                  type="text"
                  class="field-input"
                  placeholder="Enter LRN"
                  maxlength="20"
                  @blur="handleLrnLookup"
                />
              </div>

              <div class="field-group">
                <label class="field-label" for="learner-dob">
                  Date of Birth <span class="required">*</span>
                </label>
                <input
                  id="learner-dob"
                  v-model="learnerForm.dob"
                  type="date"
                  class="field-input field-date"
                  required
                />
              </div>
            </div>

            <div v-if="!editingLearner && progressionCandidate" class="progression-banner" style="margin-bottom: 1rem; padding: 0.85rem 1rem; border-radius: 10px; background: #eff6ff; border: 1px solid #bfdbfe; color: #1e3a8a; font-size: 0.875rem;">
              <div style="font-weight: 600; margin-bottom: 0.35rem;">
                Existing A&amp;E Elementary Program Completer Found
              </div>
              <div style="margin-bottom: 0.6rem;">
                <strong>{{ progressionCandidate.fullName }}</strong> (LRN: {{ progressionCandidate.lrn }}) completed A&amp;E Elementary. Re-enroll using their existing account instead of creating a duplicate.
              </div>
              <button
                type="button"
                class="btn btn-primary btn-sm"
                :disabled="reEnrollMode"
                @click="applyProgressionReEnroll"
              >
                {{ reEnrollMode ? 'Re-enrolling in A&amp;E Junior High' : 'Re-enroll in A&amp;E Junior High' }}
              </button>
            </div>

            <div class="form-grid-2">
              <div class="field-group">
                <label class="field-label" for="learner-sex">
                  Sex <span class="required">*</span>
                </label>
                <div class="select-wrapper">
                  <select
                    id="learner-sex"
                    v-model="learnerForm.sex"
                    class="field-select"
                    required
                  >
                    <option value="" disabled selected>Select sex</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                  </select>
                </div>
              </div>

              <div class="field-group">
                <label class="field-label" for="learner-contact">Contact Number</label>
                <input
                  id="learner-contact"
                  v-model="learnerForm.contactNumber"
                  type="tel"
                  class="field-input"
                  placeholder="Enter contact number"
                  autocomplete="tel"
                />
              </div>
            </div>

            <div class="field-group" style="margin-bottom: 0.85rem;">
              <label class="field-label" for="learner-address">Address</label>
              <input
                id="learner-address"
                v-model="learnerForm.address"
                type="text"
                class="field-input"
                placeholder="Enter address"
                autocomplete="street-address"
              />
            </div>

            <!-- 2. LEARNING INFORMATION -->
            <div class="form-section-header">
              <span class="section-title">LEARNING INFORMATION</span>
              <div class="section-line"></div>
            </div>

            <div class="form-grid-2">
              <div class="field-group">
                <label class="field-label" for="learner-center">
                  Learning Center <span class="required">*</span>
                </label>
                <div class="select-wrapper">
                  <select
                    id="learner-center"
                    v-model="learnerForm.learningCenterId"
                    class="field-select"
                    required
                  >
                    <option value="" disabled selected>Select learning center</option>
                    <option
                      v-for="center in learningCenters"
                      :key="center.id"
                      :value="center.id"
                    >
                      {{ center.name }}
                    </option>
                  </select>
                </div>
              </div>

              <div class="field-group">
                <label class="field-label" for="learner-level">
                  ALS Level <span class="required">*</span>
                </label>
                <div class="select-wrapper">
                  <select
                    id="learner-level"
                    v-model="learnerForm.level"
                    class="field-select"
                    required
                  >
                    <option value="" disabled selected>Select ALS level</option>
                    <option value="A&E Elementary">A&E Elementary</option>
                    <option value="A&E Junior High">A&E Junior High</option>
                  </select>
                </div>
              </div>
            </div>

            <div class="form-grid-2">
              <div class="field-group">
                <label class="field-label" for="learner-teacher">
                  Assigned Teacher
                </label>

                <!-- Disabled until both Learning Center and ALS Level are selected -->
                <template v-if="!hasCenterAndLevel">
                  <div class="select-wrapper">
                    <select
                      id="learner-teacher"
                      class="field-select field-input--disabled"
                      disabled
                    >
                      <option value="" selected>Select Learning Center and ALS Level first.</option>
                    </select>
                  </div>
                </template>

                <!-- Selectable dropdown filtered by Learning Center, ALS Level, and active School Year -->
                <template v-else>
                  <div class="select-wrapper">
                    <select
                      id="learner-teacher"
                      v-model="learnerForm.assignedTeacherId"
                      class="field-select"
                    >
                      <option value="">-- No Assigned Teacher (Unassigned) --</option>
                      <option
                        v-if="eligibleTeachers.length === 0"
                        value=""
                        disabled
                      >
                        No teacher assigned to the selected Learning Center and ALS Level.
                      </option>
                      <option
                        v-for="t in eligibleTeachers"
                        :key="t.id"
                        :value="t.id"
                      >
                        {{ t.fullName || t.name }}
                      </option>
                    </select>
                  </div>
                  <span
                    v-if="eligibleTeachers.length === 0"
                    class="field-helper-text field-helper-text--warning"
                  >
                    No teacher assigned to the selected Learning Center and ALS Level.
                  </span>
                </template>
              </div>

              <div class="field-group">
                <label class="field-label" for="learner-status">Status</label>
                <div class="select-wrapper">
                  <select
                    id="learner-status"
                    v-model="learnerForm.status"
                    class="field-select"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
              </div>
            </div>

            <div class="form-grid-2">
              <div class="field-group">
                <label class="field-label" for="learner-date-registered">Date Registered</label>
                <input
                  id="learner-date-registered"
                  v-model="learnerForm.dateRegistered"
                  type="date"
                  class="field-input field-date"
                />
              </div>
            </div>

            <!-- 3. PORTAL LOGIN CREDENTIALS -->
            <div class="form-section-header">
              <span class="section-title">PORTAL LOGIN CREDENTIALS</span>
              <div class="section-line"></div>
            </div>

            <!-- Login Information Callout Box -->
            <div class="info-alert-box">
              <div class="info-alert-icon-wrap">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="info-alert-icon">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
                  <circle cx="12" cy="7" r="4"/>
                </svg>
              </div>
              <div class="info-alert-content">
                <strong>Automatic Full Name Login:</strong>
                <p>
                  Learners will login directly using their registered <strong>Full Name</strong> (e.g. <code class="login-name-example-code">{{ learnerFullNamePreview || 'Juan Dela Cruz' }}</code>). No separate username generation needed.
                </p>
              </div>
            </div>

            <div class="field-group login-name-field-group">
              <label class="field-label" for="learner-login-name">Login Name (Full Name)</label>
              <LockedFieldTooltip message="This field cannot be edited.">
                <input
                  id="learner-login-name"
                  :value="learnerFullNamePreview || '—'"
                  type="text"
                  class="field-input field-login-name-preview"
                  readonly
                  title="This field cannot be edited."
                />
              </LockedFieldTooltip>
            </div>

            <!-- Error message banner -->
            <div v-if="formError" class="form-error-banner">
              {{ formError }}
            </div>
          </div>

          <!-- Fixed Modal Footer -->
          <div class="modal-footer-fixed">
            <button
              type="button"
              class="btn-modal-cancel"
              :disabled="submitting"
              @click="closeAddModal"
            >
              Cancel
            </button>
            <button
              type="submit"
              class="btn-modal-submit"
              :disabled="submitting"
            >
              {{ submitting ? (editingLearner ? 'Saving…' : (reEnrollMode ? 'Re-enrolling…' : 'Registering…')) : (editingLearner ? 'Save Changes' : (reEnrollMode ? 'Re-enroll Learner' : 'Register Learner')) }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- View Learner Details Modal -->
    <div v-if="showViewModal" class="modal-overlay" @click.self="showViewModal = false">
      <div class="modal" style="max-width: 580px; width: 90%; background: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: var(--shadow-lg);">
        <div class="modal-header-fixed" style="border-bottom: 1px solid var(--color-border); padding: 1.25rem 1.5rem; display: flex; align-items: center; justify-content: space-between;">
          <div>
            <h2 class="modal-title" style="font-size: 1.2rem; font-weight: 700; color: var(--color-text);">Learner Information</h2>
            <p class="modal-subtitle" style="font-size: 0.85rem; color: var(--color-text-secondary);">Comprehensive student record details</p>
          </div>
          <button type="button" class="modal-close-btn" @click="showViewModal = false" title="Close" aria-label="Close modal">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>
        <div class="modal-body-scrollable" style="padding: 1.5rem; max-height: 70vh; overflow-y: auto;">
          <div class="details-grid">
            <div class="detail-item">
              <span class="detail-label">Last Name</span>
              <span class="detail-value" style="font-weight: 600; color: var(--color-primary);">{{ viewingLearner?.lastName || '—' }}</span>
            </div>
            <div class="detail-item">
              <span class="detail-label">First Name</span>
              <span class="detail-value" style="font-weight: 600; color: var(--color-primary);">{{ viewingLearner?.firstName || '—' }}</span>
            </div>
            <div class="detail-item">
              <span class="detail-label">Middle Name</span>
              <span class="detail-value" style="font-weight: 600; color: var(--color-primary);">{{ viewingLearner?.middleName || '—' }}</span>
            </div>
            <div class="detail-item">
              <span class="detail-label">LRN</span>
              <span class="detail-value">{{ viewingLearner?.lrn || '—' }}</span>
            </div>
            <div class="detail-item">
              <span class="detail-label">ALS Level</span>
              <span class="detail-value">{{ viewingLearner?.level === 'ELEMENTARY' ? 'A&E Elementary' : (viewingLearner?.level === 'JUNIOR' || viewingLearner?.level === 'LOWER_SECONDARY' || viewingLearner?.level === 'A&E Junior' || viewingLearner?.level === 'A&E Junior High' ? 'A&E Junior High' : viewingLearner?.level) || '—' }}</span>
            </div>
            <div class="detail-item">
              <span class="detail-label">Learning Center</span>
              <span class="detail-value">{{ viewingLearner?.learningCenter || '—' }}</span>
            </div>
            <div class="detail-item">
              <span class="detail-label">Assigned Teacher</span>
              <span class="detail-value" style="font-weight: 600; color: #103C78;">{{ viewingLearner?.assignedTeacher || viewingLearner?.teacher || '—' }}</span>
            </div>
            <div class="detail-item">
              <span class="detail-label">Status</span>
              <span class="detail-value">
                <span class="badge" :class="getLearnerStatusBadgeClass(viewingLearner?.status)">
                  {{ viewingLearner?.status || 'Active' }}
                </span>
              </span>
            </div>
            <div class="detail-item">
              <span class="detail-label">Sex / Gender</span>
              <span class="detail-value">{{ viewingLearner?.sex || viewingLearner?.gender || '—' }}</span>
            </div>
            <div class="detail-item">
              <span class="detail-label">Date of Birth</span>
              <span class="detail-value">{{ viewingLearner?.dob || '—' }}</span>
            </div>
            <div class="detail-item">
              <span class="detail-label">Contact Number</span>
              <span class="detail-value">{{ viewingLearner?.contactNumber || '—' }}</span>
            </div>
            <div class="detail-item">
              <span class="detail-label">Address</span>
              <span class="detail-value">{{ viewingLearner?.address || '—' }}</span>
            </div>
            <div class="detail-item">
              <span class="detail-label">Date Registered</span>
              <span class="detail-value">{{ viewingLearner?.dateRegistered || '—' }}</span>
            </div>
          </div>
        </div>
        <div class="modal-footer-fixed" style="border-top: 1px solid var(--color-border); padding: 1rem 1.5rem; display: flex; justify-content: flex-end; background: #f8fafc;">
          <button type="button" class="btn btn-secondary" @click="showViewModal = false">Close</button>
        </div>
      </div>
    </div>

    <!-- Archive Confirmation Modal (Soft Delete -> Archive) -->
    <AccountActionConfirmModal
      :show="showArchiveModal"
      variant="archive"
      title="Archive Learner?"
      message="Are you sure you want to archive this learner? The learner will be removed from the current list, but their information and associated records will be preserved. You can restore this learner from the Archive."
      cancel-text="Cancel"
      confirm-text="Archive Learner"
      loading-text="Archiving…"
      :loading="archiving"
      @confirm="confirmArchiveLearner"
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
import LockedFieldTooltip from '../components/LockedFieldTooltip.vue';
import { getManilaTodayKey } from '../utils/manilaTime.js';
import { getLearningCenters } from '../api/learningCenters.js';
import { getLearners, registerLearner, checkLearnerLrn, updateLearner, archiveLearner } from '../api/learners.js';
import { getTeachers } from '../api/teachers.js';
import SchoolYearFilter from '../components/SchoolYearFilter.vue';
import ClearFiltersButton from '../components/ClearFiltersButton.vue';
import { formatAlsLevel } from '../utils/alsFormatters.js';

const route = useRoute();
const router = useRouter();

// Archive Modal state
const showArchiveModal = ref(false);
const archivingLearner = ref(null);
const archiving = ref(false);

function openArchiveModal(learner) {
  if (isArchivedSchoolYear.value) {
    showToast('Archived school years are view-only.', 'error');
    return;
  }
  archivingLearner.value = learner;
  showArchiveModal.value = true;
}

function closeArchiveModal() {
  if (archiving.value) return;
  showArchiveModal.value = false;
  archivingLearner.value = null;
}

async function confirmArchiveLearner() {
  if (!archivingLearner.value) return;
  if (isArchivedSchoolYear.value) {
    showToast('Archived school years are view-only.', 'error');
    showArchiveModal.value = false;
    archivingLearner.value = null;
    return;
  }
  archiving.value = true;
  const id = archivingLearner.value.id;
  try {
    const payload = selectedSchoolYearId.value ? { schoolYearId: Number(selectedSchoolYearId.value) } : {};
    await archiveLearner(id, payload);
    showToast('Learner archived successfully.');
    showArchiveModal.value = false;
    archivingLearner.value = null;
    await loadLearners();
  } catch (err) {
    console.error('Failed to archive learner:', err);
    showToast(
      err.response?.data?.error || 'Failed to archive learner. Please try again.',
      'error'
    );
    showArchiveModal.value = false;
    archivingLearner.value = null;
  } finally {
    archiving.value = false;
  }
}

// Search & Filter state
const searchQuery = ref('');
const selectedCenter = ref('');
const selectedLevel = ref('');
const selectedStatus = ref('');
const loading = ref(false);

const learners = ref([]);
const learningCenters = ref([]);
const teachers = ref([]);

// Modal & Form State
const showAddModal = ref(false);
const showViewModal = ref(false);
const viewingLearner = ref(null);
const editingLearner = ref(null);
const submitting = ref(false);
const formError = ref('');
const progressionCandidate = ref(null);
const reEnrollMode = ref(false);

function getTodayFormatted() {
  return getManilaTodayKey();
}

const learnerForm = reactive({
  lrn: '',
  firstName: '',
  middleName: '',
  lastName: '',
  dob: '',
  sex: '',
  contactNumber: '',
  address: '',
  learningCenterId: '',
  assignedTeacherId: '',
  username: '',
  level: '',
  status: 'Active',
  dateRegistered: getTodayFormatted(),
});

const learnerFullNamePreview = computed(() => {
  const normalizeNamePart = (val) => String(val || '').trim().replace(/\s+/g, ' ');
  const first = normalizeNamePart(learnerForm.firstName);
  const last = normalizeNamePart(learnerForm.lastName);
  if (first && last) {
    return `${first} ${last}`;
  }
  return '';
});

// Toast notification system (shared portal toast)
const toasts = ref([]);
const { showToast } = useToast();

function getLearnerStatusBadgeClass(status) {
  if (status === 'Active' || status === 'Continuing') return 'badge-success';
  if (status === 'Program Completed') return 'badge-primary';
  return 'badge-muted';
}

// Filtered learners
const filteredLearners = computed(() => {
  return learners.value.filter((learner) => {
    const query = searchQuery.value.toLowerCase().trim();
    const matchesQuery =
      !query ||
      (learner.name && learner.name.toLowerCase().includes(query)) ||
      (learner.lrn && learner.lrn.toLowerCase().includes(query));

    const matchesCenter =
      !selectedCenter.value || learner.learningCenter === selectedCenter.value;

    const learnerDisplayLevel =
      learner.level === 'ELEMENTARY' ? 'A&E Elementary' :
      learner.level === 'JUNIOR' || learner.level === 'LOWER_SECONDARY' || learner.level === 'A&E Junior' || learner.level === 'A&E Junior High' ? 'A&E Junior High' : learner.level;
    const matchesLevel =
      !selectedLevel.value || learnerDisplayLevel === selectedLevel.value;

    const matchesStatus =
      !selectedStatus.value || learner.status === selectedStatus.value;

    return matchesQuery && matchesCenter && matchesLevel && matchesStatus;
  });
});

function openViewModal(learner) {
  viewingLearner.value = learner;
  showViewModal.value = true;
}

function openEditModal(learner) {
  if (isArchivedSchoolYear.value) {
    showToast('Archived school years are view-only.', 'error');
    return;
  }
  editingLearner.value = learner;
  formError.value = '';

  let firstName = learner.firstName || '';
  let middleName = learner.middleName || '';
  let lastName = learner.lastName || '';

  // Fallback parsing if firstName/lastName not directly present
  if (!firstName && !lastName) {
    const raw = learner.name || learner.fullName || '';
    if (raw.includes(',')) {
      const [lastPart, rest] = raw.split(',').map((s) => s.trim());
      lastName = lastPart;
      const restParts = (rest || '').split(' ').filter(Boolean);
      firstName = restParts[0] || '';
      middleName = restParts.slice(1).join(' ');
    } else {
      const parts = raw.split(' ').filter(Boolean);
      firstName = parts[0] || '';
      lastName = parts.slice(1).join(' ') || '';
    }
  }

  const matchedCenter = learningCenters.value.find((c) => c.name === learner.learningCenter || c.id === learner.learningCenterId);

  let levelDisplay = learner.level || '';
  if (levelDisplay === 'ELEMENTARY') levelDisplay = 'A&E Elementary';
  else if (levelDisplay === 'JUNIOR' || levelDisplay === 'LOWER_SECONDARY' || levelDisplay === 'A&E Junior' || levelDisplay === 'A&E Junior High') levelDisplay = 'A&E Junior High';

  learnerForm.lrn = learner.lrn || '';
  learnerForm.firstName = firstName;
  learnerForm.middleName = middleName;
  learnerForm.lastName = lastName;
  learnerForm.dob = learner.dob || '';
  learnerForm.sex = learner.sex || learner.gender || 'Male';
  learnerForm.contactNumber = learner.contactNumber || '';
  learnerForm.address = learner.address || '';
  isInitializingModal.value = true;
  learnerForm.learningCenterId = matchedCenter?.id || '';
  learnerForm.assignedTeacherId = learner.assignedTeacherId || '';
  learnerForm.username = learner.username || '';
  learnerForm.level = levelDisplay;
  learnerForm.status = learner.status || 'Active';
  learnerForm.dateRegistered = learner.dateRegistered || getTodayFormatted();
  // Retain existing assigned teacher only if still eligible for this Learning Center & ALS Level
  syncAssignedTeacherForSelection({ preserveUnassigned: true });
  showAddModal.value = true;
  Promise.resolve().then(() => {
    isInitializingModal.value = false;
  });
}

function openAddModal() {
  if (isArchivedSchoolYear.value) {
    showToast('Archived school years are view-only.', 'error');
    return;
  }
  isInitializingModal.value = true;
  editingLearner.value = null;
  formError.value = '';
  progressionCandidate.value = null;
  reEnrollMode.value = false;
  learnerForm.lrn = '';
  learnerForm.firstName = '';
  learnerForm.middleName = '';
  learnerForm.lastName = '';
  learnerForm.dob = '';
  learnerForm.sex = '';
  learnerForm.contactNumber = '';
  learnerForm.address = '';
  learnerForm.learningCenterId = '';
  learnerForm.assignedTeacherId = '';
  learnerForm.username = '';
  learnerForm.level = '';
  learnerForm.status = 'Active';
  learnerForm.dateRegistered = getTodayFormatted();
  showAddModal.value = true;
  Promise.resolve().then(() => {
    isInitializingModal.value = false;
  });
}

function closeAddModal() {
  if (submitting.value) return;
  showAddModal.value = false;
  editingLearner.value = null;
  formError.value = '';
  progressionCandidate.value = null;
  reEnrollMode.value = false;
}

async function handleLrnLookup() {
  if (editingLearner.value) return;
  const trimmed = learnerForm.lrn.trim();
  if (!trimmed) {
    progressionCandidate.value = null;
    reEnrollMode.value = false;
    return;
  }
  try {
    const { data } = await checkLearnerLrn(trimmed);
    if (data?.found && data?.eligibleForProgression && data?.learner) {
      progressionCandidate.value = data.learner;
    } else {
      progressionCandidate.value = null;
      reEnrollMode.value = false;
    }
  } catch {
    // Non-blocking lookup
  }
}

function applyProgressionReEnroll() {
  const c = progressionCandidate.value;
  if (!c) return;
  reEnrollMode.value = true;
  learnerForm.firstName = c.firstName || '';
  learnerForm.middleName = c.middleName || '';
  learnerForm.lastName = c.lastName || '';
  learnerForm.dob = c.birthDate ? String(c.birthDate).slice(0, 10) : '';
  learnerForm.sex = c.gender || '';
  learnerForm.contactNumber = c.contactNo || '';
  learnerForm.address = c.address || '';
  learnerForm.level = 'A&E Junior High';
  learnerForm.status = 'Active';
  formError.value = '';
}

const isInitializingModal = ref(false);

function normalizeAlsLevelKey(val) {
  if (!val) return null;
  const s = String(val).trim().toLowerCase();
  if (!s) return null;
  if (s === 'both' || (s.includes('elem') && (s.includes('jun') || s.includes('high') || s.includes('sec')))) {
    return 'BOTH';
  }
  if (s.includes('elem')) return 'ELEMENTARY';
  if (s.includes('jun') || s.includes('sec') || s.includes('high')) return 'JUNIOR';
  return null;
}

const hasCenterAndLevel = computed(() => Boolean(learnerForm.learningCenterId && learnerForm.level));

const eligibleTeachers = computed(() => {
  if (!hasCenterAndLevel.value) return [];
  const selectedCenterId = Number(learnerForm.learningCenterId);
  const selectedLevelKey = normalizeAlsLevelKey(learnerForm.level);
  if (!selectedCenterId || !selectedLevelKey) return [];

  return teachers.value.filter((t) => {
    if (t.isArchived) return false;
    if (t.hasActiveSyAssignment === false) return false;
    const status = String(t.status || 'Active').trim().toLowerCase();
    if (status !== 'active') return false;
    if (Number(t.learningCenterId) !== selectedCenterId) return false;

    const teacherLevelKey = normalizeAlsLevelKey(t.assignedAlsLevel || t.specialization || t.programLevel);
    if (!teacherLevelKey) return false;
    return teacherLevelKey === 'BOTH' || teacherLevelKey === selectedLevelKey;
  });
});

function syncAssignedTeacherForSelection({ preserveUnassigned = false } = {}) {
  if (!hasCenterAndLevel.value) {
    learnerForm.assignedTeacherId = '';
    return;
  }
  const matches = eligibleTeachers.value;
  const currentId = Number(learnerForm.assignedTeacherId);
  const stillValid = currentId && matches.some((t) => Number(t.id) === currentId);

  if (matches.length === 0) {
    learnerForm.assignedTeacherId = '';
  } else if (matches.length === 1) {
    if (preserveUnassigned && !currentId) {
      learnerForm.assignedTeacherId = '';
    } else {
      learnerForm.assignedTeacherId = matches[0].id;
    }
  } else if (!stillValid) {
    learnerForm.assignedTeacherId = '';
  }
}

// Re-evaluate eligible teachers whenever Learning Center or ALS Level changes
watch(
  [() => learnerForm.learningCenterId, () => learnerForm.level],
  () => {
    if (isInitializingModal.value) return;
    syncAssignedTeacherForSelection();
  }
);

async function loadCenters() {
  try {
    const { data } = await getLearningCenters();
    learningCenters.value = data;
  } catch (err) {
    console.error('Failed to load learning centers:', err);
  }
}

async function loadTeachers() {
  try {
    const syId = selectedSchoolYearId.value || activeSchoolYearId.value;
    const params = syId ? { schoolYearId: syId } : {};
    const { data } = await getTeachers(params);
    teachers.value = Array.isArray(data) ? data : [];
    if (showAddModal.value) {
      syncAssignedTeacherForSelection({ preserveUnassigned: Boolean(editingLearner.value) });
    }
  } catch (err) {
    console.error('Failed to load teachers:', err);
  }
}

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
  loadTeachers();
}

function onSchoolYearChange(syObj) {
  selectedSchoolYearObj.value = syObj || null;
  if (syObj?.id) {
    selectedSchoolYearId.value = String(syObj.id);
    syncSchoolYearQuery(syObj.id);
  }
  selectedCenter.value = '';
  selectedLevel.value = '';
  selectedStatus.value = '';
  loadLearners();
  loadTeachers();
}

function clearFilters() {
  searchQuery.value = '';
  selectedCenter.value = '';
  selectedLevel.value = '';
  selectedStatus.value = '';
  if (activeSchoolYearId.value) {
    selectedSchoolYearId.value = activeSchoolYearId.value;
    selectedSchoolYearObj.value = activeSchoolYearObj.value;
    syncSchoolYearQuery(activeSchoolYearId.value);
  }
  loadLearners();
  loadTeachers();
}

async function loadLearners() {
  loading.value = true;
  try {
    const params = selectedSchoolYearId.value ? { schoolYearId: selectedSchoolYearId.value } : {};
    const { data } = await getLearners(params);
    if (Array.isArray(data)) {
      learners.value = data;
    }
  } catch {
    // Graceful fallback
  } finally {
    loading.value = false;
  }
}

async function handleRegisterLearner() {
  formError.value = '';
  if (isArchivedSchoolYear.value) {
    showToast('Archived school years are view-only.', 'error');
    showAddModal.value = false;
    return;
  }

  // Validations
  if (!learnerForm.firstName.trim()) {
    formError.value = 'First name is required.';
    return;
  }
  if (!learnerForm.lastName.trim()) {
    formError.value = 'Last name is required.';
    return;
  }
  if (!learnerForm.dob) {
    formError.value = 'Date of birth is required.';
    return;
  }
  if (!learnerForm.sex) {
    formError.value = 'Please select sex.';
    return;
  }
  if (!learnerForm.learningCenterId) {
    formError.value = 'Please select a learning center.';
    return;
  }
  if (!learnerForm.level) {
    formError.value = 'Please select an ALS level.';
    return;
  }
  if (learnerForm.assignedTeacherId) {
    const chosenId = Number(learnerForm.assignedTeacherId);
    const isEligible = eligibleTeachers.value.some((t) => Number(t.id) === chosenId);
    if (!isEligible) {
      formError.value = 'Selected teacher does not match the chosen Learning Center and ALS Level.';
      return;
    }
  }

  submitting.value = true;
  const first = learnerForm.firstName.trim();
  const middle = learnerForm.middleName ? learnerForm.middleName.trim() : '';
  const last = learnerForm.lastName.trim();
  const fullName = middle ? `${last}, ${first} ${middle}` : `${last}, ${first}`;

  let apiLevel = 'JUNIOR';
  if (learnerForm.level === 'A&E Elementary' || learnerForm.level === 'ELEMENTARY') {
    apiLevel = 'ELEMENTARY';
  } else if (learnerForm.level === 'A&E Junior High' || learnerForm.level === 'A&E Junior' || learnerForm.level === 'JUNIOR') {
    apiLevel = 'JUNIOR';
  }

  const payload = {
    schoolYearId: selectedSchoolYearId.value ? Number(selectedSchoolYearId.value) : undefined,
    lrn: learnerForm.lrn.trim() || undefined,
    firstName: first,
    middleName: middle || null,
    lastName: last,
    dob: learnerForm.dob,
    sex: learnerForm.sex,
    contactNumber: learnerForm.contactNumber.trim(),
    address: learnerForm.address.trim(),
    learningCenterId: learnerForm.learningCenterId,
    assignedTeacherId: learnerForm.assignedTeacherId ? parseInt(learnerForm.assignedTeacherId, 10) : null,
    username: learnerForm.username ? learnerForm.username.trim() : undefined,
    level: apiLevel,
    status: learnerForm.status,
    dateRegistered: learnerForm.dateRegistered,
  };

  // If editing an existing learner
  if (editingLearner.value) {
    try {
      const { data } = await updateLearner(editingLearner.value.id, payload);
      const idx = learners.value.findIndex((l) => l.id === editingLearner.value.id);
      if (idx !== -1) {
        learners.value[idx] = data;
      }
      showToast(`Learner "${fullName}" updated successfully.`);
      showAddModal.value = false;
      editingLearner.value = null;
    } catch (err) {
      formError.value = err.response?.data?.error || 'Failed to update learner.';
    } finally {
      submitting.value = false;
    }
    return;
  }

  try {
    const { data } = await registerLearner(payload);
    if (data?.reEnrolled) {
      showToast(`Learner "${data.name || fullName}" re-enrolled in A&E Junior High successfully.`);
    } else {
      showToast(`Learner "${data.name || fullName}" registered successfully.`);
    }
    showAddModal.value = false;
    progressionCandidate.value = null;
    reEnrollMode.value = false;
    await loadLearners();
  } catch (err) {
    if (err.response?.data?.error) {
      formError.value = err.response.data.error;
      return;
    }
    formError.value = 'Failed to register learner. Please check your network or server.';
  } finally {
    submitting.value = false;
  }
}

function applyRouteSearchAndView() {
  if (route.query.search) {
    searchQuery.value = String(route.query.search);
  }
  if (route.query.view) {
    const targetId = Number(route.query.view);
    const found = learners.value.find((l) => Number(l.id) === targetId);
    if (found) {
      openViewModal(found);
    }
  }
}

watch(
  () => [route.query.search, route.query.view],
  () => {
    applyRouteSearchAndView();
  }
);

onMounted(async () => {
  await Promise.all([loadCenters(), loadTeachers(), loadLearners()]);
  if (route.query.add === 'true' || route.query.add === '1') {
    openAddModal();
  }
  applyRouteSearchAndView();
});
</script>

<style scoped>
.modal.modal-register-learner,
.modal-register-learner {
  background: #ffffff;
  border-radius: 16px;
  width: 100%;
  max-width: 640px;
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04);
  box-sizing: border-box;
  overflow: hidden;
  overflow-y: hidden;
  animation: modalEnter 0.22s ease-out;
}

@keyframes modalEnter {
  from {
    opacity: 0;
    transform: scale(0.96) translateY(8px);
  }
  to {
    opacity: 1;
    transform: scale(1) translateY(0);
  }
}

/* Fixed Header */
.modal-header-fixed {
  padding: 1.5rem 1.75rem 1rem;
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  flex-shrink: 0;
  background: #ffffff;
}

.modal-title {
  font-size: 1.25rem;
  font-weight: 700;
  color: #092440;
  line-height: 1.2;
  margin: 0;
}

.modal-subtitle {
  font-size: 0.875rem;
  color: #64748b;
  margin: 0.25rem 0 0;
  line-height: 1.4;
}

.modal-close-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: none;
  background: transparent;
  color: #64748b;
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease;
  padding: 0;
  flex-shrink: 0;
  margin-left: 0.5rem;
  margin-top: -2px;
}

.modal-close-btn:hover {
  background: #f1f5f9;
  color: #092440;
}

/* Form Wrapper */
.modal-form-wrapper {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

/* Scrollable Body */
.modal-body-scrollable {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 0 1.75rem 1.25rem;
}

/* Section Header */
.form-section-header {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  margin: 1.15rem 0 0.85rem;
}

.form-section-header:first-child {
  margin-top: 0.25rem;
}

.section-title {
  font-size: 0.75rem;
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
.modal-register-learner .form-grid-2,
.form-grid-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
  margin-bottom: 0.85rem;
}

@media (max-width: 600px) {
  .modal-register-learner .form-grid-2,
  .form-grid-2 {
    grid-template-columns: 1fr;
    gap: 0.75rem;
  }
}

/* Field Styles */
.modal-register-learner .field-group,
.field-group {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.modal-register-learner .field-label,
.field-label {
  font-size: 0.8125rem;
  font-weight: 600;
  color: #334155;
}

.modal-register-learner .required,
.required {
  color: #ef4444;
  margin-left: 2px;
}

.modal-register-learner .field-input,
.modal-register-learner .field-select,
.field-input,
.field-select {
  width: 100%;
  height: auto;
  min-height: 0;
  padding: 0.625rem 0.85rem;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  font-size: 0.875rem;
  color: #092440;
  background: #ffffff;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
  outline: none;
  box-sizing: border-box;
}

.modal-register-learner .field-input:focus,
.modal-register-learner .field-select:focus,
.field-input:focus,
.field-select:focus {
  border-color: #103C78;
  box-shadow: 0 0 0 3px rgba(16, 60, 120, 0.12);
}

.field-input::placeholder {
  color: #94a3b8;
}

.field-input--disabled {
  background: #f8fafc !important;
  color: #64748b !important;
  border-color: #e2e8f0 !important;
  cursor: not-allowed !important;
}

.field-input--empty-teacher {
  color: #92400e !important;
  background: #fffbeb !important;
  border-color: #fde68a !important;
}

.field-helper-text {
  font-size: 0.75rem;
  line-height: 1.35;
  color: #475569;
  margin-top: 0.1rem;
}

.field-helper-text--warning {
  color: #b45309;
}

.field-date {
  color: #092440;
}

.field-date::-webkit-calendar-picker-indicator {
  cursor: pointer;
  opacity: 0.55;
  transition: opacity 0.15s;
}

.field-date::-webkit-calendar-picker-indicator:hover {
  opacity: 0.9;
}

.modal-register-learner .select-wrapper,
.select-wrapper {
  position: relative;
  display: block;
  width: 100%;
}

.modal-register-learner .select-wrapper .field-select,
.modal-register-learner .field-select,
.field-select {
  appearance: none;
  -webkit-appearance: none;
  -moz-appearance: none;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%2364748b' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 0.75rem center;
  background-size: 16px 16px;
  padding-right: 2.25rem;
  cursor: pointer;
}

/* Callout Box */
.modal-register-learner .info-alert-box,
.info-alert-box {
  background: #eef3fa;
  border: 1px solid #bfd2ec;
  border-radius: 10px;
  padding: 0.85rem 1rem;
  margin-top: 1rem;
  margin-bottom: 1.15rem;
  min-height: 74px;
  display: flex;
  align-items: flex-start;
  gap: 0.75rem;
  box-sizing: border-box;
}

.modal-register-learner .info-alert-icon-wrap,
.info-alert-icon-wrap {
  flex-shrink: 0;
  margin-top: 1px;
}

.modal-register-learner .info-alert-icon,
.info-alert-icon {
  color: #103C78;
}

.modal-register-learner .info-alert-content,
.info-alert-content {
  flex: 1;
  min-width: 0;
}

.modal-register-learner .info-alert-content strong,
.info-alert-content strong {
  display: block;
  font-size: 0.875rem;
  color: #0D3163;
  font-weight: 700;
  margin-bottom: 2px;
}

.modal-register-learner .info-alert-content p,
.info-alert-content p {
  font-size: 0.8125rem;
  color: #103C78;
  margin: 0;
  line-height: 1.45;
}

.modal-register-learner .info-alert-content p strong,
.info-alert-content p strong {
  display: inline;
  font-size: inherit;
  color: inherit;
  font-weight: 700;
  margin-bottom: 0;
}

.modal-register-learner .login-name-example-code,
.login-name-example-code {
  display: inline-block;
  max-width: 220px;
  vertical-align: bottom;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.78rem;
  line-height: 1.35;
}

.modal-register-learner .login-name-field-group,
.login-name-field-group {
  margin-bottom: 0.85rem;
}

.modal-register-learner .field-login-name-preview,
.field-login-name-preview {
  height: 42px;
  min-height: 42px;
  background-color: #f8fafc !important;
  color: #0D3163 !important;
  font-weight: 600 !important;
  line-height: 1.4;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* Form Error Banner */
.form-error-banner {
  margin-top: 0.85rem;
  padding: 0.65rem 0.85rem;
  background: #fef2f2;
  border: 1px solid #fecaca;
  color: #dc2626;
  border-radius: 8px;
  font-size: 0.8125rem;
  font-weight: 500;
}

/* Fixed Footer */
.modal-footer-fixed {
  padding: 1.15rem 1.75rem 1.5rem;
  background: #ffffff;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 0.75rem;
  flex-shrink: 0;
  box-sizing: border-box;
}

.btn-modal-cancel {
  background: #f1f5f9;
  border: 1px solid transparent;
  color: #334155;
  border-radius: 8px;
  padding: 0.625rem 1.35rem;
  font-weight: 500;
  font-size: 0.875rem;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.btn-modal-cancel:hover:not(:disabled) {
  background: #e2e8f0;
  color: #092440;
}

.btn-modal-cancel:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-modal-submit {
  background: var(--btn-primary-bg, #103C78);
  border: 1px solid var(--btn-primary-border, #103C78);
  color: #ffffff;
  border-radius: 8px;
  padding: 0.625rem 1.35rem;
  font-weight: 500;
  font-size: 0.875rem;
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease;
}

.btn-modal-submit:hover:not(:disabled) {
  background: var(--btn-primary-hover, #0D3163);
  border-color: var(--btn-primary-hover, #0D3163);
}

.btn-modal-submit:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}

@media (max-width: 600px) {
  .modal.modal-register-learner,
  .modal-register-learner {
    max-height: 94vh;
    border-radius: 12px;
  }

  .modal-header-fixed {
    padding: 1.125rem 1.25rem 0.85rem;
  }

  .modal-body-scrollable {
    padding: 0 1.25rem 1rem;
  }

  .modal-footer-fixed {
    padding: 1rem 1.25rem 1.25rem;
  }
}

/* ==========================================================================
   Table Cell Vertical Alignment & Typography (Admin Learners Table)
   ========================================================================== */
.data-table {
  width: 100%;
  border-collapse: collapse;
}

.data-table th {
  vertical-align: middle;
  padding: 0.75rem 1rem;
  text-align: left;
}

.data-table tbody tr {
  vertical-align: middle;
}

.data-table td {
  padding: 0.85rem 1rem;
  vertical-align: middle !important;
  color: var(--color-text, #092440);
}

.table-cell-name {
  font-weight: 600 !important;
  color: #092440 !important;
  vertical-align: middle !important;
}

.data-table td.table-cell-als-level,
.table-cell-als-level {
  display: table-cell !important;
  vertical-align: middle !important;
  text-align: left !important;
  font-weight: 400 !important;
  color: var(--color-text, #092440) !important;
  padding: 0.85rem 1rem !important;
  line-height: normal;
  background: transparent !important;
  border: none !important;
  border-radius: 0 !important;
  box-shadow: none !important;
}

.table-cell-als-level .badge,
.table-cell-als-level .level-pill,
.table-cell-als-level .status-badge,
.table-cell-als-level .pill-level,
.table-cell-als-level span:not(.learner-name-text) {
  font-weight: 400 !important;
  color: inherit !important;
  background: none !important;
  border: none !important;
  padding: 0 !important;
  margin: 0 !important;
  border-radius: 0 !important;
  box-shadow: none !important;
  display: inline !important;
  vertical-align: middle !important;
  line-height: inherit !important;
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
  min-width: 155px;
}
.std-filter-search {
  flex: 1;
  min-width: 210px;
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
