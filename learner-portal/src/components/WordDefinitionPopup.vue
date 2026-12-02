<template>
  <transition name="word-def-fade">
    <div
      v-if="open"
      ref="popupRef"
      class="word-def-surface"
      :class="isMobile ? 'is-bottom-sheet' : 'is-desktop-popup'"
      :style="desktopStyle"
      role="dialog"
      aria-modal="false"
      aria-labelledby="word-def-heading"
      @pointerdown.stop
      @mousedown.stop
      @touchstart.stop
      @click.stop
    >
      <!-- Mobile drag-handle indicator (purely visual cue) -->
      <div v-if="isMobile" class="sheet-handle-bar" aria-hidden="true"></div>

      <!-- Header -->
      <div class="word-def-header">
        <span id="word-def-heading" class="word-def-label">Word Meaning</span>
        <button
          type="button"
          class="word-def-icon-close"
          @pointerdown.stop
          @click.stop="handleClose"
          aria-label="Close word meaning"
          title="Close"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
      </div>

      <!-- Selected Word Title + Speaker Button -->
      <div class="word-def-word-row">
        <div class="word-def-word-main">
          <h3 class="word-def-word">{{ displayWord }}</h3>
          <span v-if="!loading && !error && result?.found && result?.partOfSpeech" class="word-def-pos">
            {{ result.partOfSpeech }}
          </span>
        </div>
        <button
          v-if="displayWord && !loading"
          type="button"
          class="word-def-speak-btn"
          :class="{ 'is-playing': activeKey === 'word' }"
          @pointerdown.stop
          @click.stop="speakSelectedWord"
          :aria-label="activeKey === 'word' ? 'Stop audio' : 'Listen to word pronunciation'"
          :title="activeKey === 'word' ? 'Stop audio' : 'Listen to word pronunciation'"
        >
          <svg v-if="activeKey === 'word'" width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <rect x="6" y="6" width="12" height="12" rx="2" />
          </svg>
          <svg v-else width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
            <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
            <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
          </svg>
        </button>
      </div>

      <!-- Inline Speech Notice for Selected Word -->
      <p
        v-if="noticeMessage && noticeKey === 'word'"
        class="word-def-speech-notice"
        role="status"
        aria-live="polite"
      >
        {{ noticeMessage }}
      </p>

      <!-- Scrollable Body -->
      <div class="word-def-body">
        <!-- Loading State -->
        <div v-if="loading" class="word-def-state-box" role="status" aria-live="polite">
          <div class="word-def-spinner" aria-hidden="true"></div>
          <p class="word-def-state-text">Getting word meaning...</p>
        </div>

        <!-- Network / Request Error State -->
        <div v-else-if="error" class="word-def-state-box is-error" role="alert">
          <p class="word-def-state-text">{{ error }}</p>
        </div>

        <!-- Definition Not Found State -->
        <div v-else-if="result && !result.found" class="word-def-state-box" role="status">
          <p class="word-def-state-text">
            {{ result.message || 'Wala pay meaning available ani nga word.' }}
          </p>
        </div>

        <!-- Found Definition (English or Filipino) -->
        <div v-else-if="result && result.found" class="word-def-sections">
          <!-- Primary Meaning Section (English or Filipino) -->
          <div v-if="result.definition" class="word-def-section">
            <div class="word-def-section-header">
              <h4 class="word-def-section-title">
                {{ result.language === 'fil' ? 'Filipino Meaning' : 'English Meaning' }}
              </h4>
              <button
                type="button"
                class="word-def-speak-btn"
                :class="{ 'is-playing': activeKey === primaryMeaningKey }"
                @pointerdown.stop
                @click.stop="speakPrimaryMeaning"
                :aria-label="
                  activeKey === primaryMeaningKey
                    ? 'Stop audio'
                    : result.language === 'fil'
                      ? 'Listen to Filipino meaning'
                      : 'Listen to English meaning'
                "
                :title="
                  activeKey === primaryMeaningKey
                    ? 'Stop audio'
                    : result.language === 'fil'
                      ? 'Listen to Filipino meaning'
                      : 'Listen to English meaning'
                "
              >
                <svg v-if="activeKey === primaryMeaningKey" width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <rect x="6" y="6" width="12" height="12" rx="2" />
                </svg>
                <svg v-else width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                  <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                  <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                </svg>
              </button>
            </div>
            <p
              v-if="noticeMessage && noticeKey === primaryMeaningKey"
              class="word-def-speech-notice"
              role="status"
              aria-live="polite"
            >
              {{ noticeMessage }}
            </p>
            <p class="word-def-section-text">{{ result.definition }}</p>
          </div>

          <!-- Bisaya Meaning Section (Only shown when verified meaning is available) -->
          <div v-if="result.bisayaMeaning" class="word-def-section word-def-bisaya-box">
            <div class="word-def-section-header">
              <h4 class="word-def-section-title">Bisaya Meaning</h4>
              <button
                type="button"
                class="word-def-speak-btn"
                :class="{ 'is-playing': activeKey === 'bisaya-meaning' }"
                @pointerdown.stop
                @click.stop="speakBisayaMeaning"
                :aria-label="activeKey === 'bisaya-meaning' ? 'Stop audio' : 'Listen to Bisaya meaning'"
                :title="activeKey === 'bisaya-meaning' ? 'Stop audio' : 'Listen to Bisaya meaning'"
              >
                <svg v-if="activeKey === 'bisaya-meaning'" width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <rect x="6" y="6" width="12" height="12" rx="2" />
                </svg>
                <svg v-else width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                  <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                  <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                </svg>
              </button>
            </div>
            <p
              v-if="noticeMessage && noticeKey === 'bisaya-meaning'"
              class="word-def-speech-notice"
              role="status"
              aria-live="polite"
            >
              {{ noticeMessage }}
            </p>
            <p class="word-def-section-text">{{ result.bisayaMeaning }}</p>
          </div>

          <!-- English Equivalent Section (Filipino words only, when available) -->
          <div
            v-if="result.language === 'fil' && result.englishEquivalent"
            class="word-def-section"
          >
            <h4 class="word-def-section-title">English Equivalent</h4>
            <p class="word-def-section-text word-def-equivalent">{{ result.englishEquivalent }}</p>
          </div>

          <!-- Example Section (Only shown when available) -->
          <div v-if="result.example" class="word-def-section">
            <h4 class="word-def-section-title">Example</h4>
            <p class="word-def-example-text">{{ result.example }}</p>
          </div>
        </div>
      </div>

      <!-- Footer Actions -->
      <div class="word-def-footer">
        <button
          v-if="error && !loading"
          type="button"
          class="word-def-btn word-def-btn-secondary"
          @pointerdown.stop
          @click.stop="$emit('retry')"
        >
          Try Again
        </button>
        <button
          type="button"
          class="word-def-btn word-def-btn-primary"
          @pointerdown.stop
          @click.stop="handleClose"
        >
          Close
        </button>
      </div>
    </div>
  </transition>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useWordSpeech } from '../composables/useWordSpeech';

const props = defineProps({
  open: {
    type: Boolean,
    default: false,
  },
  word: {
    type: String,
    default: '',
  },
  loading: {
    type: Boolean,
    default: false,
  },
  error: {
    type: String,
    default: '',
  },
  result: {
    type: Object,
    default: null,
  },
  /**
   * Anchor bounding box of the selected word relative to the viewer container
   * { left, top, right, bottom, width, height, containerWidth, containerHeight }
   */
  anchorRect: {
    type: Object,
    default: null,
  },
});

const emit = defineEmits(['close', 'retry']);

const popupRef = ref(null);
const viewportWidth = ref(typeof window !== 'undefined' ? window.innerWidth : 375);

const {
  activeKey,
  noticeMessage,
  noticeKey,
  toggleSpeak,
  stop: stopSpeech,
} = useWordSpeech();

const isMobile = computed(() => {
  const containerW = props.anchorRect?.containerWidth || viewportWidth.value;
  return viewportWidth.value < 768 || containerW < 600;
});

const displayWord = computed(() => {
  if (props.result?.displayWord) return props.result.displayWord;
  const raw = String(props.word || '').trim();
  if (!raw) return '';
  return raw.charAt(0).toUpperCase() + raw.slice(1);
});

const primaryMeaningKey = computed(() =>
  props.result?.language === 'fil' ? 'fil-meaning' : 'en-meaning'
);

function speakSelectedWord() {
  if (!displayWord.value) return;
  const lang = props.result?.language === 'fil' ? 'fil' : 'en';
  toggleSpeak('word', displayWord.value, lang, { isSingleWord: true });
}

function speakPrimaryMeaning() {
  if (!props.result?.definition) return;
  const lang = props.result.language === 'fil' ? 'fil' : 'en';
  toggleSpeak(primaryMeaningKey.value, props.result.definition, lang);
}

function speakBisayaMeaning() {
  if (!props.result?.bisayaMeaning) return;
  toggleSpeak('bisaya-meaning', props.result.bisayaMeaning, 'ceb');
}

function handleClose() {
  stopSpeech(true);
  emit('close');
}

// Automatically stop audio when popup closes, word changes, or result updates
watch(
  () => props.open,
  (isOpen) => {
    if (!isOpen) {
      stopSpeech(true);
    }
  }
);

watch(
  () => props.word,
  () => {
    stopSpeech(true);
  }
);

watch(
  () => props.result,
  () => {
    stopSpeech(true);
  }
);

const desktopStyle = computed(() => {
  if (isMobile.value || !props.anchorRect) {
    return {};
  }

  const popupWidth = 344;
  const estimatedHeight = 310;
  const margin = 12;
  const gap = 10;

  const containerW = props.anchorRect.containerWidth || window.innerWidth;
  const containerH = props.anchorRect.containerHeight || window.innerHeight;

  // Center horizontally around the selected word, clamped inside viewer bounds
  const wordCenterX = (props.anchorRect.left + props.anchorRect.right) / 2;
  let left = wordCenterX - popupWidth / 2;
  left = Math.max(margin, Math.min(containerW - popupWidth - margin, left));

  // Place below the selected word if there is enough room; otherwise place above it
  const spaceBelow = containerH - props.anchorRect.bottom - margin;
  const spaceAbove = props.anchorRect.top - 72; // avoid top viewer toolbar

  let top;
  if (spaceBelow >= estimatedHeight || spaceBelow >= spaceAbove) {
    top = props.anchorRect.bottom + gap;
  } else {
    top = props.anchorRect.top - estimatedHeight - gap;
  }

  top = Math.max(68, Math.min(containerH - estimatedHeight - margin, top));

  return {
    left: `${Math.round(left)}px`,
    top: `${Math.round(top)}px`,
    width: `${popupWidth}px`,
  };
});

function onWindowResize() {
  viewportWidth.value = window.innerWidth;
}

function onKeyDown(e) {
  if (e.key === 'Escape' && props.open) {
    handleClose();
  }
}

onMounted(() => {
  window.addEventListener('resize', onWindowResize);
  window.addEventListener('keydown', onKeyDown);
});

onBeforeUnmount(() => {
  stopSpeech(true);
  window.removeEventListener('resize', onWindowResize);
  window.removeEventListener('keydown', onKeyDown);
});
</script>

<style scoped>
.word-def-surface {
  background: #ffffff;
  color: #0f172a;
  border: 1px solid #cbd5e1;
  box-shadow: 0 8px 24px rgba(15, 23, 42, 0.14);
  z-index: 60;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}

/* Mobile Compact Bottom Sheet */
.word-def-surface.is-bottom-sheet {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  width: 100%;
  max-height: 50vh;
  max-height: 50dvh;
  border-left: none;
  border-right: none;
  border-bottom: none;
  border-radius: 18px 18px 0 0;
  padding: 0.5rem 1rem calc(0.9rem + env(safe-area-inset-bottom, 0px));
}

/* Desktop Floating Popup near selected word */
.word-def-surface.is-desktop-popup {
  position: absolute;
  max-width: calc(100% - 24px);
  max-height: 380px;
  border-radius: 14px;
  padding: 0.9rem 1rem 0.9rem;
}

.sheet-handle-bar {
  width: 38px;
  height: 4px;
  border-radius: 999px;
  background: #cbd5e1;
  margin: 0 auto 0.55rem;
  flex-shrink: 0;
}

.word-def-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  margin-bottom: 0.25rem;
  flex-shrink: 0;
}

.word-def-label {
  font-size: 0.78rem;
  font-weight: 700;
  color: #165dfc;
  letter-spacing: 0.02em;
  text-transform: uppercase;
}

.word-def-icon-close {
  width: 34px;
  height: 34px;
  border-radius: 8px;
  border: 1px solid transparent;
  background: transparent;
  color: #475569;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.word-def-icon-close:hover {
  background: #f1f5f9;
  color: #0f172a;
}

.word-def-word-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding-bottom: 0.55rem;
  margin-bottom: 0.6rem;
  border-bottom: 1px solid #e2e8f0;
  flex-shrink: 0;
}

.word-def-word-main {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 0.45rem;
  min-width: 0;
}

.word-def-word {
  font-size: 1.15rem;
  font-weight: 800;
  color: #0b1e36;
  line-height: 1.25;
  margin: 0;
}

.word-def-pos {
  font-size: 0.78rem;
  font-weight: 600;
  color: #475569;
  font-style: italic;
}

/* Speaker / Stop Button */
.word-def-speak-btn {
  width: 36px;
  height: 36px;
  min-width: 36px;
  min-height: 36px;
  border-radius: 10px;
  border: 1px solid #bfdbfe;
  background: #eff6ff;
  color: #165dfc;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
  padding: 0;
  transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
}

.word-def-speak-btn:hover {
  background: #dbeafe;
  border-color: #93c5fd;
  color: #1d4ed8;
}

.word-def-speak-btn:focus-visible {
  outline: 2px solid #165dfc;
  outline-offset: 2px;
}

.word-def-speak-btn.is-playing {
  background: #1d4ed8;
  border-color: #1d4ed8;
  color: #ffffff;
}

.word-def-speak-btn.is-playing:hover {
  background: #1e40af;
  border-color: #1e40af;
}

.word-def-speech-notice {
  font-size: 0.78rem;
  color: #475569;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 0.35rem 0.55rem;
  margin: 0 0 0.45rem;
  line-height: 1.35;
}

.word-def-body {
  overflow-y: auto;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  flex: 1 1 auto;
  min-height: 0;
  padding-right: 2px;
}

.word-def-sections {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.word-def-section {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.word-def-section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.word-def-bisaya-box {
  background: #eff6ff;
  border: 1px solid #dbeafe;
  border-radius: 10px;
  padding: 0.55rem 0.7rem;
}

.word-def-bisaya-box .word-def-speak-btn {
  background: #ffffff;
  border-color: #bfdbfe;
}

.word-def-bisaya-box .word-def-speak-btn:hover {
  background: #dbeafe;
}

.word-def-bisaya-box .word-def-speak-btn.is-playing {
  background: #1d4ed8;
  border-color: #1d4ed8;
  color: #ffffff;
}

.word-def-section-title {
  font-size: 0.76rem;
  font-weight: 700;
  color: #1d4ed8;
  margin: 0;
  line-height: 1.25;
}

.word-def-section-text {
  font-size: 0.9rem;
  color: #0f172a;
  line-height: 1.45;
  margin: 0;
}

.word-def-equivalent {
  font-weight: 600;
  color: #0b1e36;
}

.word-def-example-text {
  font-size: 0.87rem;
  color: #334155;
  line-height: 1.45;
  margin: 0;
}

.word-def-state-box {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  padding: 0.75rem 0.25rem;
}

.word-def-state-box.is-error .word-def-state-text {
  color: #b91c1c;
}

.word-def-state-text {
  font-size: 0.9rem;
  color: #334155;
  line-height: 1.45;
  margin: 0;
}

.word-def-spinner {
  width: 18px;
  height: 18px;
  border: 2.5px solid #dbeafe;
  border-top-color: #165dfc;
  border-radius: 50%;
  animation: wordDefSpin 0.75s linear infinite;
  flex-shrink: 0;
}

@keyframes wordDefSpin {
  to {
    transform: rotate(360deg);
  }
}

.word-def-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 0.5rem;
  margin-top: 0.8rem;
  padding-top: 0.65rem;
  border-top: 1px solid #f1f5f9;
  flex-shrink: 0;
}

.word-def-surface.is-bottom-sheet .word-def-footer {
  justify-content: stretch;
}

.word-def-btn {
  min-height: 44px;
  padding: 0.55rem 1.1rem;
  border-radius: 10px;
  font-size: 0.9rem;
  font-weight: 700;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: background-color 0.15s ease, border-color 0.15s ease;
}

.word-def-surface.is-bottom-sheet .word-def-btn {
  flex: 1 1 0;
}

.word-def-btn-primary {
  background: #1d4ed8;
  color: #ffffff;
  border: 1px solid #1d4ed8;
}

.word-def-btn-primary:hover {
  background: #1e40af;
  border-color: #1e40af;
}

.word-def-btn-secondary {
  background: #ffffff;
  color: #1d4ed8;
  border: 1px solid #bfdbfe;
}

.word-def-btn-secondary:hover {
  background: #eff6ff;
}

/* Subtle transition */
.word-def-fade-enter-active,
.word-def-fade-leave-active {
  transition: opacity 0.16s ease, transform 0.16s ease;
}

.word-def-fade-enter-from,
.word-def-fade-leave-to {
  opacity: 0;
}

.word-def-surface.is-bottom-sheet.word-def-fade-enter-from,
.word-def-surface.is-bottom-sheet.word-def-fade-leave-to {
  transform: translateY(14px);
}
</style>
