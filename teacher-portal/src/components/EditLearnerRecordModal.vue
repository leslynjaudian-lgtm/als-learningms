<template>
  <LearnerRecordFormModal
    :visible="Boolean(record)"
    :is-edit="true"
    mode="manual"
    :record="record"
    :fallback-learner-name="fallbackLearnerName"
    :saving="saving"
    :error-message="errorMessage"
    :school-year-start-date="schoolYearStartDate"
    :school-year-end-date="schoolYearEndDate"
    @close="emit('close')"
    @save="emit('save')"
    @clear-error="emit('clear-error')"
    @validation-error="(msg) => emit('validation-error', msg)"
  />
</template>

<script setup>
import LearnerRecordFormModal from './LearnerRecordFormModal.vue';

defineProps({
  record: {
    type: Object,
    default: null,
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

const emit = defineEmits(['close', 'save', 'clear-error', 'validation-error']);
</script>
