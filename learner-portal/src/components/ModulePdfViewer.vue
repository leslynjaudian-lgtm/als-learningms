<template>
  <div
    class="mock-pdf-viewer"
    :class="{
      'controls-hidden': !controlsVisible,
      'is-fullscreen': isFullscreen,
      'is-zoomed': zoomScale > 1.02,
      'is-word-tap-mode': isWordDefinitionEnabled,
      'has-post-test-dock': controlsVisible && isPostTestButtonVisible,
      'has-thumbnail-dock': controlsVisible && thumbnailsOpen && !loading && !error && viewMode === 'wide'
    }"
    ref="viewerContainerRef"
  >
    <!-- 1. MAIN PDF VIEWING BODY (Permanent full-viewport foundation, never reflows or jumps) -->
    <div
      class="viewer-body"
      :class="{ 'wide-mode': viewMode === 'wide' }"
      ref="bodyRef"
      @pointerdown="handlePointerDown"
      @pointermove="handlePointerMove"
      @pointerup="handlePointerUp"
      @pointercancel="handlePointerCancel"
      @selectstart="handlePdfSelectStart"
      @contextmenu="handlePdfContextMenu"
    >
      <!-- Loading State -->
      <div v-if="loading" class="pdf-loading-state">
        <div class="spinner-circle"></div>
        <p class="loading-label">Loading PDF module pages...</p>
        <span class="loading-sub">{{ title || 'Animals: Love Them and Care for Them' }}</span>
      </div>

      <!-- Error State -->
      <div v-else-if="error" class="pdf-error-state">
        <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#ef4444" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="10"/>
          <line x1="12" y1="8" x2="12" y2="12"/>
          <line x1="12" y1="16" x2="12.01" y2="16"/>
        </svg>
        <p class="error-msg">{{ error }}</p>
        <button type="button" class="btn-primary retry-btn" @click="loadPdfDocument">
          Retry Loading Module
        </button>
      </div>

      <!-- MODE 1: LONG STRIP (Vertical Continuous Reading) -->
      <div
        v-show="!loading && !error && viewMode === 'long'"
        class="long-strip-container"
        ref="longStripContainerRef"
        @scroll.passive="onLongStripScroll"
      >
        <div
          v-for="pageNum in totalPages"
          :key="`long-page-${pageNum}`"
          :id="`long-page-slot-${pageNum}`"
          class="long-page-slot"
          :data-page="pageNum"
        >
          <div
            class="long-page-stage"
            :style="getLongPageStageStyle(pageNum)"
          >
            <div
              class="long-canvas-box"
              :style="getLongCanvasBoxStyle(pageNum)"
            >
              <canvas :ref="el => setLongCanvasRef(el, pageNum)" class="pdf-canvas"></canvas>
              <div :ref="el => setLongTextRef(el, pageNum)" class="textLayer"></div>
            </div>
          </div>
          <!-- Discreet Page Divider Tag -->
          <div class="page-divider-tag">
            <span>Pahina {{ pageNum }} sa {{ totalPages }}</span>
          </div>
        </div>

        <!-- End of Long Strip Sentinel (Guarantees bottom of last page is detectable & fully reachable) -->
        <div id="long-strip-end-sentinel" class="long-strip-end-sentinel"></div>
      </div>

      <!-- MODE 2: WIDE STRIP (Horizontal Single Page Reading) -->
      <div
        v-show="!loading && !error && viewMode === 'wide'"
        class="wide-strip-container"
      >
        <!-- Previous Page Arrow (Accessible on mobile tap) -->
        <transition name="fade">
          <button
            v-show="controlsVisible && currentPage > 1"
            type="button"
            class="wide-nav-arrow wide-nav-prev"
            @pointerdown.stop
            @click.stop="goToPage(currentPage - 1)"
            aria-label="Previous Page"
            title="Previous Page"
          >
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="15 18 9 12 15 6"></polyline>
            </svg>
          </button>
        </transition>

        <!-- Current Single Page Box (Fits full height & width) -->
        <div class="wide-active-page-stage" ref="wideStageRef">
          <div
            class="wide-canvas-box"
            :style="wideCanvasBoxStyle"
          >
            <canvas ref="wideCanvasRef" class="pdf-canvas"></canvas>
            <div ref="wideTextRef" class="textLayer"></div>
          </div>
        </div>

        <!-- Next Page Arrow (Accessible on mobile tap) -->
        <transition name="fade">
          <button
            v-show="controlsVisible && currentPage < totalPages"
            type="button"
            class="wide-nav-arrow wide-nav-next"
            @pointerdown.stop
            @click.stop="goToPage(currentPage + 1)"
            aria-label="Next Page"
            title="Next Page"
          >
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="9 18 15 12 9 6"></polyline>
            </svg>
          </button>
        </transition>
      </div>

      <!-- Subtle Floating Page Indicator & Accessible Post-Test Button in Immersive Mode -->
      <div
        v-if="!controlsVisible && !loading && !error && (isPostTestButtonVisible || showFloatingPageIndicator)"
        class="immersive-bottom-wrap"
      >
        <transition name="fade">
          <button
            v-if="isPostTestButtonVisible"
            type="button"
            class="immersive-post-test-btn"
            @pointerdown.stop
            @click.stop="openConfirmationModal"
          >
            <span>Padayon sa Post-Test</span>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="9 18 15 12 9 6"></polyline>
            </svg>
          </button>
        </transition>
        <transition name="page-pill-fade">
          <div
            v-if="showFloatingPageIndicator"
            class="immersive-page-pill"
            @pointerdown.stop
            @click.stop="toggleControls"
          >
            Pahina {{ currentPage }} sa {{ totalPages }}
          </div>
        </transition>
      </div>
    </div>

    <!-- 2. TOP CONTROLS OVERLAY (Overlay above PDF, GPU transform/opacity transitions) -->
    <div class="viewer-top-overlay" :class="{ 'overlay-hidden': !controlsVisible }">
      <!-- Top Header: Back button, module tag, title, fullscreen icon -->
      <div class="viewer-top-bar" @click.stop>
        <div class="top-bar-left">
          <button
            type="button"
            class="pdf-back-btn"
            @click="handleBack"
            aria-label="Back"
            title="Back"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <line x1="19" y1="12" x2="5" y2="12"></line>
              <polyline points="12 19 5 12 12 5"></polyline>
            </svg>
            <span class="pdf-back-label">Back</span>
          </button>
          <div class="viewer-title-wrap">
            <div class="title-meta-line">
              <span class="viewer-module-tag">{{ code || 'MODULE' }}</span>
              <span v-if="subtitle" class="viewer-lesson-indicator">
                {{ subtitle }}
              </span>
              <span v-else class="viewer-lesson-indicator">
                {{ totalPages ? `${totalPages} Pages` : '' }}
              </span>
            </div>
            <h1 class="viewer-module-title">{{ title }}</h1>
          </div>
        </div>

        <div class="top-bar-right">
          <!-- Download PDF Button -->
          <button
            type="button"
            class="download-pdf-btn"
            :disabled="isDownloading || loading || !!error"
            @click.stop="handleDownloadPdf"
            aria-label="I-download ang Module"
            title="I-download ang Module"
          >
            <svg
              v-if="!isDownloading"
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.2"
              stroke-linecap="round"
              stroke-linejoin="round"
              class="download-pdf-icon"
            >
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            <span v-else class="download-btn-spinner" aria-hidden="true"></span>
            <span class="download-pdf-label">
              {{ isDownloading ? 'Nag-download...' : (previewOnly ? 'I-download' : 'I-download ang Module') }}
            </span>
          </button>

          <!-- Fullscreen Toggle Button -->
          <button
            type="button"
            class="nav-icon-btn"
            @click="toggleFullscreen"
            :aria-label="isFullscreen ? 'Exit Full Screen' : 'Full Screen'"
            :title="isFullscreen ? 'Exit Full Screen' : 'Full Screen'"
          >
            <svg v-if="!isFullscreen" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/>
            </svg>
            <svg v-else width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3"/>
            </svg>
          </button>
        </div>
      </div>

      <!-- Reading Mode Controls & Zoom Bar (Directly below module title) -->
      <div class="viewer-controls-bar" @click.stop>
        <!-- Mode Toggle: Long Strip | Wide Strip -->
        <div class="view-mode-toggle" role="tablist" aria-label="Reading Mode">
          <button
            type="button"
            class="mode-btn"
            :class="{ active: viewMode === 'long' }"
            @click="switchViewMode('long')"
            role="tab"
            :aria-selected="viewMode === 'long'"
          >
            <!-- Vertical Scroll Directional Icon -->
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <rect x="5" y="3" width="14" height="18" rx="2"/>
              <line x1="12" y1="7" x2="12" y2="17"/>
              <polyline points="9 10 12 7 15 10"/>
              <polyline points="9 14 12 17 15 14"/>
            </svg>
            <span class="mode-label-full">I-scroll Pababa</span>
            <span class="mode-label-short">I-scroll Pababa</span>
          </button>
          <button
            type="button"
            class="mode-btn"
            :class="{ active: viewMode === 'wide' }"
            @click="switchViewMode('wide')"
            role="tab"
            :aria-selected="viewMode === 'wide'"
          >
            <!-- Horizontal Swipe Directional Icon -->
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <rect x="3" y="4" width="18" height="16" rx="2"/>
              <line x1="7" y1="12" x2="17" y2="12"/>
              <polyline points="10 9 7 12 10 15"/>
              <polyline points="14 9 17 12 14 15"/>
            </svg>
            <span class="mode-label-full">I-swipe Pakilid</span>
            <span class="mode-label-short">I-swipe Pakilid</span>
          </button>
        </div>
      </div>

      <!-- Download Error Alert Banner (When download fails) -->
      <div v-if="downloadError" class="download-error-banner" role="alert" @click.stop>
        <div class="download-error-content">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#f87171" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" class="instruction-icon">
            <circle cx="12" cy="12" r="10"/>
            <line x1="12" y1="8" x2="12" y2="12"/>
            <line x1="12" y1="16" x2="12.01" y2="16"/>
          </svg>
          <span class="download-error-text">{{ downloadError }}</span>
        </div>
        <button
          type="button"
          class="download-error-dismiss-btn"
          @click="downloadError = ''"
          aria-label="Dismiss error"
        >
          &times;
        </button>
      </div>
    </div>

    <!-- 3. First-Use Gesture Guide (Auto-hides after 5s, manual X dismiss, non-blocking) -->
    <transition name="fade">
      <div v-if="showPinchHint && !loading && !error" class="tap-hint-pill" role="status" @pointerdown.stop @click.stop>
        <svg class="hint-hand-icon" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#93c5fd" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <polyline points="15 3 21 3 21 9" />
          <polyline points="9 21 3 21 3 15" />
          <line x1="21" y1="3" x2="14" y2="10" />
          <line x1="3" y1="21" x2="10" y2="14" />
        </svg>
        <span class="hint-text">Gamita ang duha ka fingers para mag-zoom in or out.</span>
        <button
          type="button"
          class="hint-close-btn"
          aria-label="Close gesture guide"
          title="Close"
          @pointerdown.stop
          @click.stop="dismissPinchHint"
        >
          &times;
        </button>
      </div>
    </transition>

    <!-- 4. BOTTOM CONTROLS OVERLAY (Overlay above PDF, GPU transform/opacity transitions) -->
    <div class="viewer-bottom-overlay" :class="{ 'overlay-hidden': !controlsVisible }">
      <!-- Horizontal Thumbnail Navigator (Collapsible - Wide Strip Mode Only) -->
      <div v-if="!loading && !error && viewMode === 'wide'" class="wide-thumbnail-dock" @click.stop>
        <div class="thumbnail-dock-header">
          <button
            type="button"
            class="dock-toggle-btn"
            @click="toggleThumbnails"
            aria-label="Mga Pahina"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <rect x="3" y="3" width="7" height="7"/>
              <rect x="14" y="3" width="7" height="7"/>
              <rect x="14" y="14" width="7" height="7"/>
              <rect x="3" y="14" width="7" height="7"/>
            </svg>
            <span>Mga Pahina</span>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <polyline v-if="thumbnailsOpen" points="6 9 12 15 18 9"></polyline>
              <polyline v-else points="18 15 12 9 6 15"></polyline>
            </svg>
          </button>
          <span class="dock-hint">Pindota ang pahina nga gusto nimong tan-awon.</span>
        </div>

        <div
          v-show="thumbnailsOpen"
          class="thumbnail-strip-track"
          ref="thumbnailTrackRef"
          @pointerdown="onThumbTrackPointerDown"
          @pointerup="onThumbTrackPointerUp"
          @pointercancel="onThumbTrackPointerUp"
        >
          <div
            v-for="p in totalPages"
            :key="`thumb-${p}`"
            :id="`thumb-item-${p}`"
            class="thumb-item"
            :class="{ active: currentPage === p }"
            :data-thumb-page="p"
            @click="onThumbnailClick(p)"
            role="button"
            tabindex="0"
            :aria-label="`Pahina ${p}`"
            :aria-current="currentPage === p ? 'page' : undefined"
            @keydown.enter="onThumbnailClick(p)"
            @keydown.space.prevent="onThumbnailClick(p)"
          >
            <div class="thumb-preview-wrap">
              <canvas
                :ref="el => setThumbCanvasRef(el, p)"
                class="thumb-canvas"
                :style="{ display: thumbStatus[p] === 'ready' ? 'block' : 'none' }"
              ></canvas>
              <div
                v-if="thumbStatus[p] !== 'ready'"
                class="thumb-placeholder"
                :class="{ 'thumb-error': thumbStatus[p] === 'error' }"
              >
                <div v-if="thumbStatus[p] === 'loading'" class="thumb-spinner"></div>
                <span v-else-if="thumbStatus[p] === 'error'" class="thumb-err-tag" title="Failed to load preview">!</span>
                <span v-else class="thumb-page-num">{{ p }}</span>
              </div>
            </div>
            <span class="thumb-label">p. {{ p }}</span>
          </div>
        </div>
      </div>

      <!-- Bottom Action Dock: "Continue to Post-Test" -->
      <div v-if="isPostTestButtonVisible" class="viewer-bottom-bar" @click.stop>
        <div class="bottom-bar-left">
          <span class="lesson-tag">
            {{ subtitle || title }}
          </span>
        </div>

        <div class="bottom-bar-right">
          <button
            type="button"
            class="btn-primary proceed-btn"
            @click="openConfirmationModal"
          >
            <span>Padayon sa Post-Test</span>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="9 18 15 12 9 6"></polyline>
            </svg>
          </button>
        </div>
      </div>
    </div>

    <!-- 6. Confirmation Modal Before Proceeding to Post-Test -->
    <ConfirmModal
      :open="showConfirmModal"
      title="Nahuman na ka og basa?"
      message="Nahuman na ba nimo ang pagbasa ug pagsulat sa imong mga tubag sa papel?"
      cancel-text="Basaha Pag-usab"
      confirm-text="Oo, Padayon"
      @cancel="showConfirmModal = false"
      @confirm="confirmProceedToPostTest"
    >
      <template #icon>
        <div class="confirm-icon-circle" aria-hidden="true">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#165dfc" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
            <polyline points="14 2 14 8 20 8"/>
            <line x1="16" y1="13" x2="8" y2="13"/>
            <line x1="16" y1="17" x2="8" y2="17"/>
            <polyline points="10 9 9 9 8 9"/>
          </svg>
        </div>
      </template>
    </ConfirmModal>

    <!-- 7. Floating Text Selection Toolbar (Copy Selected Text - preview-only PDFs) -->
    <transition name="toolbar-pop">
      <div
        v-if="isTextToolbarVisible && !isWordDefinitionEnabled"
        class="pdf-text-selection-toolbar"
        :style="{
          left: `${textToolbarPosition.left}px`,
          top: `${textToolbarPosition.top}px`
        }"
        @pointerdown.stop
        @mousedown.stop
        @touchstart.stop
        @click.stop
        role="toolbar"
        aria-label="Text Selection Actions"
      >
        <!-- Copy Button -->
        <button
          type="button"
          class="text-toolbar-btn copy-btn"
          :class="{ 'is-copied': copySuccess }"
          @click.stop="copySelectedText"
          :title="copySuccess ? 'Copied to clipboard!' : 'Copy selected text'"
        >
          <svg v-if="copySuccess" class="action-icon check-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="20 6 9 17 4 12"></polyline>
          </svg>
          <svg v-else class="action-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
          </svg>
          <span class="btn-text">{{ copySuccess ? 'Copied!' : 'Copy' }}</span>
        </button>
      </div>
    </transition>

    <!-- 8. Interactive Word Definition Popup / Mobile Bottom Sheet -->
    <WordDefinitionPopup
      v-if="isWordDefinitionEnabled"
      :open="wordDefOpen"
      :word="wordDefSelectedWord"
      :loading="wordDefLoading"
      :error="wordDefError"
      :result="wordDefResult"
      :anchor-rect="wordDefAnchorRect"
      @close="closeWordDefinition"
      @retry="retryWordDefinition"
    />
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, markRaw, watch } from 'vue';
import * as pdfjsLib from 'pdfjs-dist';
import api from '../api/axios';
import ConfirmModal from './ConfirmModal.vue';
import WordDefinitionPopup from './WordDefinitionPopup.vue';

// Static worker in public/ directory
pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.js';

const props = defineProps({
  moduleId: {
    type: [String, Number],
    default: null
  },
  pdfUrl: {
    type: String,
    default: '/modules/animals-love-them-and-care-for-them.pdf'
  },
  title: {
    type: String,
    default: 'Learning Module'
  },
  code: {
    type: String,
    default: ''
  },
  subtitle: {
    type: String,
    default: ''
  },
  downloadFileName: {
    type: String,
    default: ''
  },
  initialPage: {
    type: Number,
    default: 1
  },
  initialMode: {
    type: String,
    default: 'long' // 'long' or 'wide'
  },
  initialPagesRead: {
    type: Array,
    default: () => []
  },
  previewOnly: {
    type: Boolean,
    default: false
  },
  enableWordDefinitions: {
    type: Boolean,
    default: undefined
  }
});

const isWordDefinitionEnabled = computed(() =>
  props.enableWordDefinitions !== undefined ? props.enableWordDefinitions : !props.previewOnly
);

const emit = defineEmits(['back', 'proceed-to-post-test', 'update-progress']);

// Element Refs
const viewerContainerRef = ref(null);
const bodyRef = ref(null);
const longStripContainerRef = ref(null);
const wideStageRef = ref(null);
const thumbnailTrackRef = ref(null);
const wideCanvasRef = ref(null);
const wideTextRef = ref(null);

// Viewer State
const loading = ref(true);
const error = ref(null);
const pdfDoc = shallowRef(null);
const totalPages = ref(29);
const currentPage = ref(props.initialPage || 1);
const viewMode = ref(props.initialMode || 'long');
const MIN_ZOOM = 0.8;
const MAX_ZOOM = 2.5;
const zoomScale = ref(1.0);
const isFullscreen = ref(false);
const isDownloading = ref(false);
const downloadError = ref('');
let downloadErrorTimer = null;

// Dynamic Page Layout Dimensions (prevents page overlap & clipping at all zoom levels)
const longPageBaseSizes = ref({}); // { [pageNum]: { width, height } } at zoom 1.0
const longPageRenderedZoom = ref({}); // { [pageNum]: number } scale at which canvas+textLayer were rendered
const wideBaseSize = ref({ width: 0, height: 0 }); // Wide Strip fitted page dimensions at zoom 1.0
const wideRenderedZoom = ref(1.0);
let zoomRerenderTimer = null;

function getEstimatedLongBaseSize() {
  const containerW = longStripContainerRef.value?.clientWidth || (typeof window !== 'undefined' ? window.innerWidth : 375);
  const width = Math.min(Math.max(240, containerW - 8), 768);
  const height = Math.round(width * (pageAspectRatio.value || 1.414));
  return { width, height };
}

function getLongPageStageStyle(pageNum) {
  const base = longPageBaseSizes.value[pageNum] || getEstimatedLongBaseSize();
  const z = zoomScale.value;
  return {
    width: `${Math.round(base.width * z)}px`,
    height: `${Math.round(base.height * z)}px`,
  };
}

function getLongCanvasBoxStyle(pageNum) {
  const renderedZ = longPageRenderedZoom.value[pageNum] || 1.0;
  const ratio = zoomScale.value / renderedZ;
  if (Math.abs(ratio - 1.0) < 0.002) {
    return {
      transform: 'none',
      transformOrigin: 'top left',
    };
  }
  return {
    transform: `scale(${ratio})`,
    transformOrigin: 'top left',
  };
}

const wideCanvasBoxStyle = computed(() => {
  const ratio = zoomScale.value / (wideRenderedZoom.value || 1.0);
  const hasScale = Math.abs(ratio - 1.0) >= 0.002;
  const hasPan = Math.abs(panX.value) >= 0.5 || Math.abs(panY.value) >= 0.5;
  if (!hasScale && !hasPan) {
    return {
      transform: 'none',
      transformOrigin: 'center center',
    };
  }
  return {
    transform: `translate(${Math.round(panX.value)}px, ${Math.round(panY.value)}px) scale(${ratio})`,
    transformOrigin: 'center center',
  };
});

// Page layout & restoration state
const pageAspectRatio = ref(1.414); // standard document ratio
const isRestoringPage = ref(false);

watch(() => props.initialPage, (newPage) => {
  const p = Number(newPage);
  if (p > 0 && p !== currentPage.value && !isRestoringPage.value) {
    goToPage(p);
  }
});

// Page Reading Tracker: Track pages reached using the highest page reached policy
const pagesRead = ref(new Set(Array.isArray(props.initialPagesRead) ? props.initialPagesRead.map(Number).filter(n => n > 0) : []));

watch(() => props.initialPagesRead, (newArr) => {
  if (Array.isArray(newArr) && newArr.length > 0) {
    const max = Math.max(...newArr.map(Number).filter(n => n > 0));
    if (max > 0) {
      for (let i = 1; i <= max; i++) {
        pagesRead.value.add(i);
      }
    }
  }
}, { immediate: true });

function getHighestPageReached() {
  if (pagesRead.value.size === 0) return 0;
  let max = 0;
  for (const n of pagesRead.value) {
    if (n > max) max = n;
  }
  return max;
}

function recordPageReached(pageNum) {
  const p = Number(pageNum);
  if (!p || p < 1) return;
  const boundedP = totalPages.value > 0 ? Math.min(p, totalPages.value) : p;

  const currentHighest = getHighestPageReached();
  if (boundedP > currentHighest || pagesRead.value.size === 0) {
    for (let i = 1; i <= boundedP; i++) {
      pagesRead.value.add(i);
    }
  }
}

function markPageAsRead(pageNum) {
  recordPageReached(pageNum);
}

function emitProgressUpdate() {
  const readList = Array.from(pagesRead.value).sort((a, b) => a - b);
  emit('update-progress', {
    page: currentPage.value,
    currentPage: currentPage.value,
    mode: viewMode.value,
    totalPages: totalPages.value,
    pagesRead: readList,
    completedPages: readList.length,
    highestPageReached: getHighestPageReached()
  });
}

// Long Strip Bottom Detection State
const isLongStripAtBottom = ref(false);

// Conditional Post-Test Button Visibility
// Wide Strip: Visible only when learner navigates to the final page (Page totalPages of totalPages)
// Long Strip: Visible only when learner reaches the bottom of the final PDF page
const isPostTestButtonVisible = computed(() => {
  if (props.previewOnly) {
    return false;
  }
  if (loading.value || error.value || totalPages.value <= 0) {
    return false;
  }
  if (viewMode.value === 'wide') {
    return currentPage.value === totalPages.value;
  } else if (viewMode.value === 'long') {
    return isLongStripAtBottom.value;
  }
  return false;
});

// Controls Visibility State (Immersive full-screen toggle)
const controlsVisible = ref(true);
// On mobile, thumbnail dock is collapsed by default per user requirement
const isMobileViewport = ref(typeof window !== 'undefined' && window.innerWidth < 768);
const thumbnailsOpen = ref(!isMobileViewport.value);
const showConfirmModal = ref(false);

// Floating Text Selection Toolbar State (Copy Selected Text)
const isTextToolbarVisible = ref(false);
const textToolbarPosition = ref({ left: 0, top: 0 });
const currentSelectedText = ref('');
const copySuccess = ref(false);
let copyTimeout = null;
let selectionCheckTimer = null;

// Interactive Multilingual Word Definition State
const wordDefOpen = ref(false);
const wordDefSelectedWord = ref('');
const wordDefContext = ref('');
const wordDefLoading = ref(false);
const wordDefError = ref('');
const wordDefResult = ref(null);
const wordDefAnchorRect = ref(null);
let wordDefAbortController = null;
let activeWordHighlightEls = [];
const sessionWordCache = new Map();

const WORD_TOKEN_RE = /[a-zA-Z\u00C0-\u024F\u1E00-\u1EFF]+(?:['-][a-zA-Z\u00C0-\u024F\u1E00-\u1EFF]+)*/g;
const HAS_LETTERS_RE = /[a-zA-Z\u00C0-\u024F\u1E00-\u1EFF]{2,}/;

function clearNativeTextSelection() {
  try {
    const sel = window.getSelection();
    if (sel && (sel.rangeCount > 0 || !sel.isCollapsed)) {
      sel.removeAllRanges();
    }
  } catch (e) {}
}

function handlePdfSelectStart(e) {
  if (!isWordDefinitionEnabled.value) return;
  const target = e.target;
  if (target instanceof Element && target.closest('.word-def-surface')) return;
  e.preventDefault();
}

function handlePdfContextMenu(e) {
  if (!isWordDefinitionEnabled.value) return;
  const target = e.target;
  if (target instanceof Element && target.closest('.textLayer, .long-canvas-box, .wide-canvas-box')) {
    e.preventDefault();
  }
}

function clearWordHighlights() {
  for (const el of activeWordHighlightEls) {
    try {
      if (el && el.parentNode) {
        el.parentNode.removeChild(el);
      }
    } catch (e) {}
  }
  activeWordHighlightEls = [];
}

function cancelActiveWordSpeech() {
  try {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  } catch (e) {}
}

function closeWordDefinition() {
  cancelActiveWordSpeech();
  if (wordDefAbortController) {
    try {
      wordDefAbortController.abort();
    } catch (e) {}
    wordDefAbortController = null;
  }
  clearWordHighlights();
  wordDefOpen.value = false;
  wordDefLoading.value = false;
  wordDefError.value = '';
  wordDefResult.value = null;
  wordDefSelectedWord.value = '';
  wordDefContext.value = '';
  wordDefAnchorRect.value = null;
}

function extractSurroundingSentence(targetSpan, textLayerEl, clickedWord) {
  if (!targetSpan || !textLayerEl) return clickedWord || '';
  const spans = Array.from(textLayerEl.querySelectorAll('span')).filter(
    (s) => !s.classList.contains('word-def-highlight') && !s.classList.contains('markedContent')
  );
  const idx = spans.indexOf(targetSpan);
  if (idx === -1) {
    return (targetSpan.textContent || '').trim().slice(0, 260);
  }

  const startIdx = Math.max(0, idx - 6);
  const endIdx = Math.min(spans.length - 1, idx + 6);
  const parts = [];
  let targetOffset = 0;

  for (let i = startIdx; i <= endIdx; i++) {
    const txt = (spans[i].textContent || '').replace(/\s+/g, ' ').trim();
    if (!txt) continue;
    if (i === idx) {
      targetOffset = parts.join(' ').length + (parts.length > 0 ? 1 : 0);
    }
    parts.push(txt);
  }

  const combined = parts.join(' ').trim();
  if (!combined) return clickedWord || '';

  const before = combined.slice(0, targetOffset);
  const after = combined.slice(targetOffset);

  const prevBoundary = Math.max(
    before.lastIndexOf('. '),
    before.lastIndexOf('! '),
    before.lastIndexOf('? ')
  );
  const sentenceStart = prevBoundary >= 0 ? prevBoundary + 2 : Math.max(0, targetOffset - 120);

  const nextMatch = after.match(/[.!?](\s|$)/);
  const sentenceEnd = nextMatch
    ? targetOffset + nextMatch.index + 1
    : Math.min(combined.length, targetOffset + 140);

  return combined.slice(sentenceStart, sentenceEnd).trim().slice(0, 280);
}

function findTextLayerAtPoint(clientX, clientY, eventTarget) {
  if (eventTarget instanceof Element) {
    const direct = eventTarget.closest('.textLayer');
    if (direct && direct.dataset.hasTextLayer === 'true') {
      return direct;
    }
  }
  const root = bodyRef.value;
  if (!root) return null;
  const layers = root.querySelectorAll('.textLayer[data-has-text-layer="true"]');
  for (const layer of layers) {
    const rect = layer.getBoundingClientRect();
    if (
      rect.width > 0 &&
      rect.height > 0 &&
      clientX >= rect.left &&
      clientX <= rect.right &&
      clientY >= rect.top &&
      clientY <= rect.bottom
    ) {
      return layer;
    }
  }
  return null;
}

function pointToRectDistanceSq(x, y, rect) {
  const dx = x < rect.left ? rect.left - x : x > rect.right ? x - rect.right : 0;
  const dy = y < rect.top ? rect.top - y : y > rect.bottom ? y - rect.bottom : 0;
  return dx * dx + dy * dy;
}

/**
 * Coordinate-based single-tap word detection directly on PDF.js text layer spans.
 * Works accurately at any zoom level with user-select: none (no native text selection,
 * no Copy menu, and no Android Chrome Google Contextual Search).
 */
function extractWordAtPoint(clientX, clientY, eventTarget) {
  const textLayerEl = findTextLayerAtPoint(clientX, clientY, eventTarget);
  if (!textLayerEl) return null;

  const spanHitPadX = 10;
  const spanHitPadY = 12;
  const candidateSpans = [];
  const seenSpans = new Set();

  // Fast path: check directly tapped span first
  if (eventTarget instanceof Element) {
    const directSpan = eventTarget.closest('.textLayer span');
    if (
      directSpan &&
      directSpan.closest('.textLayer') === textLayerEl &&
      !directSpan.classList.contains('word-def-highlight') &&
      !directSpan.classList.contains('markedContent')
    ) {
      candidateSpans.push(directSpan);
      seenSpans.add(directSpan);
    }
  }

  // Scan nearby spans in the active text layer whose bounding box covers the tap point
  const allSpans = textLayerEl.querySelectorAll('span');
  for (const span of allSpans) {
    if (seenSpans.has(span)) continue;
    if (span.classList.contains('word-def-highlight') || span.classList.contains('markedContent')) continue;
    if (!span.textContent || !span.textContent.trim()) continue;
    const r = span.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) continue;
    if (
      clientX >= r.left - spanHitPadX &&
      clientX <= r.right + spanHitPadX &&
      clientY >= r.top - spanHitPadY &&
      clientY <= r.bottom + spanHitPadY
    ) {
      candidateSpans.push(span);
      seenSpans.add(span);
    }
  }

  if (candidateSpans.length === 0) return null;

  const wordHitPadX = 6;
  const wordHitPadY = 8;
  let bestHit = null;
  let bestDistSq = Infinity;

  const range = document.createRange();

  for (const span of candidateSpans) {
    const walker = document.createTreeWalker(span, NodeFilter.SHOW_TEXT);
    let textNode;
    while ((textNode = walker.nextNode())) {
      const text = textNode.textContent || '';
      if (!text.trim()) continue;

      WORD_TOKEN_RE.lastIndex = 0;
      let match;
      while ((match = WORD_TOKEN_RE.exec(text)) !== null) {
        const word = match[0];
        if (word.length < 2 || word.length > 50 || !HAS_LETTERS_RE.test(word)) continue;

        const start = match.index;
        const end = start + word.length;
        try {
          range.setStart(textNode, start);
          range.setEnd(textNode, end);
        } catch {
          continue;
        }

        const clientRects = Array.from(range.getClientRects()).filter((r) => r.width > 1 && r.height > 1);
        if (clientRects.length === 0) continue;

        for (const r of clientRects) {
          const withinTolerance =
            clientX >= r.left - wordHitPadX &&
            clientX <= r.right + wordHitPadX &&
            clientY >= r.top - wordHitPadY &&
            clientY <= r.bottom + wordHitPadY;

          if (!withinTolerance) continue;

          const distSq = pointToRectDistanceSq(clientX, clientY, r);
          if (distSq < bestDistSq) {
            bestDistSq = distSq;
            bestHit = {
              word,
              span,
              clientRects,
              boundingRect: range.getBoundingClientRect(),
            };
            if (distSq === 0) break;
          }
        }
        if (bestDistSq === 0) break;
      }
      if (bestDistSq === 0) break;
    }
    if (bestDistSq === 0) break;
  }

  if (!bestHit) return null;

  const context = extractSurroundingSentence(bestHit.span, textLayerEl, bestHit.word);
  return {
    word: bestHit.word,
    context,
    clientRects: bestHit.clientRects,
    boundingRect: bestHit.boundingRect,
    textLayerEl,
  };
}

function renderSingleWordHighlight(textLayerEl, clientRects) {
  clearWordHighlights();
  if (!textLayerEl || !clientRects || clientRects.length === 0) return;

  const layerRect = textLayerEl.getBoundingClientRect();
  if (layerRect.width <= 0 || layerRect.height <= 0) return;

  const scaleX = layerRect.width / (textLayerEl.offsetWidth || layerRect.width);
  const scaleY = layerRect.height / (textLayerEl.offsetHeight || layerRect.height);

  for (const r of clientRects) {
    const padX = 2;
    const padY = 1;
    const relLeft = (r.left - layerRect.left) / scaleX - padX;
    const relTop = (r.top - layerRect.top) / scaleY - padY;
    const relW = r.width / scaleX + padX * 2;
    const relH = r.height / scaleY + padY * 2;

    const highlightEl = document.createElement('span');
    highlightEl.className = 'word-def-highlight';
    highlightEl.setAttribute('aria-hidden', 'true');
    highlightEl.style.left = `${relLeft}px`;
    highlightEl.style.top = `${relTop}px`;
    highlightEl.style.width = `${relW}px`;
    highlightEl.style.height = `${relH}px`;

    textLayerEl.appendChild(highlightEl);
    activeWordHighlightEls.push(highlightEl);
  }
}

function computeAnchorRect(boundingRect) {
  const viewerEl = viewerContainerRef.value;
  if (!viewerEl || !boundingRect) return null;
  const viewerRect = viewerEl.getBoundingClientRect();
  return {
    left: boundingRect.left - viewerRect.left,
    top: boundingRect.top - viewerRect.top,
    right: boundingRect.right - viewerRect.left,
    bottom: boundingRect.bottom - viewerRect.top,
    width: boundingRect.width,
    height: boundingRect.height,
    containerWidth: viewerRect.width,
    containerHeight: viewerRect.height,
  };
}

async function fetchWordDefinition(word, context) {
  if (wordDefAbortController) {
    try {
      wordDefAbortController.abort();
    } catch (e) {}
    wordDefAbortController = null;
  }

  const cacheKey = `${word.toLowerCase()}|${(context || '').toLowerCase().slice(0, 80)}`;
  if (sessionWordCache.has(cacheKey)) {
    wordDefLoading.value = false;
    wordDefError.value = '';
    wordDefResult.value = sessionWordCache.get(cacheKey);
    return;
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    wordDefLoading.value = false;
    wordDefResult.value = null;
    wordDefError.value = 'Check imong internet connection and try again.';
    return;
  }

  wordDefLoading.value = true;
  wordDefError.value = '';
  wordDefResult.value = null;

  const controller = new AbortController();
  wordDefAbortController = controller;

  try {
    const res = await api.post(
      '/dictionary/lookup',
      { word, context },
      { timeout: 9000, signal: controller.signal }
    );
    if (wordDefAbortController !== controller) return;

    const data = res?.data;
    if (data && typeof data === 'object') {
      wordDefResult.value = data;
      if (data.found) {
        sessionWordCache.set(cacheKey, data);
      }
    } else {
      wordDefResult.value = {
        found: false,
        word,
        message: 'Wala pay meaning available ani nga word.',
      };
    }
  } catch (err) {
    if (err?.name === 'CanceledError' || err?.name === 'AbortError' || err?.code === 'ERR_CANCELED') {
      return;
    }
    if (wordDefAbortController !== controller) return;

    const status = err?.response?.status;
    if (status === 400) {
      wordDefResult.value = {
        found: false,
        word,
        message: 'Wala pay meaning available ani nga word.',
      };
    } else if (status === 429) {
      wordDefError.value = 'Too many requests right now. Please try again in a moment.';
    } else {
      wordDefError.value = 'Check imong internet connection and try again.';
    }
  } finally {
    if (wordDefAbortController === controller) {
      wordDefLoading.value = false;
      wordDefAbortController = null;
    }
  }
}

function handleWordTap(hit) {
  if (!hit || !hit.word) return;
  cancelActiveWordSpeech();
  clearNativeTextSelection();
  hideTextToolbar();
  wordDefSelectedWord.value = hit.word;
  wordDefContext.value = hit.context || '';
  wordDefAnchorRect.value = computeAnchorRect(hit.boundingRect);
  renderSingleWordHighlight(hit.textLayerEl, hit.clientRects);
  wordDefOpen.value = true;
  fetchWordDefinition(hit.word, hit.context || '');
}

function retryWordDefinition() {
  if (!wordDefSelectedWord.value) return;
  fetchWordDefinition(wordDefSelectedWord.value, wordDefContext.value || '');
}

// Thumbnail Strip State & Pipeline
const thumbCanvasRefs = new Map();
const renderedThumbs = new Set();
const renderingThumbs = new Set();
const thumbQueue = [];
const activeThumbRenderTasks = new Map();
const thumbStatus = ref({});
const MAX_CONCURRENT_THUMBS = 2;
let runningThumbRenders = 0;
let thumbIntersectionObserver = null;
let scrollThumbRafId = null;
let isUserInteractingWithThumbTrack = false;
let userThumbInteractionTimer = null;

function setThumbCanvasRef(el, pageNum) {
  if (el) {
    thumbCanvasRefs.set(pageNum, el);
    if (pdfDoc.value && !renderedThumbs.has(pageNum) && !renderingThumbs.has(pageNum)) {
      if (thumbQueue.includes(pageNum)) {
        processThumbQueue();
      }
    }
  } else {
    thumbCanvasRefs.delete(pageNum);
  }
}

function onThumbTrackPointerDown() {
  isUserInteractingWithThumbTrack = true;
  if (userThumbInteractionTimer) clearTimeout(userThumbInteractionTimer);
}

function onThumbTrackPointerUp() {
  if (userThumbInteractionTimer) clearTimeout(userThumbInteractionTimer);
  userThumbInteractionTimer = setTimeout(() => {
    isUserInteractingWithThumbTrack = false;
  }, 800);
}

function onThumbnailClick(pageNumber) {
  if (pageNumber < 1 || pageNumber > totalPages.value) return;
  goToPage(pageNumber);
  scrollThumbnailIntoView(pageNumber);
  if (thumbStatus.value[pageNumber] === 'error') {
    queueThumbRender(pageNumber);
  }
}

function toggleThumbnails() {
  thumbnailsOpen.value = !thumbnailsOpen.value;
  if (thumbnailsOpen.value) {
    nextTick(() => {
      initThumbnailObserver();
      scrollThumbnailIntoView(currentPage.value);
      queueThumbRender(currentPage.value);
      if (currentPage.value > 1) queueThumbRender(currentPage.value - 1);
      if (currentPage.value < totalPages.value) queueThumbRender(currentPage.value + 1);
      if (viewMode.value === 'wide') {
        renderWidePage(currentPage.value);
      }
    });
  } else {
    if (viewMode.value === 'wide') {
      nextTick(() => {
        renderWidePage(currentPage.value);
      });
    }
  }
}

function scrollThumbnailIntoView(pageNumber) {
  if (viewMode.value !== 'wide' || !thumbnailsOpen.value || !thumbnailTrackRef.value) return;
  if (isUserInteractingWithThumbTrack) return;

  if (scrollThumbRafId) cancelAnimationFrame(scrollThumbRafId);
  scrollThumbRafId = requestAnimationFrame(() => {
    scrollThumbRafId = null;
    const track = thumbnailTrackRef.value;
    const thumbEl = document.getElementById(`thumb-item-${pageNumber}`);
    if (!track || !thumbEl) return;

    const trackRect = track.getBoundingClientRect();
    const thumbRect = thumbEl.getBoundingClientRect();

    const thumbLeft = thumbRect.left - trackRect.left + track.scrollLeft;
    const targetScrollLeft = thumbLeft - (trackRect.width / 2) + (thumbRect.width / 2);

    track.scrollTo({
      left: Math.max(0, targetScrollLeft),
      behavior: 'smooth'
    });
  });
}

function initThumbnailObserver() {
  if (thumbIntersectionObserver) {
    thumbIntersectionObserver.disconnect();
    thumbIntersectionObserver = null;
  }
  if (!thumbnailTrackRef.value) return;

  thumbIntersectionObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          const pageNum = parseInt(entry.target.getAttribute('data-thumb-page'), 10);
          if (pageNum && !renderedThumbs.has(pageNum)) {
            queueThumbRender(pageNum);
            if (pageNum + 1 <= totalPages.value && !renderedThumbs.has(pageNum + 1)) {
              queueThumbRender(pageNum + 1);
            }
            if (pageNum - 1 >= 1 && !renderedThumbs.has(pageNum - 1)) {
              queueThumbRender(pageNum - 1);
            }
          }
        }
      });
    },
    {
      root: thumbnailTrackRef.value,
      rootMargin: '0px 240px 0px 240px',
      threshold: 0.05
    }
  );

  nextTick(() => {
    for (let p = 1; p <= totalPages.value; p++) {
      const el = document.getElementById(`thumb-item-${p}`);
      if (el && thumbIntersectionObserver) {
        thumbIntersectionObserver.observe(el);
      }
    }
  });
}

function queueThumbRender(pageNum) {
  if (!pdfDoc.value || pageNum < 1 || pageNum > totalPages.value) return;
  if (renderedThumbs.has(pageNum) || renderingThumbs.has(pageNum)) return;

  if (!thumbQueue.includes(pageNum)) {
    if (Math.abs(pageNum - currentPage.value) <= 1) {
      thumbQueue.unshift(pageNum);
    } else {
      thumbQueue.push(pageNum);
    }
  }
  processThumbQueue();
}

async function processThumbQueue() {
  if (!pdfDoc.value) return;
  if (runningThumbRenders >= MAX_CONCURRENT_THUMBS) return;
  if (thumbQueue.length === 0) return;

  const pageNum = thumbQueue.shift();
  if (renderedThumbs.has(pageNum) || renderingThumbs.has(pageNum)) {
    processThumbQueue();
    return;
  }

  const canvas = thumbCanvasRefs.get(pageNum);
  if (!canvas) {
    if (thumbnailsOpen.value) {
      setTimeout(() => {
        if (!renderedThumbs.has(pageNum) && !renderingThumbs.has(pageNum) && !thumbQueue.includes(pageNum)) {
          thumbQueue.push(pageNum);
          processThumbQueue();
        }
      }, 50);
    }
    processThumbQueue();
    return;
  }

  runningThumbRenders++;
  renderingThumbs.add(pageNum);

  try {
    await renderThumbnailPage(pageNum);
  } finally {
    renderingThumbs.delete(pageNum);
    runningThumbRenders--;
    processThumbQueue();
  }
}

async function renderThumbnailPage(pageNum) {
  if (!pdfDoc.value) return;
  const canvas = thumbCanvasRefs.get(pageNum);
  if (!canvas) return;

  thumbStatus.value[pageNum] = 'loading';

  let page = null;
  try {
    page = await pdfDoc.value.getPage(pageNum);
    const unscaledViewport = page.getViewport({ scale: 1.0 });

    const isMobile = typeof window !== 'undefined' && window.innerWidth <= 600;
    const maxW = isMobile ? 48 : 62;
    const maxH = isMobile ? 64 : 82;

    const scaleW = maxW / unscaledViewport.width;
    const scaleH = maxH / unscaledViewport.height;
    const fitScale = Math.min(scaleW, scaleH);
    const scale = Math.max(0.08, fitScale);

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const renderViewport = page.getViewport({ scale: scale * dpr });
    const displayViewport = page.getViewport({ scale: scale });

    canvas.width = Math.floor(renderViewport.width);
    canvas.height = Math.floor(renderViewport.height);
    canvas.style.width = `${Math.floor(displayViewport.width)}px`;
    canvas.style.height = `${Math.floor(displayViewport.height)}px`;

    const ctx = canvas.getContext('2d');
    const renderTask = page.render({
      canvasContext: ctx,
      viewport: renderViewport
    });
    activeThumbRenderTasks.set(pageNum, renderTask);

    await renderTask.promise;

    renderedThumbs.add(pageNum);
    thumbStatus.value[pageNum] = 'ready';
  } catch (err) {
    if (err?.name === 'RenderingCancelledException') {
      return;
    }
    console.warn(`[MockPdfViewer] Thumbnail render error on page ${pageNum}:`, err);
    thumbStatus.value[pageNum] = 'error';
  } finally {
    activeThumbRenderTasks.delete(pageNum);
    if (page) {
      try {
        page.cleanup();
      } catch (e) {}
    }
  }
}

function cancelAllThumbnailRenders() {
  thumbQueue.length = 0;
  for (const [, task] of activeThumbRenderTasks.entries()) {
    try {
      task.cancel();
    } catch (e) {}
  }
  activeThumbRenderTasks.clear();
  renderingThumbs.clear();
  runningThumbRenders = 0;
}

// 2D Pan Offset for Zoomed View
const panX = ref(0);
const panY = ref(0);

function resetPan() {
  panX.value = 0;
  panY.value = 0;
}

// First-use pinch-to-zoom gesture guide (auto-hides after 5 seconds)
const showPinchHint = ref(false);
let pinchHintTimer = null;
try {
  showPinchHint.value = !localStorage.getItem('als_pdf_pinch_hint_dismissed');
} catch (e) {
  showPinchHint.value = true;
}

function startPinchHintAutoHide() {
  if (pinchHintTimer) {
    clearTimeout(pinchHintTimer);
    pinchHintTimer = null;
  }
  if (!showPinchHint.value) return;
  pinchHintTimer = setTimeout(() => {
    dismissPinchHint();
  }, 5000);
}

function dismissPinchHint() {
  if (pinchHintTimer) {
    clearTimeout(pinchHintTimer);
    pinchHintTimer = null;
  }
  showPinchHint.value = false;
  try {
    localStorage.setItem('als_pdf_pinch_hint_dismissed', 'true');
  } catch (e) {}
}

// Floating Page Indicator auto-hide state (2 seconds of inactivity)
const showFloatingPageIndicator = ref(false);
let floatingPageIndicatorTimer = null;

function showFloatingIndicatorWithAutoHide() {
  if (loading.value || error.value) return;
  showFloatingPageIndicator.value = true;
  if (floatingPageIndicatorTimer) {
    clearTimeout(floatingPageIndicatorTimer);
    floatingPageIndicatorTimer = null;
  }
  floatingPageIndicatorTimer = setTimeout(() => {
    showFloatingPageIndicator.value = false;
    floatingPageIndicatorTimer = null;
  }, 2000);
}

function hideFloatingIndicator() {
  if (floatingPageIndicatorTimer) {
    clearTimeout(floatingPageIndicatorTimer);
    floatingPageIndicatorTimer = null;
  }
  showFloatingPageIndicator.value = false;
}

let lastToggleTime = 0;
function toggleControls() {
  if (loading.value || error.value) return;
  const now = Date.now();
  if (now - lastToggleTime < 350) {
    return;
  }
  lastToggleTime = now;

  // Capture current reading anchor in Long Strip mode as a safeguard
  const savedScrollTop = viewMode.value === 'long' && longStripContainerRef.value
    ? longStripContainerRef.value.scrollTop
    : null;

  controlsVisible.value = !controlsVisible.value;

  if (!controlsVisible.value) {
    showFloatingIndicatorWithAutoHide();
  } else {
    hideFloatingIndicator();
  }

  if (showPinchHint.value) {
    dismissPinchHint();
  }

  // Restore exact scroll position if browser attempted any layout shift
  if (savedScrollTop !== null && longStripContainerRef.value) {
    nextTick(() => {
      if (longStripContainerRef.value && Math.abs(longStripContainerRef.value.scrollTop - savedScrollTop) > 1) {
        longStripContainerRef.value.scrollTop = savedScrollTop;
      }
    });
  } else if (viewMode.value === 'wide' && zoomScale.value <= 1.02) {
    nextTick(() => {
      renderWidePage(currentPage.value);
    });
  }
}

// Canvas & Page Render Tracking
const longCanvasRefs = new Map();
const longTextRefs = new Map();
const renderedPages = new Set();
const renderingPages = new Set();
const activeRenderTasks = new WeakMap();
const activeTextLayerTasks = new WeakMap();
let currentLoadingTask = null;
let intersectionObserver = null;
let resizeObserver = null;
let resizeTimer = null;
let lastBodyWidth = 0;
let lastBodyHeight = 0;
let orientationTimer = null;

function setLongCanvasRef(el, pageNum) {
  if (el) longCanvasRefs.set(pageNum, el);
  else longCanvasRefs.delete(pageNum);
}

function setLongTextRef(el, pageNum) {
  if (el) longTextRefs.set(pageNum, el);
  else longTextRefs.delete(pageNum);
}

// ============================================================
// UNIFIED GESTURE HANDLING: TAP vs SWIPE vs PINCH & PAN
// Single authoritative touch pinch state machine (no competing pointer/touch handlers)
// ============================================================
const activePointers = new Map();
let pointerStartX = 0;
let pointerStartY = 0;
let pointerStartTime = 0;
let pointerStartScrollTop = 0;
let pointerMoved = false;
let isMultiTouch = false;
let isPinching = false;
let lastPinchEndTime = 0;
let lastPointerPanX = 0;
let lastPointerPanY = 0;
// Require lifting all fingers after a 2-finger pinch before 1-finger pan/tap resumes
// (prevents sudden jumps when releasing one finger before the other)
let waitForAllTouchesEnd = false;

function isInteractiveElement(target) {
  if (!target || !(target instanceof Element)) return false;
  return Boolean(
    target.closest('button, a, input, select, .wide-nav-arrow, .tap-hint-pill, .immersive-post-test-btn, .immersive-page-pill, .wide-thumbnail-dock, .viewer-controls-bar, .viewer-top-bar, .viewer-bottom-bar, .viewer-top-overlay, .viewer-bottom-overlay, .pdf-text-selection-toolbar, .word-def-surface')
  );
}

function handlePointerDown(e) {
  if (isInteractiveElement(e.target)) {
    return;
  }

  // Record active pointer
  activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType });

  if (activePointers.size === 1) {
    pointerStartX = e.clientX;
    pointerStartY = e.clientY;
    lastPointerPanX = e.clientX;
    lastPointerPanY = e.clientY;
    pointerStartTime = Date.now();
    pointerMoved = false;
    isMultiTouch = false;
    isPinching = false;

    if (viewMode.value === 'long' && longStripContainerRef.value) {
      pointerStartScrollTop = longStripContainerRef.value.scrollTop;
    }
  } else {
    // 2+ pointers: handled exclusively by native touch pinch listeners (never compete here)
    isMultiTouch = true;
    pointerMoved = true;
  }
}

function handlePointerMove(e) {
  if (!activePointers.has(e.pointerId)) return;
  activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType });

  // Never pan or detect tap while a pinch is active or waiting for remaining finger to lift
  if (isTouchPinching || isPinching || isMultiTouch || waitForAllTouchesEnd || activePointers.size > 1) {
    return;
  }

  const currentX = e.clientX;
  const currentY = e.clientY;
  const dist = Math.hypot(currentX - pointerStartX, currentY - pointerStartY);

  // Dynamic threshold: 14px for touch/pen (accommodates finger contact shift), 8px for mouse
  const moveThreshold = e.pointerType === 'mouse' ? 8 : 14;
  if (dist > moveThreshold) {
    pointerMoved = true;
  }

  // In Long Strip, verify if container scroll offset moved
  if (viewMode.value === 'long' && longStripContainerRef.value) {
    if (Math.abs(longStripContainerRef.value.scrollTop - pointerStartScrollTop) > 6) {
      pointerMoved = true;
    }
  }

  // 1-finger panning support when zoomed in Wide Strip
  if (viewMode.value === 'wide' && zoomScale.value > 1.02) {
    const dx = currentX - lastPointerPanX;
    const dy = currentY - lastPointerPanY;
    lastPointerPanX = currentX;
    lastPointerPanY = currentY;

    const bounded = clampWidePan(panX.value + dx, panY.value + dy, zoomScale.value);
    panX.value = bounded.x;
    panY.value = bounded.y;

    if (e.cancelable) {
      e.preventDefault();
    }
  }
}

function handlePointerUp(e) {
  const hadPointer = activePointers.has(e.pointerId);
  activePointers.delete(e.pointerId);

  if (activePointers.size === 0) {
    isPinching = false;
  }

  if (isTouchPinching || waitForAllTouchesEnd) {
    return;
  }

  // Prevent tap/swipe detection immediately after a pinch gesture
  if (Date.now() - lastPinchEndTime < 420) {
    return;
  }

  // If multi-touch was active or target is interactive, do not trigger tap
  if (isMultiTouch || isInteractiveElement(e.target)) {
    return;
  }

  if (!hadPointer) return;

  const elapsed = Date.now() - pointerStartTime;

  // In Long Strip, check if the container scrolled during the pointer
  if (viewMode.value === 'long' && longStripContainerRef.value) {
    if (Math.abs(longStripContainerRef.value.scrollTop - pointerStartScrollTop) > 6) {
      pointerMoved = true;
    }
  }

  const dist = Math.hypot(e.clientX - pointerStartX, e.clientY - pointerStartY);
  const maxTapDist = e.pointerType === 'mouse' ? 8 : 14;

  // In interactive word-tap mode, always clear any stray native browser selection
  // instead of blocking taps or allowing Chrome's Copy / Contextual Search menus.
  if (isWordDefinitionEnabled.value) {
    clearNativeTextSelection();
  } else {
    const currentSel = window.getSelection();
    const hasTextSelected = currentSel && !currentSel.isCollapsed && currentSel.toString().trim().length > 0;
    if (hasTextSelected) {
      return;
    }

    // If text toolbar was visible and user tapped away, dismiss toolbar cleanly without toggling controls
    if (isTextToolbarVisible.value) {
      clearTextSelection();
      return;
    }
  }

  // 1. Clean tap detection: moved within tap threshold and released under 450ms
  if (!pointerMoved && dist < maxTapDist && elapsed < 450) {
    // Check if learner tapped an individual word inside the PDF text layer
    if (isWordDefinitionEnabled.value) {
      const wordHit = extractWordAtPoint(e.clientX, e.clientY, e.target);
      if (wordHit) {
        handleWordTap(wordHit);
        return;
      }
      // If a definition popup is open and learner tapped an empty area, close it without toggling controls
      if (wordDefOpen.value) {
        closeWordDefinition();
        return;
      }
    }

    toggleControls();
    return;
  }

  // 2. Wide Strip horizontal swipe when not zoomed in
  if (viewMode.value === 'wide' && zoomScale.value <= 1.02 && activePointers.size === 0) {
    const deltaX = e.clientX - pointerStartX;
    const deltaY = e.clientY - pointerStartY;

    // Horizontal swipe threshold: > 40px and predominantly horizontal
    if (Math.abs(deltaX) > 40 && Math.abs(deltaX) > Math.abs(deltaY) * 1.3 && elapsed < 650) {
      if (deltaX < 0 && currentPage.value < totalPages.value) {
        goToPage(currentPage.value + 1);
      } else if (deltaX > 0 && currentPage.value > 1) {
        goToPage(currentPage.value - 1);
      }
    }
  }
}

function handlePointerCancel(e) {
  activePointers.delete(e.pointerId);
  if (activePointers.size === 0) {
    isPinching = false;
  }
  // When browser cancels the pointer (e.g. native scroll in Long Strip), treat as moved
  pointerMoved = true;
}

// ============================================================
// NATURAL PINCH-TO-ZOOM (SINGLE rAF STATE MACHINE + CTRL+WHEEL)
// Anchored strictly to initial gesture state -> zero jitter, zero drift
// ============================================================
let isTouchPinching = false;
let pinchAnchor = null; // Captured ONCE when 2 fingers land
let pendingPinchSample = null; // Latest { dist, midX, midY }
let pinchRafId = null;

function clampZoom(scale) {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(scale * 1000) / 1000));
}

function clampWidePan(nextPanX, nextPanY, scale) {
  if (scale <= 1.01) {
    return { x: 0, y: 0 };
  }
  const viewW = bodyRef.value?.clientWidth || window.innerWidth;
  const viewH = bodyRef.value?.clientHeight || window.innerHeight;
  const baseW = wideBaseSize.value.width || viewW;
  const baseH = wideBaseSize.value.height || viewH;
  const scaledW = baseW * scale;
  const scaledH = baseH * scale;
  const maxPanX = Math.max(0, (scaledW - viewW) / 2);
  const maxPanY = Math.max(0, (scaledH - viewH) / 2);
  return {
    x: Math.max(-maxPanX, Math.min(maxPanX, nextPanX)),
    y: Math.max(-maxPanY, Math.min(maxPanY, nextPanY)),
  };
}

/**
 * Commit a single rAF-synchronized pinch frame computed purely from the gesture's
 * initial anchor (zero incremental drift, zero stale scrollTop feedback loops).
 */
function commitPinchFrame() {
  pinchRafId = null;
  if (!isTouchPinching || !pinchAnchor || !pendingPinchSample) return;

  const { dist, midX, midY } = pendingPinchSample;
  if (pinchAnchor.startDist <= 10) return;

  const nextScale = clampZoom(pinchAnchor.startScale * (dist / pinchAnchor.startDist));
  const scaleRatio = nextScale / pinchAnchor.startScale;

  if (viewMode.value === 'long' && longStripContainerRef.value) {
    const container = longStripContainerRef.value;
    const focalX = midX - pinchAnchor.rectLeft;
    const focalY = midY - pinchAnchor.rectTop;

    zoomScale.value = nextScale;

    // Wait for Vue to apply updated .long-page-stage widths/heights, then anchor scroll exact to the pixel
    nextTick(() => {
      if (!longStripContainerRef.value) return;
      const targetScrollLeft = Math.max(0, pinchAnchor.startContentX * scaleRatio - focalX);
      const targetScrollTop = Math.max(0, pinchAnchor.startContentY * scaleRatio - focalY);
      container.scrollLeft = targetScrollLeft;
      container.scrollTop = targetScrollTop;
    });
  } else if (viewMode.value === 'wide') {
    const curOffsetX = midX - pinchAnchor.centerX;
    const curOffsetY = midY - pinchAnchor.centerY;

    const rawPanX = pinchAnchor.startPanX * scaleRatio + curOffsetX - pinchAnchor.startOffsetX * scaleRatio;
    const rawPanY = pinchAnchor.startPanY * scaleRatio + curOffsetY - pinchAnchor.startOffsetY * scaleRatio;
    const bounded = clampWidePan(rawPanX, rawPanY, nextScale);

    panX.value = bounded.x;
    panY.value = bounded.y;
    zoomScale.value = nextScale;
    if (nextScale <= 1.01) {
      resetPan();
    }
  } else {
    zoomScale.value = nextScale;
  }
}

/**
 * Point-anchored zoom used by desktop Ctrl + Mouse Wheel / trackpad pinch.
 */
function applyWheelZoomAtPoint(nextScale, clientX, clientY) {
  const prevScale = zoomScale.value;
  const clamped = clampZoom(nextScale);
  if (Math.abs(clamped - prevScale) < 0.002) return;

  if (wordDefOpen.value) closeWordDefinition();
  if (showPinchHint.value) dismissPinchHint();

  const ratio = clamped / prevScale;

  if (viewMode.value === 'long' && longStripContainerRef.value) {
    const container = longStripContainerRef.value;
    const rect = container.getBoundingClientRect();
    const focalX = clientX - rect.left;
    const focalY = clientY - rect.top;
    const contentX = container.scrollLeft + focalX;
    const contentY = container.scrollTop + focalY;

    zoomScale.value = clamped;
    nextTick(() => {
      if (!longStripContainerRef.value) return;
      container.scrollLeft = Math.max(0, contentX * ratio - focalX);
      container.scrollTop = Math.max(0, contentY * ratio - focalY);
    });
  } else if (viewMode.value === 'wide') {
    const stage = bodyRef.value || wideStageRef.value;
    if (stage) {
      const rect = stage.getBoundingClientRect();
      const offsetX = clientX - (rect.left + rect.width / 2);
      const offsetY = clientY - (rect.top + rect.height / 2);
      const bounded = clampWidePan(
        panX.value * ratio - offsetX * (ratio - 1),
        panY.value * ratio - offsetY * (ratio - 1),
        clamped
      );
      panX.value = bounded.x;
      panY.value = bounded.y;
    }
    zoomScale.value = clamped;
    if (clamped <= 1.01) resetPan();
  } else {
    zoomScale.value = clamped;
  }
}

function scheduleCrispZoomRerender(delayMs = 200) {
  if (pinchRafId) {
    cancelAnimationFrame(pinchRafId);
    pinchRafId = null;
  }
  if (zoomRerenderTimer) {
    clearTimeout(zoomRerenderTimer);
    zoomRerenderTimer = null;
  }
  zoomRerenderTimer = setTimeout(() => {
    zoomRerenderTimer = null;
    if (loading.value || !pdfDoc.value || isPinching || isTouchPinching) return;

    if (viewMode.value === 'long') {
      const p = currentPage.value;
      const pagesToRefresh = [p];
      if (p > 1) pagesToRefresh.push(p - 1);
      if (p < totalPages.value) pagesToRefresh.push(p + 1);

      for (const pageNum of pagesToRefresh) {
        const renderedZ = longPageRenderedZoom.value[pageNum] || 1.0;
        if (Math.abs(renderedZ - zoomScale.value) >= 0.05) {
          renderLongPage(pageNum, true);
        }
      }
    } else if (viewMode.value === 'wide') {
      if (Math.abs(wideRenderedZoom.value - zoomScale.value) >= 0.05) {
        renderWidePage(currentPage.value);
      }
    }
  }, delayMs);
}

function finalizeZoomGesture() {
  // Never forcibly snap or recenter the user's chosen zoom/position;
  // only reset pan when zoomed all the way back to default <= 1.01.
  if (zoomScale.value <= 1.01) {
    resetPan();
  }
  scheduleCrispZoomRerender(160);
}

// Native Touch Pinch Handlers (single authoritative pinch engine for Android Chrome & iOS Safari)
function handleTouchStart(e) {
  if (!e.touches) return;

  // If 2 fingers land on the PDF, start a clean anchored pinch gesture
  if (e.touches.length === 2) {
    if (isInteractiveElement(e.target)) return;

    if (wordDefOpen.value) closeWordDefinition();
    if (showPinchHint.value) dismissPinchHint();
    if (zoomRerenderTimer) {
      clearTimeout(zoomRerenderTimer);
      zoomRerenderTimer = null;
    }

    isTouchPinching = true;
    isMultiTouch = true;
    waitForAllTouchesEnd = true;
    pointerMoved = true;

    const t0 = e.touches[0];
    const t1 = e.touches[1];
    const startDist = Math.hypot(t0.clientX - t1.clientX, t0.clientY - t1.clientY);
    const startMidX = (t0.clientX + t1.clientX) / 2;
    const startMidY = (t0.clientY + t1.clientY) / 2;

    if (viewMode.value === 'long' && longStripContainerRef.value) {
      const container = longStripContainerRef.value;
      const rect = container.getBoundingClientRect();
      pinchAnchor = {
        startDist,
        startScale: zoomScale.value,
        rectLeft: rect.left,
        rectTop: rect.top,
        startContentX: container.scrollLeft + (startMidX - rect.left),
        startContentY: container.scrollTop + (startMidY - rect.top),
      };
    } else {
      const stage = bodyRef.value || wideStageRef.value;
      const rect = stage ? stage.getBoundingClientRect() : { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      pinchAnchor = {
        startDist,
        startScale: zoomScale.value,
        centerX,
        centerY,
        startOffsetX: startMidX - centerX,
        startOffsetY: startMidY - centerY,
        startPanX: panX.value,
        startPanY: panY.value,
      };
    }

    pendingPinchSample = { dist: startDist, midX: startMidX, midY: startMidY };

    if (e.cancelable) {
      e.preventDefault();
    }
  }
}

function handleTouchMove(e) {
  if (!e.touches) return;

  // Block stray 1-finger movement while waiting for the remaining finger of a pinch to lift
  if (waitForAllTouchesEnd && e.touches.length < 2) {
    if (e.cancelable) e.preventDefault();
    return;
  }

  if (!isTouchPinching || e.touches.length < 2) return;

  const t0 = e.touches[0];
  const t1 = e.touches[1];
  pendingPinchSample = {
    dist: Math.hypot(t0.clientX - t1.clientX, t0.clientY - t1.clientY),
    midX: (t0.clientX + t1.clientX) / 2,
    midY: (t0.clientY + t1.clientY) / 2,
  };

  if (!pinchRafId) {
    pinchRafId = requestAnimationFrame(commitPinchFrame);
  }

  if (e.cancelable) {
    e.preventDefault();
  }
}

function handleTouchEnd(e) {
  const remaining = e.touches ? e.touches.length : 0;

  if (isTouchPinching && remaining < 2) {
    if (pinchRafId) {
      cancelAnimationFrame(pinchRafId);
      pinchRafId = null;
    }
    // Commit final sample if any
    if (pinchAnchor && pendingPinchSample) {
      commitPinchFrame();
    }
    isTouchPinching = false;
    pinchAnchor = null;
    pendingPinchSample = null;
    lastPinchEndTime = Date.now();
    pointerMoved = true;
    finalizeZoomGesture();
  }

  // Only re-enable 1-finger panning/tapping once ALL fingers have lifted
  if (remaining === 0) {
    waitForAllTouchesEnd = false;
    isMultiTouch = false;
  }
}

// Desktop Ctrl + Mouse Wheel & Trackpad Pinch Support (scoped to PDF viewer)
function handleViewerWheel(e) {
  if (!e.ctrlKey && !e.metaKey) return;
  if (loading.value || !!error.value || !pdfDoc.value) return;

  e.preventDefault();

  // Smooth exponential zoom delta so both mouse wheel notches and trackpad pinch feel natural
  const delta = -e.deltaY;
  const zoomFactor = Math.exp(delta * 0.0022);
  applyWheelZoomAtPoint(zoomScale.value * zoomFactor, e.clientX, e.clientY);
  scheduleCrispZoomRerender(200);
}

// ============================================================
// TEXT SELECTION & COPY TOOLBAR
// ============================================================
async function copySelectedText() {
  if (!currentSelectedText.value) return;
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(currentSelectedText.value);
    } else {
      const textArea = document.createElement('textarea');
      textArea.value = currentSelectedText.value;
      textArea.style.position = 'fixed';
      textArea.style.opacity = '0';
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
    }
    copySuccess.value = true;
    if (copyTimeout) clearTimeout(copyTimeout);
    copyTimeout = setTimeout(() => {
      copySuccess.value = false;
    }, 1800);
  } catch (err) {
    console.error('Failed to copy text to clipboard:', err);
  }
}

function updateTextSelectionToolbar() {
  if (isWordDefinitionEnabled.value || loading.value || !!error.value || !pdfDoc.value) {
    hideTextToolbar();
    return;
  }

  const selection = window.getSelection();
  if (!selection || selection.isCollapsed || !selection.rangeCount) {
    hideTextToolbar();
    return;
  }

  const selectedText = selection.toString().trim();
  if (!selectedText) {
    hideTextToolbar();
    return;
  }

  const range = selection.getRangeAt(0);

  // Validate that selection is inside a PDF page text layer
  const container = range.commonAncestorContainer.nodeType === Node.ELEMENT_NODE
    ? range.commonAncestorContainer
    : range.commonAncestorContainer.parentElement;

  if (!container || !container.closest('.textLayer')) {
    hideTextToolbar();
    return;
  }

  const rects = range.getClientRects();
  if (!rects || rects.length === 0) {
    hideTextToolbar();
    return;
  }

  const primaryRect = rects[0];
  const lastRect = rects[rects.length - 1];
  const bounding = range.getBoundingClientRect();

  if (bounding.width === 0 && bounding.height === 0) {
    hideTextToolbar();
    return;
  }

  // If selection is scrolled completely out of the viewport, hide the toolbar
  if (bounding.bottom < 40 || bounding.top > window.innerHeight - 40) {
    hideTextToolbar();
    return;
  }

  const toolbarEl = document.querySelector('.pdf-text-selection-toolbar');
  const toolbarWidth = toolbarEl ? toolbarEl.offsetWidth : 96;
  const toolbarHeight = toolbarEl ? toolbarEl.offsetHeight : 38;

  // Horizontal position: Center relative to the first selected line or selection bounding rect
  const targetCenterX = (primaryRect.left + primaryRect.right) / 2;
  let left = targetCenterX - toolbarWidth / 2;
  left = Math.max(12, Math.min(window.innerWidth - toolbarWidth - 12, left));

  // Vertical placement: default 10px above the first selected line
  let top = primaryRect.top - toolbarHeight - 10;

  // If too close to viewport top or under top overlay bar (less than 72px from top),
  // place 10px below the LAST selected line so it never covers the selected words!
  if (top < 72) {
    top = lastRect.bottom + 10;
  }

  // Ensure fully within vertical viewport bounds
  top = Math.max(12, Math.min(window.innerHeight - toolbarHeight - 12, top));

  currentSelectedText.value = selectedText;
  textToolbarPosition.value = {
    left: Math.round(left),
    top: Math.round(top)
  };
  isTextToolbarVisible.value = true;
}

function hideTextToolbar() {
  if (isTextToolbarVisible.value) {
    isTextToolbarVisible.value = false;
  }
}

function clearTextSelection() {
  hideTextToolbar();
  currentSelectedText.value = '';
  try {
    const sel = window.getSelection();
    if (sel && !sel.isCollapsed) {
      sel.removeAllRanges();
    }
  } catch (e) {}
}

function handleSelectionChange() {
  if (selectionCheckTimer) clearTimeout(selectionCheckTimer);
  selectionCheckTimer = setTimeout(() => {
    updateTextSelectionToolbar();
  }, 60);
}

function onPointerSelectionEnd() {
  setTimeout(() => {
    updateTextSelectionToolbar();
  }, 30);
}

// Fullscreen Browser API with vendor prefix support & graceful fallback
function toggleFullscreen() {
  const isCurrentlyFullscreen = !!(document.fullscreenElement || document.webkitFullscreenElement);
  if (!isCurrentlyFullscreen) {
    const el = viewerContainerRef.value || document.documentElement;
    if (el.requestFullscreen) {
      el.requestFullscreen().catch(() => {
        isFullscreen.value = !isFullscreen.value;
      });
      isFullscreen.value = true;
    } else if (el.webkitRequestFullscreen) {
      el.webkitRequestFullscreen();
      isFullscreen.value = true;
    } else {
      isFullscreen.value = !isFullscreen.value;
    }
  } else {
    if (document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    } else if (document.webkitExitFullscreen) {
      document.webkitExitFullscreen();
    }
    isFullscreen.value = false;
  }
}

function onFullscreenChange() {
  isFullscreen.value = !!(document.fullscreenElement || document.webkitFullscreenElement);
}

// ============================================================
// DOWNLOAD PDF MODULE (Original Teacher-Uploaded PDF)
// ============================================================
function getReadableDownloadFilename() {
  if (props.downloadFileName && props.downloadFileName.toLowerCase().endsWith('.pdf')) {
    return props.downloadFileName;
  }

  const rawTitle = String(props.title || 'Learning_Module')
    .trim()
    .replace(/\.pdf$/i, '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');

  const rawStrand = String(props.subtitle || props.code || '')
    .trim()
    .toUpperCase();
  const lsMatch = rawStrand.match(/^LS\d+/i);
  const cleanStrand = lsMatch
    ? lsMatch[0].toUpperCase()
    : rawStrand.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_+|_+$/g, '');

  const baseTitle = rawTitle || 'Learning_Module';
  if (
    cleanStrand &&
    !baseTitle.toUpperCase().endsWith(`_${cleanStrand}`) &&
    baseTitle.toUpperCase() !== cleanStrand
  ) {
    return `${baseTitle}_${cleanStrand}.pdf`;
  }
  return `${baseTitle}.pdf`;
}

function extractFilenameFromHeaders(headers) {
  const disposition = headers?.['content-disposition'] || headers?.['Content-Disposition'];
  if (!disposition) return null;

  const utf8Match = disposition.match(/filename\*=UTF-8''([^;\s]+)/i);
  if (utf8Match && utf8Match[1]) {
    try {
      return decodeURIComponent(utf8Match[1]);
    } catch {
      return utf8Match[1];
    }
  }

  const quotedMatch = disposition.match(/filename="([^"]+)"/i);
  if (quotedMatch && quotedMatch[1]) {
    return quotedMatch[1];
  }

  const plainMatch = disposition.match(/filename=([^;\s]+)/i);
  if (plainMatch && plainMatch[1]) {
    return plainMatch[1].replace(/^["']|["']$/g, '');
  }

  return null;
}

function showDownloadErrorMsg(message) {
  downloadError.value = message;
  if (downloadErrorTimer) {
    clearTimeout(downloadErrorTimer);
  }
  downloadErrorTimer = setTimeout(() => {
    downloadError.value = '';
  }, 7000);
}

async function handleDownloadPdf() {
  if (isDownloading.value) return;

  isDownloading.value = true;
  downloadError.value = '';

  try {
    let pdfBlob = null;
    let resolvedFileName = getReadableDownloadFilename();

    if (props.moduleId) {
      const response = await api.get(`/modules/${props.moduleId}/download`, {
        responseType: 'blob',
        timeout: 60000
      });

      const contentType = String(response.headers?.['content-type'] || response.data?.type || '').toLowerCase();
      if (contentType.includes('application/json')) {
        const text = await response.data.text();
        let parsed = null;
        try {
          parsed = JSON.parse(text);
        } catch {}
        throw new Error(parsed?.error || 'Unable to download PDF module.');
      }

      const headerFileName = extractFilenameFromHeaders(response.headers);
      if (headerFileName) {
        resolvedFileName = headerFileName;
      }

      pdfBlob = new Blob([response.data], { type: 'application/pdf' });
    } else if (props.pdfUrl) {
      const res = await fetch(props.pdfUrl, { credentials: 'include' });
      if (!res.ok) {
        throw new Error('Failed to download PDF file.');
      }
      const rawBlob = await res.blob();
      pdfBlob = new Blob([rawBlob], { type: 'application/pdf' });
    } else {
      throw new Error('No PDF file is available for this module.');
    }

    if (!pdfBlob || pdfBlob.size === 0) {
      throw new Error('The downloaded PDF file is empty or unavailable.');
    }

    if (window.navigator && typeof window.navigator.msSaveOrOpenBlob === 'function') {
      window.navigator.msSaveOrOpenBlob(pdfBlob, resolvedFileName);
    } else {
      const blobUrl = URL.createObjectURL(pdfBlob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.setAttribute('download', resolvedFileName);
      link.rel = 'noopener';
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setTimeout(() => {
        URL.revokeObjectURL(blobUrl);
      }, 15000);
    }
  } catch (err) {
    let errorMessage = 'Failed to download PDF module. Please check your connection and try again.';

    if (err?.response?.data instanceof Blob) {
      try {
        const errText = await err.response.data.text();
        const errJson = JSON.parse(errText);
        if (errJson?.error) {
          errorMessage = errJson.error;
        }
      } catch {}
    } else if (err?.response?.data?.error) {
      errorMessage = err.response.data.error;
    } else if (err?.message && !err.message.startsWith('Request failed')) {
      errorMessage = err.message;
    }

    showDownloadErrorMsg(errorMessage);
  } finally {
    isDownloading.value = false;
  }
}

// ============================================================
// PDF LOADING & RENDERING
// ============================================================
async function loadPdfDocument() {
  if (!props.pdfUrl) return;

  closeWordDefinition();
  loading.value = true;
  error.value = null;
  renderedPages.clear();
  renderingPages.clear();
  longPageBaseSizes.value = {};
  longPageRenderedZoom.value = {};
  wideRenderedZoom.value = 1.0;
  zoomScale.value = 1.0;
  resetPan();

  // Cancel prior thumbnail rendering and clear state
  cancelAllThumbnailRenders();
  renderedThumbs.clear();
  thumbStatus.value = {};
  thumbCanvasRefs.clear();
  if (thumbIntersectionObserver) {
    thumbIntersectionObserver.disconnect();
    thumbIntersectionObserver = null;
  }

  // Cancel prior loading task if still running
  if (currentLoadingTask) {
    try {
      currentLoadingTask.destroy();
    } catch (e) {}
    currentLoadingTask = null;
  }

  // Destroy prior PDF document to free resources
  if (pdfDoc.value) {
    try {
      pdfDoc.value.destroy();
    } catch (e) {}
    pdfDoc.value = null;
  }

  try {
    let doc = null;
    try {
      const loadingTask = pdfjsLib.getDocument({
        url: props.pdfUrl,
        cMapUrl: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/cmaps/',
        cMapPacked: true,
        standardFontDataUrl: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/standard_fonts/'
      });
      currentLoadingTask = loadingTask;
      doc = await loadingTask.promise;
      currentLoadingTask = null;
    } catch (primaryErr) {
      if (primaryErr?.name === 'RenderingCancelledException') throw primaryErr;
      currentLoadingTask = null;
      if (!props.moduleId) {
        throw primaryErr;
      }
      // Fallback: fetch authenticated PDF binary directly via backend /api/modules/:id/download
      const fallbackRes = await api.get(`/modules/${props.moduleId}/download`, {
        responseType: 'arraybuffer',
        timeout: 60000
      });
      const pdfBytes = new Uint8Array(fallbackRes.data);
      const fallbackTask = pdfjsLib.getDocument({
        data: pdfBytes,
        cMapUrl: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/cmaps/',
        cMapPacked: true,
        standardFontDataUrl: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/standard_fonts/'
      });
      currentLoadingTask = fallbackTask;
      doc = await fallbackTask.promise;
      currentLoadingTask = null;
    }

    // Retrieve aspect ratio of first page for zero-shift slot sizing
    try {
      const firstPage = await doc.getPage(1);
      const vp = firstPage.getViewport({ scale: 1.0 });
      if (vp && vp.width > 0 && vp.height > 0) {
        pageAspectRatio.value = vp.height / vp.width;
      }
    } catch (e) {
      console.warn('Could not read page aspect ratio:', e);
    }

    // Use markRaw to ensure PDFDocumentProxy is never wrapped in a Vue reactive proxy
    pdfDoc.value = markRaw(doc);
    totalPages.value = doc.numPages;

    const targetPage = Math.max(1, Math.min(Number(props.initialPage) || 1, totalPages.value));
    currentPage.value = targetPage;
    isRestoringPage.value = true;

    loading.value = false;
    await nextTick();

    if (viewMode.value === 'long') {
      scrollToLongPage(targetPage, true);
      renderLongPage(targetPage);
      if (targetPage > 1) renderLongPage(targetPage - 1);
      if (targetPage < totalPages.value) renderLongPage(targetPage + 1);
      recordPageReached(targetPage);

      await nextTick();
      scrollToLongPage(targetPage, true);

      initLongStripObserver();
      initReadingObserver();
      checkLongStripBottom();

      requestAnimationFrame(() => {
        scrollToLongPage(targetPage, true);
        isRestoringPage.value = false;
      });
    } else {
      renderWidePage(targetPage);
      recordPageReached(targetPage);
      isRestoringPage.value = false;
    }
    emitProgressUpdate();

    initResizeObserver();

    if (viewMode.value === 'wide' && thumbnailsOpen.value) {
      nextTick(() => {
        initThumbnailObserver();
        scrollThumbnailIntoView(currentPage.value);
        queueThumbRender(currentPage.value);
        if (currentPage.value > 1) queueThumbRender(currentPage.value - 1);
        if (currentPage.value < totalPages.value) queueThumbRender(currentPage.value + 1);
        queueThumbRender(1);
        queueThumbRender(2);
      });
    }
  } catch (err) {
    if (err?.name === 'RenderingCancelledException') return;
    console.error('Failed to load PDF module:', err);
    loading.value = false;
    error.value = 'Failed to load PDF module. Please check your connection or tap Retry.';
  }
}

// Render a single page onto given canvas with proper DPR and task cancellation
async function renderPageToCanvas(pageNumber, canvas, textContainer = null, targetScale = 1.0, existingPage = null) {
  if (!pdfDoc.value || !canvas) return;

  // Cancel any prior in-progress render task for this canvas to avoid collisions
  if (activeRenderTasks.has(canvas)) {
    const activeTask = activeRenderTasks.get(canvas);
    try {
      activeTask.cancel();
    } catch (e) {}
    activeRenderTasks.delete(canvas);
  }

  // Cancel any prior in-progress text layer task for this textContainer to prevent duplicate text layers
  if (textContainer && activeTextLayerTasks.has(textContainer)) {
    const activeTextTask = activeTextLayerTasks.get(textContainer);
    try {
      activeTextTask.cancel();
    } catch (e) {}
    activeTextLayerTasks.delete(textContainer);
  }

  let page = existingPage;
  try {
    if (!page) {
      page = await pdfDoc.value.getPage(pageNumber);
    }

    // Cap DPR adaptively when zoomed to keep memory & render speed fast on Android devices
    const maxDpr = zoomScale.value > 1.5 ? 1.5 : 2.0;
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    const renderViewport = page.getViewport({ scale: targetScale * dpr });
    const displayViewport = page.getViewport({ scale: targetScale });

    const displayW = Math.floor(displayViewport.width);
    const displayH = Math.floor(displayViewport.height);
    const pixelW = Math.floor(renderViewport.width);
    const pixelH = Math.floor(renderViewport.height);

    // Double-buffered offscreen render: prevents white flash/flicker when re-rendering after pinch zoom
    const offscreen = document.createElement('canvas');
    offscreen.width = pixelW;
    offscreen.height = pixelH;
    const offCtx = offscreen.getContext('2d', { alpha: false });
    if (offCtx) {
      offCtx.fillStyle = '#ffffff';
      offCtx.fillRect(0, 0, pixelW, pixelH);
    }

    const renderTask = page.render({
      canvasContext: offCtx,
      viewport: renderViewport
    });
    activeRenderTasks.set(canvas, renderTask);

    await renderTask.promise;

    // Atomically swap rendered bitmap onto visible canvas in a single synchronous frame
    canvas.width = pixelW;
    canvas.height = pixelH;
    canvas.style.width = `${displayW}px`;
    canvas.style.height = `${displayH}px`;
    canvas.style.display = 'block';
    canvas.style.margin = '0';
    canvas.style.padding = '0';
    const ctx = canvas.getContext('2d', { alpha: false });
    if (ctx) {
      ctx.drawImage(offscreen, 0, 0);
    }
    // Release offscreen buffer immediately for mobile memory efficiency
    offscreen.width = 0;
    offscreen.height = 0;

    if (textContainer) {
      try {
        // Fast, clean wipe of any existing text layer content
        textContainer.replaceChildren();

        // PDF.js 3.11.x requires the --scale-factor CSS variable to match viewport.scale
        // so that font sizes (calc(var(--scale-factor) * ...)) and text positions match the canvas exactly.
        textContainer.style.setProperty('--scale-factor', String(displayViewport.scale));
        textContainer.style.width = `${displayW}px`;
        textContainer.style.height = `${displayH}px`;
        textContainer.style.position = 'absolute';
        textContainer.style.left = `${canvas.offsetLeft || 0}px`;
        textContainer.style.top = `${canvas.offsetTop || 0}px`;

        const textContent = await page.getTextContent();
        const hasReadableText = Array.isArray(textContent?.items) && textContent.items.some(
          (item) => typeof item?.str === 'string' && HAS_LETTERS_RE.test(item.str)
        );
        textContainer.dataset.hasTextLayer = hasReadableText ? 'true' : 'false';

        const textLayerTask = pdfjsLib.renderTextLayer({
          textContentSource: textContent,
          container: textContainer,
          viewport: displayViewport,
          textDivs: []
        });
        activeTextLayerTasks.set(textContainer, textLayerTask);

        if (textLayerTask?.promise) {
          await textLayerTask.promise;
        }
      } catch (textErr) {
        if (textErr?.name !== 'RenderingCancelledException') {
          console.warn(`Text layer rendering cancelled or non-fatal error for page ${pageNumber}:`, textErr);
        }
      } finally {
        activeTextLayerTasks.delete(textContainer);
      }
    }
  } catch (err) {
    if (err?.name === 'RenderingCancelledException') {
      // Normal cancellation when superseded
      return;
    }
    console.error(`Error rendering page ${pageNumber}:`, err);
  } finally {
    if (activeRenderTasks.get(canvas)?.promise) {
      activeRenderTasks.delete(canvas);
    }
    if (page) {
      try {
        page.cleanup();
      } catch (e) {}
    }
  }
}

// Long Strip Rendering: Dynamically scales canvas + text layer to active zoom while preserving exact layout dimensions
async function renderLongPage(pageNumber, force = false) {
  if (pageNumber < 1 || pageNumber > totalPages.value) return;
  const activeZoom = zoomScale.value || 1.0;
  const alreadyAtZoom = Math.abs((longPageRenderedZoom.value[pageNumber] || 1.0) - activeZoom) < 0.04;
  if (!force && ((renderedPages.has(pageNumber) && alreadyAtZoom) || renderingPages.has(pageNumber))) {
    return;
  }
  const canvas = longCanvasRefs.get(pageNumber);
  const textContainer = longTextRefs.get(pageNumber);
  if (!canvas || !pdfDoc.value) return;

  renderingPages.add(pageNumber);

  try {
    const page = await pdfDoc.value.getPage(pageNumber);
    const unscaledViewport = page.getViewport({ scale: 1.0 });

    const containerW = longStripContainerRef.value?.clientWidth || window.innerWidth;
    // Fit edge-to-edge on mobile with minimal padding; cap base 100% width at 768px on desktop
    const targetBaseWidth = Math.min(Math.max(240, containerW - 8), 768);
    const baseScale = targetBaseWidth / unscaledViewport.width;
    const baseViewport = page.getViewport({ scale: baseScale });

    longPageBaseSizes.value = {
      ...longPageBaseSizes.value,
      [pageNumber]: {
        width: Math.floor(baseViewport.width),
        height: Math.floor(baseViewport.height),
      },
    };

    const renderScale = baseScale * activeZoom;
    await renderPageToCanvas(pageNumber, canvas, textContainer, renderScale, page);
    renderedPages.add(pageNumber);
    longPageRenderedZoom.value = {
      ...longPageRenderedZoom.value,
      [pageNumber]: activeZoom,
    };
  } catch (err) {
    if (err?.name !== 'RenderingCancelledException') {
      console.error(`Error rendering long page ${pageNumber}:`, err);
    }
  } finally {
    renderingPages.delete(pageNumber);
    if (pageNumber === totalPages.value) {
      nextTick(() => checkLongStripBottom());
    }
  }
}

function initLongStripObserver() {
  if (intersectionObserver) intersectionObserver.disconnect();
  if (!longStripContainerRef.value) return;

  intersectionObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        const pageNum = parseInt(entry.target.getAttribute('data-page'), 10);
        if (entry.isIntersecting) {
          renderLongPage(pageNum);
          if (pageNum > 1) renderLongPage(pageNum - 1);
          if (pageNum < totalPages.value) renderLongPage(pageNum + 1);
        }
      });
    },
    {
      root: longStripContainerRef.value,
      rootMargin: '300px 0px 300px 0px',
      threshold: [0.1, 0.35, 0.7]
    }
  );

  for (let i = 1; i <= totalPages.value; i++) {
    const el = document.getElementById(`long-page-slot-${i}`);
    if (el) intersectionObserver.observe(el);
  }
}

// Reading Page Tracker for Long Strip mode
let readingObserver = null;
const visiblePageDwellTimers = new Map();

function initReadingObserver() {
  if (pinchHintTimer) {
    clearTimeout(pinchHintTimer);
    pinchHintTimer = null;
  }
  hideFloatingIndicator();
  if (readingObserver) {
    readingObserver.disconnect();
    readingObserver = null;
  }
  visiblePageDwellTimers.forEach((t) => clearTimeout(t));
  visiblePageDwellTimers.clear();

  if (!longStripContainerRef.value || totalPages.value <= 0) return;

  readingObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        const pageNum = parseInt(entry.target.getAttribute('data-page'), 10);
        if (isNaN(pageNum) || pageNum < 1 || pageNum > totalPages.value) return;

        // In Long Strip mode, count a page when it becomes sufficiently visible:
        // - At least 180px of page visible, OR
        // - Intersection ratio >= 0.25, OR
        // - Occupies at least 25% of container viewport height
        const containerH = longStripContainerRef.value?.clientHeight || 600;
        const isSufficientlyVisible = entry.isIntersecting && (
          entry.intersectionRect.height >= 180 ||
          entry.intersectionRatio >= 0.25 ||
          (containerH > 0 && (entry.intersectionRect.height / containerH) >= 0.25)
        );

        if (isSufficientlyVisible) {
          if (!pagesRead.value.has(pageNum)) {
            if (!visiblePageDwellTimers.has(pageNum)) {
              const timer = setTimeout(() => {
                visiblePageDwellTimers.delete(pageNum);
                markPageAsRead(pageNum);
              }, 400);
              visiblePageDwellTimers.set(pageNum, timer);
            }
          }
        } else {
          // Page was scrolled past before dwell threshold elapsed
          if (visiblePageDwellTimers.has(pageNum)) {
            clearTimeout(visiblePageDwellTimers.get(pageNum));
            visiblePageDwellTimers.delete(pageNum);
          }
        }
      });
    },
    {
      root: longStripContainerRef.value,
      rootMargin: '0px',
      threshold: [0.05, 0.15, 0.25, 0.5]
    }
  );

  for (let i = 1; i <= totalPages.value; i++) {
    const el = document.getElementById(`long-page-slot-${i}`);
    if (el) readingObserver.observe(el);
  }
}

// Wide Strip reading dwell timer (300ms dwell before counting page as read)
let widePageDwellTimer = null;
function scheduleWidePageRead(pageNum) {
  if (widePageDwellTimer) clearTimeout(widePageDwellTimer);
  widePageDwellTimer = setTimeout(() => {
    if (viewMode.value === 'wide' && currentPage.value === pageNum) {
      markPageAsRead(pageNum);
    }
  }, 300);
}

// Long Strip reading dwell timer (350ms dwell when directly navigating to a page)
let longPageDwellTimer = null;
function scheduleLongPageRead(pageNum) {
  if (longPageDwellTimer) clearTimeout(longPageDwellTimer);
  longPageDwellTimer = setTimeout(() => {
    if (viewMode.value === 'long' && currentPage.value === pageNum) {
      markPageAsRead(pageNum);
    }
  }, 350);
}

let scrollRafId = null;
let scrollEndTimer = null;

function checkLongStripBottom() {
  if (viewMode.value !== 'long' || !longStripContainerRef.value || totalPages.value <= 0) {
    isLongStripAtBottom.value = false;
    return;
  }
  const container = longStripContainerRef.value;
  const containerHeight = container.clientHeight;
  const scrollHeight = container.scrollHeight;
  const scrollTop = container.scrollTop;

  // Single page or content fits without scrolling
  if (scrollHeight <= containerHeight + 20) {
    isLongStripAtBottom.value = true;
    return;
  }

  const scrollBottom = scrollHeight - (scrollTop + containerHeight);
  const sentinel = document.getElementById('long-strip-end-sentinel');
  const lastSlot = document.getElementById(`long-page-slot-${totalPages.value}`);

  let atBottom = false;

  if (sentinel) {
    const containerRect = container.getBoundingClientRect();
    const sentinelRect = sentinel.getBoundingClientRect();
    // Sentinel top has scrolled into view within 48px tolerance
    const sentinelInView = sentinelRect.top <= containerRect.bottom + 48;
    atBottom = sentinelInView || scrollBottom <= 48;
  } else if (lastSlot) {
    const containerRect = container.getBoundingClientRect();
    const slotRect = lastSlot.getBoundingClientRect();
    const lastPageBottomInView = (slotRect.bottom - containerRect.bottom) <= 48;
    const lastPageTopInView = slotRect.top < containerRect.bottom;
    atBottom = (lastPageTopInView && lastPageBottomInView) || scrollBottom <= 48;
  } else {
    atBottom = scrollBottom <= 48;
  }

  // Safety safeguard: do not show if active page is clearly before the last page
  if (atBottom && currentPage.value < totalPages.value - 1) {
    atBottom = false;
  }

  isLongStripAtBottom.value = atBottom;
}

function updateLongStripScrollPosition() {
  if (isRestoringPage.value || isTouchPinching) return;
  if (viewMode.value !== 'long' || !longStripContainerRef.value || totalPages.value <= 0) return;
  const container = longStripContainerRef.value;
  const scrollHeight = container.scrollHeight;
  const clientHeight = container.clientHeight;
  const scrollTop = container.scrollTop;

  // 1. Immediately detect if scrolled near bottom (last page reached)
  const scrollBottom = scrollHeight - (scrollTop + clientHeight);
  const isAtBottom = scrollBottom <= 48;
  checkLongStripBottom();

  let activePage = currentPage.value;

  if (isAtBottom || isLongStripAtBottom.value) {
    activePage = totalPages.value;
    isLongStripAtBottom.value = true;
  } else if (scrollTop <= 10) {
    activePage = 1;
  } else {
    const containerRect = container.getBoundingClientRect();
    const centerY = containerRect.top + containerRect.height / 2;

    for (let i = 1; i <= totalPages.value; i++) {
      const slot = document.getElementById(`long-page-slot-${i}`);
      if (slot) {
        const rect = slot.getBoundingClientRect();
        if (rect.top <= centerY && rect.bottom >= centerY) {
          activePage = i;
          break;
        } else if (rect.top > centerY && i > 1) {
          activePage = i - 1;
          break;
        }
      }
    }
  }

  // Update current page indicator in real time
  if (currentPage.value !== activePage) {
    currentPage.value = activePage;
    emitProgressUpdate();
  }

  // Record progress up to this page immediately
  recordPageReached(activePage);
}

function onLongStripScroll() {
  if (isTouchPinching) return;
  showFloatingIndicatorWithAutoHide();
  if (scrollRafId) return;
  scrollRafId = requestAnimationFrame(() => {
    scrollRafId = null;
    updateLongStripScrollPosition();
    if (isTextToolbarVisible.value) {
      updateTextSelectionToolbar();
    }

    if (scrollEndTimer) clearTimeout(scrollEndTimer);
    scrollEndTimer = setTimeout(() => {
      updateLongStripScrollPosition();
      if (isTextToolbarVisible.value) {
        updateTextSelectionToolbar();
      }
    }, 120);
  });
}

function scrollToLongPage(pageNumber, immediate = false) {
  const container = longStripContainerRef.value;
  if (!container) return;
  const el = document.getElementById(`long-page-slot-${pageNumber}`);
  if (el) {
    if (immediate) {
      const prevBehavior = container.style.scrollBehavior;
      container.style.scrollBehavior = 'auto';
      el.scrollIntoView({ behavior: 'auto', block: 'start' });
      container.style.scrollBehavior = prevBehavior;
    } else {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }
}

// Wide Strip Rendering: Fits within both width and height without cropping
async function renderWidePage(pageNumber) {
  if (pageNumber < 1 || pageNumber > totalPages.value) return;
  if (!wideCanvasRef.value || !pdfDoc.value) return;

  try {
    const page = await pdfDoc.value.getPage(pageNumber);
    const unscaledViewport = page.getViewport({ scale: 1.0 });

    const bodyW = bodyRef.value?.clientWidth || window.innerWidth;
    const bodyH = bodyRef.value?.clientHeight || window.innerHeight;
    const activeZoom = zoomScale.value || 1.0;

    // Use full viewport when controls are hidden; keep fitted base consistent while zooming
    // so re-rendering after pinch release NEVER causes a sudden size jump.
    const useFullViewport = !controlsVisible.value;
    const stageW = useFullViewport ? bodyW : (wideStageRef.value?.clientWidth || bodyW);
    const stageH = useFullViewport ? bodyH : (wideStageRef.value?.clientHeight || Math.max(240, bodyH - 192));

    const availableW = Math.max(240, useFullViewport ? stageW : stageW - 8);
    const availableH = Math.max(240, useFullViewport ? stageH : stageH - 8);

    const scaleW = availableW / unscaledViewport.width;
    const scaleH = availableH / unscaledViewport.height;
    // If already zoomed and wideBaseSize exists, preserve its fitScale so post-pinch re-render matches 1:1
    const computedFitScale = Math.max(0.35, Math.min(scaleW, scaleH));
    const fitScale =
      activeZoom > 1.02 && wideBaseSize.value.width > 0
        ? wideBaseSize.value.width / unscaledViewport.width
        : computedFitScale;

    if (activeZoom <= 1.02 || wideBaseSize.value.width <= 0) {
      wideBaseSize.value = {
        width: Math.floor(unscaledViewport.width * fitScale),
        height: Math.floor(unscaledViewport.height * fitScale),
      };
    }

    const scale = fitScale * activeZoom;
    await renderPageToCanvas(pageNumber, wideCanvasRef.value, wideTextRef.value, scale, page);
    wideRenderedZoom.value = activeZoom;

    if (activeZoom > 1.02) {
      const bounded = clampWidePan(panX.value, panY.value, activeZoom);
      panX.value = bounded.x;
      panY.value = bounded.y;
    } else {
      resetPan();
    }

    // Auto-scroll thumbnail strip and schedule page read
    scrollThumbnailIntoView(pageNumber);
    scheduleWidePageRead(pageNumber);
  } catch (err) {
    if (err?.name !== 'RenderingCancelledException') {
      console.error(`Error rendering wide page ${pageNumber}:`, err);
    }
  }
}

// Debounced ResizeObserver for orientation and layout resizing
function initResizeObserver() {
  if (resizeObserver) resizeObserver.disconnect();
  if (!bodyRef.value) return;

  lastBodyWidth = bodyRef.value.clientWidth;
  lastBodyHeight = bodyRef.value.clientHeight;

  resizeObserver = new ResizeObserver((entries) => {
    for (const entry of entries) {
      const cr = entry.contentRect;
      if (!cr) continue;
      const w = Math.round(cr.width);
      const h = Math.round(cr.height);

      // In Long Strip, page rendering scales to fit container width, so height changes must NEVER trigger rerenders.
      // In Wide Strip, page scales to viewport, but height shifts < 80px (e.g. mobile Chrome address bar sliding) must NOT trigger rerenders.
      const widthChanged = Math.abs(w - lastBodyWidth) >= 8;
      const heightChangedSignificantly = Math.abs(h - lastBodyHeight) >= 120; // genuine orientation change or desktop window resize

      if (viewMode.value === 'long' && !widthChanged) {
        continue;
      }
      if (viewMode.value === 'wide' && !widthChanged && !heightChangedSignificantly) {
        continue;
      }

      lastBodyWidth = w;
      lastBodyHeight = h;

      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (loading.value || !pdfDoc.value) return;
        clearTextSelection();

        if (viewMode.value === 'wide') {
          renderWidePage(currentPage.value);
        } else if (viewMode.value === 'long') {
          renderLongPage(currentPage.value, true);
          if (currentPage.value > 1) renderLongPage(currentPage.value - 1, true);
          if (currentPage.value < totalPages.value) renderLongPage(currentPage.value + 1, true);
          // Preserve reading anchor on orientation change
          scrollToLongPage(currentPage.value);
        }
      }, 150);
    }
  });

  resizeObserver.observe(bodyRef.value);
}

// Page Navigation
function goToPage(pageNumber) {
  if (pageNumber < 1 || pageNumber > totalPages.value) return;
  closeWordDefinition();
  clearTextSelection();
  resetPan();
  currentPage.value = pageNumber;
  showFloatingIndicatorWithAutoHide();

  if (viewMode.value === 'wide') {
    renderWidePage(pageNumber);
  } else {
    renderLongPage(pageNumber);
    scrollToLongPage(pageNumber);
  }
  scrollThumbnailIntoView(pageNumber);

  // Immediately record page reached in both modes and emit progress update
  recordPageReached(pageNumber);
  emitProgressUpdate();
}

function flushActivePageRead() {
  if (currentPage.value) {
    recordPageReached(currentPage.value);
  }
  emitProgressUpdate();
}

function handleBack() {
  closeWordDefinition();
  flushActivePageRead();
  emit('back', {
    page: currentPage.value,
    currentPage: currentPage.value,
    mode: viewMode.value,
    totalPages: totalPages.value,
    highestPageReached: getHighestPageReached(),
    pagesRead: Array.from(pagesRead.value).sort((a, b) => a - b),
  });
}

// Mode Switching (Preserves current page and read pages)
async function switchViewMode(newMode) {
  if (viewMode.value === newMode) return;
  closeWordDefinition();
  clearTextSelection();
  flushActivePageRead();
  resetPan();
  if (controlsVisible.value) {
    hideFloatingIndicator();
  } else {
    showFloatingIndicatorWithAutoHide();
  }
  viewMode.value = newMode;
  emitProgressUpdate();

  await nextTick();
  if (newMode === 'wide') {
    if (intersectionObserver) intersectionObserver.disconnect();
    if (pinchHintTimer) {
      clearTimeout(pinchHintTimer);
      pinchHintTimer = null;
    }
  hideFloatingIndicator();
  if (readingObserver) {
      readingObserver.disconnect();
      readingObserver = null;
    }
    visiblePageDwellTimers.forEach((t) => clearTimeout(t));
    visiblePageDwellTimers.clear();

    renderWidePage(currentPage.value);
    recordPageReached(currentPage.value);
    if (thumbnailsOpen.value) {
      nextTick(() => {
        initThumbnailObserver();
        scrollThumbnailIntoView(currentPage.value);
        queueThumbRender(currentPage.value);
        if (currentPage.value > 1) queueThumbRender(currentPage.value - 1);
        if (currentPage.value < totalPages.value) queueThumbRender(currentPage.value + 1);
      });
    }
  } else {
    if (thumbIntersectionObserver) {
      thumbIntersectionObserver.disconnect();
      thumbIntersectionObserver = null;
    }
    isLongStripAtBottom.value = false;
    isRestoringPage.value = true;
    scrollToLongPage(currentPage.value, true);
    renderLongPage(currentPage.value, true);
    if (currentPage.value > 1) renderLongPage(currentPage.value - 1, true);
    if (currentPage.value < totalPages.value) renderLongPage(currentPage.value + 1, true);
    recordPageReached(currentPage.value);
    initLongStripObserver();
    initReadingObserver();
    checkLongStripBottom();
    requestAnimationFrame(() => {
      scrollToLongPage(currentPage.value, true);
      isRestoringPage.value = false;
    });
  }
}

// Confirmation Modal & Navigation to Post-Test
function openConfirmationModal() {
  showConfirmModal.value = true;
}

function confirmProceedToPostTest() {
  showConfirmModal.value = false;
  closeWordDefinition();
  flushActivePageRead();
  emit('proceed-to-post-test');
}

// Lifecycle
watch(
  () => props.pdfUrl,
  (newUrl, oldUrl) => {
    if (newUrl && newUrl !== oldUrl) {
      loadPdfDocument();
    }
  }
);

watch(
  () => loading.value,
  (isLoadingNow) => {
    if (!isLoadingNow && !error.value && showPinchHint.value) {
      startPinchHintAutoHide();
    }
  }
);

onMounted(() => {
  document.addEventListener('fullscreenchange', onFullscreenChange);
  window.addEventListener('orientationchange', onOrientationChange);
  document.addEventListener('selectionchange', handleSelectionChange);
  window.addEventListener('mouseup', onPointerSelectionEnd);
  window.addEventListener('touchend', onPointerSelectionEnd);
  window.addEventListener('pagehide', cancelActiveWordSpeech);
  if (bodyRef.value) {
    bodyRef.value.addEventListener('touchstart', handleTouchStart, { passive: false });
    bodyRef.value.addEventListener('touchmove', handleTouchMove, { passive: false });
    bodyRef.value.addEventListener('touchend', handleTouchEnd, { passive: true });
    bodyRef.value.addEventListener('touchcancel', handleTouchEnd, { passive: true });
    bodyRef.value.addEventListener('wheel', handleViewerWheel, { passive: false });
  }
  loadPdfDocument();
});

function onOrientationChange() {
  if (orientationTimer) clearTimeout(orientationTimer);
  orientationTimer = setTimeout(() => {
    if (loading.value || !pdfDoc.value) return;
    clearTextSelection();
    if (viewMode.value === 'wide') {
      renderWidePage(currentPage.value);
    } else {
      renderedPages.clear();
      renderLongPage(currentPage.value, true);
      if (currentPage.value > 1) renderLongPage(currentPage.value - 1, true);
      if (currentPage.value < totalPages.value) renderLongPage(currentPage.value + 1, true);
    }
  }, 200);
}

onBeforeUnmount(() => {
  flushActivePageRead();
  closeWordDefinition();
  clearTextSelection();
  document.removeEventListener('fullscreenchange', onFullscreenChange);
  window.removeEventListener('orientationchange', onOrientationChange);
  document.removeEventListener('selectionchange', handleSelectionChange);
  window.removeEventListener('mouseup', onPointerSelectionEnd);
  window.removeEventListener('touchend', onPointerSelectionEnd);
  window.removeEventListener('pagehide', cancelActiveWordSpeech);
  if (bodyRef.value) {
    bodyRef.value.removeEventListener('touchstart', handleTouchStart);
    bodyRef.value.removeEventListener('touchmove', handleTouchMove);
    bodyRef.value.removeEventListener('touchend', handleTouchEnd);
    bodyRef.value.removeEventListener('touchcancel', handleTouchEnd);
    bodyRef.value.removeEventListener('wheel', handleViewerWheel);
  }
  if (pinchRafId) {
    cancelAnimationFrame(pinchRafId);
    pinchRafId = null;
  }
  if (zoomRerenderTimer) {
    clearTimeout(zoomRerenderTimer);
    zoomRerenderTimer = null;
  }
  if (selectionCheckTimer) {
    clearTimeout(selectionCheckTimer);
    selectionCheckTimer = null;
  }
  if (copyTimeout) {
    clearTimeout(copyTimeout);
    copyTimeout = null;
  }
  if (pinchHintTimer) {
    clearTimeout(pinchHintTimer);
    pinchHintTimer = null;
  }
  hideFloatingIndicator();
  if (readingObserver) {
    readingObserver.disconnect();
    readingObserver = null;
  }
  visiblePageDwellTimers.forEach((t) => clearTimeout(t));
  visiblePageDwellTimers.clear();
  if (widePageDwellTimer) {
    clearTimeout(widePageDwellTimer);
    widePageDwellTimer = null;
  }
  if (longPageDwellTimer) {
    clearTimeout(longPageDwellTimer);
    longPageDwellTimer = null;
  }
  if (scrollEndTimer) {
    clearTimeout(scrollEndTimer);
    scrollEndTimer = null;
  }
  if (intersectionObserver) {
    intersectionObserver.disconnect();
    intersectionObserver = null;
  }
  if (resizeObserver) {
    resizeObserver.disconnect();
    resizeObserver = null;
  }
  if (resizeTimer) {
    clearTimeout(resizeTimer);
    resizeTimer = null;
  }
  if (orientationTimer) {
    clearTimeout(orientationTimer);
    orientationTimer = null;
  }
  if (downloadErrorTimer) {
    clearTimeout(downloadErrorTimer);
    downloadErrorTimer = null;
  }
  if (currentLoadingTask) {
    try {
      currentLoadingTask.destroy();
    } catch (e) {}
    currentLoadingTask = null;
  }
  if (pdfDoc.value) {
    try {
      pdfDoc.value.destroy();
    } catch (e) {}
    pdfDoc.value = null;
  }
  if (scrollRafId) {
    cancelAnimationFrame(scrollRafId);
    scrollRafId = null;
  }
  if (scrollThumbRafId) {
    cancelAnimationFrame(scrollThumbRafId);
    scrollThumbRafId = null;
  }
  if (userThumbInteractionTimer) {
    clearTimeout(userThumbInteractionTimer);
    userThumbInteractionTimer = null;
  }
  cancelAllThumbnailRenders();
  if (thumbIntersectionObserver) {
    thumbIntersectionObserver.disconnect();
    thumbIntersectionObserver = null;
  }
  renderedThumbs.clear();
  renderingThumbs.clear();
  thumbCanvasRefs.clear();
  renderedPages.clear();
  renderingPages.clear();
  longCanvasRefs.clear();
  longTextRefs.clear();
});

// Watch current page to update active thumbnail and follow page position
watch(
  () => currentPage.value,
  (newPage) => {
    if (viewMode.value === 'wide') {
      scrollThumbnailIntoView(newPage);
      queueThumbRender(newPage);
      if (newPage > 1) queueThumbRender(newPage - 1);
      if (newPage < totalPages.value) queueThumbRender(newPage + 1);
    }
  }
);

// Watch thumbnailsOpen to initialize observer and scroll to current page when opened (Wide Strip mode only)
watch(
  () => thumbnailsOpen.value,
  (open) => {
    if (open && viewMode.value === 'wide') {
      nextTick(() => {
        initThumbnailObserver();
        scrollThumbnailIntoView(currentPage.value);
        queueThumbRender(currentPage.value);
      });
    }
  }
);

// Controls visibility toggles without rerendering the PDF canvas to prevent flickering and race conditions

watch(
  () => [viewMode.value, currentPage.value],
  ([newMode]) => {
    if (newMode === 'long') {
      nextTick(() => checkLongStripBottom());
    }
  }
);

watch(
  () => zoomScale.value,
  () => {
    clearTextSelection();
    if (viewMode.value === 'long') {
      nextTick(() => checkLongStripBottom());
    }
  }
);
</script>

<style scoped>
/* Full-Screen Immersive Fixed Container */
.mock-pdf-viewer {
  position: absolute;
  inset: 0;
  width: 100%;
  max-width: 100%;
  height: 100%;
  max-height: 100%;
  z-index: 200;
  background: #0b0f19;
  color: #f8fafc;
  overflow: hidden;
  user-select: none;
  -webkit-font-smoothing: antialiased;
  box-sizing: border-box;
}

.mock-pdf-viewer.is-fullscreen {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  width: 100%;
  max-width: 100vw;
  height: 100vh;
  height: 100dvh;
  max-height: 100dvh;
  z-index: 1000;
}

/* Overlays (GPU transform and opacity transitions; zero layout reflow on PDF) */
.viewer-top-overlay {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  z-index: 30;
  display: flex;
  flex-direction: column;
  width: 100%;
  max-width: 100%;
  box-sizing: border-box;
  pointer-events: none;
  transform: translateY(0);
  opacity: 1;
  transition: transform 0.22s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.2s ease;
}

.viewer-top-overlay > * {
  pointer-events: auto;
}

.viewer-top-overlay.overlay-hidden,
.viewer-top-overlay.overlay-hidden > * {
  transform: translateY(-100%);
  opacity: 0;
  pointer-events: none !important;
}

.viewer-bottom-overlay {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  z-index: 30;
  display: flex;
  flex-direction: column;
  width: 100%;
  max-width: 100%;
  box-sizing: border-box;
  pointer-events: none;
  transform: translateY(0);
  opacity: 1;
  transition: transform 0.22s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.2s ease;
}

.viewer-bottom-overlay > * {
  pointer-events: auto;
}

.viewer-bottom-overlay.overlay-hidden,
.viewer-bottom-overlay.overlay-hidden > * {
  transform: translateY(100%);
  opacity: 0;
  pointer-events: none !important;
}

/* 1. Top Header */
.viewer-top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: max(0.5rem, env(safe-area-inset-top)) 0.85rem 0.5rem 0.85rem;
  background: rgba(15, 23, 42, 0.95);
  backdrop-filter: blur(8px);
  border-bottom: 1px solid rgba(51, 65, 85, 0.7);
  flex-shrink: 0;
  z-index: 30;
  gap: 0.65rem;
  width: 100%;
  max-width: 100%;
  box-sizing: border-box;
}

.top-bar-left {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  min-width: 0;
  flex: 1;
}

.top-bar-right {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-shrink: 0;
}

.download-pdf-btn {
  background: rgba(30, 41, 59, 0.8);
  border: 1px solid #475569;
  color: #f8fafc;
  height: 44px;
  min-height: 44px;
  padding: 0 0.85rem;
  border-radius: 8px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  font-size: 0.8rem;
  font-weight: 700;
  font-family: inherit;
  cursor: pointer;
  flex-shrink: 0;
  transition: all 0.15s ease;
  box-sizing: border-box;
  white-space: nowrap;
}

.download-pdf-btn:hover:not(:disabled) {
  background: #334155;
  border-color: #64748b;
}

.download-pdf-btn:active:not(:disabled) {
  transform: scale(0.98);
}

.download-pdf-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.download-pdf-icon {
  flex-shrink: 0;
}

.download-pdf-label {
  display: inline;
  line-height: 1;
}

.download-btn-spinner {
  width: 16px;
  height: 16px;
  border: 2px solid rgba(248, 250, 252, 0.25);
  border-top-color: #f8fafc;
  border-radius: 50%;
  animation: spin 0.75s linear infinite;
  flex-shrink: 0;
}

.pdf-back-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  font-family: inherit;
  font-size: 0.875rem;
  font-weight: 700;
  color: #38bdf8;
  background: rgba(30, 41, 59, 0.85);
  border: 1px solid #475569;
  height: 40px;
  min-height: 40px;
  padding: 0 0.85rem;
  border-radius: 8px;
  cursor: pointer;
  flex-shrink: 0;
  transition: all 0.15s ease;
  box-sizing: border-box;
  text-decoration: none;
  user-select: none;
  -webkit-tap-highlight-color: transparent;
}

.pdf-back-btn:hover {
  background: #1e293b;
  color: #ffffff;
  border-color: #64748b;
}

.pdf-back-btn svg {
  flex-shrink: 0;
}

.nav-icon-btn {
  background: rgba(30, 41, 59, 0.8);
  border: 1px solid #475569;
  color: #f8fafc;
  width: 44px;
  height: 44px;
  min-width: 44px;
  min-height: 44px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
  transition: all 0.15s ease;
  box-sizing: border-box;
}

.nav-icon-btn:hover {
  background: #334155;
  border-color: #64748b;
}

.viewer-title-wrap {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.title-meta-line {
  display: flex;
  align-items: center;
  gap: 0.45rem;
}

.viewer-module-tag {
  font-size: 0.65rem;
  font-weight: 800;
  background: #165dfc;
  color: #ffffff;
  padding: 0.1rem 0.45rem;
  border-radius: 4px;
  display: inline-block;
  line-height: 1.2;
}

.viewer-lesson-indicator {
  font-size: 0.675rem;
  font-weight: 600;
  color: #94a3b8;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 220px;
}

.viewer-module-title {
  font-size: 0.875rem;
  font-weight: 800;
  color: #f8fafc;
  margin: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* 2. Reading Mode Controls Bar (Directly below title) */
.viewer-controls-bar {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0.45rem 0.75rem;
  background: rgba(30, 41, 59, 0.95);
  backdrop-filter: blur(8px);
  border-bottom: 1px solid rgba(51, 65, 85, 0.7);
  flex-shrink: 0;
  gap: 0.35rem;
  z-index: 25;
  width: 100%;
  max-width: 100%;
  box-sizing: border-box;
}

.view-mode-toggle {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  width: 100%;
  max-width: 520px;
  gap: 4px;
  background: #0f172a;
  padding: 3px;
  border-radius: 8px;
  border: 1px solid #334155;
  box-sizing: border-box;
}

.mode-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  gap: 0.4rem;
  padding: 0.45rem 0.75rem;
  min-height: 44px;
  font-size: 0.8rem;
  font-weight: 700;
  border-radius: 6px;
  border: none;
  background: transparent;
  color: #94a3b8;
  cursor: pointer;
  transition: all 0.15s ease;
  white-space: nowrap;
  box-sizing: border-box;
}

.mode-btn.active {
  background: #165dfc;
  color: #ffffff;
  box-shadow: 0 1px 4px rgba(22, 93, 252, 0.45);
}

.mode-label-short {
  display: none;
}

.mode-label-full {
  display: inline;
}

/* First-Use Floating Pinch Gesture Guide */
.tap-hint-pill {
  position: absolute;
  top: 102px;
  left: 50%;
  transform: translateX(-50%);
  max-width: calc(100% - 24px);
  background: rgba(15, 23, 42, 0.9);
  border: 1px solid rgba(148, 163, 184, 0.35);
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.3);
  color: #f8fafc;
  padding: 0.45rem 0.55rem 0.45rem 0.85rem;
  border-radius: 14px;
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.78rem;
  font-weight: 600;
  z-index: 50;
  white-space: normal;
  text-align: left;
}

.hint-hand-icon {
  flex-shrink: 0;
}

.hint-text {
  color: #e2e8f0;
  line-height: 1.3;
}

.hint-close-btn {
  background: rgba(255, 255, 255, 0.08);
  border: none;
  color: #cbd5e1;
  font-size: 1.15rem;
  line-height: 1;
  cursor: pointer;
  width: 28px;
  height: 28px;
  min-width: 28px;
  min-height: 28px;
  border-radius: 9999px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  padding: 0;
}

.hint-close-btn:hover {
  background: rgba(255, 255, 255, 0.18);
  color: #ffffff;
}

/* Download Error Banner */
.download-error-banner {
  background: rgba(127, 29, 29, 0.95);
  border-bottom: 1px solid #ef4444;
  padding: 0.45rem 0.85rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.65rem;
  flex-shrink: 0;
  z-index: 22;
  width: 100%;
  max-width: 100%;
  box-sizing: border-box;
}

.download-error-content {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-width: 0;
}

.download-error-text {
  font-size: 0.75rem;
  font-weight: 600;
  color: #fee2e2;
  line-height: 1.35;
}

.download-error-dismiss-btn {
  background: transparent;
  border: none;
  color: #fca5a5;
  font-size: 1.25rem;
  line-height: 1;
  cursor: pointer;
  padding: 0 0.25rem;
}

/* 3. Main Viewer Body (Permanent full-viewport base) */
.viewer-body {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  width: 100%;
  max-width: 100%;
  height: 100%;
  overflow: hidden;
  background: #0b0f19;
  display: flex;
  justify-content: center;
  align-items: center;
  box-sizing: border-box;
  touch-action: pan-y;
  z-index: 10;
}

.viewer-body.wide-mode {
  touch-action: none;
}

/* Loading & Error States */
.pdf-loading-state,
.pdf-error-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  padding: 2rem;
  text-align: center;
}

.spinner-circle {
  width: 42px;
  height: 42px;
  border: 3px solid rgba(255, 255, 255, 0.15);
  border-top-color: #165dfc;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
  margin-bottom: 1rem;
}

.loading-label {
  font-size: 0.95rem;
  font-weight: 700;
  color: #f8fafc;
  margin: 0 0 0.35rem 0;
}

.loading-sub {
  font-size: 0.8rem;
  color: #94a3b8;
}

.error-msg {
  font-size: 0.875rem;
  color: #fca5a5;
  margin: 0.75rem 0 1rem 0;
  max-width: 340px;
}

.retry-btn {
  padding: 0.55rem 1.25rem;
  font-size: 0.85rem;
}

/* MODE 1: Long Strip (Vertical Continuous Scroll) */
.long-strip-container {
  width: 100%;
  max-width: 100%;
  height: 100%;
  overflow-y: auto;
  overflow-x: hidden;
  overflow-anchor: none;
  padding-top: max(108px, calc(env(safe-area-inset-top) + 100px));
  padding-bottom: max(96px, calc(env(safe-area-inset-bottom) + 88px));
  padding-left: 4px;
  padding-right: 4px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 10px;
  -webkit-overflow-scrolling: touch;
  touch-action: pan-y;
  box-sizing: border-box;
}

.is-zoomed .long-strip-container {
  overflow-x: auto;
  touch-action: pan-x pan-y;
}

.controls-hidden .long-strip-container {
  padding-top: env(safe-area-inset-top, 0px);
  padding-bottom: max(16px, env(safe-area-inset-bottom, 0px));
  padding-left: 0;
  padding-right: 0;
}

.long-page-slot {
  min-width: 100%;
  width: max-content;
  display: flex;
  flex-direction: column;
  align-items: center;
  position: relative;
  flex-shrink: 0;
  margin: 0 auto;
  box-sizing: border-box;
}

.long-page-stage {
  position: relative;
  flex-shrink: 0;
  margin: 0 auto;
  overflow: visible;
  box-sizing: border-box;
}

.long-canvas-box {
  position: absolute;
  top: 0;
  left: 0;
  width: fit-content;
  display: block;
  background: #ffffff;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.35);
  box-sizing: border-box;
  user-select: text;
  -webkit-user-select: text;
  will-change: transform;
}

/* Official PDF.js Text Layer Specification */
.textLayer {
  position: absolute;
  text-align: initial;
  left: 0;
  top: 0;
  overflow: hidden;
  opacity: 1;
  line-height: 1;
  -webkit-text-size-adjust: none;
  -moz-text-size-adjust: none;
  text-size-adjust: none;
  forced-color-adjust: none;
  transform-origin: 0 0;
  z-index: 2;
  user-select: text;
  -webkit-user-select: text;
  touch-action: manipulation;
}

:deep(.textLayer) {
  position: absolute;
  text-align: initial;
  left: 0;
  top: 0;
  overflow: hidden;
  opacity: 1;
  line-height: 1;
  -webkit-text-size-adjust: none;
  -moz-text-size-adjust: none;
  text-size-adjust: none;
  forced-color-adjust: none;
  transform-origin: 0 0;
  z-index: 2;
  user-select: text;
  -webkit-user-select: text;
  touch-action: manipulation;
}

:deep(.textLayer) :is(span, br) {
  color: transparent !important;
  position: absolute;
  white-space: pre;
  cursor: text;
  transform-origin: 0% 0%;
  pointer-events: auto;
  user-select: text;
  -webkit-user-select: text;
  touch-action: manipulation;
}

/* Chrome Issue 14205 fix: prevent marked content from pushing child spans */
:deep(.textLayer) span.markedContent {
  top: 0 !important;
  height: 0 !important;
}

/* Chrome Issue 13840 fix: prevent line-break artifacts when selecting across lines */
:deep(.textLayer) br::-moz-selection {
  background: transparent !important;
}
:deep(.textLayer) br::selection {
  background: transparent !important;
}

/* End of content marker */
:deep(.textLayer) .endOfContent {
  display: block;
  position: absolute;
  inset: 100% 0 0;
  z-index: -1;
  cursor: default;
  -webkit-user-select: none;
  -moz-user-select: none;
  user-select: none;
}
:deep(.textLayer) .endOfContent.active {
  top: 0;
}

/* Custom blue selection highlight matching ALS theme */
:deep(.textLayer) ::selection {
  background: rgba(22, 93, 252, 0.35) !important;
  color: transparent !important;
}

:deep(.textLayer) ::-moz-selection {
  background: rgba(22, 93, 252, 0.35) !important;
  color: transparent !important;
}

/* Soft light-blue highlight for a single tapped word */
:deep(.textLayer) .word-def-highlight {
  position: absolute;
  pointer-events: none;
  background: rgba(191, 219, 254, 0.72) !important;
  border: 1px solid rgba(59, 130, 246, 0.38);
  border-radius: 3px;
  box-sizing: border-box;
  z-index: 2;
  color: transparent !important;
  user-select: none;
  -webkit-user-select: none;
}

/* Scoped interactive word-tap mode: prevents Android Chrome native text selection,
   Copy floating menu, and Google Contextual Search ONLY on the PDF text layer */
.mock-pdf-viewer.is-word-tap-mode .long-canvas-box,
.mock-pdf-viewer.is-word-tap-mode .wide-strip-container,
.mock-pdf-viewer.is-word-tap-mode .textLayer,
.mock-pdf-viewer.is-word-tap-mode :deep(.textLayer),
.mock-pdf-viewer.is-word-tap-mode :deep(.textLayer) :is(span, br) {
  user-select: none !important;
  -webkit-user-select: none !important;
  -moz-user-select: none !important;
  -ms-user-select: none !important;
  -webkit-touch-callout: none !important;
  -webkit-tap-highlight-color: transparent;
}

.mock-pdf-viewer.is-word-tap-mode :deep(.textLayer) span {
  cursor: pointer;
}

.pdf-canvas {
  display: block;
  margin: 0;
  padding: 0;
}

.page-divider-tag {
  width: 100%;
  text-align: center;
  padding: 4px 0 8px 0;
  font-size: 0.675rem;
  color: #475569;
  font-weight: 700;
  user-select: none;
  -webkit-user-select: none;
  pointer-events: none;
}

.long-strip-end-sentinel {
  width: 100%;
  height: 72px;
  flex-shrink: 0;
  pointer-events: none;
}

/* MODE 2: Wide Strip (Horizontal Single Page) */
.wide-strip-container {
  width: 100%;
  max-width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  overflow: hidden;
  box-sizing: border-box;
  padding-top: max(104px, calc(env(safe-area-inset-top) + 96px));
  padding-bottom: max(88px, calc(env(safe-area-inset-bottom) + 80px));
  user-select: text;
  -webkit-user-select: text;
}

.wide-active-page-stage {
  width: 100%;
  max-width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: visible;
  padding: 4px;
  box-sizing: border-box;
  user-select: text;
  -webkit-user-select: text;
}

/* Remove top/bottom overlay padding when controls are hidden;
   when controls are visible, .wide-active-page-stage uses overflow:visible so zoomed PDFs expand smoothly without shifting center */
.controls-hidden .wide-strip-container {
  padding-top: 0 !important;
  padding-bottom: 0 !important;
  padding-left: 0 !important;
  padding-right: 0 !important;
}

.controls-hidden .wide-active-page-stage {
  padding: 0 !important;
}

.wide-canvas-box {
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  background: #ffffff;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.5);
  border-radius: 4px;
  touch-action: manipulation;
  box-sizing: border-box;
  user-select: text;
  -webkit-user-select: text;
  will-change: transform;
}

.is-zoomed .wide-canvas-box {
  border-radius: 0;
}

.wide-nav-arrow {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  width: 44px;
  height: 44px;
  min-width: 44px;
  min-height: 44px;
  border-radius: 50%;
  background: rgba(15, 23, 42, 0.85);
  border: 1px solid rgba(255, 255, 255, 0.15);
  color: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  z-index: 20;
  backdrop-filter: blur(6px);
  transition: all 0.15s ease;
  box-sizing: border-box;
}

.wide-nav-arrow:hover {
  background: #165dfc;
}

.wide-nav-prev {
  left: 0.65rem;
}

.wide-nav-next {
  right: 0.65rem;
}

/* Subtle Immersive Bottom Wrap & Page Pill (Shown when controls are hidden) */
.immersive-bottom-wrap {
  position: absolute;
  bottom: max(0.85rem, env(safe-area-inset-bottom));
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
  z-index: 35;
  pointer-events: none;
  max-width: 90vw;
}

.immersive-post-test-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.65rem 1.25rem;
  min-height: 44px;
  font-size: 0.875rem;
  font-weight: 700;
  border-radius: 9999px;
  background: var(--btn-primary-bg, #165dfc);
  color: #ffffff;
  border: 1px solid rgba(255, 255, 255, 0.25);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.45), 0 0 0 1px rgba(22, 93, 252, 0.35);
  cursor: pointer;
  white-space: nowrap;
  animation: fadeIn 0.2s ease;
}

.immersive-post-test-btn:active {
  background: var(--btn-primary-active, #1e3a8a);
  transform: scale(0.98);
}

.immersive-page-pill {
  position: relative;
  background: rgba(15, 23, 42, 0.75);
  backdrop-filter: blur(6px);
  color: rgba(255, 255, 255, 0.9);
  font-size: 0.725rem;
  font-weight: 700;
  padding: 0.25rem 0.65rem;
  border-radius: 9999px;
  border: 1px solid rgba(255, 255, 255, 0.15);
  pointer-events: auto;
  cursor: pointer;
  white-space: nowrap;
}

/* 4. Wide Strip Thumbnail Dock */
.wide-thumbnail-dock {
  background: rgba(30, 41, 59, 0.95);
  backdrop-filter: blur(8px);
  border-top: 1px solid rgba(51, 65, 85, 0.7);
  padding: 0.45rem 0.75rem max(0.45rem, env(safe-area-inset-bottom)) 0.75rem;
  flex-shrink: 0;
  z-index: 25;
  width: 100%;
  max-width: 100%;
  box-sizing: border-box;
  overflow: hidden;
  transition: padding-bottom 0.2s ease;
}

.has-post-test-dock .wide-thumbnail-dock {
  padding-bottom: 0.35rem;
}

.has-thumbnail-dock .wide-strip-container {
  padding-bottom: max(148px, calc(env(safe-area-inset-bottom) + 140px));
}

.has-thumbnail-dock.has-post-test-dock .wide-strip-container {
  padding-bottom: max(205px, calc(env(safe-area-inset-bottom) + 195px));
}

.has-post-test-dock:not(.has-thumbnail-dock) .wide-strip-container {
  padding-bottom: max(140px, calc(env(safe-area-inset-bottom) + 130px));
}

.has-post-test-dock .long-strip-container {
  padding-bottom: max(130px, calc(env(safe-area-inset-bottom) + 120px));
}

.thumbnail-dock-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 0.35rem;
}

.dock-toggle-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  background: transparent;
  border: none;
  color: #cbd5e1;
  font-size: 0.75rem;
  font-weight: 700;
  cursor: pointer;
  padding: 4px 6px;
  min-height: 36px;
}

.dock-hint {
  font-size: 0.675rem;
  color: #64748b;
}

.thumbnail-strip-track {
  display: flex;
  gap: 0.65rem;
  overflow-x: auto;
  overflow-y: hidden;
  max-width: 100%;
  box-sizing: border-box;
  padding: 0.25rem 0.5rem 0.45rem 0.5rem;
  scroll-behavior: smooth;
  -webkit-overflow-scrolling: touch;
  scrollbar-width: thin;
  scrollbar-color: #475569 transparent;
}

.thumbnail-strip-track::-webkit-scrollbar {
  height: 4px;
}

.thumbnail-strip-track::-webkit-scrollbar-track {
  background: transparent;
}

.thumbnail-strip-track::-webkit-scrollbar-thumb {
  background: #475569;
  border-radius: 4px;
}

.thumb-item {
  flex: 0 0 auto;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  cursor: pointer;
  transition: transform 0.12s ease;
  user-select: none;
  -webkit-user-select: none;
  padding: 2px 2px;
  outline: none;
}

.thumb-item:focus-visible {
  outline: 2px solid #38bdf8;
  outline-offset: 2px;
  border-radius: 6px;
}

.thumb-item:active {
  transform: scale(0.97);
}

.thumb-preview-wrap {
  width: 62px;
  height: 82px;
  background: #ffffff;
  border: 1.5px solid #475569;
  border-radius: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  overflow: hidden;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.35);
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
  box-sizing: border-box;
}

.thumb-item:hover:not(.active) .thumb-preview-wrap {
  border-color: #94a3b8;
}

.thumb-item.active .thumb-preview-wrap {
  border-color: #165dfc !important;
  box-shadow: 0 0 0 2px #165dfc, 0 2px 6px rgba(22, 93, 252, 0.4);
}

.thumb-canvas {
  display: block;
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
  background: #ffffff;
}

.thumb-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #0f172a;
  color: #94a3b8;
}

.thumb-page-num {
  font-size: 0.8rem;
  font-weight: 700;
  color: #64748b;
}

.thumb-spinner {
  width: 16px;
  height: 16px;
  border: 2px solid rgba(255, 255, 255, 0.2);
  border-top-color: #165dfc;
  border-radius: 50%;
  animation: spin 0.75s linear infinite;
}

.thumb-err-tag {
  font-size: 0.85rem;
  font-weight: 800;
  color: #ef4444;
}

.thumb-label {
  font-size: 0.675rem;
  font-weight: 600;
  color: #94a3b8;
  line-height: 1.2;
  transition: color 0.15s ease;
}

.thumb-item.active .thumb-label {
  color: #38bdf8 !important;
  font-weight: 800;
}

/* 5. Bottom Action Dock */
.viewer-bottom-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.65rem 0.85rem max(0.65rem, env(safe-area-inset-bottom)) 0.85rem;
  background: rgba(15, 23, 42, 0.95);
  backdrop-filter: blur(8px);
  border-top: 1px solid rgba(51, 65, 85, 0.7);
  flex-shrink: 0;
  gap: 0.75rem;
  z-index: 30;
  width: 100%;
  max-width: 100%;
  box-sizing: border-box;
}

.lesson-tag {
  font-size: 0.75rem;
  color: #94a3b8;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 220px;
  display: inline-block;
}

.proceed-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.65rem 1.15rem;
  min-height: 44px;
  font-size: 0.875rem;
  font-weight: 700;
  border-radius: 10px;
  background: var(--btn-primary-bg, #165dfc);
  color: #ffffff;
  border: none;
  cursor: pointer;
  white-space: nowrap;
  box-shadow: 0 2px 6px rgba(22, 93, 252, 0.35);
  box-sizing: border-box;
}

.proceed-btn:hover {
  background: var(--btn-primary-hover, #1e40af);
}

/* Confirmation Modal */
.confirm-modal-backdrop {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(15, 23, 42, 0.8);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.25rem;
  z-index: 10000;
  animation: fadeIn 0.15s ease;
  box-sizing: border-box;
}

.confirm-modal-box {
  background: #ffffff;
  border-radius: 16px;
  padding: 1.5rem;
  width: 100%;
  max-width: 380px;
  text-align: center;
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.4);
  color: #0f172a;
  box-sizing: border-box;
}

.confirm-icon-circle {
  width: 52px;
  height: 52px;
  border-radius: 50%;
  background: #eff6ff;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto 0.85rem;
}

.confirm-title {
  font-size: 1.15rem;
  font-weight: 800;
  margin: 0 0 0.5rem 0;
  color: #0f172a;
}

.confirm-message {
  font-size: 0.875rem;
  color: #475569;
  line-height: 1.5;
  margin: 0 0 1.25rem 0;
}

.confirm-actions {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.modal-btn {
  width: 100%;
  padding: 0.75rem 1rem;
  min-height: 44px;
  font-size: 0.875rem;
  font-weight: 700;
  border-radius: 10px;
  cursor: pointer;
  box-sizing: border-box;
}

.btn-secondary {
  background: #f1f5f9;
  color: #334155;
  border: 1px solid #cbd5e1;
}

.btn-secondary:hover {
  background: #e2e8f0;
}

/* Smooth Transitions for Controls Show / Hide */
.slide-top-enter-active,
.slide-top-leave-active,
.slide-top-sub-enter-active,
.slide-top-sub-leave-active,
.slide-bottom-enter-active,
.slide-bottom-leave-active,
.slide-bottom-sub-enter-active,
.slide-bottom-sub-leave-active {
  transition: transform 0.22s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.22s ease;
}

.slide-top-enter-from,
.slide-top-leave-to {
  transform: translateY(-100%);
  opacity: 0;
}

.slide-top-sub-enter-from,
.slide-top-sub-leave-to {
  transform: translateY(-80%);
  opacity: 0;
}

.slide-bottom-enter-from,
.slide-bottom-leave-to {
  transform: translateY(100%);
  opacity: 0;
}

.slide-bottom-sub-enter-from,
.slide-bottom-sub-leave-to {
  transform: translateY(80%);
  opacity: 0;
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

.page-pill-fade-enter-active {
  transition: opacity 0.15s ease;
}

.page-pill-fade-leave-active {
  transition: opacity 0.3s ease;
}

.page-pill-fade-enter-from,
.page-pill-fade-leave-to {
  opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
  .fade-enter-active,
  .fade-leave-active,
  .page-pill-fade-enter-active,
  .page-pill-fade-leave-active {
    transition: none;
  }
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

@keyframes fadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

/* Mobile Responsiveness & Multi-Breakpoint Polish */
@media (max-width: 600px) {
  .download-pdf-label {
    display: none;
  }
  .download-pdf-btn {
    width: 44px;
    height: 44px;
    min-width: 44px;
    min-height: 44px;
    padding: 0;
  }
  .wide-nav-arrow {
    width: 40px;
    height: 40px;
    min-width: 40px;
    min-height: 40px;
    background: rgba(15, 23, 42, 0.7);
  }
  .wide-nav-prev {
    left: 0.35rem;
  }
  .wide-nav-next {
    right: 0.35rem;
  }
  .thumb-preview-wrap {
    width: 48px;
    height: 64px;
  }
  .thumb-label {
    font-size: 0.625rem;
  }
  .thumbnail-strip-track {
    gap: 0.45rem;
    padding: 0.2rem 0.35rem 0.35rem 0.35rem;
  }
}

@media (max-width: 480px) {
  .lesson-tag {
    display: none;
  }
  .proceed-btn {
    width: 100%;
    justify-content: center;
    min-height: 44px;
  }
  .viewer-top-bar {
    padding: max(0.4rem, env(safe-area-inset-top)) 0.5rem 0.4rem 0.5rem;
  }
  .top-bar-right {
    gap: 0.35rem;
  }
  .download-pdf-btn,
  .nav-icon-btn {
    width: 44px;
    height: 44px;
    min-width: 44px;
    min-height: 44px;
    padding: 0;
  }
  .pdf-back-btn {
    height: 40px;
    min-height: 40px;
    padding: 0 0.7rem;
    font-size: 0.82rem;
  }
  .viewer-controls-bar {
    padding: 0.35rem 0.45rem;
    gap: 0.25rem;
  }
  .mode-btn {
    padding: 0.35rem 0.5rem;
    font-size: 0.75rem;
    min-height: 40px;
  }
  .mode-label-full {
    display: none;
  }
  .mode-label-short {
    display: inline;
  }
  .page-badge-pill {
    padding: 0.25rem 0.4rem;
    font-size: 0.7rem;
  }
  .page-badge-full {
    display: none;
  }
  .page-badge-short {
    display: inline;
  }
  .tap-hint-pill {
    max-width: calc(100% - 24px);
    font-size: 0.74rem;
    padding: 0.4rem 0.5rem 0.4rem 0.75rem;
    white-space: normal;
    border-radius: 14px;
  }
}

/* Compact frame-width adjustments when constrained inside .app-shell (non-fullscreen) */
.mock-pdf-viewer:not(.is-fullscreen) .viewer-top-bar {
  padding: max(0.45rem, env(safe-area-inset-top)) 0.6rem 0.45rem 0.6rem;
}

.mock-pdf-viewer:not(.is-fullscreen) .top-bar-right {
  gap: 0.35rem;
}

.mock-pdf-viewer:not(.is-fullscreen) .download-pdf-label {
  display: none;
}

.mock-pdf-viewer:not(.is-fullscreen) .download-pdf-btn,
.mock-pdf-viewer:not(.is-fullscreen) .nav-icon-btn {
  width: 42px;
  height: 42px;
  min-width: 42px;
  min-height: 42px;
  padding: 0;
}

.mock-pdf-viewer:not(.is-fullscreen) .pdf-back-btn {
  height: 40px;
  min-height: 40px;
  padding: 0 0.7rem;
  font-size: 0.82rem;
}

.mock-pdf-viewer:not(.is-fullscreen) .viewer-controls-bar {
  padding: 0.35rem 0.5rem;
  gap: 0.35rem;
}

.mock-pdf-viewer:not(.is-fullscreen) .mode-btn {
  padding: 0.35rem 0.55rem;
  font-size: 0.76rem;
  min-height: 40px;
}

.mock-pdf-viewer:not(.is-fullscreen) .page-badge-pill {
  padding: 0.25rem 0.45rem;
  font-size: 0.72rem;
}

@media (max-width: 360px) {
  .viewer-controls-bar {
    padding: 0.35rem 0.4rem;
    gap: 0.3rem;
    flex-wrap: wrap;
  }
  .mode-btn {
    padding: 0.3rem 0.42rem;
    gap: 0.25rem;
    font-size: 0.7rem;
  }
  .page-badge-pill {
    padding: 0.22rem 0.4rem;
    font-size: 0.68rem;
  }
}

/* ============================================================
   Floating Text Selection Toolbar (Copy Selected Text)
   ============================================================ */
.pdf-text-selection-toolbar {
  position: fixed;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: rgba(15, 23, 42, 0.94);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  color: #f8fafc;
  padding: 4px 5px;
  border-radius: 9999px;
  box-shadow: 0 10px 25px -4px rgba(0, 0, 0, 0.5), 0 4px 6px -2px rgba(0, 0, 0, 0.3), inset 0 1px 0 rgba(255, 255, 255, 0.15);
  border: 1px solid rgba(255, 255, 255, 0.15);
  z-index: 99999;
  user-select: none;
  -webkit-user-select: none;
  pointer-events: auto;
  white-space: nowrap;
  animation: toolbarPopIn 0.18s cubic-bezier(0.16, 1, 0.3, 1) forwards;
}

@keyframes toolbarPopIn {
  0% {
    opacity: 0;
    transform: scale(0.92) translateY(4px);
  }
  100% {
    opacity: 1;
    transform: scale(1) translateY(0);
  }
}

.toolbar-pop-enter-active,
.toolbar-pop-leave-active {
  transition: opacity 0.15s ease, transform 0.15s ease;
}
.toolbar-pop-enter-from,
.toolbar-pop-leave-to {
  opacity: 0;
  transform: scale(0.92) translateY(4px);
}

.text-toolbar-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  background: transparent;
  border: none;
  color: #f1f5f9;
  font-size: 0.8125rem;
  font-weight: 600;
  padding: 6px 12px;
  border-radius: 9999px;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease, transform 0.1s ease;
  line-height: 1;
  text-decoration: none;
  outline: none;
}

.text-toolbar-btn:hover {
  background: rgba(255, 255, 255, 0.12);
  color: #ffffff;
}

.text-toolbar-btn:active {
  transform: scale(0.96);
  background: rgba(255, 255, 255, 0.18);
}

.text-toolbar-btn.is-copied {
  color: #4ade80;
  background: rgba(74, 222, 128, 0.15);
}

.action-icon {
  flex-shrink: 0;
}

.action-icon.check-icon {
  color: #4ade80;
}

@media (max-width: 480px) {
  .pdf-text-selection-toolbar {
    padding: 4px;
  }
  .text-toolbar-btn {
    font-size: 0.78rem;
    padding: 6px 11px;
    gap: 5px;
  }
  .action-icon {
    width: 14px;
    height: 14px;
  }
}

@media (max-width: 640px) {
  .viewer-controls-bar {
    flex-wrap: wrap;
    gap: 6px;
  }
}
</style>
