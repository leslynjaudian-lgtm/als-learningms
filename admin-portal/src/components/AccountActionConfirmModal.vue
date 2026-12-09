<template>
  <Teleport to="body">
    <div
      v-if="show"
      class="aac-modal-overlay"
      @click.self="onCancel"
      @keydown.esc="onCancel"
      tabindex="-1"
    >
      <div class="aac-modal-card" role="dialog" aria-modal="true">
        <!-- Icon Badge -->
        <div
          class="aac-icon-badge"
          :class="{
            'is-restore': variant === 'restore',
            'is-delete': variant === 'delete',
            'is-archive': variant !== 'restore' && variant !== 'delete',
          }"
        >
          <!-- Trash Icon (Soft Delete) -->
          <svg
            v-if="variant === 'delete'"
            width="26"
            height="26"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.1"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <polyline points="3 6 5 6 21 6" />
            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
            <line x1="10" y1="11" x2="10" y2="17" />
            <line x1="14" y1="11" x2="14" y2="17" />
          </svg>

          <!-- Archive Box Icon -->
          <svg
            v-else-if="variant === 'archive'"
            width="26"
            height="26"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.1"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <polyline points="21 8 21 21 3 21 3 8" />
            <rect x="1" y="3" width="22" height="5" rx="1" />
            <line x1="10" y1="12" x2="14" y2="12" />
          </svg>

          <!-- Restore / RotateCcw Icon -->
          <svg
            v-else
            width="26"
            height="26"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.1"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
            <path d="M3 3v5h5" />
          </svg>
        </div>

        <!-- Title -->
        <h2 class="aac-modal-title">{{ title }}</h2>

        <!-- Message -->
        <p class="aac-modal-message">{{ message }}</p>

        <!-- Optional Reassignment Slot (for Restore when previous assignment is invalid) -->
        <div v-if="$slots.extra" class="aac-extra-slot">
          <slot name="extra" />
        </div>

        <!-- Action Buttons -->
        <div class="aac-modal-actions">
          <button
            type="button"
            class="aac-btn-cancel"
            :disabled="loading"
            @click="onCancel"
          >
            {{ cancelText }}
          </button>
          <button
            type="button"
            class="aac-btn-confirm"
            :class="{
              'is-restore': variant === 'restore',
              'is-delete': variant === 'delete',
              'is-archive': variant !== 'restore' && variant !== 'delete',
            }"
            :disabled="loading"
            @click="onConfirm"
          >
            <span v-if="loading" class="aac-spinner-inline"></span>
            <span>{{ loading ? loadingText : confirmText }}</span>
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
const props = defineProps({
  show: { type: Boolean, default: false },
  variant: { type: String, default: 'archive' }, // 'archive' | 'restore'
  title: { type: String, required: true },
  message: { type: String, required: true },
  cancelText: { type: String, default: 'Cancel' },
  confirmText: { type: String, default: 'Confirm' },
  loadingText: { type: String, default: 'Processing…' },
  loading: { type: Boolean, default: false },
});

const emit = defineEmits(['confirm', 'cancel']);

function onCancel() {
  if (props.loading) return;
  emit('cancel');
}

function onConfirm() {
  if (props.loading) return;
  emit('confirm');
}
</script>

<style scoped>
.aac-modal-overlay {
  position: fixed;
  inset: 0;
  z-index: 1200;
  background: rgba(15, 23, 42, 0.55);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
  backdrop-filter: blur(2px);
}

.aac-modal-card {
  width: 100%;
  max-width: 440px;
  background: #ffffff;
  border-radius: 16px;
  padding: 1.75rem 1.75rem 1.5rem;
  text-align: center;
  box-shadow: 0 20px 25px -5px rgba(15, 23, 42, 0.18), 0 10px 10px -5px rgba(15, 23, 42, 0.08);
  border: 1px solid #e2e8f0;
}

.aac-icon-badge {
  width: 56px;
  height: 56px;
  border-radius: 50%;
  margin: 0 auto 1rem;
  display: flex;
  align-items: center;
  justify-content: center;
}

.aac-icon-badge.is-archive {
  background: #fffbeb;
  color: #d97706;
  border: 1px solid #fde68a;
}

.aac-icon-badge.is-delete {
  background: #fef2f2;
  color: #dc2626;
  border: 1px solid #fecaca;
}

.aac-icon-badge.is-restore {
  background: #ecfdf5;
  color: #16a34a;
  border: 1px solid #bbf7d0;
}

.aac-modal-title {
  margin: 0 0 0.55rem;
  font-size: 1.2rem;
  font-weight: 700;
  color: #092440;
}

.aac-modal-message {
  margin: 0 0 1.35rem;
  font-size: 0.9rem;
  line-height: 1.55;
  color: #475569;
}

.aac-extra-slot {
  text-align: left;
  margin-bottom: 1.25rem;
  padding: 0.9rem 1rem;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
}

.aac-modal-actions {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.75rem;
}

.aac-btn-cancel,
.aac-btn-confirm {
  flex: 1;
  min-height: 42px;
  padding: 0.6rem 1.1rem;
  border-radius: 10px;
  font-size: 0.88rem;
  font-weight: 600;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  transition: background-color 0.15s ease, border-color 0.15s ease;
}

.aac-btn-cancel {
  background: #ffffff;
  color: #334155;
  border: 1px solid #cbd5e1;
}

.aac-btn-cancel:hover:not(:disabled) {
  background: #f8fafc;
}

.aac-btn-confirm {
  color: #ffffff;
  border: none;
}

.aac-btn-confirm.is-archive {
  background: #d97706;
}

.aac-btn-confirm.is-archive:hover:not(:disabled) {
  background: #b45309;
}

.aac-btn-confirm.is-delete {
  background: #dc2626;
}

.aac-btn-confirm.is-delete:hover:not(:disabled) {
  background: #b91c1c;
}

.aac-btn-confirm.is-restore {
  background: #16a34a;
}

.aac-btn-confirm.is-restore:hover:not(:disabled) {
  background: #15803d;
}

.aac-btn-cancel:disabled,
.aac-btn-confirm:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}

.aac-spinner-inline {
  width: 15px;
  height: 15px;
  border: 2px solid rgba(255, 255, 255, 0.35);
  border-top-color: #ffffff;
  border-radius: 50%;
  animation: aac-spin 0.7s linear infinite;
}

@keyframes aac-spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
