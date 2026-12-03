<template>
  <div class="sy-filter-item">
    <label class="sy-filter-label" :for="selectId">School Year</label>
    <select
      :id="selectId"
      class="sy-filter-select"
      :value="effectiveValue"
      :disabled="loading || displayOptions.length === 0"
      @change="onSelectChange"
    >
      <option v-if="loading" value="">Loading S.Y...</option>
      <option v-else-if="displayOptions.length === 0" value="">No school years</option>
      <option
        v-for="sy in displayOptions"
        :key="sy.id"
        :value="String(sy.id)"
      >
        {{ sy.name }} ({{ sy.status === 'ACTIVE' ? 'Current' : sy.statusLabel }})
      </option>
    </select>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue';
import { getSchoolYears } from '../api/schoolYears.js';

const props = defineProps({
  modelValue: {
    type: [String, Number],
    default: '',
  },
  includeUpcoming: {
    type: Boolean,
    default: false,
  },
});

const emit = defineEmits(['update:modelValue', 'change', 'active-loaded']);

const selectId = `sy-filter-${Math.random().toString(36).slice(2, 8)}`;
const loading = ref(true);
const schoolYears = ref([]);

const displayOptions = computed(() => {
  return schoolYears.value
    .filter((sy) => {
      if (!props.includeUpcoming && sy.status === 'UPCOMING') return false;
      if (sy.status === 'ARCHIVED') {
        return Boolean(sy.teacherAssignment);
      }
      return true;
    })
    .slice()
    .sort((a, b) => new Date(b.startDate) - new Date(a.startDate) || b.id - a.id);
});

const activeOption = computed(() => {
  return displayOptions.value.find((s) => s.status === 'ACTIVE') || displayOptions.value[0] || null;
});

const effectiveValue = computed(() => {
  if (props.modelValue !== '' && props.modelValue !== null && props.modelValue !== undefined) {
    return String(props.modelValue);
  }
  return activeOption.value ? String(activeOption.value.id) : '';
});

function ensureDefaultSelection() {
  if (!props.modelValue && activeOption.value) {
    emit('update:modelValue', String(activeOption.value.id));
    emit('change', activeOption.value);
  } else if (props.modelValue) {
    const matched = displayOptions.value.find((s) => String(s.id) === String(props.modelValue));
    if (matched) {
      emit('change', matched);
    } else if (activeOption.value) {
      emit('update:modelValue', String(activeOption.value.id));
      emit('change', activeOption.value);
    }
  }
}

watch(
  () => props.modelValue,
  (val) => {
    if (!val && activeOption.value) {
      ensureDefaultSelection();
    }
  }
);

async function loadSchoolYears(resetToActive = false) {
  loading.value = true;
  try {
    const res = await getSchoolYears();
    schoolYears.value = Array.isArray(res.data) ? res.data : [];
    if (activeOption.value) {
      emit('active-loaded', activeOption.value);
      if (resetToActive) {
        emit('update:modelValue', String(activeOption.value.id));
        emit('change', activeOption.value);
      }
    }
    if (!resetToActive) {
      ensureDefaultSelection();
    }
  } catch (err) {
    console.error('Failed to load school years for filter:', err);
  } finally {
    loading.value = false;
  }
}

function handleSchoolYearChanged() {
  loadSchoolYears(true);
}

function handleStorageChange(e) {
  if (e.key === 'als_school_year_updated_at') {
    loadSchoolYears(true);
  }
}

onMounted(() => {
  loadSchoolYears(false);
  window.addEventListener('als-school-year-changed', handleSchoolYearChanged);
  window.addEventListener('storage', handleStorageChange);
});

onBeforeUnmount(() => {
  window.removeEventListener('als-school-year-changed', handleSchoolYearChanged);
  window.removeEventListener('storage', handleStorageChange);
});

function onSelectChange(e) {
  const val = e.target.value;
  const found = displayOptions.value.find((s) => String(s.id) === val) || null;
  emit('update:modelValue', val);
  emit('change', found);
}
</script>

<style scoped>
.sy-filter-item {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  width: 230px;
  min-width: 220px;
  max-width: 240px;
  flex-shrink: 0;
}

.sy-filter-label {
  font-size: 0.75rem;
  font-weight: 600;
  color: #475569;
  line-height: 1.2;
  white-space: nowrap;
}

.sy-filter-select {
  width: 100%;
  height: 40px;
  padding: 0 2.1rem 0 0.75rem;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  font-size: 0.875rem;
  font-weight: 500;
  color: #092440;
  background-color: #ffffff;
  appearance: none;
  -webkit-appearance: none;
  background-image: url("data:image/svg+xml,%3Csvg width='12' height='8' viewBox='0 0 12 8' fill='none' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M1 1.5L6 6.5L11 1.5' stroke='%2364748b' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 0.75rem center;
  cursor: pointer;
  box-sizing: border-box;
}

.sy-filter-select:focus {
  outline: none;
  border-color: #103C78;
  box-shadow: 0 0 0 3px rgba(16, 60, 120, 0.12);
}

@media (max-width: 640px) {
  .sy-filter-item {
    width: 100%;
    min-width: 0;
    max-width: 100%;
  }
}
</style>
