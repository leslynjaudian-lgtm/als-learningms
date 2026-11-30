<template>
  <div class="learner-login-container">
    <!-- Concentric Background Blue Rings -->
    <div class="login-bg-circles" aria-hidden="true">
      <div class="circle-layer circle-top-left-1"></div>
      <div class="circle-layer circle-top-left-2"></div>
      <div class="circle-layer circle-top-left-3"></div>
      <div class="circle-layer circle-bottom-right-1"></div>
      <div class="circle-layer circle-bottom-right-2"></div>
      <div class="circle-layer circle-bottom-right-3"></div>
    </div>

    <!-- Centered Login Card -->
    <div class="learner-login-card">
      <!-- Seal Logo & Title -->
      <div class="learner-seal-wrap">
        <img src="/logo.png" alt="ALS Seal" class="learner-seal-img" />
      </div>
      <h1 class="learner-brand-title">ALS LMS</h1>
      <div class="learner-brand-bar"></div>

      <h2 class="learner-login-heading">Learner Login</h2>

      <!-- STEP 1: Full Name Input (Default Flow) -->
      <form v-if="step === 'name'" class="learner-login-form" @submit.prevent="handleLogin">
        <!-- Full Name -->
        <div class="form-field-group">
          <label for="fullName" class="field-label-text">Full Name</label>
          <div class="field-input-box">
            <span class="field-left-icon">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
                <circle cx="12" cy="7" r="4"/>
              </svg>
            </span>
            <input
              id="fullName"
              v-model="fullName"
              type="text"
              class="field-text-input"
              placeholder="I-enter imong name diri"
              required
              autocomplete="name"
            />
          </div>
        </div>

        <!-- Inline Error Banner (below Full Name input) -->
        <div v-if="loginError" class="learner-inline-error" role="alert">
          <svg class="learner-error-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="10"/>
            <line x1="12" y1="8" x2="12" y2="12"/>
            <line x1="12" y1="16" x2="12.01" y2="16"/>
          </svg>
          <span>{{ loginError }}</span>
        </div>

        <button type="submit" class="btn-learner-signin" :disabled="submitting">
          <span>{{ submitting ? 'Logging In…' : 'Login &rarr;' }}</span>
        </button>

        <!-- Info Guidance Callout -->
        <div class="learner-info-callout">
          <div class="info-callout-icon">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="12" cy="12" r="10"/>
              <line x1="12" y1="16" x2="12" y2="12"/>
              <line x1="12" y1="8" x2="12.01" y2="8"/>
            </svg>
          </div>
          <div class="info-callout-text">
            <div>Gamita imong registered "First Name" at "Last Name" para maka login.</div>
            <div class="info-callout-example">Example: "Sophia Bautista"</div>
          </div>
        </div>
      </form>

      <!-- STEP 2: LRN Verification (For Duplicate Names Only) -->
      <form v-else class="learner-login-form" @submit.prevent="handleLrnVerification">
        <!-- Duplicate Notice Box -->
        <div class="learner-duplicate-notice" style="background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 10px; padding: 0.75rem 0.95rem; display: flex; align-items: flex-start; gap: 0.65rem; text-align: left;">
          <div style="color: #1d4ed8; margin-top: 1px; flex-shrink: 0;">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="12" cy="12" r="10"/>
              <line x1="12" y1="16" x2="12" y2="12"/>
              <line x1="12" y1="8" x2="12.01" y2="8"/>
            </svg>
          </div>
          <div style="font-size: 0.825rem; color: #1e40af; font-weight: 600; line-height: 1.4;">
            Multiple learners have the same registered name. Please enter your LRN to identify your account.
          </div>
        </div>

        <!-- LRN Input -->
        <div class="form-field-group">
          <label for="lrn" class="field-label-text">Learner Reference Number (LRN)</label>
          <div class="field-input-box">
            <span class="field-left-icon">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <rect x="3" y="4" width="18" height="16" rx="2"/>
                <line x1="7" y1="8" x2="17" y2="8"/>
                <line x1="7" y1="12" x2="13" y2="12"/>
                <line x1="7" y1="16" x2="10" y2="16"/>
              </svg>
            </span>
            <input
              id="lrn"
              v-model="lrn"
              type="text"
              class="field-text-input"
              placeholder="Enter your LRN"
              required
              autocomplete="off"
            />
          </div>
        </div>

        <!-- Error Banner -->
        <div v-if="loginError" class="learner-inline-error" role="alert">
          <svg class="learner-error-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="10"/>
            <line x1="12" y1="8" x2="12" y2="12"/>
            <line x1="12" y1="16" x2="12.01" y2="16"/>
          </svg>
          <span>{{ loginError }}</span>
        </div>

        <!-- Actions -->
        <div style="display: flex; flex-direction: column; gap: 0.5rem; margin-top: 0.25rem;">
          <button type="submit" class="btn-learner-signin" :disabled="submitting">
            <span>{{ submitting ? 'Verifying…' : 'Continue &rarr;' }}</span>
          </button>
          <button type="button" class="btn-learner-back" @click="goBackToName" :disabled="submitting">
            Back
          </button>
        </div>
      </form>
    </div>

    <!-- Help Modal after 3+ Failed Login Attempts -->
    <Teleport to="body">
      <div v-if="troubleModalOpen" class="learner-modal-overlay" @click.self="closeTroubleModal">
        <div class="learner-modal-card" role="dialog" aria-modal="true" aria-labelledby="learner-trouble-title">
          <div class="learner-modal-header">
            <h2 id="learner-trouble-title" class="learner-modal-title">Having Trouble Logging In?</h2>
            <button
              type="button"
              class="learner-modal-close"
              @click="closeTroubleModal"
              title="Close"
              aria-label="Close modal"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </button>
          </div>

          <div class="learner-modal-body">
            <p class="learner-modal-desc">
              Kung dili gihapon ka maka-login, please contact your ALS Teacher or ALS District Coordinator.
            </p>
            <div class="learner-modal-note">
              Matabangan ka nila nga ma-check ang imong registered name.
            </div>
          </div>

          <div class="learner-modal-footer">
            <button type="button" class="btn-learner-modal-okay" @click="closeTroubleModal">
              Okay
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
import { ref, watch, onMounted, onBeforeUnmount } from 'vue';
import { useRouter } from 'vue-router';
import api from '../api/axios.js';
import { clearLegacySharedModuleProgressKeys, clearLearnerSessionStorage } from '../utils/learnerStorage.js';

const router = useRouter();
const step = ref('name'); // 'name' | 'lrn'
const fullName = ref('');
const lrn = ref('');
const submitting = ref(false);
const loginError = ref('');
const failedAttempts = ref(0);
const troubleModalOpen = ref(false);

watch(troubleModalOpen, (isOpen) => {
  document.body.style.overflow = isOpen ? 'hidden' : '';
});

function closeTroubleModal() {
  troubleModalOpen.value = false;
}

function handleEscapeKey(e) {
  if (e.key === 'Escape' && troubleModalOpen.value) {
    closeTroubleModal();
  }
}

onMounted(() => {
  clearLearnerSessionStorage();
  failedAttempts.value = 0;
  window.addEventListener('keydown', handleEscapeKey);
});

onBeforeUnmount(() => {
  document.body.style.overflow = '';
  window.removeEventListener('keydown', handleEscapeKey);
});

function goBackToName() {
  step.value = 'name';
  lrn.value = '';
  loginError.value = '';
}

function recordFailedLoginAttempt() {
  failedAttempts.value += 1;
  if (failedAttempts.value === 1) {
    loginError.value = 'Please i-enter ang imong registered First Name ug Last Name.';
  } else if (failedAttempts.value === 2) {
    loginError.value = 'Dili gihapon maka-login. Please check ang spelling sa imong name.';
  } else {
    loginError.value = 'Dili gihapon maka-login. Please check ang spelling sa imong name.';
    troubleModalOpen.value = true;
  }
}

function processSuccessfulAuth(data) {
  failedAttempts.value = 0;
  troubleModalOpen.value = false;
  if (data?.token) {
    clearLegacySharedModuleProgressKeys();
    try {
      sessionStorage.clear();
    } catch {}
    const u = data.user;
    localStorage.setItem('als_learner_token', data.token);
    localStorage.setItem('als_learner_authenticated', 'true');
    localStorage.setItem('als_learner_user', JSON.stringify({
      ...u,
      userId: u.id,
      learnerId: u.profile?.id || u.id,
      role: 'LEARNER',
      name: u.profile?.fullName || u.fullName || u.name,
      fullName: u.profile?.fullName || u.fullName || u.name,
      program: u.profile?.level || 'A&E Junior High',
      learningCenter: u.profile?.learningCenter || 'None Assigned',
      learningCenterId: u.profile?.learningCenterId || null,
      teacher: u.profile?.teacher || u.profile?.assignedTeacher || 'None Assigned',
      assignedTeacher: u.profile?.assignedTeacher || u.profile?.teacher || 'None Assigned',
      lrn: u.profile?.lrn || '',
      id: u.profile?.id || u.id,
      profilePhoto: u.profilePhoto || u.profile?.profilePhoto || null,
    }));
    try {
      window.dispatchEvent(new CustomEvent('als-learner-session-changed'));
    } catch {}
    router.push('/home');
  }
}

async function handleLogin() {
  const cleanName = fullName.value.trim();

  if (!cleanName) {
    loginError.value = 'Please enter your full name.';
    return;
  }

  loginError.value = '';
  submitting.value = true;

  try {
    const res = await api.post('/auth/login', {
      fullName: cleanName,
      role: 'LEARNER',
    });

    if (res.data?.requiresLrn) {
      step.value = 'lrn';
      lrn.value = '';
      loginError.value = '';
      return;
    }

    processSuccessfulAuth(res.data);
  } catch (err) {
    if (err.response?.data?.requiresLrn) {
      step.value = 'lrn';
      lrn.value = '';
      loginError.value = '';
    } else if (err.message === 'Network Error' || !err.response) {
      loginError.value = 'Cannot connect to the backend server. Please check your internet connection or verify the server is running.';
    } else if (err.response.status >= 500) {
      loginError.value = 'Something went wrong on the server. Please try again in a moment.';
    } else if (err.response.status === 429) {
      loginError.value = err.response.data?.error || 'Too many login attempts. Please wait a minute and try again.';
    } else if (err.response.status === 401 || err.response.status === 403) {
      recordFailedLoginAttempt();
    } else {
      loginError.value = err.response?.data?.error || 'Please i-enter ang imong registered First Name ug Last Name.';
    }
  } finally {
    submitting.value = false;
  }
}

async function handleLrnVerification() {
  const cleanName = fullName.value.trim();
  const cleanLrn = lrn.value.trim();

  if (!cleanLrn) {
    loginError.value = 'Please enter your LRN to identify your account.';
    return;
  }

  loginError.value = '';
  submitting.value = true;

  try {
    const res = await api.post('/auth/login', {
      fullName: cleanName,
      lrn: cleanLrn,
      role: 'LEARNER',
    });

    processSuccessfulAuth(res.data);
  } catch (err) {
    if (err.message === 'Network Error' || !err.response) {
      loginError.value = 'Cannot connect to the backend server. Please check your internet connection or verify the server is running.';
    } else if (err.response.status >= 500) {
      loginError.value = 'Something went wrong on the server. Please try again in a moment.';
    } else if (err.response.status === 429) {
      loginError.value = err.response.data?.error || 'Too many login attempts. Please wait a minute and try again.';
    } else if (err.response.status === 401 || err.response.status === 403) {
      recordFailedLoginAttempt();
    } else {
      loginError.value = err.response?.data?.error || 'Unable to verify your learner information. Please check your details or contact your ALS teacher.';
    }
  } finally {
    submitting.value = false;
  }
}
</script>

<style scoped>
.btn-learner-back {
  width: 100%;
  padding: 0.75rem 1.25rem;
  background: transparent;
  color: #64748b;
  font-size: 0.9rem;
  font-weight: 600;
  border: 1.5px solid #e2e8f0;
  border-radius: 10px;
  cursor: pointer;
  transition: all 0.2s ease;
  display: flex;
  align-items: center;
  justify-content: center;
}

.btn-learner-back:hover:not(:disabled) {
  background: #f8fafc;
  color: #334155;
  border-color: #cbd5e1;
}

.btn-learner-back:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.info-callout-example {
  margin-top: 0.25rem;
}

.learner-inline-error {
  display: flex;
  align-items: flex-start;
  gap: 0.5rem;
  background: #fef2f2;
  border: 1px solid #fecaca;
  color: #b91c1c;
  font-size: 0.8125rem;
  font-weight: 500;
  line-height: 1.4;
  padding: 0.65rem 0.85rem;
  border-radius: 8px;
  text-align: left;
}

.learner-error-icon {
  flex-shrink: 0;
  margin-top: 1px;
  color: #dc2626;
}

.learner-modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(11, 30, 54, 0.6);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1200;
  padding: 1rem;
}

.learner-modal-card {
  width: 100%;
  max-width: 460px;
  background: #ffffff;
  border-radius: 14px;
  box-shadow: 0 20px 25px -5px rgba(15, 23, 42, 0.15), 0 0 0 1px rgba(0, 0, 0, 0.05);
  overflow: hidden;
}

.learner-modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 1.15rem 1.35rem;
  border-bottom: 1px solid #e2e8f0;
}

.learner-modal-title {
  margin: 0;
  font-size: 1.1rem;
  font-weight: 700;
  color: #0f172a;
}

.learner-modal-close {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: none;
  background: none;
  color: #64748b;
  border-radius: 8px;
  cursor: pointer;
}

.learner-modal-close:hover {
  background: #f1f5f9;
  color: #0f172a;
}

.learner-modal-body {
  padding: 1.25rem 1.35rem;
}

.learner-modal-desc {
  margin: 0 0 0.9rem;
  font-size: 0.9rem;
  color: #334155;
  line-height: 1.5;
}

.learner-modal-note {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  color: #475569;
  border-radius: 8px;
  padding: 0.75rem 0.9rem;
  font-size: 0.85rem;
  line-height: 1.45;
}

.learner-modal-footer {
  display: flex;
  justify-content: flex-end;
  padding: 0.95rem 1.35rem;
  border-top: 1px solid #e2e8f0;
}

.btn-learner-modal-okay {
  background: #0b1e36;
  color: #ffffff;
  border: none;
  border-radius: 8px;
  padding: 0.55rem 1.25rem;
  font-size: 0.875rem;
  font-weight: 600;
  min-height: 40px;
  cursor: pointer;
}

.btn-learner-modal-okay:hover {
  background: #142f52;
}
</style>
