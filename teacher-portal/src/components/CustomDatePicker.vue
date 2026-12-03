<template>
  <div class="cdp-root" ref="rootRef">
    <div
      class="cdp-input-wrap"
      :class="{
        'cdp-focused': isFocused || isOpen,
        'cdp-invalid': Boolean(inputError),
        'cdp-disabled': disabled,
      }"
    >
      <input
        :id="id"
        ref="inputRef"
        type="text"
        class="cdp-input"
        :value="displayText"
        :placeholder="placeholder"
        :aria-label="ariaLabel || placeholder"
        :aria-invalid="Boolean(inputError)"
        :disabled="disabled"
        maxlength="10"
        autocomplete="off"
        inputmode="numeric"
        @focus="isFocused = true"
        @click="openCalendar"
        @blur="handleBlur"
        @input="handleTextInput"
        @keydown.enter.prevent="commitManualInput"
        @keydown.escape="closeCalendar"
      />
      <button
        type="button"
        class="cdp-icon-btn"
        :disabled="disabled"
        :aria-label="`Open calendar for ${ariaLabel || 'date'}`"
        :aria-expanded="isOpen"
        @click.stop="toggleCalendar"
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
          <line x1="16" y1="2" x2="16" y2="6" />
          <line x1="8" y1="2" x2="8" y2="6" />
          <line x1="3" y1="10" x2="21" y2="10" />
        </svg>
      </button>
    </div>

    <p v-if="inputError" class="cdp-error-msg" role="alert">
      {{ inputError }}
    </p>

    <Teleport to="body">
      <div
        v-if="isOpen"
        ref="popoverRef"
        class="cdp-popover"
        :style="popoverStyle"
        role="dialog"
        aria-modal="false"
        :aria-label="`${ariaLabel || 'Date'} calendar`"
        @mousedown.stop
      >
        <!-- Header: Prev arrow, Month select, Year select, Next arrow -->
        <div class="cdp-header">
          <button
            type="button"
            class="cdp-nav-btn"
            aria-label="Previous month"
            :disabled="!canGoPrevMonth"
            @click="shiftMonth(-1)"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </button>

          <div class="cdp-selects">
            <select
              v-model.number="viewMonth"
              class="cdp-select cdp-select-month"
              aria-label="Select month"
            >
              <option
                v-for="(mName, idx) in MONTHS"
                :key="mName"
                :value="idx"
                :disabled="isMonthDisabled(viewYear, idx)"
              >
                {{ mName }}
              </option>
            </select>

            <select
              v-model.number="viewYear"
              class="cdp-select cdp-select-year"
              aria-label="Select year"
            >
              <option v-for="yr in yearOptions" :key="yr" :value="yr">
                {{ yr }}
              </option>
            </select>
          </div>

          <button
            type="button"
            class="cdp-nav-btn"
            aria-label="Next month"
            :disabled="!canGoNextMonth"
            @click="shiftMonth(1)"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </button>
        </div>

        <!-- Weekday Labels -->
        <div class="cdp-weekdays">
          <span v-for="day in WEEKDAYS" :key="day" class="cdp-weekday">{{ day }}</span>
        </div>

        <!-- Calendar Days Grid -->
        <div class="cdp-grid">
          <button
            v-for="cell in calendarCells"
            :key="cell.iso"
            type="button"
            class="cdp-day"
            :class="{
              'cdp-day-outside': !cell.inCurrentMonth,
              'cdp-day-today': cell.isToday,
              'cdp-day-selected': cell.isSelected,
              'cdp-day-disabled': cell.isDisabled,
            }"
            :disabled="cell.isDisabled"
            :aria-label="cell.ariaLabel"
            :aria-selected="cell.isSelected"
            @click="selectDate(cell.iso)"
          >
            {{ cell.day }}
          </button>
        </div>

        <!-- Footer: Today & Clear -->
        <div class="cdp-footer">
          <button
            type="button"
            class="cdp-footer-btn cdp-btn-today"
            :disabled="isTodayDisabled"
            @click="selectToday"
          >
            Today
          </button>
          <button
            type="button"
            class="cdp-footer-btn cdp-btn-clear"
            @click="clearDate"
          >
            Clear
          </button>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount, nextTick } from 'vue';

const props = defineProps({
  modelValue: { type: String, default: '' },
  id: { type: String, default: '' },
  placeholder: { type: String, default: 'MM/DD/YYYY' },
  ariaLabel: { type: String, default: '' },
  minDate: { type: String, default: '' },
  maxDate: { type: String, default: '' },
  calendarMinDate: { type: String, default: '' },
  calendarMaxDate: { type: String, default: '' },
  disableFuture: { type: Boolean, default: false },
  minErrorMessage: { type: String, default: '' },
  maxErrorMessage: { type: String, default: '' },
  disabled: { type: Boolean, default: false },
});

const emit = defineEmits(['update:modelValue', 'change', 'validation-error']);

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

const rootRef = ref(null);
const inputRef = ref(null);
const popoverRef = ref(null);

const isOpen = ref(false);
const isFocused = ref(false);
const displayText = ref('');
const inputError = ref('');

const now = new Date();
const viewYear = ref(now.getFullYear());
const viewMonth = ref(now.getMonth());

const popoverStyle = ref({
  top: '0px',
  left: '0px',
});

function pad2(n) {
  return String(n).padStart(2, '0');
}

function getLocalTodayIso() {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Manila',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date());
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {
    // Fallback to local clock
  }
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

const effectiveMinDate = computed(() => {
  const candidates = [props.minDate, props.calendarMinDate].filter((v) => /^\d{4}-\d{2}-\d{2}$/.test(v || ''));
  if (candidates.length === 0) return '';
  return candidates.reduce((a, b) => (a > b ? a : b));
});

const effectiveMaxDate = computed(() => {
  const candidates = [props.maxDate, props.calendarMaxDate].filter((v) => /^\d{4}-\d{2}-\d{2}$/.test(v || ''));
  if (props.disableFuture) {
    candidates.push(getLocalTodayIso());
  }
  if (candidates.length === 0) return '';
  return candidates.reduce((a, b) => (a < b ? a : b));
});

const navMinDate = computed(() => {
  if (/^\d{4}-\d{2}-\d{2}$/.test(props.calendarMinDate || '')) return props.calendarMinDate;
  return effectiveMinDate.value;
});

const navMaxDate = computed(() => {
  if (/^\d{4}-\d{2}-\d{2}$/.test(props.calendarMaxDate || '')) return props.calendarMaxDate;
  return effectiveMaxDate.value;
});

function isoToDisplay(iso) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '';
  const [y, m, d] = iso.split('-');
  return `${m}/${d}/${y}`;
}

function isValidCalendarDate(year, month, day) {
  if (year < 1900 || year > 2100) return false;
  if (month < 1 || month > 12) return false;
  if (day < 1 || day > 31) return false;
  const d = new Date(year, month - 1, day);
  return (
    d.getFullYear() === year &&
    d.getMonth() === month - 1 &&
    d.getDate() === day
  );
}

function parseDisplayToIso(text) {
  const trimmed = String(text || '').trim();
  if (!trimmed) return { empty: true, iso: '' };

  // Accept MM/DD/YYYY or M/D/YYYY
  const match = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!match) {
    return { empty: false, error: 'Enter a valid date (MM/DD/YYYY).' };
  }

  const month = parseInt(match[1], 10);
  const day = parseInt(match[2], 10);
  const year = parseInt(match[3], 10);

  if (!isValidCalendarDate(year, month, day)) {
    return { empty: false, error: 'Enter a valid calendar date (MM/DD/YYYY).' };
  }

  return {
    empty: false,
    iso: `${year}-${pad2(month)}-${pad2(day)}`,
  };
}

function checkBounds(iso) {
  if (!iso) return '';
  const todayIso = getLocalTodayIso();
  if (props.disableFuture && iso > todayIso) {
    return 'Future dates are not allowed.';
  }
  if (props.calendarMinDate && iso < props.calendarMinDate) {
    return props.minErrorMessage || 'The selected date is outside the active school year.';
  }
  if (props.calendarMaxDate && iso > props.calendarMaxDate) {
    return props.maxErrorMessage || 'The selected date is outside the active school year.';
  }
  if (props.minDate && iso < props.minDate) {
    return props.minErrorMessage || `Date cannot be earlier than ${isoToDisplay(props.minDate)}.`;
  }
  if (props.maxDate && iso > props.maxDate) {
    return props.maxErrorMessage || `Date cannot be later than ${isoToDisplay(props.maxDate)}.`;
  }
  return '';
}

function setError(msg) {
  inputError.value = msg;
  emit('validation-error', msg);
}

// Sync external modelValue changes into displayText & calendar view
watch(
  () => props.modelValue,
  (val) => {
    if (val && /^\d{4}-\d{2}-\d{2}$/.test(val)) {
      displayText.value = isoToDisplay(val);
      const [y, m] = val.split('-').map((n) => parseInt(n, 10));
      viewYear.value = y;
      viewMonth.value = m - 1;
      const boundErr = checkBounds(val);
      setError(boundErr);
    } else if (!val) {
      if (!isFocused.value) {
        displayText.value = '';
        setError('');
      }
    }
  },
  { immediate: true }
);

// Re-check bounds if minDate / maxDate / school year bounds change while a date is set
watch(
  () => [props.minDate, props.maxDate, props.calendarMinDate, props.calendarMaxDate, props.disableFuture],
  () => {
    if (props.modelValue && /^\d{4}-\d{2}-\d{2}$/.test(props.modelValue)) {
      setError(checkBounds(props.modelValue));
    }
    clampViewMonthYear();
  }
);

const yearOptions = computed(() => {
  const minBound = navMinDate.value;
  const maxBound = navMaxDate.value;
  if (minBound && maxBound) {
    const minYr = parseInt(minBound.slice(0, 4), 10);
    const maxYr = parseInt(maxBound.slice(0, 4), 10);
    const list = [];
    for (let y = minYr; y <= maxYr; y++) list.push(y);
    return list;
  }
  const currentYr = new Date().getFullYear();
  const minYr = minBound ? parseInt(minBound.slice(0, 4), 10) : Math.min(1990, currentYr - 20, viewYear.value);
  const maxYr = maxBound ? parseInt(maxBound.slice(0, 4), 10) : Math.max(currentYr + 10, viewYear.value);
  const list = [];
  for (let y = minYr; y <= maxYr; y++) list.push(y);
  return list;
});

function isMonthDisabled(year, monthIndex) {
  const monthStartIso = `${year}-${pad2(monthIndex + 1)}-01`;
  const lastDay = new Date(year, monthIndex + 1, 0).getDate();
  const monthEndIso = `${year}-${pad2(monthIndex + 1)}-${pad2(lastDay)}`;
  if (navMinDate.value && monthEndIso < navMinDate.value) return true;
  if (navMaxDate.value && monthStartIso > navMaxDate.value) return true;
  return false;
}

const canGoPrevMonth = computed(() => {
  const d = new Date(viewYear.value, viewMonth.value - 1, 1);
  return !isMonthDisabled(d.getFullYear(), d.getMonth());
});

const canGoNextMonth = computed(() => {
  const d = new Date(viewYear.value, viewMonth.value + 1, 1);
  return !isMonthDisabled(d.getFullYear(), d.getMonth());
});

function clampViewMonthYear() {
  const minBound = navMinDate.value;
  const maxBound = navMaxDate.value;
  if (minBound) {
    const [minY, minM] = minBound.split('-').map(Number);
    if (viewYear.value < minY || (viewYear.value === minY && viewMonth.value < minM - 1)) {
      viewYear.value = minY;
      viewMonth.value = minM - 1;
    }
  }
  if (maxBound) {
    const [maxY, maxM] = maxBound.split('-').map(Number);
    if (viewYear.value > maxY || (viewYear.value === maxY && viewMonth.value > maxM - 1)) {
      viewYear.value = maxY;
      viewMonth.value = maxM - 1;
    }
  }
}

watch(viewYear, () => {
  clampViewMonthYear();
});

function isDateDisabled(iso) {
  if (effectiveMinDate.value && iso < effectiveMinDate.value) return true;
  if (effectiveMaxDate.value && iso > effectiveMaxDate.value) return true;
  return false;
}

const isTodayDisabled = computed(() => isDateDisabled(getLocalTodayIso()));

const calendarCells = computed(() => {
  const year = viewYear.value;
  const month = viewMonth.value;
  const firstDayOfWeek = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const daysInPrevMonth = new Date(year, month, 0).getDate();

  const todayIso = getLocalTodayIso();
  const selectedIso = props.modelValue;
  const cells = [];

  // Leading days from previous month
  for (let i = firstDayOfWeek - 1; i >= 0; i--) {
    const d = daysInPrevMonth - i;
    const prevDate = new Date(year, month - 1, d);
    const iso = `${prevDate.getFullYear()}-${pad2(prevDate.getMonth() + 1)}-${pad2(d)}`;
    cells.push({
      day: d,
      iso,
      inCurrentMonth: false,
      isToday: iso === todayIso,
      isSelected: iso === selectedIso,
      isDisabled: isDateDisabled(iso),
      ariaLabel: `${MONTHS[prevDate.getMonth()]} ${d}, ${prevDate.getFullYear()}`,
    });
  }

  // Current month days
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${year}-${pad2(month + 1)}-${pad2(d)}`;
    cells.push({
      day: d,
      iso,
      inCurrentMonth: true,
      isToday: iso === todayIso,
      isSelected: iso === selectedIso,
      isDisabled: isDateDisabled(iso),
      ariaLabel: `${MONTHS[month]} ${d}, ${year}`,
    });
  }

  // Trailing days from next month to fill 42 cells (6 rows)
  const remaining = 42 - cells.length;
  for (let d = 1; d <= remaining; d++) {
    const nextDate = new Date(year, month + 1, d);
    const iso = `${nextDate.getFullYear()}-${pad2(nextDate.getMonth() + 1)}-${pad2(d)}`;
    cells.push({
      day: d,
      iso,
      inCurrentMonth: false,
      isToday: iso === todayIso,
      isSelected: iso === selectedIso,
      isDisabled: isDateDisabled(iso),
      ariaLabel: `${MONTHS[nextDate.getMonth()]} ${d}, ${nextDate.getFullYear()}`,
    });
  }

  return cells;
});

function handleTextInput(e) {
  const raw = e.target.value;
  // Strip invalid characters (keep digits and slashes)
  const cleaned = raw.replace(/[^\d/]/g, '');
  displayText.value = cleaned;

  if (!cleaned.trim()) {
    setError('');
    emit('update:modelValue', '');
    emit('change', '');
    return;
  }

  // Live-parse when full MM/DD/YYYY is typed
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(cleaned)) {
    const parsed = parseDisplayToIso(cleaned);
    if (parsed.error) {
      setError(parsed.error);
      emit('update:modelValue', '');
      emit('change', '');
    } else {
      const boundErr = checkBounds(parsed.iso);
      setError(boundErr);
      if (boundErr) {
        // Prevent bypassing date restrictions via manual keyboard input
        emit('update:modelValue', '');
        emit('change', '');
      } else {
        emit('update:modelValue', parsed.iso);
        emit('change', parsed.iso);
      }
    }
  } else if (inputError.value) {
    // Clear previous error while user is actively editing
    setError('');
  }
}

function commitManualInput() {
  const trimmed = displayText.value.trim();
  if (!trimmed) {
    setError('');
    emit('update:modelValue', '');
    emit('change', '');
    return;
  }

  const parsed = parseDisplayToIso(trimmed);
  if (parsed.error) {
    setError(parsed.error);
    emit('update:modelValue', '');
    emit('change', '');
    return;
  }

  displayText.value = isoToDisplay(parsed.iso);
  const boundErr = checkBounds(parsed.iso);
  setError(boundErr);
  if (boundErr) {
    // Reject out-of-bounds manual keyboard input
    emit('update:modelValue', '');
    emit('change', '');
    return;
  }
  emit('update:modelValue', parsed.iso);
  emit('change', parsed.iso);
}

function handleBlur() {
  isFocused.value = false;
  commitManualInput();
}

function selectDate(iso) {
  if (isDateDisabled(iso)) return;
  displayText.value = isoToDisplay(iso);
  setError('');
  emit('update:modelValue', iso);
  emit('change', iso);
  closeCalendar();
}

function selectToday() {
  const todayIso = getLocalTodayIso();
  if (isDateDisabled(todayIso)) return;
  selectDate(todayIso);
}

function clearDate() {
  displayText.value = '';
  setError('');
  emit('update:modelValue', '');
  emit('change', '');
  closeCalendar();
}

function shiftMonth(delta) {
  if (delta < 0 && !canGoPrevMonth.value) return;
  if (delta > 0 && !canGoNextMonth.value) return;
  const d = new Date(viewYear.value, viewMonth.value + delta, 1);
  viewYear.value = d.getFullYear();
  viewMonth.value = d.getMonth();
  clampViewMonthYear();
}

async function updatePopoverPosition() {
  await nextTick();
  const rootEl = rootRef.value;
  const popEl = popoverRef.value;
  if (!rootEl || !popEl) return;

  const rect = rootEl.getBoundingClientRect();
  const popRect = popEl.getBoundingClientRect();
  const popWidth = popRect.width || 296;
  const popHeight = popRect.height || 340;

  const spaceBelow = window.innerHeight - rect.bottom;
  const spaceAbove = rect.top;

  let top = rect.bottom + 6;
  if (spaceBelow < popHeight + 12 && spaceAbove > popHeight + 12) {
    top = rect.top - popHeight - 6;
  } else if (top + popHeight > window.innerHeight - 8) {
    top = Math.max(8, window.innerHeight - popHeight - 8);
  }

  let left = rect.left;
  if (left + popWidth > window.innerWidth - 8) {
    left = window.innerWidth - popWidth - 8;
  }
  if (left < 8) left = 8;

  popoverStyle.value = {
    top: `${Math.round(top)}px`,
    left: `${Math.round(left)}px`,
  };
}

function openCalendar() {
  if (props.disabled) return;
  if (props.modelValue && /^\d{4}-\d{2}-\d{2}$/.test(props.modelValue)) {
    const [y, m] = props.modelValue.split('-').map((n) => parseInt(n, 10));
    viewYear.value = y;
    viewMonth.value = m - 1;
  } else {
    const todayIso = getLocalTodayIso();
    const [ty, tm] = todayIso.split('-').map(Number);
    viewYear.value = ty;
    viewMonth.value = tm - 1;
  }
  clampViewMonthYear();
  isOpen.value = true;
  updatePopoverPosition();
}

function closeCalendar() {
  isOpen.value = false;
}

function toggleCalendar() {
  if (isOpen.value) {
    closeCalendar();
  } else {
    openCalendar();
  }
}

function handleDocumentMouseDown(e) {
  if (!isOpen.value) return;
  const rootEl = rootRef.value;
  const popEl = popoverRef.value;
  if (rootEl && rootEl.contains(e.target)) return;
  if (popEl && popEl.contains(e.target)) return;
  closeCalendar();
}

function handleWindowResizeOrScroll() {
  if (isOpen.value) {
    updatePopoverPosition();
  }
}

onMounted(() => {
  document.addEventListener('mousedown', handleDocumentMouseDown);
  window.addEventListener('resize', handleWindowResizeOrScroll);
  window.addEventListener('scroll', handleWindowResizeOrScroll, true);
});

onBeforeUnmount(() => {
  document.removeEventListener('mousedown', handleDocumentMouseDown);
  window.removeEventListener('resize', handleWindowResizeOrScroll);
  window.removeEventListener('scroll', handleWindowResizeOrScroll, true);
});
</script>

<style scoped>
.cdp-root {
  position: relative;
  width: 100%;
}

.cdp-input-wrap {
  display: flex;
  align-items: center;
  height: 42px;
  min-height: 42px;
  width: 100%;
  box-sizing: border-box;
  background-color: #ffffff;
  border: 1px solid #cbd5e1;
  border-radius: var(--radius-md, 8px);
  overflow: hidden;
}

.cdp-input-wrap:hover:not(.cdp-disabled) {
  border-color: #94a3b8;
}

.cdp-input-wrap.cdp-focused:not(.cdp-disabled) {
  border-color: #103C78;
}

.cdp-input-wrap.cdp-invalid {
  border-color: #dc2626;
}

.cdp-input-wrap.cdp-disabled {
  background-color: #f8fafc;
  opacity: 0.75;
  cursor: not-allowed;
}

.cdp-input {
  flex: 1;
  min-width: 0;
  height: 100%;
  border: none;
  outline: none;
  background: transparent;
  padding: 0 0.5rem 0 0.85rem;
  font-size: 0.875rem;
  color: #092440;
  font-family: inherit;
}

.cdp-input::placeholder {
  color: #94a3b8;
}

.cdp-input:disabled {
  cursor: not-allowed;
}

.cdp-icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 100%;
  border: none;
  background: transparent;
  color: #475569;
  cursor: pointer;
  flex-shrink: 0;
  padding: 0;
}

.cdp-icon-btn:hover:not(:disabled) {
  color: #103C78;
  background-color: #f1f5f9;
}

.cdp-icon-btn:disabled {
  cursor: not-allowed;
  opacity: 0.6;
}

.cdp-error-msg {
  margin: 0.3rem 0 0;
  font-size: 0.75rem;
  color: #dc2626;
  line-height: 1.3;
}
</style>

<style>
.cdp-popover {
  position: fixed;
  z-index: 9999;
  width: 296px;
  max-width: calc(100vw - 16px);
  background: #ffffff;
  border: 1px solid #cbd5e1;
  border-radius: 10px;
  box-shadow: 0 10px 25px rgba(15, 36, 71, 0.14);
  padding: 0.75rem;
  box-sizing: border-box;
  font-family: inherit;
  color: #092440;
}

.cdp-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.35rem;
  margin-bottom: 0.65rem;
}

.cdp-nav-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: 1px solid #e2e8f0;
  border-radius: 6px;
  background: #ffffff;
  color: #0f2447;
  cursor: pointer;
  flex-shrink: 0;
}

.cdp-nav-btn:hover:not(:disabled) {
  background: #eef3fa;
  border-color: #93c5fd;
  color: #103C78;
}

.cdp-nav-btn:disabled {
  color: #cbd5e1;
  background: #f8fafc;
  border-color: #f1f5f9;
  cursor: not-allowed;
}

.cdp-selects {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  flex: 1;
  min-width: 0;
}

.cdp-select {
  height: 32px;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  background: #ffffff;
  color: #0f2447;
  font-size: 0.8125rem;
  font-weight: 600;
  padding: 0 0.4rem;
  cursor: pointer;
  outline: none;
  font-family: inherit;
}

.cdp-select:focus {
  border-color: #103C78;
}

.cdp-select-month {
  flex: 1;
  min-width: 0;
}

.cdp-select-year {
  width: 72px;
  flex-shrink: 0;
}

.cdp-weekdays {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  margin-bottom: 0.35rem;
}

.cdp-weekday {
  text-align: center;
  font-size: 0.75rem;
  font-weight: 600;
  color: #64748b;
  padding: 0.25rem 0;
}

.cdp-grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 2px;
}

.cdp-day {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 34px;
  width: 100%;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: #092440;
  font-size: 0.8125rem;
  font-weight: 500;
  cursor: pointer;
  font-family: inherit;
}

.cdp-day:hover:not(:disabled):not(.cdp-day-selected) {
  background: #eef3fa;
  color: #103C78;
}

.cdp-day-outside {
  color: #94a3b8;
}

.cdp-day-today:not(.cdp-day-selected) {
  background: #eef3fa;
  color: #103C78;
  font-weight: 700;
  border-color: #93c5fd;
}

.cdp-day-selected {
  background: #103C78;
  color: #ffffff;
  font-weight: 600;
}

.cdp-day-disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

.cdp-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  margin-top: 0.65rem;
  padding-top: 0.6rem;
  border-top: 1px solid #e2e8f0;
}

.cdp-footer-btn {
  flex: 1;
  height: 32px;
  border-radius: 6px;
  font-size: 0.8125rem;
  font-weight: 600;
  cursor: pointer;
  font-family: inherit;
}

.cdp-btn-today {
  background: #eef3fa;
  color: #103C78;
  border: 1px solid #bfd2ec;
}

.cdp-btn-today:hover:not(:disabled) {
  background: #dce6f5;
  border-color: #93c5fd;
}

.cdp-btn-today:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.cdp-btn-clear {
  background: #ffffff;
  color: #475569;
  border: 1px solid #cbd5e1;
}

.cdp-btn-clear:hover {
  background: #f8fafc;
  color: #0f2447;
  border-color: #94a3b8;
}
</style>
