<template>
  <div class="profile-page">
    <!-- Header with Back Link -->
    <div style="display: flex; align-items: center; gap: 0.65rem; margin-bottom: 1.5rem;">
      <button type="button" @click="$router.back()" style="display: flex; align-items: center; justify-content: center; width: 32px; height: 32px; border-radius: 50%; background: #ffffff; border: 1px solid var(--color-border); color: #0f172a;" aria-label="Back">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <line x1="19" y1="12" x2="5" y2="12"/>
          <polyline points="12 19 5 12 12 5"/>
        </svg>
      </button>
      <h1 class="page-title" style="margin-bottom: 0;">My Profile</h1>
    </div>

    <!-- Avatar Banner Card -->
    <div class="learner-card" style="display: flex; flex-direction: column; align-items: center; padding: 1.75rem 1.25rem; margin-bottom: 1.25rem;">
      <!-- Circular Avatar Container -->
      <div
        style="width: 88px; height: 88px; border-radius: 50%; background: #dbeafe; color: #165dfc; display: flex; align-items: center; justify-content: center; font-size: 1.75rem; font-weight: 800; overflow: hidden; border: 3px solid #ffffff; box-shadow: 0 4px 12px rgba(22, 93, 252, 0.12); margin-bottom: 0.65rem;"
      >
        <img
          v-if="displayedPhoto"
          :src="displayedPhoto"
          alt="Learner Profile Photo"
          style="width: 100%; height: 100%; object-fit: cover; display: block;"
        />
        <span v-else>{{ initials }}</span>
      </div>

      <!-- Hidden file input using Vue template ref -->
      <input
        ref="fileInputRef"
        type="file"
        accept="image/png, image/jpeg, image/jpg"
        style="display: none;"
        @change="handlePhotoChange"
      />

      <!-- Photo Action Button: Add Photo / Change Photo -->
      <button
        type="button"
        @click="triggerFileInput"
        :disabled="uploading"
        style="display: inline-flex; align-items: center; gap: 0.4rem; padding: 0.35rem 0.9rem; border-radius: 9999px; background: #eff6ff; border: 1px solid #bfdbfe; color: #165dfc; font-size: 0.8rem; font-weight: 700; cursor: pointer; transition: all 0.2s ease; margin-bottom: 0.85rem;"
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
          <circle cx="12" cy="13" r="4"/>
        </svg>
        <span>{{ uploading ? 'Saving...' : (hasPhoto ? 'Change Photo' : 'Add Photo') }}</span>
      </button>

      <h2 style="font-size: 1.25rem; font-weight: 800; color: #0f172a; line-height: 1.25; text-align: center; word-break: break-word; overflow-wrap: anywhere; max-width: 100%;">
        {{ displayFullName || 'Learner' }}
      </h2>
      <div style="font-size: 0.82rem; font-weight: 700; color: #64748b; margin-top: 0.25rem; text-transform: uppercase; letter-spacing: 0.05em;">
        {{ user.role || 'LEARNER' }}
      </div>
    </div>

    <!-- Info Field Rows Card -->
    <div class="learner-card" style="padding: 0.5rem 1rem;">
      <div style="display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; padding: 0.85rem 0; border-bottom: 1px solid #f1f5f9;">
        <div style="display: flex; align-items: center; gap: 0.75rem; font-size: 0.85rem; color: #64748b; font-weight: 600; flex-shrink: 0;">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
            <circle cx="12" cy="7" r="4"/>
          </svg>
          <span>Full Name</span>
        </div>
        <div style="font-size: 0.875rem; font-weight: 700; color: #0f172a; text-align: right; word-break: break-word; overflow-wrap: anywhere;">
          {{ displayFullName || '—' }}
        </div>
      </div>

      <div style="display: flex; align-items: center; justify-content: space-between; padding: 0.85rem 0; border-bottom: 1px solid #f1f5f9;">
        <div style="display: flex; align-items: center; gap: 0.75rem; font-size: 0.85rem; color: #64748b; font-weight: 600;">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <rect x="2" y="7" width="20" height="14" rx="2" ry="2"/>
            <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>
          </svg>
          <span>LRN</span>
        </div>
        <div style="font-size: 0.875rem; font-weight: 700; color: #0f172a;">
          {{ user.lrn || '—' }}
        </div>
      </div>

      <div style="display: flex; align-items: center; justify-content: space-between; padding: 0.85rem 0; border-bottom: 1px solid #f1f5f9;">
        <div style="display: flex; align-items: center; gap: 0.75rem; font-size: 0.85rem; color: #64748b; font-weight: 600;">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
            <polyline points="9 22 9 12 15 12 15 22"/>
          </svg>
          <span>Learning Center</span>
        </div>
        <div style="font-size: 0.875rem; font-weight: 700; color: #0f172a;">
          {{ user.learningCenter || 'None Assigned' }}
        </div>
      </div>

      <div style="display: flex; align-items: center; justify-content: space-between; padding: 0.85rem 0; border-bottom: 1px solid #f1f5f9;">
        <div style="display: flex; align-items: center; gap: 0.75rem; font-size: 0.85rem; color: #64748b; font-weight: 600;">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
            <circle cx="9" cy="7" r="4"/>
            <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
            <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
          </svg>
          <span>Teacher</span>
        </div>
        <div style="font-size: 0.875rem; font-weight: 700; color: #0f172a;">
          {{ user.teacher || 'None Assigned' }}
        </div>
      </div>

      <div style="display: flex; align-items: center; justify-content: space-between; padding: 0.85rem 0; border-bottom: 1px solid #f1f5f9;">
        <div style="display: flex; align-items: center; gap: 0.75rem; font-size: 0.85rem; color: #64748b; font-weight: 600;">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <rect x="4" y="4" width="16" height="16" rx="2" ry="2"/>
            <rect x="9" y="9" width="6" height="6"/>
            <line x1="9" y1="1" x2="9" y2="4"/>
            <line x1="15" y1="1" x2="15" y2="4"/>
          </svg>
          <span>ALS Level</span>
        </div>
        <div style="font-size: 0.875rem; font-weight: 700; color: #0f172a;">
          {{ user.program || '—' }}
        </div>
      </div>

      <div style="display: flex; align-items: center; justify-content: space-between; padding: 0.85rem 0; border-bottom: 1px solid #f1f5f9;">
        <div style="display: flex; align-items: center; gap: 0.75rem; font-size: 0.85rem; color: #64748b; font-weight: 600;">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/>
            <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>
          </svg>
          <span>Learning Strand</span>
        </div>
        <div style="font-size: 0.875rem; font-weight: 700; color: #0f172a;">
          {{ displayStrand }}
        </div>
      </div>

      <div style="display: flex; align-items: center; justify-content: space-between; padding: 0.85rem 0;">
        <div style="display: flex; align-items: center; gap: 0.75rem; font-size: 0.85rem; color: #64748b; font-weight: 600;">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
          </svg>
          <span>Status</span>
        </div>
        <span style="font-size: 0.75rem; font-weight: 700; background: #dcfce7; color: #15803d; padding: 0.2rem 0.65rem; border-radius: 20px;">
          {{ user.status || 'Active' }}
        </span>
      </div>
    </div>

    <!-- Historical Learning Records (Portfolio Preparation) -->
    <div v-if="!demoMode" class="learner-card" style="padding: 1.15rem 1rem; margin-top: 1.25rem;">
      <div style="display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; margin-bottom: 0.5rem;">
        <div>
          <h2 style="font-size: 1rem; font-weight: 800; color: #0f172a; margin: 0;">Historical Learning Records</h2>
          <p style="font-size: 0.8rem; color: #64748b; margin: 0.2rem 0 0;">
            Tan-awa ang imong mga records gikan sa miaging school year para sa portfolio.
          </p>
        </div>
      </div>

      <div v-if="loadingHistoryList" style="font-size: 0.85rem; color: #64748b; padding: 0.75rem 0;">
        Nag-load sa mga miaging school year...
      </div>

      <div v-else-if="archivedSchoolYears.length === 0" style="font-size: 0.85rem; color: #64748b; padding: 0.65rem 0;">
        Wala pay archived school year records.
      </div>

      <div v-else style="display: flex; flex-direction: column; gap: 0.75rem; margin-top: 0.75rem;">
        <div
          v-for="sy in archivedSchoolYears"
          :key="sy.id"
          style="border: 1px solid #e2e8f0; border-radius: 10px; padding: 0.85rem; background: #f8fafc;"
        >
          <div style="display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; flex-wrap: wrap;">
            <div>
              <div style="font-size: 0.92rem; font-weight: 800; color: #0f172a;">SY {{ sy.name }}</div>
              <div style="font-size: 0.78rem; color: #64748b; margin-top: 0.15rem;">
                {{ sy.learningCenterName }} &bull; {{ sy.level }}
              </div>
              <div style="font-size: 0.76rem; color: #475569; margin-top: 0.25rem;">
                Completed: {{ sy.summary?.completedModules || 0 }} &bull;
                Assessments: {{ sy.summary?.assessmentResults || 0 }} &bull;
                Activities: {{ sy.summary?.submittedActivities || 0 }} &bull;
                Attendance: {{ sy.summary?.attendanceRecords || 0 }}
              </div>
            </div>
            <button
              type="button"
              @click="toggleSchoolYearDetails(sy.id)"
              style="padding: 0.4rem 0.8rem; border-radius: 8px; border: 1px solid #bfdbfe; background: #eff6ff; color: #1d4ed8; font-size: 0.78rem; font-weight: 700; cursor: pointer;"
            >
              {{ expandedSyId === sy.id ? 'Hide' : 'View Records' }}
            </button>
          </div>

          <div v-if="expandedSyId === sy.id" style="margin-top: 0.85rem; padding-top: 0.85rem; border-top: 1px solid #e2e8f0;">
            <div v-if="loadingHistoryDetail" style="font-size: 0.82rem; color: #64748b;">
              Nag-load sa detalye...
            </div>
            <div v-else-if="historyDetail" style="display: flex; flex-direction: column; gap: 0.75rem; font-size: 0.82rem;">
              <div>
                <div style="font-weight: 800; color: #0f172a; margin-bottom: 0.3rem;">Module Progress &amp; Completions ({{ historyDetail.learningProgress?.length || 0 }})</div>
                <div v-if="!historyDetail.learningProgress?.length" style="color: #64748b;">No module progress records.</div>
                <div v-for="p in historyDetail.learningProgress" :key="`lp-${p.id}`" style="padding: 0.35rem 0; border-bottom: 1px dashed #e2e8f0;">
                  <strong>{{ p.moduleTitle }}</strong> — {{ p.status }} ({{ p.masteryStatus }})
                </div>
              </div>
              <div>
                <div style="font-weight: 800; color: #0f172a; margin-bottom: 0.3rem;">Assessment Results ({{ historyDetail.assessmentResults?.length || 0 }})</div>
                <div v-if="!historyDetail.assessmentResults?.length" style="color: #64748b;">No assessment results.</div>
                <div v-for="a in historyDetail.assessmentResults" :key="`ar-${a.id}`" style="padding: 0.35rem 0; border-bottom: 1px dashed #e2e8f0;">
                  <strong>{{ a.moduleTitle }}</strong> ({{ a.assessmentType }}): {{ a.score }}/{{ a.maxScore }} ({{ Math.round(a.percentage) }}%)
                </div>
              </div>
              <div>
                <div style="font-weight: 800; color: #0f172a; margin-bottom: 0.3rem;">Submitted Activities ({{ historyDetail.submittedActivities?.length || 0 }})</div>
                <div v-if="!historyDetail.submittedActivities?.length" style="color: #64748b;">No submitted activities.</div>
                <div v-for="s in historyDetail.submittedActivities" :key="`sub-${s.id}`" style="padding: 0.35rem 0; border-bottom: 1px dashed #e2e8f0;">
                  <strong>{{ s.moduleTitle }}</strong> — {{ s.title }} ({{ s.status }})
                </div>
              </div>
              <div>
                <div style="font-weight: 800; color: #0f172a; margin-bottom: 0.3rem;">Attendance Records ({{ historyDetail.attendanceRecords?.length || 0 }})</div>
                <div v-if="!historyDetail.attendanceRecords?.length" style="color: #64748b;">No attendance records.</div>
                <div v-for="att in historyDetail.attendanceRecords" :key="`att-${att.id}`" style="padding: 0.35rem 0; border-bottom: 1px dashed #e2e8f0;">
                  {{ att.sessionDate }} — <strong>{{ att.status }}</strong> ({{ att.learningCenterName }})
                </div>
              </div>
              <div>
                <div style="font-weight: 800; color: #0f172a; margin-bottom: 0.3rem;">Learning Accomplishments ({{ historyDetail.accomplishments?.length || 0 }})</div>
                <div v-if="!historyDetail.accomplishments?.length" style="color: #64748b;">No accomplishments recorded.</div>
                <div v-for="ach in historyDetail.accomplishments" :key="`ach-${ach.id}`" style="padding: 0.35rem 0; border-bottom: 1px dashed #e2e8f0;">
                  <strong>{{ ach.code }}</strong>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Photo Preview & Confirmation Dialog -->
    <Teleport to="body">
      <div
        v-if="confirmDialogOpen"
        class="photo-confirm-overlay"
        role="dialog"
        aria-modal="true"
        aria-labelledby="photo-confirm-title"
        @click.self="!uploading && cancelPhotoSelection()"
      >
        <div class="photo-confirm-card">
          <div class="photo-confirm-preview-wrap">
            <img
              :src="pendingPreviewUrl"
              alt="Selected profile photo preview"
              class="photo-confirm-preview-img"
            />
          </div>

          <h2 id="photo-confirm-title" class="photo-confirm-title">
            {{ hasPhoto ? 'Change Profile Photo?' : 'Add Profile Photo?' }}
          </h2>
          <p class="photo-confirm-desc">
            Gusto nimo i-save kini nga photo?
          </p>

          <div class="photo-confirm-actions">
            <button
              type="button"
              class="photo-confirm-btn btn-cancel"
              :disabled="uploading"
              @click="cancelPhotoSelection"
            >
              Cancel
            </button>
            <button
              type="button"
              class="photo-confirm-btn btn-save"
              :disabled="uploading"
              @click="confirmPhotoUpload"
            >
              <span v-if="uploading" class="btn-spinner" aria-hidden="true"></span>
              <span>{{ uploading ? 'Saving...' : 'Save Photo' }}</span>
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import api from '../api/axios';
import { formatStrandName } from '../utils/formatStrand.js';
import { formatLearnerDisplayName } from '../utils/formatLearnerName.js';
import { useToast } from '../composables/useToast.js';

const props = defineProps({
  demoMode: { type: Boolean, default: false },
  demoState: { type: Object, default: null },
});

const stored = props.demoMode ? null : localStorage.getItem('als_learner_user');
const user = ref(props.demoMode ? (props.demoState?.user || {}) : (stored ? JSON.parse(stored) : {}));

const displayFullName = computed(() => {
  return formatLearnerDisplayName(user.value);
});

const displayStrand = computed(() => {
  if (!user.value.strand || user.value.strand === '—') return '—';
  return formatStrandName(user.value.strand);
});

const savedPhoto = ref(user.value.profilePhoto || user.value.user?.profilePhoto || '');
const confirmDialogOpen = ref(false);
const pendingFile = ref(null);
const pendingPreviewUrl = ref('');
const fileInputRef = ref(null);
const uploading = ref(false);
const { showToast } = useToast();
const feedbackMessage = ref('');
const feedbackType = ref('success');

const initials = computed(() => {
  const nameToUse = displayFullName.value || user.value.name || '';
  if (!nameToUse) return 'L';
  return nameToUse
    .split(' ')
    .filter(Boolean)
    .map(w => w[0])
    .join('')
    .substring(0, 2)
    .toUpperCase();
});

const hasPhoto = computed(() => {
  return Boolean(savedPhoto.value);
});

const displayedPhoto = computed(() => {
  return savedPhoto.value || '';
});

function triggerFileInput() {
  if (fileInputRef.value && !uploading.value) {
    fileInputRef.value.click();
  }
}

function clearPendingSelection() {
  if (pendingPreviewUrl.value && pendingPreviewUrl.value.startsWith('blob:')) {
    URL.revokeObjectURL(pendingPreviewUrl.value);
  }
  pendingPreviewUrl.value = '';
  pendingFile.value = null;
}

function cancelPhotoSelection() {
  if (uploading.value) return;
  confirmDialogOpen.value = false;
  clearPendingSelection();
}

function handlePhotoChange(event) {
  const file = event.target?.files?.[0];
  if (fileInputRef.value) {
    fileInputRef.value.value = '';
  }
  if (!file) return;

  const validTypes = ['image/jpeg', 'image/jpg', 'image/png'];
  if (!validTypes.includes(file.type.toLowerCase())) {
    showToast('Please select a valid JPG, JPEG, or PNG image.', 'error');
    return;
  }

  if (file.size > 5 * 1024 * 1024) {
    showToast('Image size exceeds 5MB limit. Please choose a smaller photo.', 'error');
    return;
  }

  clearPendingSelection();
  pendingFile.value = file;
  pendingPreviewUrl.value = URL.createObjectURL(file);
  confirmDialogOpen.value = true;
}

async function confirmPhotoUpload() {
  if (!pendingFile.value || uploading.value) return;

  uploading.value = true;

  try {
    const formData = new FormData();
    formData.append('profilePhoto', pendingFile.value);

    const res = await api.put('/auth/profile', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });

    const photoUrl =
      res.data?.profilePhoto ||
      res.data?.user?.profilePhoto ||
      res.data?.learner?.profilePhoto ||
      res.data?.profile?.profilePhoto ||
      '';

    if (photoUrl) {
      savedPhoto.value = photoUrl;
      user.value.profilePhoto = photoUrl;
    }

    // Persist to localStorage session
    const currentStored = localStorage.getItem('als_learner_user');
    const parsed = currentStored ? JSON.parse(currentStored) : {};
    const updated = {
      ...parsed,
      ...user.value,
      profilePhoto: savedPhoto.value,
    };
    localStorage.setItem('als_learner_user', JSON.stringify(updated));
    window.dispatchEvent(new CustomEvent('als-learner-profile-updated'));

    confirmDialogOpen.value = false;
    clearPendingSelection();

    showToast('Profile photo saved successfully.', 'success');
  } catch (err) {
    console.error('Failed to upload photo:', err);
    confirmDialogOpen.value = false;
    clearPendingSelection();
    showToast('Unable to save profile photo. Please try again.', 'error');
  } finally {
    uploading.value = false;
  }
}

watch(
  () => props.demoState,
  (val) => {
    if (props.demoMode && val?.user) {
      user.value = val.user;
      savedPhoto.value = val.user.profilePhoto || '';
    }
  },
  { deep: true }
);

const archivedSchoolYears = ref([]);
const loadingHistoryList = ref(false);
const expandedSyId = ref(null);
const loadingHistoryDetail = ref(false);
const historyDetail = ref(null);

async function loadArchivedSchoolYears() {
  if (props.demoMode) return;
  loadingHistoryList.value = true;
  try {
    const res = await api.get('/school-years/learner/archive');
    archivedSchoolYears.value = Array.isArray(res.data) ? res.data : [];
  } catch (e) {
    console.warn('Failed to load learner archived school years:', e);
    archivedSchoolYears.value = [];
  } finally {
    loadingHistoryList.value = false;
  }
}

async function toggleSchoolYearDetails(syId) {
  if (expandedSyId.value === syId) {
    expandedSyId.value = null;
    historyDetail.value = null;
    return;
  }
  expandedSyId.value = syId;
  loadingHistoryDetail.value = true;
  historyDetail.value = null;
  try {
    const res = await api.get(`/school-years/learner/archive/${syId}`);
    historyDetail.value = res.data || null;
  } catch (e) {
    console.warn('Failed to load archived school year details:', e);
    historyDetail.value = null;
  } finally {
    loadingHistoryDetail.value = false;
  }
}

onMounted(async () => {
  if (props.demoMode) return;
  loadArchivedSchoolYears();
  try {
    const res = await api.get('/learners/me');
    if (res.data) {
      const d = res.data.data || res.data;
      const photo = d.profilePhoto || d.user?.profilePhoto || user.value.profilePhoto || '';
      if (photo) {
        savedPhoto.value = photo;
      }
      const noActiveAssign = d.hasActiveAssignment === false;
      user.value = {
        ...user.value,
        name: d.fullName || d.user?.fullName || user.value.name,
        firstName: d.firstName ?? user.value.firstName ?? '',
        middleName: d.middleName ?? user.value.middleName ?? '',
        lastName: d.lastName ?? user.value.lastName ?? '',
        lrn: d.lrn || user.value.lrn,
        hasActiveAssignment: d.hasActiveAssignment,
        learningCenter: noActiveAssign ? 'None Assigned' : (d.learningCenter?.name || d.learningCenter || user.value.learningCenter),
        teacher: noActiveAssign ? 'None Assigned' : (d.teacher?.fullName || d.teacher || d.teacher?.user?.fullName || d.assignedTeacher || user.value.teacher),
        program: noActiveAssign ? '—' : (d.level || d.programLevel || user.value.program),
        strand: d.learningArea?.name || d.strand || user.value.strand,
        status: d.user?.status || d.status || user.value.status,
        profilePhoto: photo,
      };
      localStorage.setItem('als_learner_user', JSON.stringify(user.value));
      window.dispatchEvent(new CustomEvent('als-learner-profile-updated'));
    }
  } catch (e) {
    console.error('Failed to load profile:', e);
  }
});
</script>

<style scoped>
.photo-confirm-overlay {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100vh;
  height: 100dvh;
  background: rgba(15, 23, 42, 0.6);
  backdrop-filter: blur(3px);
  -webkit-backdrop-filter: blur(3px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding:
    max(1rem, env(safe-area-inset-top, 0px))
    max(1rem, env(safe-area-inset-right, 0px))
    max(1rem, env(safe-area-inset-bottom, 0px))
    max(1rem, env(safe-area-inset-left, 0px));
  overflow-y: auto;
  overscroll-behavior: contain;
  z-index: 10000;
  box-sizing: border-box;
}

.photo-confirm-card {
  width: 100%;
  max-width: 360px;
  margin: auto;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  padding: 1.5rem 1.25rem 1.25rem;
  text-align: center;
  box-sizing: border-box;
}

.photo-confirm-preview-wrap {
  width: 96px;
  height: 96px;
  margin: 0 auto 1rem;
  border-radius: 50%;
  overflow: hidden;
  border: 3px solid #dbeafe;
  background: #f8fafc;
}

.photo-confirm-preview-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.photo-confirm-title {
  font-size: 1.05rem;
  font-weight: 800;
  color: #0b1e36;
  margin: 0 0 0.35rem;
  line-height: 1.3;
}

.photo-confirm-desc {
  font-size: 0.9rem;
  color: #475569;
  margin: 0 0 1.25rem;
  line-height: 1.4;
}

.photo-confirm-actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.65rem;
}

.photo-confirm-btn {
  min-height: 44px;
  padding: 0.65rem 0.9rem;
  border-radius: 10px;
  font-size: 0.9rem;
  font-weight: 700;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  transition: background-color 0.15s ease, border-color 0.15s ease;
  -webkit-tap-highlight-color: transparent;
}

.photo-confirm-btn:disabled {
  opacity: 0.7;
  cursor: not-allowed;
}

.btn-cancel {
  background: #ffffff;
  color: #334155;
  border: 1px solid #cbd5e1;
}

.btn-cancel:hover:not(:disabled) {
  background: #f8fafc;
}

.btn-save {
  background: var(--btn-primary-bg, #165dfc);
  color: #ffffff;
  border: 1px solid var(--btn-primary-border, #165dfc);
}

.btn-save:hover:not(:disabled) {
  background: var(--btn-primary-hover, #1e40af);
}

.btn-spinner {
  width: 15px;
  height: 15px;
  border: 2px solid rgba(255, 255, 255, 0.35);
  border-top-color: #ffffff;
  border-radius: 50%;
  animation: spinLoader 0.7s linear infinite;
}

@keyframes spinLoader {
  to {
    transform: rotate(360deg);
  }
}
</style>
