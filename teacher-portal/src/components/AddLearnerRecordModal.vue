<template>
  <LearnerRecordFormModal
    :visible="modelValue"
    :is-edit="false"
    :mode="mode"
    :record="record"
    :fallback-learner-name="fallbackLearnerName"
    :saving="saving"
    :error-message="errorMessage"
    :school-year-start-date="schoolYearStartDate"
    :school-year-end-date="schoolYearEndDate"
    @close="handleClose"
    @save="emit('save')"
    @clear-error="emit('clear-error')"
    @validation-error="(msg) => emit('validation-error', msg)"
  />
</template>

<script setup>
import LearnerRecordFormModal from './LearnerRecordFormModal.vue';

defineProps({
  modelValue: {
    type: Boolean,
    default: false,
  },
  mode: {
    type: String,
    default: 'manual',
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

function handleClose() {
  emit('update:modelValue', false);
  emit('close');
}
</script>
