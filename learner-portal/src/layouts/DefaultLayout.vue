<template>
  <div class="app-shell" :class="{ 'is-drawer-open': drawerOpen }">
    <!-- Top Header (Screen 2, 3, 5, 6, 7 standard) -->
    <header class="app-header">
      <div class="header-brand">
        <img src="/logo.png" alt="ALS Naawan District Logo" class="header-seal-img" />
        <div class="header-titles">
          <span class="header-title-main">ALS LMS</span>
          <span class="header-title-sub">Naawan District</span>
        </div>
      </div>
      <div class="header-actions">
        <!-- Notification Bell Wrapper -->
        <div class="notif-wrapper" ref="notifContainerRef">
          <button
            type="button"
            class="header-icon-btn notification-bell"
            :class="{ 'is-shaking': shouldAnimateBell }"
            title="Notifications"
            :aria-label="unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications'"
            :aria-expanded="notifPanelOpen"
            @click.stop="toggleNotifPanel"
          >
            <svg
              :class="['bell-icon', { 'bell-ringing': shouldAnimateBell }]"
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
              <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
            </svg>
            <span
              v-if="unreadCount > 0"
              class="header-notif-badge"
              :class="{ 'is-wide': unreadCount >= 10 }"
              aria-hidden="true"
            >
              {{ unreadCount > 9 ? '9+' : unreadCount }}
            </span>
          </button>

          <!-- Notification Dropdown Panel -->
          <div v-if="notifPanelOpen" class="notif-dropdown-panel" @click.stop>
            <div class="notif-panel-header">
              <div class="notif-panel-title-wrap">
                <span class="notif-panel-title">Notifications</span>
                <span v-if="unreadCount > 0" class="notif-unread-pill">{{ unreadCount }} new</span>
              </div>
              <div class="notif-panel-actions">
                <button
                  v-if="unreadCount > 0"
                  type="button"
                  class="notif-mark-all-btn"
                  @click="handleMarkAllRead"
                >
                  Mark all as read
                </button>
                <button
                  type="button"
                  class="notif-close-btn"
                  aria-label="Sirado"
                  @click="notifPanelOpen = false"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18"/>
                    <line x1="6" y1="6" x2="18" y2="18"/>
                  </svg>
                </button>
              </div>
            </div>

            <div class="notif-panel-body">
              <div v-if="notifications.length === 0" class="notif-empty-state">
                <div class="notif-empty-icon-wrap">
                  <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#16a34a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
                    <polyline points="22 4 12 14.01 9 11.01"/>
                  </svg>
                </div>
                <div class="notif-empty-title">No New Notifications</div>
                <p class="notif-empty-desc">Wala kay bag-ong notifications karon.</p>
              </div>

              <div
                v-for="item in notifications"
                :key="item.notificationKey"
                class="notif-item"
                :class="{ 'is-unread': !item.isRead }"
                role="button"
                tabindex="0"
                @click="handleNotificationClick(item)"
                @keydown.enter="handleNotificationClick(item)"
              >
                <div
                  class="notif-item-icon"
                  :style="{
                    background: getNotificationTypeStyle(getNotificationVisualType(item)).iconBg,
                    color: getNotificationTypeStyle(getNotificationVisualType(item)).iconColor
                  }"
                  aria-hidden="true"
                >
                  <svg v-if="getNotificationVisualType(item) === 'module'" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/>
                    <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>
                  </svg>
                  <svg v-else-if="getNotificationVisualType(item) === 'schedule'" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
                    <line x1="16" y1="2" x2="16" y2="6"/>
                    <line x1="8" y1="2" x2="8" y2="6"/>
                    <line x1="3" y1="10" x2="21" y2="10"/>
                  </svg>
                  <svg v-else-if="getNotificationVisualType(item) === 'submission'" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
                    <polyline points="22 4 12 14.01 9 11.01"/>
                  </svg>
                  <svg v-else-if="getNotificationVisualType(item) === 'reminder'" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <circle cx="12" cy="12" r="10"/>
                    <polyline points="12 6 12 12 16 14"/>
                  </svg>
                  <svg v-else width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
                    <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
                  </svg>
                </div>

                <div class="notif-item-body">
                  <div class="notif-item-top">
                    <div class="notif-item-title-row">
                      <span v-if="!item.isRead" class="notif-unread-dot"></span>
                      <span class="notif-item-title">{{ getNotificationDisplayTitle(item) }}</span>
                    </div>
                    <span class="notif-time">{{ getNotificationRelativeTime(item) }}</span>
                  </div>
                  <div v-if="getNotificationAnnouncementTitle(item)" class="notif-item-announcement-title">
                    {{ getNotificationAnnouncementTitle(item) }}
                  </div>
                  <p class="notif-item-message">{{ getNotificationDisplayMessage(item) }}</p>
                  <div v-if="getNotificationRelevantSender(item)" class="notif-item-sender">
                    From {{ getNotificationRelevantSender(item) }}
                  </div>
                </div>

                <button
                  type="button"
                  class="notif-delete-btn"
                  title="Delete notification"
                  aria-label="Delete notification"
                  @click.stop="handleDeleteNotification(item)"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <polyline points="3 6 5 6 21 6"/>
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                    <line x1="10" y1="11" x2="10" y2="17"/>
                    <line x1="14" y1="11" x2="14" y2="17"/>
                  </svg>
                </button>
              </div>
            </div>

            <div class="notif-panel-footer">
              <router-link to="/notifications" class="notif-view-all-link" @click="notifPanelOpen = false">
                View All Notifications
              </router-link>
              <button
                type="button"
                class="notif-clear-all-btn"
                :disabled="notifications.length === 0 || clearingAll"
                @click.stop="showClearNotifsModal = true"
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <polyline points="3 6 5 6 21 6"/>
                  <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                  <line x1="10" y1="11" x2="10" y2="17"/>
                  <line x1="14" y1="11" x2="14" y2="17"/>
                </svg>
                <span>Clear All</span>
              </button>
            </div>
          </div>
        </div>

        <!-- Profile Icon & Dropdown Wrapper -->
        <div class="profile-wrapper" ref="profileContainerRef">
          <button
            type="button"
            class="header-icon-btn header-profile-btn"
            :class="{ 'is-active': profileMenuOpen }"
            title="My Profile"
            aria-label="Profile ug account menu"
            :aria-expanded="profileMenuOpen"
            @click.stop="toggleProfileMenu"
          >
            <div class="profile-avatar-circle" :class="{ 'has-photo': hasProfilePhoto }">
              <img
                v-if="hasProfilePhoto"
                :src="profilePhotoUrl"
                alt="Learner Profile Photo"
                class="profile-avatar-img"
                @error="handlePhotoError"
              />
              <svg
                v-else
                class="profile-avatar-default"
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
                <circle cx="12" cy="7" r="4"/>
              </svg>
            </div>
          </button>

          <!-- Profile Dropdown Menu -->
          <div v-if="profileMenuOpen" class="profile-dropdown-panel" @click.stop>
            <div v-if="learnerName" class="profile-dropdown-header">
              <div class="profile-dropdown-name">{{ learnerName }}</div>
            </div>

            <div class="profile-dropdown-menu">
              <button
                type="button"
                class="profile-dropdown-item"
                @click="handleNavigateToProfile"
              >
                <span class="profile-item-icon">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
                    <circle cx="12" cy="7" r="4"/>
                  </svg>
                </span>
                <span class="profile-item-label">My Profile</span>
              </button>

              <div class="profile-dropdown-divider"></div>

              <button
                type="button"
                class="profile-dropdown-item item-signout"
                @click="handleProfileLogout"
              >
                <span class="profile-item-icon">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
                    <polyline points="16 17 21 12 16 7"/>
                    <line x1="21" y1="12" x2="9" y2="12"/>
                  </svg>
                </span>
                <span class="profile-item-label">Logout</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </header>

    <!-- Scrollable Main View -->
    <main class="app-main" ref="mainContentRef">
      <router-view />
    </main>

    <!-- Bottom 5-Tab Navigation -->
    <nav class="bottom-nav">
      <router-link to="/home" class="bottom-tab-item" :class="{ active: isHomeTabActive }" exact>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
          <polyline points="9 22 9 12 15 12 15 22"/>
        </svg>
        <span>Home</span>
      </router-link>

      <router-link to="/modules" class="bottom-tab-item" :class="{ active: isModulesTabActive }">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/>
          <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>
        </svg>
        <span>Modules</span>
      </router-link>

      <button
        type="button"
        class="bottom-tab-item"
        :class="{ active: isMoreTabActive }"
        @click="toggleDrawer"
        aria-label="Ablihi ang More nga Menu"
        :aria-expanded="drawerOpen"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <line x1="3" y1="6" x2="21" y2="6"/>
          <line x1="3" y1="12" x2="21" y2="12"/>
          <line x1="3" y1="18" x2="21" y2="18"/>
        </svg>
        <span>More</span>
      </button>
    </nav>

    <!-- Screen 9: Side Drawer Menu (contained strictly inside .app-shell) -->
    <Transition name="drawer-fade">
      <div v-if="drawerOpen" class="drawer-backdrop" @click="drawerOpen = false"></div>
    </Transition>
    <Transition name="drawer-slide">
      <div v-if="drawerOpen" class="drawer-panel" role="dialog" aria-modal="true" aria-label="More navigation menu">
      <div>
        <div class="drawer-header">
          <button class="drawer-close-btn" @click="drawerOpen = false" aria-label="Close menu">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"/>
              <line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
          <img src="/logo.png" alt="ALS Seal" class="drawer-seal-img" />
          <div class="drawer-brand-title">ALS LMS</div>
          <div class="drawer-brand-district">Naawan District</div>
        </div>

        <nav class="drawer-nav">
          <router-link to="/home" class="drawer-nav-item" :class="{ active: isHomeRoute }" @click="drawerOpen = false">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
              <polyline points="9 22 9 12 15 12 15 22"/>
            </svg>
            <span>Home</span>
          </router-link>

          <router-link to="/modules" class="drawer-nav-item" :class="{ active: isModulesRoute }" @click="drawerOpen = false">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/>
              <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>
            </svg>
            <span>My Learning Modules</span>
          </router-link>

          <router-link to="/schedule" class="drawer-nav-item" :class="{ active: isScheduleRoute }" @click="drawerOpen = false">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
              <line x1="16" y1="2" x2="16" y2="6"/>
              <line x1="8" y1="2" x2="8" y2="6"/>
              <line x1="3" y1="10" x2="21" y2="10"/>
            </svg>
            <span>My Schedule</span>
          </router-link>

          <router-link to="/notifications" class="drawer-nav-item" :class="{ active: isNotificationsRoute }" @click="drawerOpen = false">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
              <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
            </svg>
            <span>Notifications</span>
          </router-link>

          <router-link to="/profile" class="drawer-nav-item" :class="{ active: isProfileRoute }" @click="drawerOpen = false">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
              <circle cx="12" cy="7" r="4"/>
            </svg>
            <span>My Profile</span>
          </router-link>

          <router-link to="/help" class="drawer-nav-item" :class="{ active: isHelpRoute }" @click="drawerOpen = false">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="12" cy="12" r="10"/>
              <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/>
              <line x1="12" y1="17" x2="12.01" y2="17"/>
            </svg>
            <span>Help / Guide</span>
          </router-link>

          <button type="button" class="drawer-nav-item item-logout" @click="triggerLogout">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
              <polyline points="16 17 21 12 16 7"/>
              <line x1="21" y1="12" x2="9" y2="12"/>
            </svg>
            <span>Logout</span>
          </button>
        </nav>
      </div>

      <div class="drawer-footer-tag">
        <div>LEARN.</div>
        <div>EXPLORE.</div>
        <div>ACHIEVE.</div>
      </div>
      </div>
    </Transition>

    <!-- Achievement Unlocked Banner & Module Completion Celebration (strictly inside mobile .app-shell) -->
    <AchievementToast />
    <ModuleCelebrationModal />

    <!-- Screen 10: Signout Confirmation Modal -->
    <Teleport to="body">
      <div v-if="logoutModalOpen" class="modal-overlay" @click.self="logoutModalOpen = false">
        <div class="logout-modal-card" role="dialog" aria-modal="true" aria-labelledby="logout-modal-title">
          <div class="logout-icon-wrap">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
              <polyline points="16 17 21 12 16 7"/>
              <line x1="21" y1="12" x2="9" y2="12"/>
            </svg>
          </div>
          <h2 id="logout-modal-title" class="logout-title">Logout</h2>
          <p class="logout-desc">Sigurado ka nga gusto ka mag-logout sa imong account?</p>

          <button type="button" class="btn-logout-confirm" @click="confirmLogout">
            Oo, mag-logout ko
          </button>
          <button type="button" class="btn-logout-cancel" @click="logoutModalOpen = false">
            Dili, Balik Lang
          </button>
        </div>
      </div>
    </Teleport>

    <!-- Clear All Notifications Confirmation Modal -->
    <ConfirmModal
      :open="showClearNotifsModal"
      title="Clear All Notifications?"
      message="Are you sure you want to clear all your notifications? This action cannot be undone."
      cancel-text="Cancel"
      confirm-text="Clear All"
      variant="danger"
      :loading="clearingAll"
      @confirm="confirmClearAllNotifications"
      @cancel="showClearNotifsModal = false"
    >
      <template #icon>
        <div class="notif-clear-modal-icon">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <polyline points="3 6 5 6 21 6"/>
            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
            <line x1="10" y1="11" x2="10" y2="17"/>
            <line x1="14" y1="11" x2="14" y2="17"/>
          </svg>
        </div>
      </template>
    </ConfirmModal>

    <!-- Standardized Action Feedback Toasts (strictly inside mobile .app-shell frame) -->
    <ToastContainer />
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import ToastContainer from '../components/ToastContainer.vue';
import ConfirmModal from '../components/ConfirmModal.vue';
import AchievementToast from '../components/AchievementToast.vue';
import ModuleCelebrationModal from '../components/ModuleCelebrationModal.vue';
import { useNotifications } from '../composables/useNotifications.js';
import { useToast } from '../composables/useToast.js';
import { useAchievements } from '../composables/useAchievements.js';
import { clearLearnerSessionStorage } from '../utils/learnerStorage.js';
import { formatLearnerDisplayName } from '../utils/formatLearnerName.js';
import {
  getNotificationVisualType,
  getNotificationTypeStyle,
  getNotificationDisplayTitle,
  getNotificationAnnouncementTitle,
  getNotificationDisplayMessage,
  getNotificationRelevantSender,
  getNotificationRelativeTime,
} from '../utils/notificationFormat.js';

const route = useRoute();
const router = useRouter();

const {
  resetAchievementsState,
} = useAchievements();

const drawerOpen = ref(false);
const logoutModalOpen = ref(false);
const showClearNotifsModal = ref(false);
const notifPanelOpen = ref(false);
const { showToast } = useToast();
const notifContainerRef = ref(null);
const mainContentRef = ref(null);

const profileMenuOpen = ref(false);
const profileContainerRef = ref(null);
const photoError = ref(false);
const learnerUser = ref(loadStoredLearner());

function loadStoredLearner() {
  try {
    const raw = localStorage.getItem('als_learner_user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function refreshLearnerData() {
  photoError.value = false;
  learnerUser.value = loadStoredLearner();
}

function handlePhotoError() {
  photoError.value = true;
}

const learnerName = computed(() => {
  return formatLearnerDisplayName(learnerUser.value) || 'Learner';
});

const profilePhotoUrl = computed(() => {
  if (photoError.value) return '';
  const raw =
    learnerUser.value?.profilePhoto ||
    learnerUser.value?.user?.profilePhoto ||
    learnerUser.value?.photo ||
    '';
  if (!raw) return '';
  if (raw.startsWith('http://') || raw.startsWith('https://') || raw.startsWith('data:') || raw.startsWith('blob:')) {
    return raw;
  }
  const apiUrl = (import.meta.env.VITE_API_URL || '').trim();
  if (apiUrl && apiUrl.startsWith('http')) {
    const root = apiUrl.replace(/\/api\/?$/, '');
    return `${root}${raw.startsWith('/') ? '' : '/'}${raw}`;
  }
  return raw;
});

const hasProfilePhoto = computed(() => {
  return Boolean(profilePhotoUrl.value);
});

const {
  notifications,
  unreadCount,
  shouldAnimateBell,
  clearingAll,
  fetchNotifications,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  clearAllNotifications,
  clearNotificationsState,
} = useNotifications();

async function handleDeleteNotification(item) {
  try {
    await deleteNotification(item);
  } catch {
    showToast('Failed to delete notification.', 'error');
  }
}

async function confirmClearAllNotifications() {
  try {
    await clearAllNotifications();
    showClearNotifsModal.value = false;
    showToast('All notifications cleared.', 'success');
  } catch {
    showToast('Failed to clear notifications.', 'error');
  }
}

let pollTimer = null;

// Route grouping for Navigation Active States
const isHomeRoute = computed(() => {
  const p = route.path || '';
  const n = route.name || '';
  return p === '/home' || n === 'Dashboard';
});

const isModulesRoute = computed(() => {
  const p = route.path || '';
  const n = route.name || '';
  return p.startsWith('/modules') || n === 'MyModules' || n === 'ModuleDetail';
});

const isScheduleRoute = computed(() => {
  const p = route.path || '';
  const n = route.name || '';
  return p.startsWith('/schedule') || p.startsWith('/learning-sessions') || n === 'Schedule';
});

const isNotificationsRoute = computed(() => {
  const p = route.path || '';
  const n = route.name || '';
  return (
    p.startsWith('/notifications') ||
    p.startsWith('/announcements') ||
    n === 'Notifications'
  );
});

const isProfileRoute = computed(() => {
  const p = route.path || '';
  const n = route.name || '';
  return p.startsWith('/profile') || n === 'Profile';
});

const isHelpRoute = computed(() => {
  const p = route.path || '';
  const n = route.name || '';
  return p.startsWith('/help') || n === 'Help';
});

const isMoreRoute = computed(() => {
  return isScheduleRoute.value || isNotificationsRoute.value || isProfileRoute.value || isHelpRoute.value;
});

// Bottom navigation active states (strictly mutually exclusive: only one item active at a time)
const isMoreTabActive = computed(() => {
  return drawerOpen.value || isMoreRoute.value;
});

const isHomeTabActive = computed(() => {
  if (drawerOpen.value) return false;
  return isHomeRoute.value && !isMoreRoute.value;
});

const isModulesTabActive = computed(() => {
  if (drawerOpen.value) return false;
  return isModulesRoute.value && !isMoreRoute.value;
});

function isCurrentRoute(path) {
  if (path === '/') return route.path === '/';
  return route.path.startsWith(path);
}

function toggleDrawer() {
  drawerOpen.value = !drawerOpen.value;
  if (drawerOpen.value) {
    notifPanelOpen.value = false;
    profileMenuOpen.value = false;
  }
}

function toggleNotifPanel() {
  notifPanelOpen.value = !notifPanelOpen.value;
  if (notifPanelOpen.value) {
    profileMenuOpen.value = false;
  }
}

function toggleProfileMenu() {
  profileMenuOpen.value = !profileMenuOpen.value;
  if (profileMenuOpen.value) {
    notifPanelOpen.value = false;
  }
}

function handleNavigateToProfile() {
  profileMenuOpen.value = false;
  if (route.path !== '/profile') {
    router.push('/profile');
  }
}

function handleProfileLogout() {
  profileMenuOpen.value = false;
  triggerLogout();
}

function formatNotifType(type) {
  const t = String(type || '').toUpperCase();
  if (t === 'MODULE') return 'Module';
  if (t === 'REMINDER') return 'Reminder';
  if (t === 'ANNOUNCEMENT') return 'Announcement';
  if (t === 'SCHEDULE') return 'Schedule';
  return t ? t.charAt(0) + t.slice(1).toLowerCase() : 'Notification';
}

async function handleNotificationClick(item) {
  if (item && !item.isRead) {
    await markAsRead(item.notificationKey);
  }
  notifPanelOpen.value = false;
  let targetUrl = item?.actionUrl;
  if (!targetUrl || targetUrl === '/announcements' || targetUrl === '/notifications') {
    targetUrl = item?.notificationKey
      ? `/notifications?key=${encodeURIComponent(item.notificationKey)}`
      : '/notifications';
  }
  if (route.fullPath !== targetUrl) {
    router.push(targetUrl);
  }
}

async function handleMarkAllRead() {
  await markAllAsRead();
}

function handleDocumentClick(e) {
  if (notifPanelOpen.value && notifContainerRef.value && !notifContainerRef.value.contains(e.target)) {
    notifPanelOpen.value = false;
  }
  if (profileMenuOpen.value && profileContainerRef.value && !profileContainerRef.value.contains(e.target)) {
    profileMenuOpen.value = false;
  }
}

function handleWindowFocus() {
  fetchNotifications();
  refreshLearnerData();
}

function handleStorageChange(e) {
  if (e.key === 'als_learner_user') {
    refreshLearnerData();
  }
}

function handleVisibilityChange() {
  if (document.visibilityState === 'visible') {
    fetchNotifications();
  }
}

watch(
  () => route.fullPath,
  () => {
    drawerOpen.value = false;
    notifPanelOpen.value = false;
    profileMenuOpen.value = false;
    fetchNotifications();
    refreshLearnerData();
    if (mainContentRef.value) {
      mainContentRef.value.scrollTop = 0;
    }
  }
);

onMounted(() => {
  refreshLearnerData();
  fetchNotifications();
  pollTimer = setInterval(fetchNotifications, 15000);
  document.addEventListener('click', handleDocumentClick);
  document.addEventListener('visibilitychange', handleVisibilityChange);
  window.addEventListener('focus', handleWindowFocus);
  window.addEventListener('als-notifications-updated', handleWindowFocus);
  window.addEventListener('als-learner-profile-updated', refreshLearnerData);
  window.addEventListener('storage', handleStorageChange);
});

onBeforeUnmount(() => {
  if (pollTimer) clearInterval(pollTimer);
  document.removeEventListener('click', handleDocumentClick);
  document.removeEventListener('visibilitychange', handleVisibilityChange);
  window.removeEventListener('focus', handleWindowFocus);
  window.removeEventListener('als-notifications-updated', handleWindowFocus);
  window.removeEventListener('als-learner-profile-updated', refreshLearnerData);
  window.removeEventListener('storage', handleStorageChange);
});

function triggerLogout() {
  drawerOpen.value = false;
  profileMenuOpen.value = false;
  logoutModalOpen.value = true;
}

function confirmLogout() {
  logoutModalOpen.value = false;
  notifPanelOpen.value = false;
  profileMenuOpen.value = false;
  learnerUser.value = null;
  clearNotificationsState();
  clearLearnerSessionStorage();
  resetAchievementsState();
  router.push({ name: 'Login' });
}
</script>

<style scoped>
/* App Header Sticky & Base Styling */
.app-header {
  position: sticky;
  top: 0;
  z-index: 100;
  background: #ffffff;
  border-bottom: 1px solid #f1f5f9;
  flex-shrink: 0;
  width: 100%;
  box-sizing: border-box;
}

/* Header Brand & Titles Alignment */
.header-brand {
  display: flex;
  align-items: center;
  gap: 0.65rem;
}

.header-seal-img {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  object-fit: cover;
  flex-shrink: 0;
  display: block;
}

.header-titles {
  display: flex;
  flex-direction: column;
  justify-content: center;
  margin: 0;
  padding: 0;
}

.header-title-main {
  font-size: 1.05rem;
  font-weight: 800;
  color: #0b1e36;
  line-height: 1.15;
  letter-spacing: -0.01em;
  margin: 0;
  padding: 0;
}

.header-title-sub {
  font-size: 0.72rem;
  font-weight: 600;
  color: #64748b;
  letter-spacing: 0.01em;
  text-transform: none !important;
  line-height: 1.15;
  margin: 0;
  padding: 0;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  justify-content: flex-end;
  position: relative;
}

.notif-wrapper {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
}

.profile-wrapper {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
}

.header-icon-btn {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  background: transparent;
  padding: 0;
  margin: 0;
  cursor: pointer;
  color: #334155;
  transition: background-color 0.15s ease, color 0.15s ease;
  position: relative;
  flex-shrink: 0;
  box-sizing: border-box;
  line-height: 1;
}

.header-icon-btn:hover {
  background: #f1f5f9;
  color: #0b1e36;
}

.header-notif-badge {
  position: absolute;
  top: 1px;
  right: 0px;
  min-width: 18px;
  height: 18px;
  padding: 0 4px;
  background: #ef4444;
  color: #ffffff;
  border-radius: 9999px;
  border: 1.5px solid #ffffff;
  font-size: 0.65rem;
  font-weight: 800;
  line-height: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  pointer-events: none;
}

.header-notif-badge.is-wide {
  padding: 0 5px;
  font-size: 0.6rem;
}

.header-profile-btn {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  background: transparent;
  cursor: pointer;
  padding: 0;
  margin: 0;
  transition: all 0.15s ease;
  flex-shrink: 0;
  box-sizing: border-box;
  line-height: 1;
}

.header-profile-btn:hover {
  background: #f1f5f9;
}

.header-profile-btn.is-active {
  background: #e2e8f0;
}

.profile-avatar-circle {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #dbeafe;
  color: #1d4ed8;
  border: 1.5px solid #bfdbfe;
  flex-shrink: 0;
  box-sizing: border-box;
  transition: all 0.15s ease;
}

.profile-avatar-circle.has-photo {
  background: #f8fafc;
  border-color: #cbd5e1;
}

.profile-avatar-img {
  width: 100%;
  height: 100%;
  border-radius: 50%;
  object-fit: cover;
  display: block;
}

.profile-avatar-default {
  display: block;
  color: #1d4ed8;
}

.bell-icon {
  display: block;
  width: 24px;
  height: 24px;
  transform-origin: 50% 15%;
}

/* Profile Dropdown Panel */
.profile-dropdown-panel {
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  width: 190px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  box-shadow: 0 10px 25px -5px rgba(15, 23, 42, 0.14), 0 8px 10px -6px rgba(15, 23, 42, 0.08);
  padding: 6px;
  z-index: 1250;
  display: flex;
  flex-direction: column;
  color: #1e293b;
}

.profile-dropdown-header {
  padding: 8px 10px;
  border-bottom: 1px solid #f1f5f9;
  margin-bottom: 4px;
}

.profile-dropdown-name {
  font-size: 0.84rem;
  font-weight: 700;
  color: #0f172a;
  line-height: 1.3;
  white-space: normal;
  overflow-wrap: break-word;
}

.profile-dropdown-menu {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.profile-dropdown-item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 9px 10px;
  border-radius: 8px;
  border: none;
  background: transparent;
  font-size: 0.84rem;
  font-weight: 600;
  color: #1e293b;
  text-align: left;
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease;
}

.profile-dropdown-item:hover {
  background: #f8fafc;
  color: #0f172a;
}

.profile-item-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  color: #64748b;
  flex-shrink: 0;
}

.profile-dropdown-item:hover .profile-item-icon {
  color: #0f172a;
}

.profile-item-label {
  flex: 1;
}

.profile-dropdown-divider {
  height: 1px;
  background: #f1f5f9;
  margin: 3px 0;
}

.profile-dropdown-item.item-signout {
  color: #dc2626;
}

.profile-dropdown-item.item-signout .profile-item-icon {
  color: #dc2626;
}

.profile-dropdown-item.item-signout:hover {
  background: #fef2f2;
  color: #b91c1c;
}

.profile-dropdown-item.item-signout:hover .profile-item-icon {
  color: #b91c1c;
}

.notification-bell.is-shaking .bell-icon,
.bell-icon.bell-ringing {
  transform-origin: 50% 15%;
  animation: electricBellShake 0.12s linear 12;
  will-change: transform;
}

@keyframes electricBellShake {
  0%, 100% {
    transform: rotate(0deg);
  }
  15% {
    transform: rotate(-12deg);
  }
  30% {
    transform: rotate(12deg);
  }
  45% {
    transform: rotate(-11deg);
  }
  60% {
    transform: rotate(11deg);
  }
  75% {
    transform: rotate(-8deg);
  }
  90% {
    transform: rotate(8deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .notification-bell.is-shaking .bell-icon,
  .bell-icon.bell-ringing {
    animation: none;
  }
}

.notif-dropdown-panel {
  position: absolute;
  top: calc(100% + 10px);
  right: 0;
  width: min(340px, calc(100vw - 24px));
  max-height: 440px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  box-shadow: 0 12px 32px rgba(15, 23, 42, 0.16);
  display: flex;
  flex-direction: column;
  z-index: 1200;
  overflow: hidden;
  color: #1e293b;
}

.notif-panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 14px;
  border-bottom: 1px solid #f1f5f9;
  background: #f8fafc;
}

.notif-panel-title-wrap {
  display: flex;
  align-items: center;
  gap: 8px;
}

.notif-panel-title {
  font-size: 0.9rem;
  font-weight: 700;
  color: #0f172a;
}

.notif-unread-pill {
  font-size: 0.7rem;
  font-weight: 700;
  padding: 2px 7px;
  border-radius: 999px;
  background: #fee2e2;
  color: #dc2626;
}

.notif-panel-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.notif-mark-all-btn {
  background: transparent;
  border: none;
  color: #165dfc;
  font-size: 0.78rem;
  font-weight: 700;
  cursor: pointer;
  padding: 4px 6px;
}

.notif-mark-all-btn:hover {
  text-decoration: underline;
}

.notif-close-btn {
  width: 30px;
  height: 30px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #475569;
  background: transparent;
}

.notif-close-btn:hover {
  background: #e2e8f0;
  color: #0b1e36;
}

.notif-panel-body {
  overflow-y: auto;
  max-height: 340px;
}

.notif-empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 28px 16px;
  text-align: center;
}

.notif-empty-icon-wrap {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  background: #f0fdf4;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 10px;
}

.notif-empty-title {
  font-size: 0.95rem;
  font-weight: 800;
  color: #0b1e36;
  margin-bottom: 4px;
}

.notif-empty-desc {
  font-size: 0.85rem;
  color: #64748b;
  margin: 0;
}

.notif-item {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 12px 14px;
  border-bottom: 1px solid #e2e8f0;
  cursor: pointer;
  transition: background-color 0.15s ease;
  text-align: left;
  min-height: 60px;
  -webkit-tap-highlight-color: transparent;
}

.notif-item:last-child {
  border-bottom: none;
}

.notif-item:hover {
  background: #f8fafc;
}

.notif-item.is-unread {
  background: #f8fbff;
}

.notif-item.is-unread:hover {
  background: #eff6ff;
}

.notif-item-icon {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.notif-item-body {
  flex: 1;
  min-width: 0;
}

.notif-item-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 2px;
}

.notif-delete-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  align-self: center;
  flex-shrink: 0;
  width: 26px;
  height: 26px;
  border-radius: 6px;
  border: 1px solid #fecaca;
  background: #fff1f1;
  color: #b65b60;
  cursor: pointer;
  padding: 0;
  transition: background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease;
}

.notif-delete-btn:hover {
  background: #fee2e2;
  color: #991b1b;
  border-color: #fca5a5;
}

.notif-time {
  font-size: 0.72rem;
  font-weight: 600;
  color: #64748b;
  white-space: nowrap;
  flex-shrink: 0;
  margin-top: 2px;
}

.notif-item-title-row {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.notif-unread-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #165dfc;
  flex-shrink: 0;
}

.notif-item-title {
  font-size: 0.88rem;
  font-weight: 700;
  color: #0b1e36;
  line-height: 1.3;
  word-break: break-word;
}

.notif-item.is-unread .notif-item-title {
  font-weight: 800;
}

.notif-item-announcement-title {
  font-size: 0.82rem;
  font-weight: 700;
  color: #1e293b;
  line-height: 1.3;
  margin-top: 2px;
  word-break: break-word;
}

.notif-item-message {
  font-size: 0.82rem;
  color: #334155;
  margin: 2px 0 0 0;
  line-height: 1.4;
  word-break: break-word;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.notif-item-sender {
  font-size: 0.74rem;
  font-weight: 600;
  color: #64748b;
  margin-top: 4px;
}

.notif-panel-footer {
  padding: 10px 14px;
  border-top: 1px solid #e2e8f0;
  background: #f8fafc;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.notif-view-all-link {
  display: inline-block;
  font-size: 0.85rem;
  font-weight: 700;
  color: #165dfc;
  text-decoration: none;
  padding: 4px 2px;
}

.notif-clear-all-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 10px;
  border-radius: 6px;
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
  background: #fff1f1;
  color: #b65b60;
  border: 1px solid #fecaca;
  transition: background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease;
}

.notif-clear-all-btn:hover:not(:disabled) {
  background: #fee2e2;
  color: #991b1b;
  border-color: #fca5a5;
}

.notif-clear-all-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.notif-clear-modal-icon {
  width: 52px;
  height: 52px;
  border-radius: 9999px;
  background: #fee2e2;
  color: #dc2626;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto;
}

.notif-view-all-link:hover {
  text-decoration: underline;
}

@media (max-width: 480px) {
  .notif-dropdown-panel {
    position: fixed;
    top: 64px;
    left: 8px;
    right: 8px;
    width: auto;
    max-height: calc(100dvh - 144px);
  }
  .notif-panel-body {
    max-height: calc(100dvh - 246px);
  }
}
</style>
