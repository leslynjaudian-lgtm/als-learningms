<template>
  <div ref="frameRef" class="real-preview-shell">
    <!-- Uniform Learner Portal Top Bar (Matches DefaultLayout.vue) -->
    <header class="preview-app-header" aria-hidden="true">
      <div class="preview-header-brand">
        <img src="/logo.png" alt="ALS Naawan District Logo" class="preview-header-seal" />
        <div class="preview-header-titles">
          <span class="preview-header-main">ALS LMS</span>
          <span class="preview-header-sub">Naawan District</span>
        </div>
      </div>
      <div class="preview-header-right">
        <div class="preview-bell-wrap">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
            <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
          </svg>
          <span class="preview-bell-badge">2</span>
        </div>
        <div class="preview-avatar-badge">JD</div>
      </div>
    </header>

    <!-- Uniform Fixed-Height Viewport (No Internal Scrollbars) -->
    <div ref="stageViewportRef" class="preview-stage-viewport">
      <div
        ref="stageCanvasRef"
        class="preview-stage-canvas"
        :style="{
          width: `${LOGICAL_WIDTH}px`,
          transform: `translateY(${offsetY}px) scale(${scaleFactor})`,
        }"
        inert
      >
        <DashboardView
          v-if="activeView === 'dashboard'"
          :demo-mode="true"
          :demo-state="demoState"
        />
        <MyModulesView
          v-else-if="activeView === 'modules'"
          :demo-mode="true"
          :demo-state="demoState"
        />
        <ModuleStudyView
          v-else-if="activeView === 'study'"
          :module-id="demoState?.moduleData?.id || 999"
          :demo-mode="true"
          :demo-state="demoState"
        />
        <ScheduleView
          v-else-if="activeView === 'schedule'"
          :demo-mode="true"
          :demo-state="demoState"
        />
        <AnnouncementsView
          v-else-if="activeView === 'notifications'"
          :demo-mode="true"
          :demo-state="demoState"
        />
        <ProfileView
          v-else-if="activeView === 'profile'"
          :demo-mode="true"
          :demo-state="demoState"
        />
      </div>

      <!-- Dynamic Highlight Ring & Pointer Arrow Positioned Over the Real Target Element -->
      <div
        v-if="spotlightRect"
        class="guide-spotlight-ring"
        :style="{
          top: `${spotlightRect.top}px`,
          left: `${spotlightRect.left}px`,
          width: `${spotlightRect.width}px`,
          height: `${spotlightRect.height}px`,
        }"
        aria-hidden="true"
      >
        <div
          class="guide-pointer-badge"
          :class="spotlightRect.placeAbove ? 'is-above' : 'is-below'"
        >
          <span class="guide-pointer-arrow">{{ spotlightRect.placeAbove ? '↓' : '↑' }}</span>
          <span>{{ pointerLabel || 'Tan-awa diri' }}</span>
        </div>
      </div>
    </div>

    <!-- Uniform Learner Portal Bottom Nav (Matches DefaultLayout.vue) -->
    <nav class="preview-bottom-nav" aria-hidden="true">
      <div class="preview-bnav-item" :class="{ active: activeView === 'dashboard' }">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
          <polyline points="9 22 9 12 15 12 15 22"/>
        </svg>
        <span>Home</span>
      </div>
      <div class="preview-bnav-item" :class="{ active: activeView === 'modules' || activeView === 'study' }">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/>
          <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>
        </svg>
        <span>Modules</span>
      </div>
      <div class="preview-bnav-item" :class="{ active: activeView === 'schedule' || activeView === 'notifications' || activeView === 'profile' }">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <line x1="3" y1="12" x2="21" y2="12"/>
          <line x1="3" y1="6" x2="21" y2="6"/>
          <line x1="3" y1="18" x2="21" y2="18"/>
        </svg>
        <span>More</span>
      </div>
    </nav>
  </div>
</template>

<script setup>
import { ref, watch, nextTick, onMounted, onUnmounted } from 'vue';
import DashboardView from '../views/DashboardView.vue';
import MyModulesView from '../views/MyModulesView.vue';
import ModuleStudyView from '../views/ModuleStudyView.vue';
import ScheduleView from '../views/ScheduleView.vue';
import AnnouncementsView from '../views/AnnouncementsView.vue';
import ProfileView from '../views/ProfileView.vue';

const props = defineProps({
  activeView: { type: String, required: true },
  demoState: { type: Object, default: () => ({}) },
  targetSelector: { type: String, default: '' },
  pointerLabel: { type: String, default: 'Tan-awa diri' },
});

const LOGICAL_WIDTH = 390;

const frameRef = ref(null);
const stageViewportRef = ref(null);
const stageCanvasRef = ref(null);
const scaleFactor = ref(1);
const offsetY = ref(0);
const spotlightRect = ref(null);

let resizeObserver = null;
let refreshTimers = [];

function findVisibleTarget(root, selector) {
  if (!root || !selector) return null;
  const parts = selector.split(',').map((s) => s.trim()).filter(Boolean);
  for (const part of parts) {
    const candidates = root.querySelectorAll(part);
    for (const el of candidates) {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        return el;
      }
    }
  }
  return null;
}

function measureAndFocus() {
  const viewport = stageViewportRef.value;
  const canvas = stageCanvasRef.value;
  if (!viewport || !canvas) return;

  const vpW = viewport.clientWidth;
  const vpH = viewport.clientHeight;
  if (vpW <= 0 || vpH <= 0) return;

  // Scale the logical mobile-width Learner Portal interface cleanly to fit the uniform container
  const nextScale = Math.min(1.12, Math.max(0.68, (vpW - 16) / LOGICAL_WIDTH));
  scaleFactor.value = Number(nextScale.toFixed(4));

  const target = findVisibleTarget(canvas, props.targetSelector);
  if (!target) {
    offsetY.value = 0;
    spotlightRect.value = null;
    return;
  }

  // Compute target position relative to the unshifted canvas top
  const vpRect = viewport.getBoundingClientRect();
  const canvasRect = canvas.getBoundingClientRect();
  const tRect = target.getBoundingClientRect();

  // Current unshifted top of target relative to viewport top
  const targetRelTop = tRect.top - canvasRect.top;
  const targetH = tRect.height;
  const canvasScaledH = canvas.scrollHeight * nextScale;

  // Center the target vertically inside the uniform viewport, clamped to canvas bounds
  let desiredOffset = vpH * 0.42 - (targetRelTop + targetH / 2);
  const minOffset = Math.min(0, vpH - canvasScaledH - 16);
  desiredOffset = Math.max(minOffset, Math.min(0, desiredOffset));
  offsetY.value = Math.round(desiredOffset);

  // Compute final spotlight coordinates in viewport space
  const finalTop = targetRelTop + desiredOffset;
  const finalLeft = tRect.left - vpRect.left;

  spotlightRect.value = {
    top: Math.max(6, Math.round(finalTop - 4)),
    left: Math.max(6, Math.round(finalLeft - 4)),
    width: Math.min(vpW - 12, Math.round(tRect.width + 8)),
    height: Math.min(vpH - 12, Math.round(targetH + 8)),
    placeAbove: finalTop > 56,
  };
}

function scheduleMeasure() {
  refreshTimers.forEach((t) => clearTimeout(t));
  refreshTimers = [];
  nextTick(() => {
    measureAndFocus();
    refreshTimers.push(setTimeout(measureAndFocus, 120));
    refreshTimers.push(setTimeout(measureAndFocus, 350));
  });
}

watch(
  () => [props.activeView, props.targetSelector, props.demoState],
  () => scheduleMeasure(),
  { deep: true, immediate: true }
);

onMounted(() => {
  scheduleMeasure();
  if (typeof ResizeObserver !== 'undefined' && stageViewportRef.value) {
    resizeObserver = new ResizeObserver(() => measureAndFocus());
    resizeObserver.observe(stageViewportRef.value);
  }
  window.addEventListener('resize', measureAndFocus);
});

onUnmounted(() => {
  window.removeEventListener('resize', measureAndFocus);
  if (resizeObserver) resizeObserver.disconnect();
  refreshTimers.forEach((t) => clearTimeout(t));
});
</script>

<style scoped>
.real-preview-shell {
  width: 100%;
  border: 1px solid #cbd5e1;
  border-radius: 14px;
  background: #f8fafc;
  overflow: hidden;
  box-shadow: 0 8px 20px rgba(15, 23, 42, 0.08);
  display: flex;
  flex-direction: column;
}

.preview-app-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.5rem 0.85rem;
  background: #ffffff;
  border-bottom: 1px solid #e2e8f0;
  flex-shrink: 0;
}

.preview-header-brand {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.preview-header-seal {
  width: 28px;
  height: 28px;
  object-fit: contain;
}

.preview-header-titles {
  display: flex;
  flex-direction: column;
  line-height: 1.1;
}

.preview-header-main {
  font-size: 0.88rem;
  font-weight: 800;
  color: #0b1e36;
}

.preview-header-sub {
  font-size: 0.65rem;
  color: #64748b;
  font-weight: 600;
}

.preview-header-right {
  display: flex;
  align-items: center;
  gap: 0.55rem;
}

.preview-bell-wrap {
  position: relative;
  color: #1e293b;
  display: flex;
  align-items: center;
}

.preview-bell-badge {
  position: absolute;
  top: -5px;
  right: -6px;
  background: #dc2626;
  color: #ffffff;
  font-size: 0.6rem;
  font-weight: 700;
  padding: 0 4px;
  border-radius: 999px;
}

.preview-avatar-badge {
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: #dbeafe;
  color: #165dfc;
  font-size: 0.68rem;
  font-weight: 800;
  display: flex;
  align-items: center;
  justify-content: center;
}

/* Uniform fixed-height viewport across every tutorial step (zero internal scrollbars) */
.preview-stage-viewport {
  position: relative;
  width: 100%;
  height: 360px;
  overflow: hidden;
  background: #f8fafc;
  display: flex;
  justify-content: center;
  align-items: flex-start;
  padding-top: 8px;
}

@media (min-width: 640px) {
  .preview-stage-viewport {
    height: 410px;
  }
}

.preview-stage-canvas {
  transform-origin: top center;
  pointer-events: none;
  user-select: none;
  flex-shrink: 0;
  transition: transform 0.22s ease;
}

.guide-spotlight-ring {
  position: absolute;
  z-index: 20;
  pointer-events: none;
  border: 3px solid #f59e0b;
  border-radius: 12px;
  background: rgba(245, 158, 11, 0.08);
  box-shadow: 0 0 0 9999px rgba(15, 23, 42, 0.22);
  transition: all 0.22s ease;
}

.guide-pointer-badge {
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  background: #0f172a;
  color: #ffffff;
  font-size: 0.72rem;
  font-weight: 700;
  padding: 0.24rem 0.6rem;
  border-radius: 999px;
  white-space: nowrap;
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  box-shadow: 0 6px 14px rgba(15, 23, 42, 0.28);
}

.guide-pointer-badge.is-above {
  bottom: calc(100% + 7px);
}

.guide-pointer-badge.is-below {
  top: calc(100% + 7px);
}

.guide-pointer-arrow {
  color: #fbbf24;
  font-weight: 900;
}

.preview-bottom-nav {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  background: #ffffff;
  border-top: 1px solid #e2e8f0;
  padding: 0.4rem 0;
  flex-shrink: 0;
}

.preview-bnav-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.12rem;
  font-size: 0.7rem;
  font-weight: 700;
  color: #64748b;
}

.preview-bnav-item.active {
  color: #165dfc;
}
</style>
