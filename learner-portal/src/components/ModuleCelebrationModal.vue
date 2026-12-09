<template>
  <Transition name="celebration-fade">
    <div
      v-if="celebrationState.visible"
      class="celebration-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="celebration-title"
      @click.self="handleClose"
    >
      <!-- Subtle pastel confetti layer (2.5s, respects prefers-reduced-motion) -->
      <div class="confetti-layer" aria-hidden="true">
        <span v-for="n in 18" :key="n" class="confetti-piece" :class="`cp-${n}`"></span>
      </div>

      <div class="celebration-modal">
        <button
          type="button"
          class="celebration-close-btn"
          aria-label="Close celebration"
          @click="handleClose"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>

        <!-- Trophy Illustration -->
        <div class="celebration-trophy-wrap" aria-hidden="true">
          <div class="celebration-trophy-circle">
            <AchievementIcon icon="trophy" :size="34" />
          </div>
        </div>

        <h2 id="celebration-title" class="celebration-heading">
          Great job, {{ celebrationState.learnerFirstName }}! 🎉
        </h2>
        <p class="celebration-subtitle">Nahuman na nimo ang module!</p>

        <!-- Completed Module Summary Pill -->
        <div class="celebration-module-box">
          <p class="celebration-module-title">{{ celebrationState.moduleTitle }}</p>
          <span class="celebration-completed-badge">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <polyline points="20 6 9 17 4 12" />
            </svg>
            100% Completed
          </span>
        </div>

        <!-- Newly Unlocked Achievement(s) -->
        <div
          v-if="celebrationState.newlyEarnedAchievements.length > 0"
          class="celebration-achievements-section"
        >
          <p class="celebration-ach-label">
            {{
              celebrationState.newlyEarnedAchievements.length === 1
                ? 'New Achievement Unlocked!'
                : 'New Achievements Unlocked!'
            }}
          </p>
          <div class="celebration-ach-list">
            <div
              v-for="badge in celebrationState.newlyEarnedAchievements"
              :key="badge.code"
              class="celebration-ach-card"
              :style="{
                backgroundColor: badge.bgColor || '#EAF2FF',
                borderColor: badge.borderColor || '#BFDBFE',
              }"
            >
              <div
                class="celebration-ach-icon"
                :style="{ color: badge.textColor || '#1D4ED8' }"
              >
                <AchievementIcon :icon="badge.icon" :size="20" />
              </div>
              <div class="celebration-ach-text">
                <span class="celebration-ach-name">{{ badge.name }}</span>
                <span class="celebration-ach-desc">{{ badge.description }}</span>
              </div>
            </div>
          </div>
        </div>

        <!-- Action Buttons -->
        <div class="celebration-actions">
          <button
            type="button"
            class="celebration-btn celebration-btn-primary"
            @click="goToModules"
          >
            Back to My Learning Modules
          </button>
          <button
            type="button"
            class="celebration-btn celebration-btn-secondary"
            @click="goToHome"
          >
            Back to Home
          </button>
        </div>
      </div>
    </div>
  </Transition>
</template>

<script setup>
import { useRouter } from 'vue-router';
import { useAchievements } from '../composables/useAchievements.js';
import AchievementIcon from './AchievementIcon.vue';

const router = useRouter();
const { celebrationState, closeCelebration } = useAchievements();

function handleClose() {
  closeCelebration();
}

function goToHome() {
  closeCelebration();
  router.push('/home');
}

function goToModules() {
  closeCelebration();
  router.push('/modules');
}
</script>

<style scoped>
.celebration-overlay {
  position: absolute;
  inset: 0;
  z-index: 2500;
  background: rgba(15, 23, 42, 0.48);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
  overflow: hidden;
}

.celebration-modal {
  position: relative;
  z-index: 2;
  width: 100%;
  max-width: 340px;
  max-height: 90%;
  overflow-y: auto;
  background: #ffffff;
  border-radius: 20px;
  padding: 1.5rem 1.25rem 1.35rem;
  text-align: center;
  box-shadow: 0 12px 32px rgba(15, 23, 42, 0.16);
  border: 1px solid #e2e8f0;
}

.celebration-close-btn {
  position: absolute;
  top: 0.85rem;
  right: 0.85rem;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  border: none;
  background: #f1f5f9;
  color: #475569;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.celebration-close-btn:hover {
  background: #e2e8f0;
  color: #0f172a;
}

.celebration-trophy-wrap {
  display: flex;
  justify-content: center;
  margin-bottom: 0.85rem;
}

.celebration-trophy-circle {
  width: 68px;
  height: 68px;
  border-radius: 50%;
  background: #FFF7E0;
  color: #B45309;
  border: 2px solid #FDE68A;
  display: flex;
  align-items: center;
  justify-content: center;
}

.celebration-heading {
  margin: 0 0 0.25rem;
  font-size: 1.2rem;
  font-weight: 700;
  color: #0f172a;
  line-height: 1.3;
}

.celebration-subtitle {
  margin: 0 0 1rem;
  font-size: 0.88rem;
  color: #475569;
  line-height: 1.4;
}

.celebration-module-box {
  background: #EAF2FF;
  border: 1px solid #BFDBFE;
  border-radius: 12px;
  padding: 0.75rem 0.9rem;
  margin-bottom: 1rem;
}

.celebration-module-title {
  margin: 0 0 0.45rem;
  font-size: 0.92rem;
  font-weight: 700;
  color: #1e3a8a;
  line-height: 1.35;
}

.celebration-completed-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.22rem 0.65rem;
  border-radius: 999px;
  background: #EAF6EE;
  color: #15803D;
  border: 1px solid #BBF7D0;
  font-size: 0.76rem;
  font-weight: 600;
}

.celebration-achievements-section {
  margin-bottom: 1.1rem;
  text-align: left;
}

.celebration-ach-label {
  margin: 0 0 0.5rem;
  font-size: 0.78rem;
  font-weight: 700;
  color: #1e40af;
  text-align: center;
  letter-spacing: 0.01em;
}

.celebration-ach-list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.celebration-ach-card {
  display: flex;
  align-items: center;
  gap: 0.7rem;
  padding: 0.65rem 0.75rem;
  border-radius: 12px;
  border: 1px solid transparent;
}

.celebration-ach-icon {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  background: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.celebration-ach-text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.celebration-ach-name {
  font-size: 0.86rem;
  font-weight: 700;
  color: #0f172a;
  line-height: 1.25;
}

.celebration-ach-desc {
  font-size: 0.76rem;
  color: #334155;
  line-height: 1.3;
}

.celebration-actions {
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
}

.celebration-btn {
  width: 100%;
  min-height: 44px;
  padding: 0.65rem 1rem;
  border-radius: 12px;
  font-size: 0.88rem;
  font-weight: 600;
  cursor: pointer;
  border: none;
  transition: background-color 0.15s ease;
}

.celebration-btn-primary {
  background: #1d4ed8;
  color: #ffffff;
}

.celebration-btn-primary:hover {
  background: #1e40af;
}

.celebration-btn-secondary {
  background: #f1f5f9;
  color: #334155;
  border: 1px solid #cbd5e1;
}

.celebration-btn-secondary:hover {
  background: #e2e8f0;
}

/* Subtle 2.5s pastel confetti */
.confetti-layer {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
  z-index: 1;
}

.confetti-piece {
  position: absolute;
  top: -12px;
  width: 8px;
  height: 12px;
  border-radius: 2px;
  opacity: 0;
  animation: confetti-fall 2.5s ease-out forwards;
}

.cp-1 { left: 6%; background: #93c5fd; animation-delay: 0.05s; }
.cp-2 { left: 12%; background: #fde68a; animation-delay: 0.2s; }
.cp-3 { left: 18%; background: #86efac; animation-delay: 0.1s; }
.cp-4 { left: 24%; background: #c4b5fd; animation-delay: 0.35s; }
.cp-5 { left: 30%; background: #fdba74; animation-delay: 0.15s; }
.cp-6 { left: 36%; background: #5eead4; animation-delay: 0.28s; }
.cp-7 { left: 42%; background: #93c5fd; animation-delay: 0.08s; }
.cp-8 { left: 48%; background: #fde68a; animation-delay: 0.3s; }
.cp-9 { left: 54%; background: #86efac; animation-delay: 0.18s; }
.cp-10 { left: 60%; background: #c4b5fd; animation-delay: 0.12s; }
.cp-11 { left: 66%; background: #fdba74; animation-delay: 0.25s; }
.cp-12 { left: 72%; background: #5eead4; animation-delay: 0.06s; }
.cp-13 { left: 78%; background: #93c5fd; animation-delay: 0.22s; }
.cp-14 { left: 84%; background: #fde68a; animation-delay: 0.14s; }
.cp-15 { left: 90%; background: #86efac; animation-delay: 0.32s; }
.cp-16 { left: 20%; background: #fde68a; animation-delay: 0.4s; }
.cp-17 { left: 52%; background: #93c5fd; animation-delay: 0.45s; }
.cp-18 { left: 80%; background: #c4b5fd; animation-delay: 0.38s; }

@keyframes confetti-fall {
  0% {
    transform: translateY(0) rotate(0deg);
    opacity: 0.9;
  }
  75% {
    opacity: 0.85;
  }
  100% {
    transform: translateY(420px) rotate(260deg);
    opacity: 0;
  }
}

.celebration-fade-enter-active,
.celebration-fade-leave-active {
  transition: opacity 0.18s ease;
}

.celebration-fade-enter-from,
.celebration-fade-leave-to {
  opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
  .confetti-layer {
    display: none;
  }
  .celebration-fade-enter-active,
  .celebration-fade-leave-active {
    transition: none;
  }
}
</style>
