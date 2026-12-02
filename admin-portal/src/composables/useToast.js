import { ref } from 'vue';

const toasts = ref([]);
let nextToastId = 0;

const DEFAULT_DURATION_MS = 3500;
const EXIT_ANIMATION_MS = 220;

function dismissToast(id) {
  const item = toasts.value.find((t) => t.id === id);
  if (!item || item.exiting) return;
  if (item.timer) {
    clearTimeout(item.timer);
    item.timer = null;
  }
  item.exiting = true;
  setTimeout(() => {
    toasts.value = toasts.value.filter((t) => t.id !== id);
  }, EXIT_ANIMATION_MS);
}

/**
 * Display a standardized toast notification.
 * Deduplicates identical active messages so a single action never spawns duplicate toasts.
 *
 * @param {string} message - Clear, specific feedback text
 * @param {'success' | 'error' | 'warning' | 'info'} type
 * @param {number} durationMs
 */
function showToast(message, type = 'success', durationMs = DEFAULT_DURATION_MS) {
  const text = String(message || '').trim();
  if (!text) return;

  const normalizedType = ['success', 'error', 'warning', 'info'].includes(type) ? type : 'success';

  // Prevent duplicate toasts for the same action
  const existing = toasts.value.find(
    (t) => !t.exiting && t.message === text && t.type === normalizedType
  );
  if (existing) {
    if (existing.timer) clearTimeout(existing.timer);
    existing.timer = setTimeout(() => dismissToast(existing.id), durationMs);
    return existing.id;
  }

  const id = ++nextToastId;
  const toastItem = {
    id,
    message: text,
    type: normalizedType,
    exiting: false,
    timer: null,
  };

  toasts.value.push(toastItem);

  // Keep stack compact (max 3 visible toasts)
  const activeToasts = toasts.value.filter((t) => !t.exiting);
  if (activeToasts.length > 3) {
    dismissToast(activeToasts[0].id);
  }

  toastItem.timer = setTimeout(() => {
    dismissToast(id);
  }, durationMs);

  return id;
}

export function useToast() {
  return {
    toasts,
    showToast,
    dismissToast,
  };
}
