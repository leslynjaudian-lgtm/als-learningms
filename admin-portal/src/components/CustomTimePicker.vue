<template>
  <div class="ctp-root" ref="rootRef">
    <button
      :id="id"
      ref="triggerRef"
      type="button"
      class="ctp-trigger"
      :class="{
        'ctp-open': isOpen,
        'ctp-disabled': disabled,
        'ctp-placeholder': !displayText,
      }"
      :disabled="disabled"
      :aria-label="ariaLabel || placeholder"
      :aria-expanded="isOpen"
      aria-haspopup="dialog"
      @click="togglePicker"
      @keydown.down.prevent="openPicker"
      @keydown.enter.prevent="openPicker"
      @keydown.space.prevent="openPicker"
    >
      <span class="ctp-value-text">{{ displayText || placeholder }}</span>
      <span class="ctp-icon-wrap" aria-hidden="true">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="10" />
          <polyline points="12 6 12 12 16 14" />
        </svg>
      </span>
    </button>

    <Teleport to="body">
      <div
        v-if="isOpen"
        ref="popoverRef"
        class="ctp-popover"
        :style="popoverStyle"
        role="dialog"
        aria-modal="false"
        :aria-label="`${ariaLabel || 'Time'} picker`"
        @mousedown.stop
        @keydown.escape.stop.prevent="closePicker(true)"
      >
        <div class="ctp-header">
          <span class="ctp-header-label">{{ displayText || 'Select Time' }}</span>
        </div>

        <div class="ctp-columns">
          <!-- Hour Column (01 - 12) -->
          <div class="ctp-col-group">
            <div class="ctp-col-title">Hour</div>
            <div
              ref="hourListRef"
              class="ctp-col-scroll"
              role="listbox"
              aria-label="Hour"
              tabindex="-1"
              @wheel.stop
              @touchmove.stop
            >
              <button
                v-for="h in HOURS"
                :key="h"
                :ref="(el) => setHourRef(h, el)"
                type="button"
                role="option"
                class="ctp-option"
                :class="{ 'is-selected': selectedHour === h }"
                :aria-selected="selectedHour === h"
                @click="selectHour(h)"
                @keydown.up.prevent="stepHour(-1)"
                @keydown.down.prevent="stepHour(1)"
                @keydown.right.prevent="focusMinuteList"
                @keydown.enter.prevent="closePicker(true)"
              >
                {{ pad2(h) }}
              </button>
            </div>
          </div>

          <!-- Minute Column (00 - 59) -->
          <div class="ctp-col-group">
            <div class="ctp-col-title">Min</div>
            <div
              ref="minuteListRef"
              class="ctp-col-scroll"
              role="listbox"
              aria-label="Minute"
              tabindex="-1"
              @wheel.stop
              @touchmove.stop
            >
              <button
                v-for="m in MINUTES"
                :key="m"
                :ref="(el) => setMinuteRef(m, el)"
                type="button"
                role="option"
                class="ctp-option"
                :class="{ 'is-selected': selectedMinute === m }"
                :aria-selected="selectedMinute === m"
                @click="selectMinute(m)"
                @keydown.up.prevent="stepMinute(-1)"
                @keydown.down.prevent="stepMinute(1)"
                @keydown.left.prevent="focusHourList"
                @keydown.right.prevent="focusPeriodList"
                @keydown.enter.prevent="closePicker(true)"
              >
                {{ pad2(m) }}
              </button>
            </div>
          </div>

          <!-- AM / PM Column -->
          <div class="ctp-col-group ctp-col-period">
            <div class="ctp-col-title">AM/PM</div>
            <div
              ref="periodListRef"
              class="ctp-period-list"
              role="listbox"
              aria-label="AM or PM"
            >
              <button
                v-for="p in PERIODS"
                :key="p"
                :ref="(el) => setPeriodRef(p, el)"
                type="button"
                role="option"
                class="ctp-option ctp-period-option"
                :class="{ 'is-selected': selectedPeriod === p }"
                :aria-selected="selectedPeriod === p"
                @click="selectPeriod(p)"
                @keydown.up.prevent="togglePeriod"
                @keydown.down.prevent="togglePeriod"
                @keydown.left.prevent="focusMinuteList"
                @keydown.enter.prevent="closePicker(true)"
              >
                {{ p }}
              </button>
            </div>
          </div>
        </div>

        <div class="ctp-footer">
          <button type="button" class="ctp-done-btn" @click="closePicker(true)">
            Done
          </button>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
import { ref, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue';

const props = defineProps({
  modelValue: {
    type: String,
    default: '',
  },
  id: {
    type: String,
    default: undefined,
  },
  ariaLabel: {
    type: String,
    default: '',
  },
  placeholder: {
    type: String,
    default: 'Select time',
  },
  disabled: {
    type: Boolean,
    default: false,
  },
});

const emit = defineEmits(['update:modelValue', 'change']);

const HOURS = Array.from({ length: 12 }, (_, i) => i + 1); // 1..12
const MINUTES = Array.from({ length: 60 }, (_, i) => i); // 0..59
const PERIODS = ['AM', 'PM'];

const pad2 = (n) => String(n).padStart(2, '0');

const rootRef = ref(null);
const triggerRef = ref(null);
const popoverRef = ref(null);
const hourListRef = ref(null);
const minuteListRef = ref(null);
const periodListRef = ref(null);

const hourItemRefs = new Map();
const minuteItemRefs = new Map();
const periodItemRefs = new Map();

function setHourRef(h, el) {
  if (el) hourItemRefs.set(h, el);
  else hourItemRefs.delete(h);
}
function setMinuteRef(m, el) {
  if (el) minuteItemRefs.set(m, el);
  else minuteItemRefs.delete(m);
}
function setPeriodRef(p, el) {
  if (el) periodItemRefs.set(p, el);
  else periodItemRefs.delete(p);
}

const isOpen = ref(false);
const popoverStyle = ref({});

function parseModelValue(val) {
  if (!val) return { hour: 9, minute: 0, period: 'AM', hasValue: false };
  const match = String(val).trim().match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*([AaPp][Mm])?$/);
  if (!match) return { hour: 9, minute: 0, period: 'AM', hasValue: false };
  let h = parseInt(match[1], 10);
  const m = Math.min(59, Math.max(0, parseInt(match[2], 10)));
  const meridiem = match[3]?.toUpperCase();
  let period = 'AM';
  if (meridiem) {
    period = meridiem;
    if (h < 1 || h > 12) h = 12;
  } else {
    period = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
  }
  return { hour: h, minute: m, period, hasValue: true };
}

const parsedInitial = parseModelValue(props.modelValue);
const selectedHour = ref(parsedInitial.hour);
const selectedMinute = ref(parsedInitial.minute);
const selectedPeriod = ref(parsedInitial.period);

watch(
  () => props.modelValue,
  (newVal) => {
    const p = parseModelValue(newVal);
    selectedHour.value = p.hour;
    selectedMinute.value = p.minute;
    selectedPeriod.value = p.period;
  }
);

const displayText = computed(() => {
  if (!props.modelValue) return '';
  const p = parseModelValue(props.modelValue);
  if (!p.hasValue) return '';
  return `${pad2(p.hour)}:${pad2(p.minute)} ${p.period}`;
});

function to24HourString(hour12, minute, period) {
  let h24 = hour12 % 12;
  if (period === 'PM') h24 += 12;
  return `${pad2(h24)}:${pad2(minute)}`;
}

function emitSelection() {
  const val24 = to24HourString(selectedHour.value, selectedMinute.value, selectedPeriod.value);
  emit('update:modelValue', val24);
  emit('change', val24);
}

function scrollSelectedIntoView(smooth = false) {
  const scrollContainerToItem = (container, itemEl) => {
    if (!container || !itemEl) return;
    const targetTop = itemEl.offsetTop - container.clientHeight / 2 + itemEl.offsetHeight / 2;
    container.scrollTo({
      top: Math.max(0, targetTop),
      behavior: smooth ? 'smooth' : 'auto',
    });
  };
  scrollContainerToItem(hourListRef.value, hourItemRefs.get(selectedHour.value));
  scrollContainerToItem(minuteListRef.value, minuteItemRefs.get(selectedMinute.value));
}

function updatePopoverPosition() {
  if (!rootRef.value) return;
  const rect = rootRef.value.getBoundingClientRect();
  const popWidth = Math.min(268, window.innerWidth - 16);
  const popHeight = 295;

  const spaceBelow = window.innerHeight - rect.bottom;
  const openAbove = spaceBelow < popHeight + 12 && rect.top > spaceBelow;

  const top = openAbove
    ? Math.max(8, rect.top - popHeight - 6)
    : Math.min(window.innerHeight - popHeight - 8, rect.bottom + 6);

  const left = Math.max(8, Math.min(rect.left, window.innerWidth - popWidth - 8));

  popoverStyle.value = {
    position: 'fixed',
    top: `${top}px`,
    left: `${left}px`,
    width: `${popWidth}px`,
    zIndex: 9999,
  };
}

async function openPicker() {
  if (props.disabled) return;
  if (!props.modelValue) {
    emitSelection();
  }
  isOpen.value = true;
  await nextTick();
  updatePopoverPosition();
  scrollSelectedIntoView(false);
  hourItemRefs.get(selectedHour.value)?.focus({ preventScroll: true });
}

function closePicker(returnFocus = false) {
  if (!isOpen.value) return;
  isOpen.value = false;
  if (returnFocus) {
    nextTick(() => {
      triggerRef.value?.focus();
    });
  }
}

function togglePicker() {
  if (isOpen.value) {
    closePicker(false);
  } else {
    openPicker();
  }
}

function selectHour(h) {
  selectedHour.value = h;
  emitSelection();
}

function selectMinute(m) {
  selectedMinute.value = m;
  emitSelection();
}

function selectPeriod(p) {
  selectedPeriod.value = p;
  emitSelection();
}

function stepHour(delta) {
  const idx = HOURS.indexOf(selectedHour.value);
  const nextIdx = (idx + delta + HOURS.length) % HOURS.length;
  const nextH = HOURS[nextIdx];
  selectHour(nextH);
  nextTick(() => {
    const el = hourItemRefs.get(nextH);
    el?.focus({ preventScroll: true });
    scrollSelectedIntoView(true);
  });
}

function stepMinute(delta) {
  const idx = MINUTES.indexOf(selectedMinute.value);
  const nextIdx = (idx + delta + MINUTES.length) % MINUTES.length;
  const nextM = MINUTES[nextIdx];
  selectMinute(nextM);
  nextTick(() => {
    const el = minuteItemRefs.get(nextM);
    el?.focus({ preventScroll: true });
    scrollSelectedIntoView(true);
  });
}

function togglePeriod() {
  const nextP = selectedPeriod.value === 'AM' ? 'PM' : 'AM';
  selectPeriod(nextP);
  nextTick(() => {
    periodItemRefs.get(nextP)?.focus({ preventScroll: true });
  });
}

function focusHourList() {
  hourItemRefs.get(selectedHour.value)?.focus({ preventScroll: true });
}
function focusMinuteList() {
  minuteItemRefs.get(selectedMinute.value)?.focus({ preventScroll: true });
}
function focusPeriodList() {
  periodItemRefs.get(selectedPeriod.value)?.focus({ preventScroll: true });
}

function handleDocumentMouseDown(e) {
  if (!isOpen.value) return;
  if (
    rootRef.value?.contains(e.target) ||
    popoverRef.value?.contains(e.target)
  ) {
    return;
  }
  closePicker(false);
}

function handleWindowScroll(e) {
  if (!isOpen.value) return;
  if (popoverRef.value && e?.target instanceof Node && popoverRef.value.contains(e.target)) {
    return;
  }
  updatePopoverPosition();
}

onMounted(() => {
  document.addEventListener('mousedown', handleDocumentMouseDown);
  window.addEventListener('resize', updatePopoverPosition);
  window.addEventListener('scroll', handleWindowScroll, true);
});

onBeforeUnmount(() => {
  document.removeEventListener('mousedown', handleDocumentMouseDown);
  window.removeEventListener('resize', updatePopoverPosition);
  window.removeEventListener('scroll', handleWindowScroll, true);
});
</script>

<style scoped>
.ctp-root {
  position: relative;
  width: 100%;
}

.ctp-trigger {
  width: 100%;
  height: 40px;
  padding: 0 0.75rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  background: #ffffff;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  font-size: 0.875rem;
  font-weight: 500;
  color: #092440;
  cursor: pointer;
  text-align: left;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
  box-sizing: border-box;
}

.ctp-trigger:hover:not(:disabled) {
  border-color: #94a3b8;
}

.ctp-trigger:focus,
.ctp-trigger.ctp-open {
  outline: none;
  border-color: #165dfc;
  box-shadow: 0 0 0 3px rgba(22, 93, 252, 0.14);
}

.ctp-trigger.ctp-placeholder .ctp-value-text {
  color: #94a3b8;
}

.ctp-trigger.ctp-disabled {
  background: #f8fafc;
  color: #94a3b8;
  cursor: not-allowed;
}

.ctp-icon-wrap {
  display: inline-flex;
  align-items: center;
  color: #64748b;
  flex-shrink: 0;
}

.ctp-popover {
  background: #ffffff;
  border: 1px solid #cbd5e1;
  border-radius: 12px;
  box-shadow: 0 14px 36px rgba(15, 23, 42, 0.18), 0 4px 12px rgba(15, 23, 42, 0.08);
  padding: 0.65rem;
  box-sizing: border-box;
  user-select: none;
}

.ctp-header {
  display: flex;
  align-items: center;
  justify-content: center;
  padding-bottom: 0.5rem;
  margin-bottom: 0.5rem;
  border-bottom: 1px solid #f1f5f9;
}

.ctp-header-label {
  font-size: 0.875rem;
  font-weight: 700;
  color: #092440;
  letter-spacing: 0.01em;
}

.ctp-columns {
  display: grid;
  grid-template-columns: 1fr 1fr 0.9fr;
  gap: 0.45rem;
}

.ctp-col-group {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.ctp-col-title {
  font-size: 0.7rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: #64748b;
  text-align: center;
  margin-bottom: 0.35rem;
}

.ctp-col-scroll {
  height: 184px;
  overflow-y: scroll;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 2px 4px 2px 2px;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  background: #f8fafc;
  scrollbar-width: thin;
  scrollbar-color: #94a3b8 #e2e8f0;
}

.ctp-col-scroll::-webkit-scrollbar {
  width: 8px;
}

.ctp-col-scroll::-webkit-scrollbar-track {
  background: #e2e8f0;
  border-radius: 9999px;
}

.ctp-col-scroll::-webkit-scrollbar-thumb {
  background: #94a3b8;
  border-radius: 9999px;
  border: 1px solid #e2e8f0;
}

.ctp-col-scroll::-webkit-scrollbar-thumb:hover {
  background: #64748b;
}

.ctp-period-list {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  padding: 2px;
}

.ctp-option {
  width: 100%;
  min-height: 32px;
  padding: 0.32rem 0.25rem;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: #1e293b;
  font-size: 0.85rem;
  font-weight: 600;
  text-align: center;
  cursor: pointer;
  flex-shrink: 0;
  transition: background-color 0.12s ease, color 0.12s ease;
}

.ctp-option:hover {
  background: #e2e8f0;
}

.ctp-option:focus-visible {
  outline: 2px solid #165dfc;
  outline-offset: -2px;
}

.ctp-option.is-selected {
  background: #165dfc;
  color: #ffffff;
}

.ctp-period-option {
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  min-height: 38px;
}

.ctp-period-option.is-selected {
  border-color: #165dfc;
  background: #165dfc;
  color: #ffffff;
}

.ctp-footer {
  display: flex;
  justify-content: flex-end;
  padding-top: 0.55rem;
  margin-top: 0.55rem;
  border-top: 1px solid #f1f5f9;
}

.ctp-done-btn {
  padding: 0.38rem 0.9rem;
  border-radius: 7px;
  border: none;
  background: #165dfc;
  color: #ffffff;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.ctp-done-btn:hover {
  background: #1d4ed8;
}
</style>
