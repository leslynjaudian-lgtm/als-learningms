<template>
  <div class="page-container">
    <!-- Standardized Page Header -->
    <ReportsPageHeader
      title="Attendance Report"
      breadcrumb-title="Attendance"
      description="View consolidated attendance records across learning centers."
    />

    <!-- Filter Card -->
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

        <div class="std-filter-field">
          <label class="std-filter-label">Teacher</label>
          <select v-model="selectedTeacher" class="std-filter-select">
            <option value="">All</option>
            <option v-for="t in teachers" :key="t.id" :value="t.name">
              {{ t.name }}
            </option>
          </select>
        </div>

        <div class="std-filter-field">
          <label class="std-filter-label">From Date</label>
          <CustomDatePicker
            v-model="dateFrom"
            aria-label="From Date"
            placeholder="MM/DD/YYYY"
          />
        </div>

        <div class="std-filter-field">
          <label class="std-filter-label">To Date</label>
          <CustomDatePicker
            v-model="dateTo"
            aria-label="To Date"
            placeholder="MM/DD/YYYY"
            :min-date="dateFrom"
          />
        </div>

        <div class="std-filter-action">
          <ClearFiltersButton @click="resetFilters" />
        </div>

        <div class="std-filter-action std-filter-generate">
          <button class="btn btn-primary" style="height: 40px;" @click="generateReport">
            Generate Report
          </button>
        </div>
      </div>
    </div>

    <!-- Report Body Card -->
    <div class="table-card">
      <div class="empty-state-box">
        <div class="empty-state-graphic">
          <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
            <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>
          </svg>
        </div>
        <h3>No attendance data available</h3>
        <p>Attendance records will appear here once teachers record attendance in the system.</p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import ReportsPageHeader from '../components/ReportsPageHeader.vue';
import CustomDatePicker from '../components/CustomDatePicker.vue';
import SchoolYearFilter from '../components/SchoolYearFilter.vue';
import ClearFiltersButton from '../components/ClearFiltersButton.vue';
import { getLearningCenters } from '../api/learningCenters.js';
import { getTeachers } from '../api/teachers.js';

const selectedSchoolYearId = ref('');
const activeSchoolYearId = ref('');
const selectedCenter = ref('');
const selectedTeacher = ref('');
const dateFrom = ref('');
const dateTo = ref('');
const learningCenters = ref([]);
const teachers = ref([]);

function onSchoolYearChange() {
  selectedCenter.value = '';
  selectedTeacher.value = '';
  loadCenters();
}

function resetFilters() {
  selectedCenter.value = '';
  selectedTeacher.value = '';
  dateFrom.value = '';
  dateTo.value = '';
  if (activeSchoolYearId.value && selectedSchoolYearId.value !== activeSchoolYearId.value) {
    selectedSchoolYearId.value = activeSchoolYearId.value;
    loadCenters();
  }
}

async function loadCenters() {
  try {
    const syParams = selectedSchoolYearId.value ? { schoolYearId: selectedSchoolYearId.value } : {};
    const [cRes, tRes] = await Promise.all([
      getLearningCenters(syParams),
      getTeachers(syParams),
    ]);
    learningCenters.value = cRes.data || [];
    teachers.value = tRes.data || [];
  } catch {
    // Fail silently
  }
}

function generateReport() {
  alert('Generating attendance report...');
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
  min-width: 155px;
}
.std-filter-label {
  font-size: 0.75rem;
  font-weight: 600;
  color: #475569;
  line-height: 1.2;
}
.std-filter-select {
  width: 100%;
  height: 42px;
  min-height: 42px;
  padding: 0 2rem 0 0.75rem;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  font-size: 0.875rem;
  color: #0f172a;
  background-color: #ffffff;
  box-sizing: border-box;
}
.std-filter-action {
  display: flex;
  align-items: flex-end;
  flex-shrink: 0;
}
.std-filter-generate {
  margin-left: auto;
}
.std-filter-action :deep(.btn-clear-filters) {
  height: 40px;
  min-height: 40px;
}
</style>
