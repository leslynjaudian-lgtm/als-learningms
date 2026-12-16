<template>
  <div class="learning-centers-page">
    <PageHeader
      title="My Learning Centers"
      description="View your current and previous learning center assignments."
      :breadcrumbs="[
        { label: 'Dashboard', to: '/dashboard' },
        { label: 'Learning Centers' },
      ]"
    />

    <!-- Loading State -->
    <div v-if="loading" class="state-container">
      <div class="state-icon-circle">
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="animate-spin">
          <line x1="12" y1="2" x2="12" y2="6"/>
          <line x1="12" y1="18" x2="12" y2="22"/>
          <line x1="4.93" y1="4.93" x2="7.76" y2="7.76"/>
          <line x1="16.24" y1="16.24" x2="19.07" y2="19.07"/>
          <line x1="2" y1="12" x2="6" y2="12"/>
          <line x1="18" y1="12" x2="22" y2="12"/>
          <line x1="4.93" y1="19.07" x2="7.76" y2="16.24"/>
          <line x1="16.24" y1="7.76" x2="19.07" y2="4.93"/>
        </svg>
      </div>
      <h3 class="state-title">Loading assigned learning centers...</h3>
    </div>

    <template v-else>
      <!-- SECTION 1: CURRENT ASSIGNED LEARNING CENTERS -->
      <section class="lc-section">
        <div class="lc-section-header">
          <h2 class="lc-section-title">Current Assigned Learning Centers</h2>
          <div class="lc-section-meta" v-if="activeSchoolYear">
            <span class="lc-section-subtitle">School Year {{ activeSchoolYear.name }}</span>
            <span class="sy-active-badge">Active</span>
          </div>
          <div class="lc-section-meta" v-else>
            <span class="lc-section-subtitle">No active school year</span>
          </div>
        </div>

        <div v-if="currentAssignments.length === 0" class="state-container empty-state-card">
          <div class="state-icon-circle" aria-hidden="true">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="12" cy="12" r="10"/>
              <line x1="12" y1="8" x2="12" y2="12"/>
              <line x1="12" y1="16" x2="12.01" y2="16"/>
            </svg>
          </div>
          <h3 class="empty-title">No Active Assignment</h3>
          <p class="empty-desc">Your account is active, but you have not been assigned to a Learning Center or ALS Level for the current school year. Please contact your ALS District Coordinator.</p>
        </div>

        <div v-else class="table-card">
          <div class="table-responsive">
            <table class="learning-centers-table">
              <thead>
                <tr>
                  <th class="th-center-name">Center Name</th>
                  <th class="th-address">Address</th>
                  <th class="th-level">ALS Level</th>
                  <th class="th-total">Total Learners</th>
                  <th class="th-actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="center in currentAssignments" :key="`cur-${center.learningCenterId}-${center.programLevel}`">
                  <td class="td-center-name">
                    <span class="center-name-text">{{ center.name }}</span>
                  </td>
                  <td class="td-address">
                    <span class="address-text">{{ center.address || '—' }}</span>
                  </td>
                  <td class="td-level table-cell-als-level">
                    {{ center.programLevel }}
                  </td>
                  <td class="td-total">
                    <span class="total-learner-text">{{ center.totalLearners }}</span>
                  </td>
                  <td class="td-actions">
                    <router-link
                      :to="{
                        path: `/dashboard/learning-centers/${center.learningCenterId}`,
                        query: {
                          programLevel: center.programLevel,
                          schoolYearId: String(center.schoolYearId),
                        },
                      }"
                      class="btn-view-icon"
                      title="View"
                      :aria-label="`View ${center.name} (${center.programLevel})`"
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                        <circle cx="12" cy="12" r="3"/>
                      </svg>
                    </router-link>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <!-- SECTION 2: PREVIOUS ASSIGNED LEARNING CENTERS -->
      <section class="lc-section">
        <div class="lc-section-header">
          <h2 class="lc-section-title">Previous Assigned Learning Centers</h2>
          <p class="lc-section-subtitle">View your learning center assignments from previous school years.</p>
        </div>

        <div v-if="previousAssignments.length === 0" class="state-container empty-state-card">
          <h3 class="empty-title">No previous learning center assignments yet.</h3>
          <p class="empty-desc">Your previous learning center assignments will appear here when a school year is archived.</p>
        </div>

        <div v-else class="table-card">
          <div class="table-responsive">
            <table class="learning-centers-table">
              <thead>
                <tr>
                  <th class="th-sy">School Year</th>
                  <th class="th-center-name">Center Name</th>
                  <th class="th-address">Address</th>
                  <th class="th-level">ALS Level</th>
                  <th class="th-total">Total Learners</th>
                  <th class="th-actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="center in previousAssignments" :key="`prev-${center.schoolYearId}-${center.learningCenterId}-${center.assignmentId}`">
                  <td class="td-sy">
                    <span class="sy-name-text">{{ center.schoolYearName }}</span>
                  </td>
                  <td class="td-center-name">
                    <span class="center-name-text">{{ center.name }}</span>
                  </td>
                  <td class="td-address">
                    <span class="address-text">{{ center.address || '—' }}</span>
                  </td>
                  <td class="td-level table-cell-als-level">
                    {{ center.programLevel }}
                  </td>
                  <td class="td-total">
                    <span class="total-learner-text">{{ center.totalLearners }}</span>
                  </td>
                  <td class="td-actions">
                    <router-link
                      :to="{
                        path: `/dashboard/learning-centers/${center.learningCenterId}`,
                        query: {
                          programLevel: center.programLevel,
                          schoolYearId: String(center.schoolYearId),
                        },
                      }"
                      class="btn-view-icon"
                      title="View"
                      :aria-label="`View ${center.name} (${center.schoolYearName})`"
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                        <circle cx="12" cy="12" r="3"/>
                      </svg>
                    </router-link>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </template>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import PageHeader from '../components/PageHeader.vue';
import { getTeacherLearningCentersBySchoolYear } from '../api/schoolYears.js';

const loading = ref(true);
const activeSchoolYear = ref(null);
const currentAssignments = ref([]);
const previousAssignments = ref([]);

async function loadLearningCentersData() {
  loading.value = true;
  try {
    const res = await getTeacherLearningCentersBySchoolYear();
    activeSchoolYear.value = res.data?.activeSchoolYear || null;
    currentAssignments.value = Array.isArray(res.data?.currentAssignments)
      ? res.data.currentAssignments
      : [];
    previousAssignments.value = Array.isArray(res.data?.previousAssignments)
      ? res.data.previousAssignments
      : [];
  } catch (err) {
    console.error('Failed to load teacher learning centers:', err);
    activeSchoolYear.value = null;
    currentAssignments.value = [];
    previousAssignments.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(loadLearningCentersData);
</script>

<style scoped>
.learning-centers-page {
  width: 100%;
  max-width: 100%;
  padding-bottom: 3rem;
  box-sizing: border-box;
}

.lc-section {
  margin-bottom: 2rem;
}

.lc-section-header {
  margin-bottom: 0.85rem;
}

.lc-section-title {
  font-size: 1.08rem;
  font-weight: 700;
  color: #092440;
  margin: 0 0 0.25rem;
}

.lc-section-meta {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
}

.lc-section-subtitle {
  font-size: 0.86rem;
  color: #64748b;
  margin: 0;
}

.sy-active-badge {
  display: inline-flex;
  align-items: center;
  padding: 0.12rem 0.55rem;
  border-radius: 999px;
  font-size: 0.7rem;
  font-weight: 700;
  background: #dcfce7;
  color: #166534;
}

.table-card {
  width: 100%;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
  overflow: hidden;
}

.table-responsive {
  width: 100%;
  overflow-x: auto;
}

.learning-centers-table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
}

.learning-centers-table thead th {
  background: #f8fafc;
  padding: 13px 18px;
  font-size: 0.72rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #64748b;
  border-bottom: 1px solid #e2e8f0;
  white-space: nowrap;
}

.learning-centers-table tbody td {
  padding: 15px 18px;
  font-size: 0.875rem;
  color: #334155;
  border-bottom: 1px solid #f1f5f9;
  vertical-align: middle;
}

.learning-centers-table tbody tr:last-child td {
  border-bottom: none;
}

.learning-centers-table tbody tr:hover td {
  background: #f8fafc;
}

.th-sy,
.td-sy {
  width: 15%;
  white-space: nowrap;
}

.th-center-name,
.td-center-name {
  width: 24%;
}

.th-address,
.td-address {
  width: 29%;
}

.th-level,
.td-level {
  width: 16%;
  white-space: nowrap;
}

.th-total,
.td-total {
  width: 12%;
  text-align: center;
  white-space: nowrap;
}

.th-actions,
.td-actions {
  width: 90px;
  text-align: right;
  white-space: nowrap;
}

.sy-name-text,
.center-name-text {
  font-weight: 600;
  color: #092440;
}

.address-text {
  color: #475569;
}

.total-learner-text {
  font-weight: 600;
  color: #092440;
}

.btn-view-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: 8px;
  background: #eef3fa;
  color: #103C78;
  border: 1px solid #bfd2ec;
  text-decoration: none;
  transition: all 0.15s ease;
}

.btn-view-icon:hover {
  background: #103C78;
  color: #ffffff;
  border-color: #103C78;
}

.state-container {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 2.5rem 1.5rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
}

.state-icon-circle {
  width: 52px;
  height: 52px;
  border-radius: 50%;
  background: #eef3fa;
  color: #103C78;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 0.9rem;
}

.state-title,
.empty-title {
  font-size: 1rem;
  font-weight: 600;
  color: #092440;
  margin: 0 0 0.3rem;
}

.empty-desc {
  font-size: 0.875rem;
  color: #64748b;
  margin: 0;
  max-width: 440px;
}

.animate-spin {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}
</style>
