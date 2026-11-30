<template>
  <div class="page-container archive-page">
    <PageHeader
      :title="selectedYearDetail ? `Archive: ${selectedYearDetail.schoolYear.name}` : 'Archive'"
      :description="selectedYearDetail ? 'Read-only historical learner records and learning materials for this archived school year.' : 'View learners and learning materials from previous school years.'"
      :breadcrumbs="breadcrumbs"
    >
      <template #actions v-if="selectedYearDetail">
        <button type="button" class="btn btn-outline" @click="closeYearDetail">
          Back to Archived School Years
        </button>
      </template>
    </PageHeader>

    <!-- ARCHIVED SCHOOL YEARS LIST -->
    <template v-if="!selectedYearDetail">
      <div class="table-card">
        <div v-if="loading" class="archive-empty-box">Loading archived school years...</div>
        <div v-else-if="sortedArchivedYears.length === 0" class="archive-empty-box">
          <h3>No archived school years yet.</h3>
          <p>Previous school years will appear here once they are archived.</p>
        </div>
        <div v-else class="table-responsive">
          <table class="archive-list-table">
            <thead>
              <tr>
                <th class="col-sy">SCHOOL YEAR</th>
                <th class="col-center">LEARNING CENTER</th>
                <th class="col-status">STATUS</th>
                <th class="col-count">TOTAL LEARNERS</th>
                <th class="col-count">LEARNING MATERIALS</th>
                <th class="col-action">ACTION</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="sy in sortedArchivedYears"
                :key="sy.id"
                class="archive-selectable-row"
              >
                <td class="col-sy cell-sy">{{ sy.name }}</td>
                <td class="col-center">{{ sy.learningCenterName }}</td>
                <td class="col-status">
                  <span class="status-badge badge-archived">Archived</span>
                </td>
                <td class="col-count">{{ sy.totalLearners }}</td>
                <td class="col-count">{{ sy.totalMaterials }}</td>
                <td class="col-action">
                  <button
                    type="button"
                    class="btn-chevron-action"
                    title="Open Archive"
                    aria-label="Open Archive"
                    @click="openYearDetail(sy)"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                      <polyline points="9 18 15 12 9 6"/>
                    </svg>
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </template>

    <!-- SELECTED ARCHIVED SCHOOL YEAR DETAIL -->
    <template v-else>
      <!-- Tabs -->
      <div class="archive-tabs">
        <button
          type="button"
          class="archive-tab"
          :class="{ active: activeTab === 'learners' }"
          @click="activeTab = 'learners'"
        >
          <span>Learners</span>
          <span class="tab-count">{{ selectedYearDetail.learners.length }}</span>
        </button>
        <button
          type="button"
          class="archive-tab"
          :class="{ active: activeTab === 'materials' }"
          @click="activeTab = 'materials'"
        >
          <span>Learning Materials</span>
          <span class="tab-count">{{ selectedYearDetail.materials.length }}</span>
        </button>
      </div>

      <!-- TAB A: ARCHIVED LEARNERS -->
      <div v-if="activeTab === 'learners'" class="archive-card">
        <div class="archive-filters">
          <div class="archive-search-wrap">
            <svg class="archive-search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
            </svg>
            <input
              v-model="learnerSearch"
              type="text"
              class="archive-search-input"
              placeholder="Search by Learner Name or LRN..."
            />
            <button
              v-if="learnerSearch"
              type="button"
              class="archive-search-clear"
              title="Clear search"
              aria-label="Clear search"
              @click="learnerSearch = ''"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"/>
                <line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </button>
          </div>
        </div>

        <div v-if="filteredLearners.length === 0" class="archive-empty-box">
          <h3>No archived learners found.</h3>
          <p>No learners match your filter criteria for this archived school year.</p>
        </div>
        <div v-else class="table-wrapper">
          <table class="data-table archive-detail-table">
            <thead>
              <tr>
                <th class="col-no text-center">NO.</th>
                <th>LEARNER NAME</th>
                <th>LRN</th>
                <th>ALS LEVEL</th>
                <th>LEARNING CENTER</th>
                <th class="text-center">STATUS</th>
                <th class="col-actions-single text-center">ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(l, idx) in filteredLearners" :key="l.id">
                <td class="col-no text-center">{{ idx + 1 }}</td>
                <td class="font-semibold">{{ l.fullName }}</td>
                <td>{{ l.lrn }}</td>
                <td>{{ l.level }}</td>
                <td>{{ l.learningCenter }}</td>
                <td class="text-center">
                  <span class="cont-badge" :class="`cont-${(l.continuationStatus || 'CONTINUING').toLowerCase()}`">
                    {{ formatArchiveStatus(l) }}
                  </span>
                </td>
                <td class="col-actions-single text-center">
                  <div class="action-group action-group-center">
                    <button
                      type="button"
                      class="btn-icon-action"
                      title="View Learner"
                      aria-label="View Learner"
                      @click="openLearnerModal(l)"
                    >
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- TAB B: ARCHIVED LEARNING MATERIALS -->
      <div v-if="activeTab === 'materials'" class="archive-card">
        <div class="archive-filters">
          <div class="archive-search-wrap">
            <svg class="archive-search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
            </svg>
            <input
              v-model="materialSearch"
              type="text"
              class="archive-search-input"
              placeholder="Search by Module Title..."
            />
            <button
              v-if="materialSearch"
              type="button"
              class="archive-search-clear"
              title="Clear search"
              aria-label="Clear search"
              @click="materialSearch = ''"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"/>
                <line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </button>
          </div>
          <select v-model="materialStrandFilter" class="archive-filter-select" aria-label="Filter by Learning Strand">
            <option value="">All Learning Strands</option>
            <option v-for="s in materialStrandOptions" :key="s" :value="s">{{ s }}</option>
          </select>
          <ClearFiltersButton @click="clearMaterialFilters" />
        </div>

        <div v-if="materialError" class="archive-error-banner" role="alert">
          <span>{{ materialError }}</span>
          <button type="button" class="banner-close" aria-label="Dismiss error" @click="materialError = ''">&times;</button>
        </div>

        <div v-if="filteredMaterials.length === 0" class="archive-empty-box">
          <h3>No archived learning materials found.</h3>
          <p>No learning materials match your filter criteria for this archived school year.</p>
        </div>
        <div v-else class="table-wrapper">
          <table class="data-table archive-detail-table">
            <thead>
              <tr>
                <th class="col-no text-center">NO.</th>
                <th>MODULE TITLE</th>
                <th>LEARNING STRAND</th>
                <th>LEARNING CODE</th>
                <th>ALS LEVEL</th>
                <th>DATE PUBLISHED</th>
                <th class="col-actions-dual text-center">ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(m, idx) in filteredMaterials" :key="m.id">
                <td class="col-no text-center">{{ idx + 1 }}</td>
                <td class="font-semibold">{{ m.title }}</td>
                <td>{{ m.strandName }}</td>
                <td>{{ m.code || m.strandCode }}</td>
                <td>{{ m.targetLevel }}</td>
                <td>{{ m.datePublished || '—' }}</td>
                <td class="col-actions-dual text-center">
                  <div class="action-group action-group-center">
                    <button
                      type="button"
                      class="btn-icon-action"
                      title="View PDF"
                      aria-label="View PDF"
                      @click="viewMaterialPdf(m)"
                    >
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    </button>
                    <button
                      type="button"
                      class="btn-icon-action"
                      title="Download PDF"
                      aria-label="Download PDF"
                      @click="downloadMaterialPdf(m)"
                    >
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                        <polyline points="7 10 12 15 17 10" />
                        <line x1="12" y1="15" x2="12" y2="3" />
                      </svg>
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </template>

    <!-- MODAL: ARCHIVED LEARNER DETAILS (READ-ONLY) -->
    <div v-if="selectedLearner" class="modal-overlay" @click.self="selectedLearner = null">
      <div class="modal-card modal-card-lg">
        <div class="modal-header">
          <div>
            <h3>{{ selectedLearner.fullName }}</h3>
            <span class="readonly-pill">Read-Only Archived Record · {{ selectedYearDetail.schoolYear.name }}</span>
          </div>
          <button type="button" class="modal-close" @click="selectedLearner = null">&times;</button>
        </div>
        <div class="modal-body">
          <div class="detail-grid">
            <div><span class="dl-label">LRN</span><strong>{{ selectedLearner.lrn }}</strong></div>
            <div><span class="dl-label">ALS Level</span><strong>{{ selectedLearner.level }}</strong></div>
            <div><span class="dl-label">Learning Center</span><strong>{{ selectedLearner.learningCenter }}</strong></div>
            <div><span class="dl-label">Assigned Teacher</span><strong>{{ selectedLearner.assignedTeacher }}</strong></div>
            <div><span class="dl-label">Sex</span><strong>{{ selectedLearner.gender }}</strong></div>
            <div><span class="dl-label">Contact</span><strong>{{ selectedLearner.contactNo }}</strong></div>
            <div><span class="dl-label">Address</span><strong>{{ selectedLearner.address }}</strong></div>
            <div><span class="dl-label">Status</span><strong>{{ formatArchiveStatus(selectedLearner) }}</strong></div>
          </div>

          <div v-if="learnerRecordLoading" class="archive-empty-box">Loading historical records...</div>
          <template v-else>
            <h4 class="section-subhead">Module Progress, Assessments &amp; AF2 Records ({{ learnerModuleRecords.length }})</h4>
            <div v-if="learnerModuleRecords.length === 0" class="text-muted">No module or assessment records for this school year.</div>
            <div v-else class="table-wrapper" style="margin-bottom: 1rem;">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>MODULE</th>
                    <th>PRE-TEST</th>
                    <th>POST-TEST</th>
                    <th>STATUS</th>
                    <th>TEACHER ASSESSMENT / REMARKS</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="r in learnerModuleRecords" :key="r.id">
                    <td class="font-semibold">{{ r.moduleTitle || r.title }}</td>
                    <td>{{ r.preTestScore ?? '—' }}</td>
                    <td>{{ r.postTestScore ?? '—' }}</td>
                    <td>{{ r.status || r.moduleStatus || '—' }}</td>
                    <td>{{ r.assessment || r.remarks || '—' }}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <h4 class="section-subhead">Attendance History ({{ learnerAttendanceRecords.length }})</h4>
            <div v-if="learnerAttendanceRecords.length === 0" class="text-muted">No attendance records for this school year.</div>
            <div v-else class="table-wrapper">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>DATE</th>
                    <th>STATUS</th>
                    <th>REMARKS</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="a in learnerAttendanceRecords" :key="a.id">
                    <td>{{ a.sessionDate ? String(a.sessionDate).slice(0, 10) : '—' }}</td>
                    <td>{{ a.status }}</td>
                    <td>{{ a.remarks || '—' }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </template>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-outline" @click="selectedLearner = null">Close</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import PageHeader from '../components/PageHeader.vue';
import ClearFiltersButton from '../components/ClearFiltersButton.vue';
import api from '../api/axios.js';
import { getTeacherArchiveList, getTeacherArchiveDetail } from '../api/schoolYears.js';

const loading = ref(false);
const archivedYears = ref([]);
const selectedYearDetail = ref(null);
const activeTab = ref('learners');

// Learner tab filters
const learnerSearch = ref('');

// Material tab filters
const materialSearch = ref('');
const materialStrandFilter = ref('');
const materialError = ref('');

// Modals
const selectedLearner = ref(null);
const learnerRecordLoading = ref(false);
const learnerModuleRecords = ref([]);
const learnerAttendanceRecords = ref([]);

const breadcrumbs = computed(() => {
  const base = [
    { label: 'Dashboard', to: '/dashboard' },
    { label: 'Archive', to: selectedYearDetail.value ? '/dashboard/archive' : undefined },
  ];
  if (selectedYearDetail.value) {
    base.push({ label: selectedYearDetail.value.schoolYear.name });
  }
  return base;
});

const sortedArchivedYears = computed(() => {
  return [...archivedYears.value].sort((a, b) => {
    const da = a.startDate ? new Date(a.startDate).getTime() : 0;
    const db = b.startDate ? new Date(b.startDate).getTime() : 0;
    if (db !== da) return db - da;
    return Number(b.id || 0) - Number(a.id || 0);
  });
});

async function loadArchiveList() {
  loading.value = true;
  try {
    const res = await getTeacherArchiveList();
    archivedYears.value = Array.isArray(res.data) ? res.data : [];
  } catch (err) {
    archivedYears.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(loadArchiveList);

async function openYearDetail(sy) {
  try {
    const res = await getTeacherArchiveDetail(sy.id);
    selectedYearDetail.value = res.data;
    activeTab.value = 'learners';
    learnerSearch.value = '';
    materialSearch.value = '';
    materialStrandFilter.value = '';
    materialError.value = '';
  } catch (err) {
    console.error('Failed to open archived school year:', err);
  }
}

function closeYearDetail() {
  selectedYearDetail.value = null;
}

function clearMaterialFilters() {
  materialSearch.value = '';
  materialStrandFilter.value = '';
}

const filteredLearners = computed(() => {
  const list = selectedYearDetail.value?.learners || [];
  const q = learnerSearch.value.trim().toLowerCase();
  return list.filter((l) => {
    if (q && !l.fullName.toLowerCase().includes(q) && !String(l.lrn).toLowerCase().includes(q)) return false;
    return true;
  });
});

const materialStrandOptions = computed(() => {
  const list = selectedYearDetail.value?.materials || [];
  return [...new Set(list.map((m) => m.strandName).filter(Boolean))];
});

const filteredMaterials = computed(() => {
  const list = selectedYearDetail.value?.materials || [];
  const q = materialSearch.value.trim().toLowerCase();
  return list.filter((m) => {
    if (q && !m.title.toLowerCase().includes(q)) return false;
    if (materialStrandFilter.value && m.strandName !== materialStrandFilter.value) return false;
    return true;
  });
});

async function openLearnerModal(learner) {
  selectedLearner.value = learner;
  learnerRecordLoading.value = true;
  learnerModuleRecords.value = [];
  learnerAttendanceRecords.value = [];
  const syId = selectedYearDetail.value.schoolYear.id;
  try {
    const [recRes, attRes] = await Promise.all([
      api.get('/records', { params: { learnerId: learner.id, schoolYearId: syId } }),
      api.get('/attendance', { params: { learnerId: learner.id, schoolYearId: syId } }),
    ]);
    learnerModuleRecords.value = Array.isArray(recRes.data) ? recRes.data : [];
    learnerAttendanceRecords.value = Array.isArray(attRes.data) ? attRes.data : [];
  } catch (err) {
    console.error('Failed to load archived learner details:', err);
  } finally {
    learnerRecordLoading.value = false;
  }
}

function extractFilenameFromHeaders(headers, fallbackTitle) {
  const disp = headers?.['content-disposition'] || headers?.['Content-Disposition'] || '';
  const utfMatch = disp.match(/filename\*=UTF-8''([^;]+)/i);
  if (utfMatch?.[1]) {
    try {
      return decodeURIComponent(utfMatch[1].trim());
    } catch {
      // ignore decode error
    }
  }
  const plainMatch = disp.match(/filename="?([^";]+)"?/i);
  if (plainMatch?.[1]) {
    return plainMatch[1].trim();
  }
  return `${String(fallbackTitle || 'module').replace(/[^a-zA-Z0-9]+/g, '_')}.pdf`;
}

async function extractBlobErrorMessage(err, fallback) {
  try {
    const data = err?.response?.data;
    if (data instanceof Blob) {
      const text = await data.text();
      const parsed = JSON.parse(text);
      if (parsed?.error) return parsed.error;
    } else if (data?.error) {
      return data.error;
    }
  } catch {
    // ignore parse error
  }
  return fallback;
}

function formatArchiveStatus(learner) {
  const raw = String(learner?.continuationStatus || '').toUpperCase();
  if (raw === 'INACTIVE_DROPPED') return 'Inactive';
  if (raw === 'PROGRAM_COMPLETER') return 'Program Completer';
  if (raw === 'TRANSFERRED') return 'Transferred';
  if (raw === 'CONTINUING') return 'Continuing';
  const label = String(learner?.continuationLabel || '').trim();
  if (label.toLowerCase().includes('inactive')) return 'Inactive';
  return label || 'Continuing';
}

async function viewMaterialPdf(material) {
  materialError.value = '';
  if (!material?.fileUrl) {
    materialError.value = `No PDF file is available for "${material?.title || 'this module'}".`;
    return;
  }

  // Open tab synchronously within user click gesture (without 'noopener,noreferrer' feature string
  // which causes window.open to return null even on success)
  const previewTab = window.open('', '_blank');
  if (previewTab) {
    previewTab.opener = null;
    try {
      previewTab.document.write(
        '<!doctype html><html><head><title>Loading PDF...</title></head><body style="font-family:system-ui,sans-serif;padding:2rem;color:#475569;">Loading PDF...</body></html>'
      );
      previewTab.document.close();
    } catch {
      // ignore cross-origin/document write issues
    }
  }

  try {
    const res = await api.get(`/modules/${material.id}/download`, {
      params: { inline: '1' },
      responseType: 'blob',
    });
    const blob = new Blob([res.data], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);

    if (previewTab && !previewTab.closed) {
      previewTab.location.replace(url);
      setTimeout(() => URL.revokeObjectURL(url), 5 * 60 * 1000);
      return;
    }

    // Fallback if browser blocked the synchronous blank tab
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5 * 60 * 1000);
  } catch (err) {
    if (previewTab && !previewTab.closed) {
      previewTab.close();
    }
    materialError.value = await extractBlobErrorMessage(
      err,
      `Failed to open PDF for "${material.title}". The file may be missing or unauthorized.`
    );
  }
}

async function downloadMaterialPdf(material) {
  materialError.value = '';
  if (!material?.fileUrl) {
    materialError.value = `No PDF file is available for "${material?.title || 'this module'}".`;
    return;
  }
  try {
    const res = await api.get(`/modules/${material.id}/download`, { responseType: 'blob' });
    const blob = new Blob([res.data], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = extractFilenameFromHeaders(res.headers, material.title);
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  } catch (err) {
    materialError.value = await extractBlobErrorMessage(
      err,
      `Failed to download PDF for "${material.title}". The file may be missing or unauthorized.`
    );
  }
}
</script>

<style scoped>
.archive-page {
  padding-bottom: 2.5rem;
}

.table-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  overflow: hidden;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.02);
}

.table-responsive {
  width: 100%;
  overflow-x: auto;
}

.archive-list-table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
  table-layout: fixed;
}

.archive-list-table th {
  background: #f8fafc;
  padding: 0.85rem 1rem;
  font-size: 0.725rem;
  font-weight: 700;
  color: #475569;
  letter-spacing: 0.04em;
  border-bottom: 1px solid #e2e8f0;
  white-space: nowrap;
}

.archive-list-table td {
  padding: 0.95rem 1rem;
  font-size: 0.875rem;
  color: #334155;
  border-bottom: 1px solid #f1f5f9;
  vertical-align: middle;
}

.archive-list-table tbody tr:last-child td {
  border-bottom: none;
}

.archive-list-table .col-sy {
  width: 18%;
  text-align: left;
}

.archive-list-table .cell-sy {
  font-weight: 600;
  color: #0f172a;
}

.archive-list-table .col-center {
  width: 24%;
  text-align: left;
}

.archive-list-table .col-status {
  width: 14%;
  text-align: center;
}

.archive-list-table .col-count {
  width: 16%;
  text-align: center;
}

.archive-list-table .col-action {
  width: 12%;
  text-align: center;
}

.status-badge {
  display: inline-block;
  padding: 0.2rem 0.55rem;
  border-radius: 9999px;
  font-size: 0.75rem;
  font-weight: 600;
}

.badge-archived {
  background: #f1f5f9;
  color: #64748b;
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

.archive-selectable-row:hover .btn-chevron-action,
.btn-chevron-action:hover {
  background: #eff6ff;
  border-color: #bfdbfe;
  color: #2563eb;
}

.archive-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 1.25rem 1.5rem;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.04);
}

.archive-empty-box {
  text-align: center;
  padding: 2.5rem 1rem;
  color: #64748b;
}

.archive-empty-box h3 {
  margin: 0 0 0.35rem;
  color: #0f172a;
}

.archive-tabs {
  display: flex;
  gap: 0.5rem;
  margin-bottom: 1rem;
}

.archive-tab {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem 1rem;
  border-radius: 8px;
  border: 1px solid #e2e8f0;
  background: #f1f5f9;
  color: #475569;
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
}

.archive-tab.active {
  background: #2563eb;
  border-color: #2563eb;
  color: #ffffff;
}

.tab-count {
  font-size: 0.72rem;
  font-weight: 700;
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.08);
}

.archive-tab.active .tab-count {
  background: rgba(255, 255, 255, 0.25);
}

.archive-filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-start;
  gap: 0.75rem;
  margin-bottom: 1rem;
}

.archive-search-wrap {
  position: relative;
  display: flex;
  align-items: center;
  width: 320px;
  max-width: 100%;
}

.archive-search-icon {
  position: absolute;
  left: 0.85rem;
  color: #64748b;
  pointer-events: none;
}

.archive-search-input {
  width: 100%;
  height: 42px;
  min-height: 42px;
  padding: 0 2.25rem 0 2.5rem;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  font-size: 0.875rem;
  color: #0f172a;
  background: #ffffff;
  outline: none;
  box-sizing: border-box;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.archive-search-input::placeholder {
  color: #94a3b8;
}

.archive-search-input:focus {
  border-color: #2563eb;
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.12);
}

.archive-search-clear {
  position: absolute;
  right: 0.65rem;
  background: transparent;
  border: none;
  color: #94a3b8;
  cursor: pointer;
  padding: 2px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 4px;
}

.archive-search-clear:hover {
  color: #334155;
  background: #e2e8f0;
}

.archive-filter-select {
  width: 240px;
  max-width: 100%;
  height: 42px;
  min-height: 42px;
  background-color: #ffffff;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  padding: 0 2.25rem 0 0.85rem;
  font-size: 0.875rem;
  color: #0f172a;
  outline: none;
  cursor: pointer;
  appearance: none;
  background-image: url("data:image/svg+xml,%3Csvg width='12' height='8' viewBox='0 0 12 8' fill='none' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M1 1.5L6 6.5L11 1.5' stroke='%2364748b' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 0.75rem center;
  background-size: 12px 8px;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
  box-sizing: border-box;
}

.archive-filter-select:hover {
  border-color: #94a3b8;
}

.archive-filter-select:focus {
  border-color: #2563eb;
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.12);
}

.archive-filters :deep(.btn-clear-filters) {
  height: 42px;
  min-height: 42px;
}

.sy-badge-archived {
  display: inline-flex;
  padding: 0.2rem 0.65rem;
  border-radius: 999px;
  font-size: 0.75rem;
  font-weight: 600;
  background: #f1f5f9;
  color: #475569;
}

.readonly-pill {
  display: inline-block;
  margin-top: 0.2rem;
  font-size: 0.75rem;
  font-weight: 600;
  color: #475569;
  background: #f1f5f9;
  padding: 0.15rem 0.55rem;
  border-radius: 999px;
}

.detail-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 0.75rem;
  margin-bottom: 1.25rem;
  padding: 0.9rem;
  background: #f8fafc;
  border-radius: 8px;
  border: 1px solid #e2e8f0;
}

.dl-label {
  display: block;
  font-size: 0.74rem;
  color: #64748b;
}

.section-subhead {
  margin: 0.75rem 0 0.5rem;
  font-size: 0.92rem;
  color: #0f172a;
}

.pdf-preview-box {
  margin-top: 1rem;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  overflow: hidden;
  height: 420px;
}

.pdf-frame {
  width: 100%;
  height: 100%;
  border: none;
}

.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  padding: 1rem;
}

.modal-card {
  background: #ffffff;
  border-radius: 12px;
  width: 100%;
  max-width: 640px;
  max-height: 90vh;
  display: flex;
  flex-direction: column;
}

.modal-card-lg {
  max-width: 880px;
}

.modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 1rem 1.25rem;
  border-bottom: 1px solid #e2e8f0;
}

.modal-header h3 {
  margin: 0;
  font-size: 1.05rem;
}

.modal-close {
  background: none;
  border: none;
  font-size: 1.4rem;
  cursor: pointer;
}

.modal-body {
  padding: 1.25rem;
  overflow-y: auto;
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 0.6rem;
  padding: 0.9rem 1.25rem;
  border-top: 1px solid #e2e8f0;
}

.btn-xs {
  padding: 0.3rem 0.6rem;
  font-size: 0.76rem;
}

.archive-detail-table th,
.archive-detail-table td {
  vertical-align: middle;
}

.archive-detail-table .col-no {
  width: 56px;
}

.archive-detail-table .col-actions-single {
  width: 90px;
}

.archive-detail-table .col-actions-dual {
  width: 112px;
}

.text-center {
  text-align: center;
}

.action-group {
  display: inline-flex;
  align-items: center;
  justify-content: flex-end;
  gap: 0.45rem;
}

.action-group-center {
  justify-content: center;
}

.btn-icon-action {
  width: 32px;
  height: 32px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 6px;
  border: 1px solid var(--action-view-border, #DCE7F6);
  background: var(--action-view-bg, #EFF6FF);
  color: var(--action-view-color, #4169A8);
  cursor: pointer;
  padding: 0;
  transition: background 0.15s ease, border-color 0.15s ease, color 0.15s ease;
}

.btn-icon-action:hover {
  background: var(--action-view-hover-bg, #E0EEFE);
  border-color: var(--action-view-hover-border, #B9D3F4);
  color: var(--action-view-hover-color, #315488);
}

.btn-icon-action:focus-visible {
  outline: 2px solid var(--action-view-color, #4169A8);
  outline-offset: 1px;
  box-shadow: 0 0 0 3px var(--action-view-focus-ring, rgba(65, 105, 168, 0.35));
}

.archive-error-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  margin-bottom: 0.9rem;
  padding: 0.7rem 1rem;
  border-radius: 8px;
  background: #fef2f2;
  border: 1px solid #fecaca;
  color: #b91c1c;
  font-size: 0.84rem;
  font-weight: 500;
}

.banner-close {
  background: none;
  border: none;
  color: #b91c1c;
  font-size: 1.15rem;
  line-height: 1;
  cursor: pointer;
}

.btn-icon-eye {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border-radius: 6px;
  border: 1px solid #bfdbfe;
  background: #eff6ff;
  color: #2563eb;
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease;
}

.btn-icon-eye:hover {
  background: #dbeafe;
  color: #1d4ed8;
}

.cont-badge {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 0.74rem;
  font-weight: 600;
}

.cont-continuing {
  background: #dcfce7;
  color: #166534;
}

.cont-program_completer {
  background: #dbeafe;
  color: #1e40af;
}

.cont-transferred {
  background: #fef3c7;
  color: #92400e;
}

.cont-inactive_dropped {
  background: #f1f5f9;
  color: #475569;
}
</style>
