<template>
  <div class="page-container">
    <!-- Standardized Page Header -->
    <ReportsPageHeader
      title="Learner Records"
      description="View complete individual learner records including information, modules, assessments, and progress."
    />

    <!-- Learner Search / Selector -->
    <div class="std-filter-card">
      <div class="std-filter-row">
        <SchoolYearFilter
          v-model="selectedSchoolYearId"
          @active-loaded="(sy) => (activeSchoolYearId = String(sy.id))"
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

        <div class="std-filter-field std-filter-search">
          <label class="std-filter-label" for="rlr-search-input">Search</label>
          <div class="std-search-wrap">
            <svg class="std-search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
            </svg>
            <input
              id="rlr-search-input"
              v-model="searchQuery"
              type="text"
              class="std-search-input"
              placeholder="Search learner by name or LRN..."
            />
          </div>
        </div>

        <div class="std-filter-action">
          <ClearFiltersButton @click="resetFilters" />
        </div>
      </div>
    </div>

    <!-- Learner List or Selected Learner -->
    <div v-if="!selectedLearner" class="table-card">
      <div class="empty-state-box">
        <div class="empty-state-graphic">
          <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
            <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87"/><path d="M16 3.13a4 4 0 010 7.75"/>
          </svg>
        </div>
        <h3>No learner records available</h3>
        <p>Search for a learner or add learners to the system to view their complete records.</p>
      </div>
    </div>

    <!-- Selected Learner Detail -->
    <div v-else>
      <!-- Learner Header Card -->
      <div class="card-box" style="margin-bottom: 1.25rem;">
        <div style="display: flex; align-items: center; justify-content: space-between;">
          <div>
            <h3 style="margin-bottom: 0.25rem;">{{ selectedLearner.name }}</h3>
            <p style="color: var(--color-text-secondary); font-size: 0.875rem;">
              LRN: {{ selectedLearner.lrn }} · {{ selectedLearner.center }}
            </p>
          </div>
          <button class="btn btn-secondary" @click="selectedLearner = null">
            ← Back to List
          </button>
        </div>
      </div>

      <!-- Record Tabs -->
      <div class="tab-bar-card">
        <button
          v-for="tab in recordTabs"
          :key="tab"
          class="tab-btn"
          :class="{ active: activeTab === tab }"
          @click="activeTab = tab"
        >
          {{ tab }}
        </button>
      </div>

      <!-- Tab Content -->
      <div class="table-card">
        <!-- Learner Information Tab -->
        <div v-if="activeTab === 'Learner Information'" class="record-section">
          <div class="empty-state-box">
            <div class="empty-state-graphic">
              <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
                <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/>
              </svg>
            </div>
            <h3>Learner information</h3>
            <p>Personal details, enrollment status, and assigned teacher/learning center will be displayed here.</p>
          </div>
        </div>

        <!-- Module Records Tab -->
        <div v-if="activeTab === 'Module Records'" class="record-section">
          <div class="empty-state-box">
            <div class="empty-state-graphic">
              <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
                <path d="M2 3h6a4 4 0 014 4v14a3 3 0 00-3-3H2z"/><path d="M22 3h-6a4 4 0 00-4 4v14a3 3 0 013-3h7z"/>
              </svg>
            </div>
            <h3>No module records yet</h3>
            <p>Module assignments and completion records will appear here once the teacher assigns modules to this learner.</p>
          </div>
        </div>

        <!-- Assessment Records Tab -->
        <div v-if="activeTab === 'Assessment Records'" class="record-section">
          <div class="empty-state-box">
            <div class="empty-state-graphic">
              <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
                <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/>
              </svg>
            </div>
            <h3>No assessment records yet</h3>
            <p>Pre-test and post-test results will appear here once the learner completes assessments.</p>
          </div>
        </div>

        <!-- Learning Progress Tab -->
        <div v-if="activeTab === 'Learning Progress'" class="record-section">
          <div class="empty-state-box">
            <div class="empty-state-graphic">
              <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
                <line x1="12" y1="20" x2="12" y2="10"/><line x1="18" y1="20" x2="18" y2="4"/><line x1="6" y1="20" x2="6" y2="16"/>
              </svg>
            </div>
            <h3>No learning progress data yet</h3>
            <p>Overall learning progress and strand completion tracking will appear here once data is recorded.</p>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import ReportsPageHeader from '../components/ReportsPageHeader.vue';
import SchoolYearFilter from '../components/SchoolYearFilter.vue';
import ClearFiltersButton from '../components/ClearFiltersButton.vue';
import { getLearningCenters } from '../api/learningCenters.js';

const selectedSchoolYearId = ref('');
const activeSchoolYearId = ref('');
const searchQuery = ref('');
const selectedCenter = ref('');
const learningCenters = ref([]);
const selectedLearner = ref(null);
const activeTab = ref('Learner Information');

function onSchoolYearChange() {
  selectedCenter.value = '';
  loadCenters();
}

function resetFilters() {
  searchQuery.value = '';
  selectedCenter.value = '';
  if (activeSchoolYearId.value && selectedSchoolYearId.value !== activeSchoolYearId.value) {
    selectedSchoolYearId.value = activeSchoolYearId.value;
    loadCenters();
  }
}

const recordTabs = [
  'Learner Information',
  'Module Records',
  'Assessment Records',
  'Learning Progress',
];

async function loadCenters() {
  try {
    const syParams = selectedSchoolYearId.value ? { schoolYearId: selectedSchoolYearId.value } : {};
    const { data } = await getLearningCenters(syParams);
    learningCenters.value = data;
  } catch {
    // Fail silently
  }
}

onMounted(loadCenters);
</script>

<style scoped>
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
  min-width: 170px;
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
  color: #0f172a;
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
</style>
