<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="als-confirm-modal-overlay"
      @click.self="!loading && closeOnBackdrop && $emit('cancel')"
    >
      <div
        class="als-confirm-modal-card"
        :role="role"
        aria-modal="true"
        :aria-labelledby="resolvedTitleId"
      >
        <div v-if="$slots.icon" class="als-confirm-modal-icon">
          <slot name="icon" />
        </div>

        <h3 :id="resolvedTitleId" class="als-confirm-modal-title">
          {{ title }}
        </h3>

        <p v-if="message" class="als-confirm-modal-text">
          {{ message }}
        </p>

        <slot />

        <div
          class="als-confirm-modal-actions"
          :class="{ 'als-confirm-modal-actions--single': singleAction }"
        >
          <button
            v-if="!singleAction"
            type="button"
            class="als-confirm-modal-btn als-confirm-modal-btn--cancel"
            :disabled="loading"
            @click="$emit('cancel')"
          >
            {{ cancelText }}
          </button>

          <button
            type="button"
            class="als-confirm-modal-btn"
            :class="variant === 'danger' ? 'als-confirm-modal-btn--danger' : 'als-confirm-modal-btn--primary'"
            :disabled="loading"
            @click="$emit('confirm')"
          >
            <span>{{ confirmText }}</span>
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { computed, useId } from 'vue';

const props = defineProps({
  open: {
    type: Boolean,
    required: true,
  },
  title: {
    type: String,
    required: true,
  },
  message: {
    type: String,
    default: '',
  },
  confirmText: {
    type: String,
    default: 'Confirm',
  },
  cancelText: {
    type: String,
    default: 'Cancel',
  },
  variant: {
    type: String,
    default: 'primary',
    validator: (v) => ['primary', 'danger'].includes(v),
  },
  role: {
    type: String,
    default: 'dialog',
    validator: (v) => ['dialog', 'alertdialog'].includes(v),
  },
  singleAction: {
    type: Boolean,
    default: false,
  },
  loading: {
    type: Boolean,
    default: false,
  },
  closeOnBackdrop: {
    type: Boolean,
    default: true,
  },
  titleId: {
    type: String,
    default: '',
  },
});

defineEmits(['confirm', 'cancel']);

const autoId = useId();
const resolvedTitleId = computed(() => props.titleId || `confirm-modal-title-${autoId}`);
</script>

<style scoped>
.als-confirm-modal-overlay {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100vh;
  height: 100dvh;
  background: rgba(15, 23, 42, 0.6);
  backdrop-filter: blur(3px);
  -webkit-backdrop-filter: blur(3px);
  z-index: 10000;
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
  box-sizing: border-box;
}

.als-confirm-modal-card {
  width: 100%;
  max-width: 360px;
  margin: auto;
  background: #ffffff;
  border-radius: 16px;
  padding: 1.5rem 1.25rem 1.25rem;
  box-shadow: 0 20px 25px -5px rgba(15, 23, 42, 0.18), 0 8px 10px -6px rgba(15, 23, 42, 0.1);
  text-align: center;
  box-sizing: border-box;
  font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  animation: alsModalPop 0.18s cubic-bezier(0.16, 1, 0.3, 1);
}

@media (min-width: 360px) {
  .als-confirm-modal-card {
    padding: 1.5rem;
  }
}

@keyframes alsModalPop {
  from {
    opacity: 0;
    transform: scale(0.95);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}

.als-confirm-modal-icon {
  display: flex;
  justify-content: center;
}

.als-confirm-modal-title {
  font-size: 1.125rem;
  font-weight: 700;
  color: #0f172a;
  line-height: 1.35;
  text-align: center;
  margin: 0 0 0.5rem 0;
  overflow-wrap: break-word;
  word-break: break-word;
}

.als-confirm-modal-text {
  font-size: 0.9rem;
  color: #475569;
  line-height: 1.5;
  text-align: center;
  margin: 0 0 1.35rem 0;
  overflow-wrap: break-word;
  word-break: break-word;
}

.als-confirm-modal-actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.75rem;
  width: 100%;
  align-items: stretch;
}

.als-confirm-modal-actions--single {
  display: flex;
  justify-content: center;
}

.als-confirm-modal-actions--single .als-confirm-modal-btn {
  width: 100%;
  max-width: 200px;
}

.als-confirm-modal-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  min-height: 44px;
  padding: 0.625rem 0.75rem;
  font-size: 0.875rem;
  font-weight: 600;
  line-height: 1.25;
  text-align: center;
  border-radius: 10px;
  border: none;
  cursor: pointer;
  font-family: inherit;
  white-space: normal;
  overflow-wrap: break-word;
  transition: background-color 0.15s ease, opacity 0.15s ease;
  -webkit-tap-highlight-color: transparent;
  box-sizing: border-box;
}

.als-confirm-modal-btn:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}

.als-confirm-modal-btn--cancel {
  background: #f1f5f9;
  color: #475569;
}

.als-confirm-modal-btn--cancel:hover:not(:disabled) {
  background: #e2e8f0;
  color: #1e293b;
}

.als-confirm-modal-btn--primary {
  background: var(--btn-primary-bg, #165dfc);
  color: #ffffff;
}

.als-confirm-modal-btn--primary:hover:not(:disabled) {
  background: var(--btn-primary-hover, #1e40af);
}

.als-confirm-modal-btn--danger {
  background: #ef4444;
  color: #ffffff;
}

.als-confirm-modal-btn--danger:hover:not(:disabled) {
  background: #b91c1c;
}
</style>
