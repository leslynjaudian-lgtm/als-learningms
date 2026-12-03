<template>
  <Teleport to="body">
    <div
      v-if="record"
      class="modal-overlay record-edit-overlay"
      @click.self="handleClose"
    >
      <div
        class="modal-box record-edit-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-learner-record-title"
      >
        <!-- Fixed Modal Header -->
        <div class="modal-header">
          <div>
            <h2 id="edit-learner-record-title" class="modal-title-text">Edit Learner Record</h2>
            <p class="modal-sub-text">
              {{ record.learnerName || fallbackLearnerName }} &bull; {{ record.moduleTitle || 'Module Record' }}
            </p>
          </div>
          <button type="button" class="modal-close-btn" aria-label="Close" @click="handleClose">&times;</button>
        </div>

        <!-- Form with Scrollable Content & Fixed Footer -->
        <form @submit.prevent="handleFormSubmit" class="record-edit-form">
          <div class="record-modal-scroll-body">
            <!-- 1. Learner Name (Read-Only) -->
            <div class="form-group">
              <label class="form-label">Learner Name</label>
              <LockedFieldTooltip message="This field cannot be edited.">
                <input
                  :value="record.learnerName || fallbackLearnerName || '—'"
                  type="text"
                  class="form-input is-readonly-field"
                  readonly
                  title="This field cannot be edited."
                />
              </LockedFieldTooltip>
            </div>

            <!-- 2. Module Title (Editable) -->
            <div class="form-group">
              <label class="form-label">
                Module Title <span class="req">*</span>
              </label>
              <input
                v-model="record.moduleTitle"
                type="text"
                class="form-input"
                placeholder="e.g., Communication Skills (English) Module 1: Active Listening"
                required
                @input="emit('clear-error')"
              />
            </div>

            <!-- 3. Learning Strand & Auto-Retrieved Learning Strand Code -->
            <div class="form-grid-2">
              <div class="form-group">
                <label class="form-label">
                  Learning Strand <span class="req">*</span>
                </label>
                <select
                  v-model="record.strandName"
                  class="form-select custom-select-arrow"
                  required
                  @change="onStrandChange"
                >
                  <option value="" disabled>Select Learning Strand</option>
                  <option
                    v-for="strandOpt in resolvedStrandOptions"
                    :key="strandOpt.key"
                    :value="strandOpt.name"
                  >
                    {{ strandOpt.name }}
                  </option>
                </select>
              </div>

              <div class="form-group">
                <label class="form-label">Learning Strand Code</label>
                <LockedFieldTooltip message="Automatically retrieved from the selected Learning Strand.">
                  <input
                    :value="record.moduleCode || '—'"
                    type="text"
                    class="form-input is-readonly-field"
                    readonly
                    title="Automatically retrieved from the selected Learning Strand."
                  />
                </LockedFieldTooltip>
              </div>
            </div>

            <!-- 4 & 5. Date Started & Date Finished (Editable 2-Column Grid) -->
            <div class="form-grid-2">
              <div class="form-group">
                <label class="form-label">Date Started</label>
                <CustomDatePicker
                  v-model="record.dateStarted"
                  aria-label="Date Started"
                  placeholder="MM/DD/YYYY"
                  :min-date="schoolYearStartDate"
                  :max-date="schoolYearEndDate"
                  :calendar-min-date="schoolYearStartDate"
                  :calendar-max-date="schoolYearEndDate"
                  min-error-message="Date Started must be within the active school year."
                  max-error-message="Date Started must be within the active school year."
                  @change="onDateStartedChange"
                  @validation-error="onDatePickerValidationError"
                />
              </div>

              <div class="form-group">
                <label class="form-label">Date Finished</label>
                <CustomDatePicker
                  v-model="record.dateFinished"
                  aria-label="Date Finished"
                  placeholder="MM/DD/YYYY"
                  :min-date="dateFinishedMinDate"
                  :max-date="schoolYearEndDate"
                  :calendar-min-date="schoolYearStartDate"
                  :calendar-max-date="schoolYearEndDate"
                  :min-error-message="dateFinishedMinErrorMessage"
                  max-error-message="The selected date is outside the active school year."
                  @change="dateValidationError = ''; emit('clear-error')"
                  @validation-error="onDatePickerValidationError"
                />
              </div>
            </div>
            <p v-if="dateValidationError" class="modal-validation-error" style="margin-top: -0.5rem; margin-bottom: 0.75rem;">
              {{ dateValidationError }}
            </p>

            <!-- 6 & 7. Pre-Test Score & Post-Test Score (Editable 2-Column Grid) -->
            <div class="form-grid-2">
              <div class="form-group">
                <label class="form-label">Pre-Test Score</label>
                <div class="score-input-split">
                  <input
                    v-model="record.preTestScore"
                    type="number"
                    min="0"
                    :max="record.preTestTotal || undefined"
                    step="1"
                    class="form-input score-num-in"
                    placeholder="Score"
                    @input="scoreValidationError = ''; emit('clear-error')"
                  />
                  <span class="slash-div">/</span>
                  <input
                    v-model="record.preTestTotal"
                    type="number"
                    min="1"
                    step="1"
                    class="form-input score-num-in"
                    placeholder="Total"
                    @input="scoreValidationError = ''; emit('clear-error')"
                  />
                </div>
              </div>

              <div class="form-group">
                <label class="form-label">Post-Test Score</label>
                <div class="score-input-split">
                  <input
                    v-model="record.postTestScore"
                    type="number"
                    min="0"
                    :max="record.postTestTotal || undefined"
                    step="1"
                    class="form-input score-num-in"
                    placeholder="Score"
                    @input="scoreValidationError = ''; emit('clear-error')"
                  />
                  <span class="slash-div">/</span>
                  <input
                    v-model="record.postTestTotal"
                    type="number"
                    min="1"
                    step="1"
                    class="form-input score-num-in"
                    placeholder="Total"
                    @input="scoreValidationError = ''; emit('clear-error')"
                  />
                </div>
              </div>
            </div>
            <p v-if="scoreValidationError" class="modal-validation-error" style="margin-top: -0.5rem; margin-bottom: 0.75rem;">
              {{ scoreValidationError }}
            </p>

            <!-- Teacher-Editable Field 1: Other Related Activities Accomplished -->
            <div class="form-group">
              <label class="form-label">Other Related Activities Accomplished</label>
              <textarea
                v-model="record.otherActivities"
                rows="3"
                class="form-textarea"
                placeholder="e.g., worksheets, performance tasks, projects, reading activities, etc."
              ></textarea>
            </div>

            <!-- Teacher-Editable Field 2: ALS Teacher's Assessment -->
            <div class="form-group">
              <label class="form-label">ALS Teacher's Assessment <span class="req">*</span></label>
              <div class="assessment-cards-grid">
                <div
                  class="assessment-card card-mastered"
                  :class="{ 'is-selected': record.assessment === 'Mastered' }"
                  role="button"
                  tabindex="0"
                  @click="selectAssessment('Mastered')"
                  @keydown.space.prevent="selectAssessment('Mastered')"
                  @keydown.enter.prevent="selectAssessment('Mastered')"
                >
                  <div class="assessment-radio-circle">
                    <span v-if="record.assessment === 'Mastered'" class="radio-dot"></span>
                  </div>
                  <div class="assessment-card-info">
                    <span class="assessment-card-title">Mastered</span>
                    <span class="assessment-card-desc">Learner has met the required competencies.</span>
                  </div>
                </div>

                <div
                  class="assessment-card card-not-mastered"
                  :class="{ 'is-selected': record.assessment === 'Not Mastered' }"
                  role="button"
                  tabindex="0"
                  @click="selectAssessment('Not Mastered')"
                  @keydown.space.prevent="selectAssessment('Not Mastered')"
                  @keydown.enter.prevent="selectAssessment('Not Mastered')"
                >
                  <div class="assessment-radio-circle">
                    <span v-if="record.assessment === 'Not Mastered'" class="radio-dot"></span>
                  </div>
                  <div class="assessment-card-info">
                    <span class="assessment-card-title">Not Mastered</span>
                    <span class="assessment-card-desc">Learner still needs to develop competencies.</span>
                  </div>
                </div>
              </div>
              <p v-if="errorMessage" class="modal-validation-error">{{ errorMessage }}</p>
            </div>

            <!-- Teacher-Editable Field 3: Teacher Remarks -->
            <div class="form-group form-group-last">
              <label class="form-label">Teacher Remarks</label>
              <textarea
                v-model="record.remarks"
                rows="3"
                class="form-textarea"
                placeholder="Enter remarks, observations, or recommendations..."
              ></textarea>
            </div>
          </div>

          <!-- Fixed Modal Action Buttons Footer -->
          <div class="modal-actions-footer">
            <button type="button" class="btn btn-secondary" @click="handleClose">
              Cancel
            </button>
            <button type="submit" class="btn btn-primary" :disabled="saving">
              {{ saving ? 'Saving...' : 'Save Changes' }}
            </button>
          </div>
        </form>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { computed, ref, watch, onMounted, onBeforeUnmount } from 'vue';
import CustomDatePicker from './CustomDatePicker.vue';
import LockedFieldTooltip from './LockedFieldTooltip.vue';
import { getLearningAreas } from '../api/learningAreas.js';
import { validateScorePair } from '../utils/alsFormatters.js';

const props = defineProps({
  record: { type: Object, default: null },
  fallbackLearnerName: { type: String, default: '' },
  saving: { type: Boolean, default: false },
  errorMessage: { type: String, default: '' },
  schoolYearStartDate: { type: String, default: '' },
  schoolYearEndDate: { type: String, default: '' },
});

const emit = defineEmits(['close', 'save', 'clear-error', 'validation-error']);

const dateValidationError = ref('');
const scoreValidationError = ref('');

const dbLearningAreas = ref([]);

function normalizeStrandKey(val) {
  return String(val || '')
    .trim()
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[-–—]/g, ' ')
    .replace(/\bthe\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function findMatchingLearningArea({ learningAreaId, strandName }) {
  const list = dbLearningAreas.value;
  if (!list.length) return null;
  if (learningAreaId != null && learningAreaId !== '') {
    const byId = list.find((a) => Number(a.id) === Number(learningAreaId));
    if (byId) return byId;
  }
  const trimmed = String(strandName || '').trim();
  if (!trimmed) return null;
  const exact = list.find((a) => String(a.name || '').trim().toLowerCase() === trimmed.toLowerCase());
  if (exact) return exact;
  const norm = normalizeStrandKey(trimmed);
  return list.find((a) => normalizeStrandKey(a.name) === norm) || null;
}

function syncStrandCodeFromDb() {
  if (!props.record) return;
  const matched = findMatchingLearningArea({
    learningAreaId: props.record.learningAreaId,
    strandName: props.record.strandName,
  });
  if (matched) {
    props.record.learningAreaId = matched.id;
    props.record.strandName = matched.name;
    props.record.moduleCode = matched.code || '';
  }
}

async function loadLearningAreasFromDb() {
  try {
    const { data } = await getLearningAreas();
    dbLearningAreas.value = Array.isArray(data) ? data : [];
    syncStrandCodeFromDb();
  } catch (err) {
    console.warn('Could not load learning areas for Edit Record modal:', err);
  }
}

const resolvedStrandOptions = computed(() => {
  const activeAreas = dbLearningAreas.value
    .filter((a) => String(a.status || 'Active').toLowerCase() === 'active')
    .map((a) => ({ key: `area_${a.id}`, id: a.id, name: a.name, code: a.code }));

  const current = String(props.record?.strandName || '').trim();
  if (current && !activeAreas.some((a) => a.name.toLowerCase() === current.toLowerCase())) {
    const matchedAny = findMatchingLearningArea({
      learningAreaId: props.record?.learningAreaId,
      strandName: current,
    });
    activeAreas.push({
      key: matchedAny ? `area_${matchedAny.id}` : `legacy_${current}`,
      id: matchedAny?.id || null,
      name: matchedAny?.name || current,
      code: matchedAny?.code || props.record?.moduleCode || '',
    });
  }
  return activeAreas;
});

onMounted(() => {
  loadLearningAreasFromDb();
});

watch(
  () => props.record,
  (rec) => {
    if (rec) {
      if (dbLearningAreas.value.length === 0) {
        loadLearningAreasFromDb();
      } else {
        syncStrandCodeFromDb();
      }
    }
  }
);

const dateFinishedMinDate = computed(() => {
  const syStart = props.schoolYearStartDate || '';
  const started = props.record?.dateStarted || '';
  if (syStart && started) return started > syStart ? started : syStart;
  return started || syStart;
});

const dateFinishedMinErrorMessage = computed(() => {
  const syStart = props.schoolYearStartDate || '';
  const started = props.record?.dateStarted || '';
  if (started && (!syStart || started >= syStart)) {
    return 'Date Finished cannot be earlier than Date Started.';
  }
  return 'The selected date is outside the active school year.';
});

function onStrandChange() {
  emit('clear-error');
  if (!props.record) return;
  const matched = findMatchingLearningArea({ strandName: props.record.strandName });
  if (matched) {
    props.record.learningAreaId = matched.id;
    props.record.strandName = matched.name;
    props.record.moduleCode = matched.code || '';
  } else {
    props.record.learningAreaId = null;
    props.record.moduleCode = '';
  }
}

function selectAssessment(val) {
  if (!props.record) return;
  props.record.assessment = val;
  props.record.moduleStatus = val;
  emit('clear-error');
}

function onDateStartedChange(newStart) {
  dateValidationError.value = '';
  emit('clear-error');
  if (newStart && props.record?.dateFinished && props.record.dateFinished < newStart) {
    props.record.dateFinished = '';
  }
}

function onDatePickerValidationError(msg) {
  dateValidationError.value = msg || '';
  if (msg) emit('validation-error', msg);
}

function handleClose() {
  dateValidationError.value = '';
  scoreValidationError.value = '';
  emit('close');
}

function handleFormSubmit() {
  if (!props.record) return;
  dateValidationError.value = '';
  scoreValidationError.value = '';

  const trimmedTitle = String(props.record.moduleTitle || '').trim();
  if (!trimmedTitle) {
    emit('validation-error', 'Module Title is required.');
    return;
  }

  const trimmedStrand = String(props.record.strandName || '').trim();
  if (!trimmedStrand) {
    emit('validation-error', 'Learning Strand is required.');
    return;
  }

  const syStart = props.schoolYearStartDate || '';
  const syEnd = props.schoolYearEndDate || '';
  const dStart = String(props.record.dateStarted || '').trim();
  const dEnd = String(props.record.dateFinished || '').trim();

  if (dStart && ((syStart && dStart < syStart) || (syEnd && dStart > syEnd))) {
    dateValidationError.value = 'Date Started must be within the active school year.';
    emit('validation-error', dateValidationError.value);
    return;
  }
  if (dEnd && ((syStart && dEnd < syStart) || (syEnd && dEnd > syEnd))) {
    dateValidationError.value = 'The selected date is outside the active school year.';
    emit('validation-error', dateValidationError.value);
    return;
  }
  if (dStart && dEnd && dEnd < dStart) {
    dateValidationError.value = 'Date Finished cannot be earlier than Date Started.';
    emit('validation-error', dateValidationError.value);
    return;
  }

  const preErr = validateScorePair('Pre-Test', props.record.preTestScore, props.record.preTestTotal);
  if (preErr) {
    scoreValidationError.value = preErr;
    emit('validation-error', preErr);
    return;
  }

  const postErr = validateScorePair('Post-Test', props.record.postTestScore, props.record.postTestTotal);
  if (postErr) {
    scoreValidationError.value = postErr;
    emit('validation-error', postErr);
    return;
  }

  emit('save');
}

// Prevent background page scrolling while modal is open
let prevBodyOverflow = '';
watch(
  () => Boolean(props.record),
  (isOpen) => {
    if (typeof document === 'undefined') return;
    if (isOpen) {
      dateValidationError.value = '';
      scoreValidationError.value = '';
      prevBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = prevBodyOverflow || '';
    }
  },
  { immediate: true }
);

onBeforeUnmount(() => {
  if (typeof document !== 'undefined') {
    document.body.style.overflow = prevBodyOverflow || '';
  }
});
</script>

<style scoped>
.modal-overlay.record-edit-overlay {
  position: fixed;
  inset: 0;
  background-color: rgba(15, 23, 42, 0.55);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1100;
  padding: 1rem;
  overflow: hidden;
  box-sizing: border-box;
}

.modal-box.record-edit-modal {
  background: #ffffff;
  border-radius: 16px;
  width: 100%;
  max-width: 620px;
  max-height: 90vh;
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.2);
  margin: 0 auto;
  position: relative;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-sizing: border-box;
}

.modal-header {
  flex-shrink: 0;
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  padding: 1.25rem 1.75rem 0.85rem;
  border-bottom: 1px solid #f1f5f9;
  background: #ffffff;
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
  padding: 0 0.15rem;
}

.modal-close-btn:hover {
  color: #475569;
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

.form-group {
  margin-bottom: 0.95rem;
}

.form-group-last {
  margin-bottom: 0.25rem;
}

.form-label {
  display: block;
  font-size: 0.85rem;
  font-weight: 600;
  color: #334155;
  margin-bottom: 0.35rem;
}

.req {
  color: #dc2626;
}

.form-grid-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1.25rem;
}

.form-input,
.form-select,
.form-textarea {
  width: 100%;
  padding: 0.58rem 0.8rem;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  font-size: 0.9rem;
  color: #092440;
  background: #ffffff;
  box-sizing: border-box;
  font-family: inherit;
}

.form-input:focus,
.form-select:focus,
.form-textarea:focus {
  outline: none;
  border-color: #165dfc;
  box-shadow: 0 0 0 3px rgba(22, 93, 252, 0.12);
}

.is-readonly-field {
  background: #f8fafc;
  color: #475569;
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

.assessment-cards-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.75rem;
}

.assessment-card {
  display: flex;
  align-items: flex-start;
  gap: 0.65rem;
  padding: 0.75rem 0.85rem;
  border-radius: 10px;
  border: 1.5px solid #cbd5e1;
  background: #ffffff;
  cursor: pointer;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.assessment-card.card-mastered.is-selected {
  border-color: #16a34a;
  background: #f0fdf4;
}

.assessment-card.card-not-mastered.is-selected {
  border-color: #dc2626;
  background: #fef2f2;
}

.assessment-radio-circle {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  border: 2px solid #94a3b8;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  margin-top: 2px;
}

.card-mastered.is-selected .assessment-radio-circle {
  border-color: #16a34a;
}

.card-not-mastered.is-selected .assessment-radio-circle {
  border-color: #dc2626;
}

.radio-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: currentColor;
}

.card-mastered.is-selected .radio-dot {
  background: #16a34a;
}

.card-not-mastered.is-selected .radio-dot {
  background: #dc2626;
}

.assessment-card-info {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}

.assessment-card-title {
  font-size: 0.88rem;
  font-weight: 700;
  color: #092440;
}

.assessment-card-desc {
  font-size: 0.76rem;
  color: #64748b;
  line-height: 1.35;
}

.modal-validation-error {
  color: #dc2626;
  font-size: 0.82rem;
  font-weight: 500;
  margin: 0.4rem 0 0;
}

.modal-actions-footer {
  flex-shrink: 0;
  display: flex;
  justify-content: flex-end;
  gap: 0.75rem;
  padding: 1rem 1.75rem 1.25rem;
  border-top: 1px solid #f1f5f9;
  background: #ffffff;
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
  color: #334155;
  border: 1px solid #cbd5e1;
}

.btn-secondary:hover {
  background: #e2e8f0;
}

.btn-primary {
  background: #165dfc;
  color: #ffffff;
}

.btn-primary:hover:not(:disabled) {
  background: #134bd6;
}

.btn-primary:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}

@media (max-width: 640px) {
  .form-grid-2,
  .assessment-cards-grid {
    grid-template-columns: 1fr;
  }
}
</style>
