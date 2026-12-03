<template>
  <Teleport to="body">
    <div
      v-if="modelValue"
      class="modal-overlay"
      @click.self="handleClose"
    >
      <div
        class="modal-box record-edit-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-learner-record-title"
      >
        <!-- Fixed Modal Header -->
        <div class="modal-header">
          <div>
            <h2 id="add-learner-record-title" class="modal-title-text">Add Learner Record</h2>
            <p class="modal-sub-text">
              Record module assessment and learning activities for {{ record.learnerName || fallbackLearnerName || 'learner' }}.
            </p>
          </div>
          <button
            type="button"
            class="modal-close-btn"
            aria-label="Close"
            @click="handleClose"
          >
            &times;
          </button>
        </div>

        <!-- Form with Scrollable Content & Fixed Footer -->
        <form @submit.prevent="handleFormSubmit" class="record-edit-form">
          <div class="record-modal-scroll-body">
            <!-- 1. Learner Name (Editable display name; learnerId remains linked) -->
            <div class="form-group">
              <label class="form-label">
                Learner Name <span class="req">*</span>
              </label>
              <input
                v-model="record.learnerName"
                type="text"
                class="form-input"
                placeholder="Enter learner name"
                required
                @input="emit('clear-error')"
              />
            </div>

            <!-- 2. Module Title -->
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

            <!-- 4 & 5. Date Started & Date Finished (2-Column Grid) -->
            <div class="form-grid-2">
              <div class="form-group">
                <label class="form-label">
                  Date Started <span v-if="mode === 'manual'" class="req">*</span>
                </label>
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
                <label class="form-label">
                  Date Finished <span v-if="mode === 'manual'" class="req">*</span>
                </label>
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

            <!-- 6 & 7. Pre-Test and Post-Test Score (2-Column Grid) -->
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
                <!-- Mastered Card -->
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

                <!-- Not Mastered Card -->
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
              {{ saving ? 'Saving...' : 'Save Record' }}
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

const props = defineProps({
  modelValue: {
    type: Boolean,
    default: false,
  },
  mode: {
    type: String,
    default: 'manual', // 'manual' | 'submission'
  },
  record: {
    type: Object,
    required: true,
  },
  fallbackLearnerName: {
    type: String,
    default: '',
  },
  saving: {
    type: Boolean,
    default: false,
  },
  errorMessage: {
    type: String,
    default: '',
  },
  schoolYearStartDate: {
    type: String,
    default: '',
  },
  schoolYearEndDate: {
    type: String,
    default: '',
  },
});

const emit = defineEmits(['update:modelValue', 'close', 'save', 'clear-error', 'validation-error']);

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
  } else if (!props.record.strandName) {
    props.record.learningAreaId = null;
    props.record.moduleCode = '';
  }
}

async function loadLearningAreasFromDb() {
  try {
    const { data } = await getLearningAreas();
    dbLearningAreas.value = Array.isArray(data) ? data : [];
    syncStrandCodeFromDb();
  } catch (err) {
    console.warn('Could not load learning areas for Add Record modal:', err);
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

onMounted(() => {
  loadLearningAreasFromDb();
});

watch(
  () => [props.modelValue, props.record?.strandName, props.record?.learningAreaId],
  ([isOpen]) => {
    if (isOpen) {
      if (dbLearningAreas.value.length === 0) {
        loadLearningAreasFromDb();
      } else {
        syncStrandCodeFromDb();
      }
    }
  }
);

function selectAssessment(val) {
  props.record.assessment = val;
  emit('clear-error');
}

const dateValidationError = ref('');
const scoreValidationError = ref('');

const dateFinishedMinDate = computed(() => {
  const syStart = props.schoolYearStartDate || '';
  const started = props.record?.dateStarted || '';
  if (syStart && started) return started > syStart ? started : syStart;
  return started || syStart;
});

const dateFinishedMinErrorMessage = computed(() => {
  if (props.record?.dateStarted && (!props.schoolYearStartDate || props.record.dateStarted >= props.schoolYearStartDate)) {
    return 'Date Finished cannot be earlier than Date Started.';
  }
  return 'The selected date is outside the active school year.';
});

function onDateStartedChange(newStart) {
  dateValidationError.value = '';
  emit('clear-error');
  // If Date Started changed and existing Date Finished is now earlier, clear Date Finished
  if (newStart && props.record?.dateFinished && props.record.dateFinished < newStart) {
    props.record.dateFinished = '';
  }
}

function onDatePickerValidationError(msg) {
  dateValidationError.value = msg || '';
  if (msg) {
    emit('validation-error', msg);
  }
}

watch(
  () => props.record?.dateStarted,
  (newStart) => {
    if (newStart && props.record?.dateFinished && props.record.dateFinished < newStart) {
      props.record.dateFinished = '';
    }
  }
);

function validateScorePair(label, scoreVal, totalVal) {
  const hasScore = scoreVal !== null && scoreVal !== undefined && scoreVal !== '';
  const hasTotal = totalVal !== null && totalVal !== undefined && totalVal !== '';
  if (!hasScore) {
    if (hasTotal) {
      const totalNum = Number(totalVal);
      if (isNaN(totalNum) || totalNum < 1) {
        return `${label} total items must be at least 1.`;
      }
    }
    return '';
  }

  const scoreNum = Number(scoreVal);
  const totalNum = Number(totalVal);
  if (isNaN(scoreNum) || scoreNum < 0) {
    return `${label} score cannot be negative.`;
  }
  if (!hasTotal || isNaN(totalNum) || totalNum < 1) {
    return `${label} total items must be at least 1.`;
  }
  if (scoreNum > totalNum) {
    return `${label} score cannot exceed total items (${totalNum}).`;
  }
  return '';
}

function handleFormSubmit() {
  dateValidationError.value = '';
  scoreValidationError.value = '';

  const syStart = props.schoolYearStartDate || '';
  const syEnd = props.schoolYearEndDate || '';
  const dStart = props.record.dateStarted || '';
  const dEnd = props.record.dateFinished || '';

  if (props.mode === 'manual' && (!dStart || !dEnd)) {
    const msg = 'Please enter both Date Started and Date Finished (MM/DD/YYYY).';
    dateValidationError.value = msg;
    emit('validation-error', msg);
    return;
  }

  if (dStart) {
    if ((syStart && dStart < syStart) || (syEnd && dStart > syEnd)) {
      const msg = 'Date Started must be within the active school year.';
      dateValidationError.value = msg;
      emit('validation-error', msg);
      return;
    }
  }

  if (dEnd) {
    if ((syStart && dEnd < syStart) || (syEnd && dEnd > syEnd)) {
      const msg = 'The selected date is outside the active school year.';
      dateValidationError.value = msg;
      emit('validation-error', msg);
      return;
    }
  }

  if (dStart && dEnd && dEnd < dStart) {
    const msg = 'Date Finished cannot be earlier than Date Started.';
    dateValidationError.value = msg;
    emit('validation-error', msg);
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

function handleClose() {
  dateValidationError.value = '';
  scoreValidationError.value = '';
  emit('update:modelValue', false);
  emit('close');
}

// Prevent background page from scrolling while the modal is open
let previousBodyOverflow = '';

watch(
  () => props.modelValue,
  (isOpen) => {
    if (typeof document === 'undefined') return;
    if (isOpen) {
      previousBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = previousBodyOverflow || '';
    }
  },
  { immediate: true }
);

onBeforeUnmount(() => {
  if (typeof document !== 'undefined') {
    document.body.style.overflow = previousBodyOverflow || '';
  }
});
</script>

<style scoped>
.modal-overlay {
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

.form-grid-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1.25rem;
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
  font-weight: 600;
}

.slash-div {
  font-size: 1.15rem;
  font-weight: 700;
  color: #94a3b8;
  user-select: none;
}

.form-input,
.form-select,
.form-textarea {
  width: 100%;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  padding: 0.65rem 0.85rem;
  font-size: 0.9rem;
  font-family: inherit;
  outline: none;
  box-sizing: border-box;
}

.form-input:focus,
.form-select:focus,
.form-textarea:focus {
  border-color: #103C78;
  box-shadow: 0 0 0 3px rgba(16, 60, 120, 0.12);
}

.form-select:disabled {
  background: #f8fafc;
  color: #334155;
  cursor: default;
}

.form-input.is-readonly-field {
  background-color: #f8fafc;
  border-color: #cbd5e1;
  color: #092440;
  font-weight: 500;
  cursor: default;
}

.form-input.is-readonly-field:focus {
  border-color: #cbd5e1;
  box-shadow: none;
}

.form-input.score-readonly-input {
  font-weight: 600;
}

.modal-validation-error {
  margin: 0.45rem 0 0;
  font-size: 0.82rem;
  font-weight: 500;
  color: #dc2626;
}

.custom-select-arrow {
  appearance: none;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='%2364748b' stroke-width='2'%3E%3Cpath stroke-linecap='round' stroke-linejoin='round' d='M19 9l-7 7-7-7'%3E%3C/path%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 0.85rem center;
  background-size: 1.1rem;
  padding-right: 2.25rem;
  cursor: pointer;
}

.date-input {
  color: #334155;
  cursor: pointer;
}

.assessment-cards-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
}

.assessment-card {
  display: flex;
  align-items: flex-start;
  gap: 0.75rem;
  padding: 0.85rem 1rem;
  border-radius: 10px;
  cursor: pointer;
  transition: all 0.15s ease;
  user-select: none;
  border: 1.5px solid transparent;
}

.assessment-card.card-mastered {
  background-color: #f0fdf4;
  border-color: #bbf7d0;
}

.assessment-card.card-mastered:hover {
  border-color: #86efac;
}

.assessment-card.card-mastered.is-selected {
  border-color: #16a34a;
  box-shadow: 0 0 0 2px rgba(22, 163, 74, 0.2);
}

.assessment-card.card-not-mastered {
  background-color: #fef2f2;
  border-color: #fecaca;
}

.assessment-card.card-not-mastered:hover {
  border-color: #fca5a5;
}

.assessment-card.card-not-mastered.is-selected {
  border-color: #dc2626;
  box-shadow: 0 0 0 2px rgba(220, 38, 38, 0.2);
}

.assessment-radio-circle {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  margin-top: 2px;
  transition: all 0.15s ease;
}

.card-mastered .assessment-radio-circle {
  border: 2px solid #22c55e;
}

.card-not-mastered .assessment-radio-circle {
  border: 2px solid #ef4444;
}

.assessment-radio-circle .radio-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
}

.card-mastered .assessment-radio-circle .radio-dot {
  background-color: #16a34a;
}

.card-not-mastered .assessment-radio-circle .radio-dot {
  background-color: #dc2626;
}

.assessment-card-info {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}

.assessment-card-title {
  font-size: 0.92rem;
  font-weight: 700;
  color: #092440;
}

.assessment-card-desc {
  font-size: 0.78rem;
  color: #475569;
  line-height: 1.35;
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
  border: 1px solid #cbd5e1;
  color: #475569;
}

.btn-primary {
  background: var(--btn-primary-bg, #103C78);
  color: #ffffff;
}

.btn-primary:hover {
  background: var(--btn-primary-hover, #0D3163);
}

.btn-primary:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}

.req {
  color: #ef4444;
}

@media (max-width: 640px) {
  .modal-overlay {
    padding: 0.65rem;
  }

  .modal-header {
    padding: 1rem 1.25rem 0.75rem;
  }

  .record-modal-scroll-body {
    padding: 1rem 1.25rem;
  }

  .modal-actions-footer {
    padding: 0.85rem 1.25rem 1rem;
  }

  .form-grid-2,
  .assessment-cards-grid {
    grid-template-columns: 1fr;
    gap: 0.85rem;
  }
}
</style>

