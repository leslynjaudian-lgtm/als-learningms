<template>
  <div class="teacher-login-page">
    <!-- Background Layered Concentric Circle Arcs -->
    <div class="login-bg-circles" aria-hidden="true">
      <!-- Left side concentric rings -->
      <div class="circle-layer circle-left-1"></div>
      <div class="circle-layer circle-left-2"></div>
      <div class="circle-layer circle-left-3"></div>

      <!-- Right side concentric rings -->
      <div class="circle-layer circle-right-1"></div>
      <div class="circle-layer circle-right-2"></div>
      <div class="circle-layer circle-right-3"></div>
    </div>

    <!-- Centered Compact Login Card -->
    <div class="teacher-login-card-box">
      <!-- Seal Logo -->
      <div class="login-seal-wrap">
        <img src="/logo.png" alt="ALS Official Seal" class="login-seal-img" />
      </div>

      <!-- Login Title & Description -->
      <div class="login-header-group">
        <h1 class="login-heading teacher-login-heading">Teacher Login</h1>
        <p class="login-subtitle">Sign in to access the Teacher Portal.</p>
      </div>

      <!-- Login Form -->
      <form class="login-form-content" @submit.prevent="handleLogin">
        <!-- Username -->
        <div class="form-group-item">
          <label for="teacherId" class="field-label">Username</label>
          <div class="field-wrapper">
            <span class="field-icon-left">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
                <circle cx="12" cy="7" r="4"/>
              </svg>
            </span>
            <input
              id="teacherId"
              v-model="form.teacherId"
              type="text"
              class="field-input"
              placeholder="Enter your username"
              required
              autocomplete="username"
            />
          </div>
        </div>

        <!-- Password -->
        <div class="form-group-item">
          <label for="password" class="field-label">Password</label>
          <div class="field-wrapper">
            <span class="field-icon-left">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
                <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
              </svg>
            </span>
            <input
              id="password"
              v-model="form.password"
              :type="showPassword ? 'text' : 'password'"
              class="field-input"
              placeholder="Enter your password"
              required
              autocomplete="current-password"
            />
            <button
              type="button"
              class="field-toggle-eye"
              @click="showPassword = !showPassword"
              title="Toggle password visibility"
              aria-label="Toggle password visibility"
            >
              <svg v-if="showPassword" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                <circle cx="12" cy="12" r="3"/>
              </svg>
              <svg v-else width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/>
                <line x1="1" y1="1" x2="23" y2="23"/>
              </svg>
            </button>
          </div>
        </div>

        <!-- Error Banner -->
        <div v-if="loginError" class="login-error-message" role="alert">
          {{ loginError }}
        </div>

        <!-- Submit Button -->
        <button type="submit" class="btn-signin-primary" :disabled="submitting">
          <span>{{ submitting ? 'Signing In…' : 'Sign In' }}</span>
        </button>

        <!-- Forgot Password Link -->
        <div class="forgot-pwd-row">
          <a href="#forgot" class="link-forgot" @click.prevent="handleForgotPassword">
            Forgot Password?
          </a>
        </div>
      </form>
    </div>

    <!-- Forgot Password Modal -->
    <Teleport to="body">
      <div v-if="forgotModalOpen" class="modal-overlay forgot-modal-overlay" @click.self="closeForgotModal">
        <div class="modal forgot-modal-card" role="dialog" aria-modal="true" aria-labelledby="teacher-forgot-modal-title">
          <div class="modal-header forgot-modal-header">
            <h2 id="teacher-forgot-modal-title" class="modal-title">Forgot Password?</h2>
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
              Please contact the ALS District Coordinator or Administrator to reset your Teacher credentials.
            </p>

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
import { loginTeacher } from '../api/auth.js';
import { useTeacherSession } from '../composables/useTeacherSession.js';

const router = useRouter();
const { setSession, clearSession } = useTeacherSession();
const showPassword = ref(false);
const submitting = ref(false);
const loginError = ref('');
const forgotModalOpen = ref(false);

watch(forgotModalOpen, (isOpen) => {
  document.body.style.overflow = isOpen ? 'hidden' : '';
});

function handleEscapeKey(e) {
  if (e.key === 'Escape' && forgotModalOpen.value) {
    closeForgotModal();
  }
}

onMounted(() => {
  clearSession();
  window.addEventListener('keydown', handleEscapeKey);
});

onBeforeUnmount(() => {
  document.body.style.overflow = '';
  window.removeEventListener('keydown', handleEscapeKey);
});

const form = reactive({
  teacherId: '',
  password: '',
});

function handleForgotPassword() {
  forgotModalOpen.value = true;
}

function closeForgotModal() {
  forgotModalOpen.value = false;
}

async function handleLogin() {
  loginError.value = '';
  submitting.value = true;
  try {
    const { data } = await loginTeacher({
      username: form.teacherId.trim(),
      teacherId: form.teacherId.trim(),
      password: form.password,
    });
    if (data) {
      const teacherProfile = data.teacher || data.user?.profile || data.user;
      if (teacherProfile) {
        setSession(teacherProfile, data.token);
        router.push({ name: 'Dashboard' });
      }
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
        'Invalid username or password. Please verify your Teacher credentials.';
    }
  } finally {
    submitting.value = false;
  }
}
</script>

<style scoped>
.login-header-group {
  width: 100%;
  text-align: center;
  margin-bottom: 1.25rem;
}

.teacher-login-heading {
  margin: 0;
}

.login-subtitle {
  margin: 0.35rem 0 0;
  font-size: 0.85rem;
  color: #475569;
  line-height: 1.4;
}

.login-error-message {
  background: #FDF2F2;
  border: 1px solid rgba(198, 40, 40, 0.28);
  color: #C62828;
  font-size: 0.8125rem;
  font-weight: 500;
  padding: 0.6rem 0.85rem;
  border-radius: 8px;
  text-align: center;
  margin-top: 0.25rem;
  line-height: 1.4;
}

.login-success-message {
  background: #F0F9F3;
  border: 1px solid rgba(33, 139, 66, 0.28);
  color: #218B42;
  font-size: 0.8125rem;
  font-weight: 500;
  padding: 0.6rem 0.85rem;
  border-radius: 8px;
  text-align: center;
  margin-top: 0.25rem;
  line-height: 1.4;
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
  border-bottom: 1px solid #E2E8F0;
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

.forgot-security-note {
  background: #F5F7FA;
  border: 1px solid #D8E0EA;
  color: #092440;
  border-radius: 8px;
  padding: 0.7rem 0.9rem;
  font-size: 0.82rem;
  line-height: 1.45;
}
</style>
