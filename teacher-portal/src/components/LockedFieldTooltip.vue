<template>
  <div
    ref="wrapperRef"
    class="locked-field-wrapper has-lock-icon"
    :class="{ 'is-custom-tooltip': customTooltip }"
    :title="customTooltip ? undefined : (message || 'This field cannot be edited.')"
    @mouseenter="handleShow"
    @mouseleave="handleHide"
    @focusin="handleShow"
    @focusout="handleHide"
    @keydown="handleKeydown"
    @paste.prevent
    @cut.prevent
    @drop.prevent
    @beforeinput.prevent
  >
    <slot />
    <span
      v-if="showIcon"
      class="locked-field-icon"
      aria-hidden="true"
      :title="customTooltip ? undefined : (message || 'This field cannot be edited.')"
      @click.stop
    >
      <svg
        width="15"
        height="15"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
      </svg>
    </span>

    <Teleport to="body">
      <div
        v-if="customTooltip && isTooltipVisible"
        :id="tooltipId"
        role="tooltip"
        class="locked-field-popover-tooltip"
        :class="placement === 'bottom' ? 'is-bottom' : 'is-top'"
        :style="tooltipStyle"
      >
        <span>{{ message || 'This field cannot be edited.' }}</span>
        <span class="locked-field-popover-arrow" aria-hidden="true"></span>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount, watch } from 'vue';

let tooltipCounter = 0;

const props = defineProps({
  message: {
    type: String,
    default: 'This field cannot be edited.',
  },
  showIcon: {
    type: Boolean,
    default: true,
  },
  customTooltip: {
    type: Boolean,
    default: false,
  },
});

const wrapperRef = ref(null);
const isTooltipVisible = ref(false);
const placement = ref('top');
const tooltipStyle = ref({});
const tooltipId = `locked-field-tip-${++tooltipCounter}`;

function syncChildTitleAndState() {
  if (!wrapperRef.value) return;
  const childInputs = wrapperRef.value.querySelectorAll('input, select, textarea');
  childInputs.forEach((el) => {
    if (props.customTooltip) {
      el.removeAttribute('title');
      el.setAttribute('aria-describedby', tooltipId);
    } else {
      el.setAttribute('title', props.message || 'This field cannot be edited.');
      el.removeAttribute('aria-describedby');
    }
    el.setAttribute('readonly', 'readonly');
  });
}

function updateTooltipPosition() {
  if (!wrapperRef.value) return;
  const rect = wrapperRef.value.getBoundingClientRect();
  const centerX = rect.left + rect.width / 2;
  const margin = 12;
  const halfMax = 135;
  const clampedX = Math.max(margin + halfMax, Math.min(window.innerWidth - margin - halfMax, centerX));

  if (rect.top < 64) {
    placement.value = 'bottom';
    tooltipStyle.value = {
      top: `${rect.bottom + 8}px`,
      left: `${clampedX}px`,
    };
  } else {
    placement.value = 'top';
    tooltipStyle.value = {
      top: `${rect.top - 8}px`,
      left: `${clampedX}px`,
    };
  }
}

function handleShow() {
  if (!props.customTooltip) return;
  updateTooltipPosition();
  isTooltipVisible.value = true;
}

function handleHide(e) {
  if (!props.customTooltip) return;
  // Keep tooltip visible if focus is still inside the wrapper and mouse left, or vice versa
  if (e?.type === 'mouseleave' && wrapperRef.value?.contains(document.activeElement)) {
    return;
  }
  if (e?.type === 'focusout' && wrapperRef.value?.matches(':hover')) {
    return;
  }
  isTooltipVisible.value = false;
}

function handleScrollOrResize() {
  if (isTooltipVisible.value) {
    updateTooltipPosition();
  }
}

onMounted(() => {
  syncChildTitleAndState();
  window.addEventListener('scroll', handleScrollOrResize, true);
  window.addEventListener('resize', handleScrollOrResize);
});

onBeforeUnmount(() => {
  window.removeEventListener('scroll', handleScrollOrResize, true);
  window.removeEventListener('resize', handleScrollOrResize);
});

watch(
  () => [props.message, props.customTooltip],
  () => {
    syncChildTitleAndState();
  }
);

function handleKeydown(e) {
  if (e.key === 'Escape' && isTooltipVisible.value) {
    isTooltipVisible.value = false;
    return;
  }
  // Allow navigation keys: Tab, Escape, arrow keys, Home, End
  if (['Tab', 'Escape', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) {
    return;
  }
  // Allow copy shortcut (Ctrl+C / Cmd+C) and select-all (Ctrl+A / Cmd+A)
  if ((e.ctrlKey || e.metaKey) && ['c', 'C', 'a', 'A'].includes(e.key)) {
    return;
  }
  // Prevent any typing, modifying, backspace, delete, etc.
  e.preventDefault();
}
</script>

<style scoped>
.locked-field-wrapper {
  position: relative;
  display: flex;
  align-items: center;
  width: 100%;
}

.locked-field-wrapper :deep(input),
.locked-field-wrapper :deep(select),
.locked-field-wrapper :deep(textarea) {
  cursor: default;
}

.locked-field-wrapper.is-custom-tooltip,
.locked-field-wrapper.is-custom-tooltip :deep(input),
.locked-field-wrapper.is-custom-tooltip :deep(select),
.locked-field-wrapper.is-custom-tooltip :deep(textarea),
.locked-field-wrapper.is-custom-tooltip .locked-field-icon {
  cursor: not-allowed;
}

.locked-field-wrapper.has-lock-icon :deep(input),
.locked-field-wrapper.has-lock-icon :deep(select),
.locked-field-wrapper.has-lock-icon :deep(textarea) {
  padding-right: 2.25rem !important;
}

.locked-field-icon {
  position: absolute;
  right: 0.75rem;
  top: 50%;
  transform: translateY(-50%);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: #94a3b8;
  cursor: default;
  z-index: 2;
  user-select: none;
}
</style>

<style>
.locked-field-popover-tooltip {
  position: fixed;
  z-index: 9999;
  max-width: 260px;
  padding: 0.45rem 0.7rem;
  background-color: #092440;
  color: #ffffff;
  font-size: 0.75rem;
  font-weight: 500;
  line-height: 1.4;
  text-align: center;
  border-radius: 6px;
  box-shadow: 0 4px 12px rgba(9, 36, 64, 0.22);
  pointer-events: none;
  white-space: normal;
}

.locked-field-popover-tooltip.is-top {
  transform: translate(-50%, -100%);
}

.locked-field-popover-tooltip.is-bottom {
  transform: translate(-50%, 0);
}

.locked-field-popover-arrow {
  position: absolute;
  left: 50%;
  width: 0;
  height: 0;
  transform: translateX(-50%);
}

.locked-field-popover-tooltip.is-top .locked-field-popover-arrow {
  top: 100%;
  border-left: 5px solid transparent;
  border-right: 5px solid transparent;
  border-top: 5px solid #092440;
}

.locked-field-popover-tooltip.is-bottom .locked-field-popover-arrow {
  bottom: 100%;
  border-left: 5px solid transparent;
  border-right: 5px solid transparent;
  border-bottom: 5px solid #092440;
}
</style>
