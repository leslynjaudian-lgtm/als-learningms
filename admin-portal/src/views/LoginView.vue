<template>
  <div class="login-container">
    <!-- Left Hero Brand Panel -->
    <div class="login-hero">
      <div class="login-hero-dots"></div>
      <div class="login-hero-wave"></div>

      <!-- Center Branding & Quote -->
      <div class="login-hero-content">
        <img src="/logo.png" alt="ALS Naawan District Logo" class="login-seal-img" />
        <h1 class="login-hero-title">ALS LMS</h1>
        <h2 class="login-hero-district">Naawan District</h2>
        <div class="login-hero-divider"></div>

        <p class="login-hero-quote">
          “Lifelong Learning for a Brighter<br />Tomorrow.”
        </p>
      </div>
    </div>

    <!-- Right Login Form Area -->
    <div class="login-form-area">
      <div class="login-card admin-login-card">
        <div class="admin-login-header">
          <h2 class="admin-login-heading">Admin Login</h2>
          <p class="admin-login-subtitle">Sign in to access the Admin Portal.</p>
        </div>

        <form @submit.prevent="handleLogin" class="admin-login-form-content">
          <!-- Username Input -->
          <div class="admin-form-group-item">
            <label for="admin-username" class="admin-field-label">Username</label>
            <div class="admin-field-wrapper">
              <span class="admin-field-icon-left">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
                  <circle cx="12" cy="7" r="4"/>
                </svg>
              </span>
              <input
                id="admin-username"
                v-model="form.username"
                type="text"
                class="admin-field-input"
                placeholder="Enter your username"
                required
                autocomplete="username"
              />
            </div>
          </div>

          <!-- Password Input -->
          <div class="admin-form-group-item">
            <label for="admin-password" class="admin-field-label">Password</label>
            <div class="admin-field-wrapper">
              <span class="admin-field-icon-left">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
                  <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                </svg>
              </span>
              <input
                id="admin-password"
                v-model="form.password"
                :type="showPassword ? 'text' : 'password'"
                class="admin-field-input admin-field-input-pwd"
                placeholder="Enter your password"
                required
                autocomplete="current-password"
              />
              <button
                type="button"
                class="admin-field-toggle-eye"
                @click="showPassword = !showPassword"
                title="Toggle password visibility"
                aria-label="Toggle password visibility"
              >
                <svg v-if="showPassword" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                  <circle cx="12" cy="12" r="3"/>
                </svg>
                <svg v-else width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/>
                  <line x1="1" y1="1" x2="23" y2="23"/>
                </svg>
              </button>
            </div>
          </div>

          <!-- Error Banner -->
          <div v-if="loginError" class="admin-login-error-banner" role="alert">
            {{ loginError }}
          </div>

          <!-- Primary Submit Button -->
          <button type="submit" class="admin-btn-signin-primary" :disabled="submitting">
            <span>{{ submitting ? 'Signing In…' : 'Sign In' }}</span>
          </button>

          <!-- Forgot Password Link (centered below Sign In, matching Teacher Login) -->
          <div class="admin-forgot-pwd-row">
            <a href="#forgot" class="admin-link-forgot" @click.prevent="openForgotModal">
              Forgot Password?
            </a>
          </div>
        </form>
      </div>
    </div>

    <!-- Forgot Password Modal -->
    <Teleport to="body">
      <div v-if="forgotModalOpen" class="modal-overlay forgot-modal-overlay" @click.self="closeForgotModal">
        <div class="modal forgot-modal-card" role="dialog" aria-modal="true" aria-labelledby="forgot-modal-title">
          <div class="modal-header forgot-modal-header">
            <h2 id="forgot-modal-title" class="modal-title">Forgot Password?</h2>
            <button
              type="button"
              class="modal-close"
              @click="closeForgotModal"
              title="Close"
              aria-label="Close modal"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </button>
          </div>

          <div class="modal-body forgot-modal-body">
            <p class="forgot-description">
              Please contact the designated system representative for assistance in resetting your password.
            </p>

            <div class="forgot-email-box">
              <div class="forgot-email-label">REPRESENTATIVE</div>
              <div class="forgot-rep-rows">
                <div class="forgot-email-row">
                  <svg class="forgot-mail-icon" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
                    <circle cx="12" cy="7" r="4"/>
                  </svg>
                  <span class="forgot-rep-name">{{ representativeName }}</span>
                </div>
                <div class="forgot-email-row">
                  <svg class="forgot-mail-icon" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <rect x="2" y="4" width="20" height="16" rx="2"/>
                    <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>
                  </svg>
                  <a
                    :href="`mailto:${developerEmail}`"
                    class="forgot-email-link"
                  >
                    {{ developerEmail }}
                  </a>
                </div>
              </div>
            </div>

            <div class="forgot-security-note">
              For security purposes, your identity must be verified before your password can be reset.
            </div>
          </div>

          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" @click="closeForgotModal">
              Close
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
import { reactive, ref, watch, onMounted, onBeforeUnmount } from 'vue';
import { useRouter } from 'vue-router';
import api from '../api/axios.js';
import { useAdminSession } from '../composables/useAdminSession.js';

const router = useRouter();
const { setAdminSession, clearAdminSession } = useAdminSession();
const showPassword = ref(false);
const submitting = ref(false);
const loginError = ref('');
const forgotModalOpen = ref(false);

const representativeName = 'Leslyn Jaudian';
const developerEmail = 'leslynjaudian@gmail.com';

watch(forgotModalOpen, (isOpen) => {
  document.body.style.overflow = isOpen ? 'hidden' : '';
});

function openForgotModal() {
  forgotModalOpen.value = true;
}

function closeForgotModal() {
  forgotModalOpen.value = false;
}

function handleEscapeKey(e) {
  if (e.key === 'Escape' && forgotModalOpen.value) {
    closeForgotModal();
  }
}

onMounted(() => {
  clearAdminSession();
  window.addEventListener('keydown', handleEscapeKey);
});

onBeforeUnmount(() => {
  document.body.style.overflow = '';
  window.removeEventListener('keydown', handleEscapeKey);
});

const form = reactive({
  username: '',
  password: '',
});

async function handleLogin() {
  loginError.value = '';
  submitting.value = true;
  try {
    const res = await api.post('/auth/login', {
      username: form.username.trim(),
      password: form.password,
      role: 'ADMIN',
    });

    if (res.data?.token) {
      setAdminSession(res.data.user, res.data.token);
      router.push({ name: 'Dashboard' });
    }
  } catch (err) {
    if (err.code === 'ECONNABORTED' || /timeout/i.test(err.message || '')) {
      loginError.value =
        'The login request timed out. Please verify the backend server is responsive and try again.';
    } else if (!err.response || err.code === 'ERR_NETWORK' || err.message === 'Network Error') {
      loginError.value =
        'Unable to connect to the backend server. Please make sure the server is running and try again.';
    } else if (err.response.status >= 500) {
      loginError.value =
        err.response?.data?.error ||
        'A server error occurred while signing in. Please try again in a moment.';
    } else {
      loginError.value =
        err.response?.data?.error ||
        'Invalid admin username or password. Please verify your credentials.';
    }
  } finally {
    submitting.value = false;
  }
}
</script>

<style scoped>
.admin-login-card {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.admin-login-header {
  text-align: center;
  margin-bottom: 1.25rem;
  width: 100%;
}

.admin-login-heading {
  font-size: 1.35rem;
  font-weight: 800;
  color: #092440;
  letter-spacing: -0.02em;
  line-height: 1.2;
  margin: 0;
}

.admin-login-subtitle {
  margin: 0.35rem 0 0;
  font-size: 0.85rem;
  color: #64748b;
}

.admin-login-form-content {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 0.95rem;
  text-align: left;
}

.admin-form-group-item {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.admin-field-label {
  font-size: 0.825rem;
  font-weight: 700;
  color: #092440;
}

.admin-field-wrapper {
  position: relative;
  display: flex;
  align-items: center;
}

.admin-field-icon-left {
  position: absolute;
  left: 0.85rem;
  color: #64748b;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
}

.admin-field-input {
  width: 100%;
  box-sizing: border-box;
  padding: 0.65rem 0.85rem 0.65rem 2.45rem;
  border: 1.5px solid #e2e8f0;
  border-radius: 9px;
  font-size: 0.875rem;
  color: #092440;
  background: #ffffff;
  transition: all 0.2s ease;
}

.admin-field-input-pwd {
  padding-right: 2.5rem;
}

.admin-field-input:focus {
  outline: none;
  border-color: #103C78;
  box-shadow: 0 0 0 3px rgba(16, 60, 120, 0.14);
}

.admin-field-input::placeholder {
  color: #94a3b8;
  font-size: 0.825rem;
}

.admin-field-toggle-eye {
  position: absolute;
  right: 0.75rem;
  background: none;
  border: none;
  color: #64748b;
  padding: 0.25rem;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  border-radius: 6px;
  transition: color 0.15s;
}

.admin-field-toggle-eye:hover {
  color: #092440;
}

.admin-login-error-banner {
  background: #FDF2F2;
  border: 1px solid rgba(198, 40, 40, 0.28);
  color: #C62828;
  font-size: 0.8125rem;
  padding: 0.6rem 0.85rem;
  border-radius: 6px;
  text-align: center;
}

.admin-login-success-banner {
  background: #F0F9F3;
  border: 1px solid rgba(33, 139, 66, 0.28);
  color: #218B42;
  font-size: 0.8125rem;
  padding: 0.6rem 0.85rem;
  border-radius: 6px;
  text-align: center;
}

.admin-btn-signin-primary {
  width: 100%;
  padding: 0.75rem 1.25rem;
  background: #103C78;
  color: #FFFFFF;
  font-size: 0.925rem;
  font-weight: 700;
  border: none;
  border-radius: 9px;
  cursor: pointer;
  transition: all 0.2s ease;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 4px 12px rgba(16, 60, 120, 0.25);
  margin-top: 0.25rem;
}

.admin-btn-signin-primary:hover:not(:disabled) {
  background: #092440;
  box-shadow: 0 6px 16px rgba(9, 36, 64, 0.32);
  transform: translateY(-1px);
}

.admin-btn-signin-primary:active:not(:disabled) {
  transform: translateY(1px);
}

.admin-btn-signin-primary:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}

.admin-forgot-pwd-row {
  text-align: center;
  margin-top: 0.15rem;
}

.admin-link-forgot {
  font-size: 0.825rem;
  font-weight: 600;
  color: #103C78;
  text-decoration: none;
  transition: color 0.15s;
}

.admin-link-forgot:hover {
  color: #092440;
  text-decoration: underline;
}

.forgot-modal-overlay {
  z-index: 1200;
}

.forgot-modal-card {
  max-width: 480px;
  width: 94%;
  background: #FFFFFF;
  border-radius: 14px;
  overflow: hidden;
}

.forgot-modal-header {
  border-bottom: 1px solid #e2e8f0;
  padding: 1.15rem 1.5rem;
}

.forgot-modal-body {
  padding: 1.35rem 1.5rem;
}

.forgot-description {
  margin: 0 0 1rem;
  font-size: 0.875rem;
  color: #475569;
  line-height: 1.5;
}

.forgot-email-box {
  background: #F5F7FA;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 0.85rem 1rem;
  margin-bottom: 1rem;
}

.forgot-email-label {
  font-size: 0.72rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.03em;
  color: #64748b;
  margin-bottom: 0.35rem;
}

.forgot-rep-rows {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.forgot-rep-name {
  color: #092440;
  font-size: 0.9rem;
  font-weight: 600;
}

.forgot-email-row {
  display: flex;
  align-items: center;
  gap: 0.55rem;
}

.forgot-mail-icon {
  color: #103C78;
  flex-shrink: 0;
}

.forgot-email-link {
  color: #103C78;
  font-size: 0.9rem;
  font-weight: 600;
  text-decoration: none;
  word-break: break-all;
}

.forgot-email-link:hover {
  color: #092440;
  text-decoration: underline;
}

.forgot-security-note {
  background: #F5F7FA;
  border: 1px solid #e2e8f0;
  color: #092440;
  border-radius: 8px;
  padding: 0.7rem 0.9rem;
  font-size: 0.82rem;
  line-height: 1.45;
}
</style>
