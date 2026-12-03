<template>
  <Transition name="ach-toast-slide">
    <div
      v-if="activeAchievementToast"
      class="ach-toast-banner"
      role="status"
      aria-live="polite"
      :style="{
        borderColor: activeAchievementToast.borderColor || '#BFDBFE',
      }"
      @click="dismissAchievementToast"
    >
      <div
        class="ach-toast-icon"
        :style="{
          backgroundColor: activeAchievementToast.bgColor || '#EAF2FF',
          color: activeAchievementToast.textColor || '#1D4ED8',
        }"
      >
        <AchievementIcon :icon="activeAchievementToast.icon" :size="20" />
      </div>

      <div class="ach-toast-body">
        <span class="ach-toast-eyebrow">Achievement Unlocked!</span>
        <span class="ach-toast-name">{{ activeAchievementToast.name }}</span>
        <span class="ach-toast-desc">{{ activeAchievementToast.description }}</span>
      </div>

      <button
        type="button"
        class="ach-toast-close"
        aria-label="Dismiss notification"
        @click.stop="dismissAchievementToast"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <line x1="18" y1="6" x2="6" y2="18" />
          <line x1="6" y1="6" x2="18" y2="18" />
        </svg>
      </button>
    </div>
  </Transition>
</template>

<script setup>
import { useAchievements } from '../composables/useAchievements.js';
import AchievementIcon from './AchievementIcon.vue';

const { activeAchievementToast, dismissAchievementToast } = useAchievements();
</script>

<style scoped>
.ach-toast-banner {
  position: absolute;
  top: 70px;
  left: 12px;
  right: 12px;
  z-index: 2200;
  display: flex;
  align-items: center;
  gap: 0.7rem;
  padding: 0.7rem 0.85rem;
  background: #ffffff;
  border: 1.5px solid #BFDBFE;
  border-radius: 14px;
  box-shadow: 0 6px 18px rgba(15, 23, 42, 0.12);
  cursor: pointer;
}

.ach-toast-icon {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.ach-toast-body {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
}

.ach-toast-eyebrow {
  font-size: 0.7rem;
  font-weight: 700;
  color: #1d4ed8;
  text-transform: uppercase;
  letter-spacing: 0.03em;
  line-height: 1.2;
}

.ach-toast-name {
  font-size: 0.88rem;
  font-weight: 700;
  color: #0f172a;
  line-height: 1.3;
}

.ach-toast-desc {
  font-size: 0.78rem;
  color: #475569;
  line-height: 1.3;
}

.ach-toast-close {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: none;
  background: #f1f5f9;
  color: #64748b;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
}

.ach-toast-close:hover {
  background: #e2e8f0;
  color: #0f172a;
}

.ach-toast-slide-enter-active,
.ach-toast-slide-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.ach-toast-slide-enter-from,
.ach-toast-slide-leave-to {
  opacity: 0;
  transform: translateY(-10px);
}

@media (prefers-reduced-motion: reduce) {
  .ach-toast-slide-enter-active,
  .ach-toast-slide-leave-active {
    transition: none;
  }
}
</style>
