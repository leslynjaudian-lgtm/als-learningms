<template>
  <div class="help-page">
    <!-- LANDING PAGE -->
    <template v-if="mode === 'landing'">
      <div class="help-header">
        <button type="button" class="help-back-btn" @click="$router.back()" aria-label="Back">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <line x1="19" y1="12" x2="5" y2="12"/>
            <polyline points="12 19 5 12 12 5"/>
          </svg>
        </button>
        <div>
          <h1 class="help-title">Help / Guide</h1>
          <p class="help-subtitle">Step-by-step visual guide sa ALS LMS</p>
        </div>
      </div>

      <section class="guide-hero-card">
        <div class="guide-hero-illustration" aria-hidden="true">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#165dfc" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
            <path d="M2 5h6a4 4 0 0 1 4 4v11a3 3 0 0 0-3-3H2z" />
            <path d="M22 5h-6a4 4 0 0 0-4 4v11a3 3 0 0 1 3-3h7z" />
            <circle cx="18" cy="18" r="3" fill="#eff6ff" />
          </svg>
        </div>

        <h2 class="guide-hero-heading">Learn How to Use ALS LMS</h2>
        <p class="guide-hero-desc">
          Sunda lang ang step-by-step guide para mas sayon nimo magamit ang ALS LMS.
        </p>

        <button type="button" class="btn-start-guide" @click="startGuide">
          <span>Start Guide</span>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
            <line x1="5" y1="12" x2="19" y2="12"/>
            <polyline points="12 5 19 12 12 19"/>
          </svg>
        </button>
      </section>
    </template>

    <!-- INTERACTIVE VISUAL WALKTHROUGH -->
    <template v-else-if="mode === 'tutorial'">
      <div class="tutorial-shell">
        <div class="tutorial-top-bar">
          <div class="tutorial-step-meta">
            <span class="tutorial-step-counter">Step {{ currentStepIndex + 1 }} of {{ tutorialSteps.length }}</span>
          </div>
          <div class="tutorial-top-actions">
            <button type="button" class="btn-skip-guide" @click="exitToLanding">
              Skip Guide
            </button>
            <button type="button" class="btn-close-guide" aria-label="Close Guide" @click="exitToLanding">
              &times;
            </button>
          </div>
        </div>

        <!-- Progress Bar -->
        <div class="tutorial-progress-track" role="progressbar" :aria-valuenow="progressPercent" aria-valuemin="0" aria-valuemax="100">
          <div class="tutorial-progress-fill" :style="{ width: `${progressPercent}%` }"></div>
        </div>

        <!-- Instruction Card (Consistent Height) -->
        <Transition name="step-fade" mode="out-in">
          <div :key="currentStep.key" class="tutorial-instruction-card">
            <h2 class="tutorial-step-title">{{ currentStep.title }}</h2>
            <p class="tutorial-step-desc">{{ currentStep.description }}</p>
          </div>
        </Transition>

        <!-- Uniform Visual Preview Container (No Internal Scrollbars) -->
        <HelpTutorialPreview
          :active-view="currentStep.activeView"
          :demo-state="currentStep.demoState"
          :target-selector="currentStep.targetSelector"
          :pointer-label="currentStep.pointerLabel"
        />

        <!-- Bottom Tutorial Navigation -->
        <div class="tutorial-nav-footer">
          <button
            type="button"
            class="btn-tutorial-back"
            :disabled="currentStepIndex === 0"
            @click="prevStep"
          >
            Back
          </button>
          <button
            type="button"
            class="btn-tutorial-next"
            @click="nextStep"
          >
            {{ isLastStep ? 'Finish' : 'Next' }}
          </button>
        </div>
      </div>
    </template>

    <!-- COMPLETION SCREEN -->
    <template v-else>
      <section class="guide-complete-card">
        <div class="complete-icon-circle" aria-hidden="true">
          <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#16a34a" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
            <polyline points="22 4 12 14.01 9 11.01"/>
          </svg>
        </div>
        <h2 class="guide-hero-heading">Guide Completed!</h2>
        <p class="guide-hero-desc">
          Nahuman na nimo ang guide! Pwede ra nimo balikon ang guide anytime kung naa kay nakalimtan.
        </p>
        <div class="complete-actions">
          <button type="button" class="btn-restart-guide" @click="startGuide">
            Restart Guide
          </button>
          <button type="button" class="btn-back-home" @click="$router.push('/home')">
            Back to Home
          </button>
        </div>
      </section>
    </template>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue';
import HelpTutorialPreview from '../components/HelpTutorialPreview.vue';
import { getManilaTodayKey } from '../utils/manilaTime.js';

const mode = ref('landing'); // 'landing' | 'tutorial' | 'completed'
const currentStepIndex = ref(0);

function addDaysIso(days) {
  const d = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  return getManilaTodayKey(d);
}

const activeStartDate = addDaysIso(-5);
const activeFutureDeadline = addDaysIso(14);
const upcomingSessionDate = addDaysIso(3);

const sampleUser = {
  id: 999,
  firstName: 'Juan',
  lastName: 'Dela Cruz',
  fullName: 'Juan Dela Cruz',
  name: 'Juan Dela Cruz',
  role: 'LEARNER',
  lrn: '123456789012',
  learningCenter: 'Poblacion CLC',
  teacher: 'Ms. Maria Santos',
  program: 'A&E Elementary',
  strand: 'LS2 — Scientific Literacy and Critical Thinking Skills',
  status: 'Active',
};

const samplePreQuestions = [
  {
    id: 9001,
    questionText: 'Unsa ang pinaka-importanteng buhaton sa dili pa mokaon?',
    options: [
      { id: 1, optionText: 'Manghugas og kamot gamit ang sabon ug tubig', isCorrect: true },
      { id: 2, optionText: 'Matulog dayon', isCorrect: false },
      { id: 3, optionText: 'Magdula sa gawas', isCorrect: false },
    ],
  },
];

const samplePostQuestions = [
  {
    id: 9002,
    questionText: 'Pila ka segundo ang rekomendado nga paghugas sa kamot?',
    options: [
      { id: 4, optionText: 'Labing menos 20 ka segundo', isCorrect: true },
      { id: 5, optionText: '2 ka segundo', isCorrect: false },
      { id: 6, optionText: '1 ka minuto nga walay sabon', isCorrect: false },
    ],
  },
];

const sampleModule = {
  id: 999,
  code: 'LS2',
  title: 'Healthy Habits & Hygiene',
  strand: 'LS2 — Scientific Literacy and Critical Thinking Skills',
  learningArea: { code: 'LS2', name: 'Scientific Literacy and Critical Thinking Skills' },
  instructions: 'Basaha ang learning module ug tubaga ang Pre-Test, Post-Test, ug Activity.',
  dateStarted: activeStartDate,
  dateEnded: activeFutureDeadline,
  dueDate: activeFutureDeadline,
  fileUrl: '/modules/animals-love-them-and-care-for-them.pdf',
  status: 'PUBLISHED',
  progress: 25,
  assessments: [
    { id: 8001, type: 'PRE_TEST', questions: samplePreQuestions, attempts: [] },
    { id: 8002, type: 'POST_TEST', questions: samplePostQuestions, attempts: [] },
  ],
};

const expiredModule = {
  ...sampleModule,
  dateStarted: '2026-01-01',
  dateEnded: '2026-01-15',
  dueDate: '2026-01-15',
  isSubmissionClosed: true,
};

const sampleSession = {
  id: 501,
  title: 'Face-to-Face Coaching: LS2 Hygiene',
  activityType: 'Learning Session',
  description: 'Paghisgot sa Healthy Habits & Hygiene ug checking sa outputs.',
  venue: 'Poblacion CLC',
  date: upcomingSessionDate,
  startDate: upcomingSessionDate,
  endDate: upcomingSessionDate,
  startTime: '09:00',
  endTime: '11:00',
  status: 'UPCOMING',
};

const sampleAttachedFile = {
  id: 'demo-file-1',
  name: 'Activity_01.jpg',
  fileName: 'Activity_01.jpg',
  size: 1258291,
  isUploaded: false,
  isImage: false,
};

function makeStudyState(overrides = {}) {
  return {
    moduleData: sampleModule,
    preQuestions: samplePreQuestions,
    postQuestions: samplePostQuestions,
    realPreTest: sampleModule.assessments[0],
    realPostTest: sampleModule.assessments[1],
    currentStep: 0,
    progress: {
      currentStep: 0,
      preTestCompleted: false,
      readingCompleted: false,
      postTestCompleted: false,
      activitySubmitted: false,
      pdfCurrentPage: 1,
      pdfViewMode: 'long',
      pagesRead: [],
    },
    selectedFiles: [],
    submissionRecord: null,
    draftSaved: false,
    showSubmitConfirmModal: false,
    ...overrides,
  };
}

const tutorialSteps = [
  {
    key: 'home-options',
    activeView: 'dashboard',
    targetSelector: '.quick-access-grid .quick-access-card:first-child',
    pointerLabel: 'Click My Learning Modules',
    title: 'Home Page ug Options',
    description:
      'Diri sa Home makita nimo ang imong mga options. I-click ang My Learning Modules para makita imong mga modules.',
    demoState: { user: sampleUser, modules: [sampleModule], sessions: [sampleSession], schoolYearName: '2025–2026', unreadCount: 2 },
  },
  {
    key: 'home-modules',
    activeView: 'dashboard',
    targetSelector: '.new-modules-section .module-action-btn, .new-modules-section .learner-card',
    pointerLabel: 'Click Start o Continue',
    title: 'New Learning Modules',
    description:
      'Sa Home, makita pud nimo ang Upcoming Schedule ug New Learning Modules. I-click ang Start para sugdan dayon ang module.',
    demoState: { user: sampleUser, modules: [sampleModule], sessions: [sampleSession], schoolYearName: '2025–2026', unreadCount: 2 },
  },
  {
    key: 'my-modules',
    activeView: 'modules',
    targetSelector: '.filter-row',
    pointerLabel: 'Gamita ang filters',
    title: 'My Learning Modules',
    description:
      'Gamita ang All, Not Started, In Progress, o Completed para dali nimo makita imong mga modules.',
    demoState: { modules: [sampleModule], filter: 'all' },
  },
  {
    key: 'module-instructions',
    activeView: 'study',
    targetSelector: '.translate-action-row',
    pointerLabel: 'Click Translate to Bisaya',
    title: 'Instructions ug Dates',
    description:
      'Basaha ang instructions ug bantayi ang Start Date ug Deadline. I-click ang Translate to Bisaya kung gusto nimo nga Bisaya ang instructions.',
    demoState: makeStudyState({ currentStep: 0 }),
  },
  {
    key: 'step1-pretest',
    activeView: 'study',
    targetSelector: '.activity-card:nth-of-type(1) button',
    pointerLabel: 'Click Start Pre-Test',
    title: 'Step 1: Pre-Test',
    description:
      'Answer first ang Pre-Test para ma-open ang learning module. I-click ang Start Pre-Test para makasugod.',
    demoState: makeStudyState({ currentStep: 0 }),
  },
  {
    key: 'answer-pretest',
    activeView: 'study',
    targetSelector: '.question-card, .step-content-card',
    pointerLabel: 'Click Ipasa ang Tubag',
    title: 'Pag-answer sa Pre-Test',
    description:
      'Pilia ang imong tubag ug i-click ang Ipasa ang Tubag. I-click ang Sunod nga Pangutana hangtod mahuman.',
    demoState: makeStudyState({ currentStep: 1 }),
  },
  {
    key: 'step2-read',
    activeView: 'study',
    targetSelector: '.activity-card:nth-of-type(2) button',
    pointerLabel: 'Click Read the Module',
    title: 'Step 2: Read the Learning Module',
    description:
      'Human sa Pre-Test, ma-open na ang Step 2. I-click ang Read the Module para mabasa ang lesson.',
    demoState: makeStudyState({
      currentStep: 0,
      progress: { currentStep: 0, preTestCompleted: true, preTestScore: 1, preTestTotal: 1, readingCompleted: false, postTestCompleted: false, activitySubmitted: false, pdfCurrentPage: 1, pdfViewMode: 'long', pagesRead: [] },
    }),
  },
  {
    key: 'pdf-reader',
    activeView: 'study',
    targetSelector: '.viewer-top-bar, .step-reader-wrapper',
    pointerLabel: 'Basaha o I-download',
    title: 'Learning Module Reader',
    description:
      'Gamita ang I-scroll Pababa o I-swipe Pakilid. I-tap ang word para sa Bisaya meaning ug audio, o i-click ang I-download ang Module.',
    demoState: makeStudyState({
      currentStep: 2,
      progress: { currentStep: 2, preTestCompleted: true, readingCompleted: false, postTestCompleted: false, activitySubmitted: false, pdfCurrentPage: 1, pdfViewMode: 'long', pagesRead: [1] },
    }),
  },
  {
    key: 'step3-posttest',
    activeView: 'study',
    targetSelector: '.activity-card:nth-of-type(3) button',
    pointerLabel: 'Click Start Post-Test',
    title: 'Step 3: Post-Test',
    description:
      'Pagkahuman og basa sa module, adto sa Step 3 ug i-click ang Start Post-Test para masulayan imong nakat-unan.',
    demoState: makeStudyState({
      currentStep: 0,
      progress: { currentStep: 0, preTestCompleted: true, readingCompleted: true, postTestCompleted: false, activitySubmitted: false, pdfCurrentPage: 1, pdfViewMode: 'long', pagesRead: [1] },
    }),
  },
  {
    key: 'step4-submit-btn',
    activeView: 'study',
    targetSelector: '.activity-card:nth-of-type(4) button',
    pointerLabel: 'Click Submit Activity',
    title: 'Step 4: Submit Your Activity',
    description:
      'Pagkahuman sa Post-Test, i-click ang Submit Activity sa Step 4 para ma-upload ug ma-submit imong output.',
    demoState: makeStudyState({
      currentStep: 0,
      progress: { currentStep: 0, preTestCompleted: true, readingCompleted: true, postTestCompleted: true, postTestScore: 1, postTestTotal: 1, activitySubmitted: false, pdfCurrentPage: 1, pdfViewMode: 'long', pagesRead: [1] },
    }),
  },
  {
    key: 'attach-file',
    activeView: 'study',
    targetSelector: '.dropzone-box',
    pointerLabel: 'Click Upload File',
    title: 'Attach File',
    description:
      'I-click ang Upload File para maka-attach ka sa klaro nga picture sa imong output.',
    demoState: makeStudyState({
      currentStep: 4,
      progress: { currentStep: 4, preTestCompleted: true, readingCompleted: true, postTestCompleted: true, activitySubmitted: false, pdfCurrentPage: 1, pdfViewMode: 'long', pagesRead: [1] },
      selectedFiles: [],
    }),
  },
  {
    key: 'remove-file',
    activeView: 'study',
    targetSelector: '.file-delete-x-btn',
    pointerLabel: 'Click X para tangtangon',
    title: 'Remove File',
    description:
      'I-click ang X kung gusto nimo tangtangon ang attached file.',
    demoState: makeStudyState({
      currentStep: 4,
      progress: { currentStep: 4, preTestCompleted: true, readingCompleted: true, postTestCompleted: true, activitySubmitted: false, pdfCurrentPage: 1, pdfViewMode: 'long', pagesRead: [1] },
      selectedFiles: [sampleAttachedFile],
      draftSaved: true,
    }),
  },
  {
    key: 'save-draft',
    activeView: 'study',
    targetSelector: '.draft-saved-badge, .file-item-card',
    pointerLabel: 'Draft saved',
    title: 'Save Draft',
    description:
      'Kung mugawas ka nga wala pa na-submit imong activity, ma-save ra gihapon imong attached file.',
    demoState: makeStudyState({
      currentStep: 4,
      progress: { currentStep: 4, preTestCompleted: true, readingCompleted: true, postTestCompleted: true, activitySubmitted: false, pdfCurrentPage: 1, pdfViewMode: 'long', pagesRead: [1] },
      selectedFiles: [sampleAttachedFile],
      draftSaved: true,
    }),
  },
  {
    key: 'submit-confirm',
    activeView: 'study',
    targetSelector: '.submit-activities-btn',
    pointerLabel: 'Click I-submit',
    title: 'Submit Activity',
    description:
      'I-click ang I-submit kung ready na imong output, dayon kumpirmaha para ma-send sa imong teacher.',
    demoState: makeStudyState({
      currentStep: 4,
      progress: { currentStep: 4, preTestCompleted: true, readingCompleted: true, postTestCompleted: true, activitySubmitted: false, pdfCurrentPage: 1, pdfViewMode: 'long', pagesRead: [1] },
      selectedFiles: [sampleAttachedFile],
      draftSaved: true,
    }),
  },
  {
    key: 'submission-status',
    activeView: 'study',
    targetSelector: '.sent-success-banner, .btn-unsubmit-outline',
    pointerLabel: 'Submitted / I-Unsubmit',
    title: 'Submission Status ug I-Unsubmit',
    description:
      'Diri nimo makita kung na-submit na imong activity. Kung gusto nimo ilisan ang file ug wala pa ma-check sa teacher, i-click ang I-Unsubmit.',
    demoState: makeStudyState({
      currentStep: 4,
      progress: { currentStep: 4, preTestCompleted: true, readingCompleted: true, postTestCompleted: true, activitySubmitted: true, pdfCurrentPage: 1, pdfViewMode: 'long', pagesRead: [1] },
      selectedFiles: [{ ...sampleAttachedFile, isUploaded: true, status: 'SUBMITTED' }],
      submissionRecord: { id: 7001, status: 'SUBMITTED', submittedAt: new Date().toISOString(), fileName: 'Activity_01.jpg' },
    }),
  },
  {
    key: 'teacher-reviewed',
    activeView: 'study',
    targetSelector: '.review-finalized-banner',
    pointerLabel: 'Nahuman na ang Pag-check',
    title: 'Teacher Review',
    description:
      'Kung na-check na sa teacher imong output, makita nimo kini dinhi ug dili na mailisan ang file.',
    demoState: makeStudyState({
      currentStep: 4,
      progress: { currentStep: 4, preTestCompleted: true, readingCompleted: true, postTestCompleted: true, activitySubmitted: true, masteryStatus: 'MASTERED', pdfCurrentPage: 1, pdfViewMode: 'long', pagesRead: [1] },
      selectedFiles: [{ ...sampleAttachedFile, isUploaded: true, status: 'APPROVED' }],
      submissionRecord: { id: 7001, status: 'APPROVED', masteryStatus: 'MASTERED', submittedAt: new Date().toISOString(), fileName: 'Activity_01.jpg' },
    }),
  },
  {
    key: 'submission-closed',
    activeView: 'study',
    targetSelector: '.submission-closed-banner',
    pointerLabel: 'Submission Closed',
    title: 'Deadline ug Submission Closed',
    description:
      'Kung lapas na sa deadline, makita nimo ang Submission Closed ug dili na ka maka-upload o maka-delete og file.',
    demoState: makeStudyState({
      moduleData: expiredModule,
      currentStep: 4,
      progress: { currentStep: 4, preTestCompleted: true, readingCompleted: true, postTestCompleted: true, activitySubmitted: false, pdfCurrentPage: 1, pdfViewMode: 'long', pagesRead: [1] },
      selectedFiles: [],
    }),
  },
  {
    key: 'my-schedule',
    activeView: 'schedule',
    targetSelector: '.view-switcher',
    pointerLabel: 'List View o Calendar View',
    title: 'My Schedule',
    description:
      'Sa My Schedule, makita nimo imong schedule sa klase ug learning modules. Pwede ka mag-switch sa List View o Calendar View.',
    demoState: { sessions: [sampleSession], modules: [sampleModule], viewMode: 'list', activeFilter: 'all' },
  },
  {
    key: 'notifications',
    activeView: 'notifications',
    targetSelector: '.notif-card-item',
    pointerLabel: 'Click notification',
    title: 'Notifications',
    description:
      'Diri nimo makita ang mga bag-ong updates ug announcements gikan sa imong teacher.',
    demoState: {
      unreadCount: 1,
      notifications: [
        {
          id: 901,
          notificationKey: 'demo-mod-999',
          title: 'New Learning Module: Healthy Habits & Hygiene',
          message: 'Gi-assign ni Ms. Maria Santos ang bag-ong module.',
          type: 'MODULE',
          isRead: false,
          createdAt: new Date().toISOString(),
        },
      ],
    },
  },
  {
    key: 'more-profile',
    activeView: 'profile',
    targetSelector: '.learner-card button',
    pointerLabel: 'Add Photo / Change Photo',
    title: 'My Profile',
    description:
      'Sa More menu, pilia ang My Profile para makita imong detalye ug mag-Add Photo o Change Photo.',
    demoState: { user: sampleUser },
  },
];

const currentStep = computed(() => tutorialSteps[currentStepIndex.value]);
const isLastStep = computed(() => currentStepIndex.value === tutorialSteps.length - 1);
const progressPercent = computed(() =>
  Math.round(((currentStepIndex.value + 1) / tutorialSteps.length) * 100)
);

function startGuide() {
  currentStepIndex.value = 0;
  mode.value = 'tutorial';
}

function nextStep() {
  if (isLastStep.value) {
    mode.value = 'completed';
  } else {
    currentStepIndex.value += 1;
  }
}

function prevStep() {
  if (currentStepIndex.value > 0) {
    currentStepIndex.value -= 1;
  }
}

function exitToLanding() {
  mode.value = 'landing';
}
</script>

<style scoped>
.help-page {
  padding-bottom: 1.5rem;
}

.help-header {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  margin-bottom: 1.25rem;
}

.help-back-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: #ffffff;
  border: 1px solid var(--color-border);
  color: #0f172a;
  cursor: pointer;
  flex-shrink: 0;
}

.help-title {
  font-size: 1.25rem;
  font-weight: 800;
  color: #0f172a;
  margin: 0;
}

.help-subtitle {
  font-size: 0.85rem;
  color: #64748b;
  margin: 0.15rem 0 0;
}

.guide-hero-card,
.guide-complete-card {
  background: #ffffff;
  border: 1px solid var(--color-border);
  border-radius: 16px;
  padding: 1.75rem 1.25rem;
  text-align: center;
  box-shadow: 0 2px 10px rgba(15, 23, 42, 0.04);
}

.guide-hero-illustration,
.complete-icon-circle {
  width: 68px;
  height: 68px;
  border-radius: 50%;
  background: #eff6ff;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto 0.9rem;
}

.complete-icon-circle {
  background: #dcfce7;
}

.guide-hero-heading {
  font-size: 1.2rem;
  font-weight: 800;
  color: #0f172a;
  margin: 0 0 0.45rem;
}

.guide-hero-desc {
  font-size: 0.92rem;
  color: #475569;
  line-height: 1.5;
  max-width: 420px;
  margin: 0 auto 1.25rem;
}

.btn-start-guide {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  width: 100%;
  max-width: 280px;
  padding: 0.8rem 1.25rem;
  border-radius: 12px;
  border: none;
  background: #165dfc;
  color: #ffffff;
  font-size: 0.95rem;
  font-weight: 700;
  cursor: pointer;
}

/* Tutorial Shell */
.tutorial-shell {
  background: #ffffff;
  border: 1px solid var(--color-border);
  border-radius: 16px;
  padding: 0.9rem;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.tutorial-top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.tutorial-step-counter {
  font-size: 0.85rem;
  font-weight: 800;
  color: #0f172a;
}

.tutorial-top-actions {
  display: flex;
  align-items: center;
  gap: 0.45rem;
}

.btn-skip-guide {
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #475569;
  font-size: 0.76rem;
  font-weight: 700;
  padding: 0.3rem 0.6rem;
  border-radius: 8px;
  cursor: pointer;
}

.btn-close-guide {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #0f172a;
  font-size: 1.15rem;
  line-height: 1;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}

.tutorial-progress-track {
  height: 7px;
  background: #e2e8f0;
  border-radius: 999px;
  overflow: hidden;
}

.tutorial-progress-fill {
  height: 100%;
  background: #165dfc;
  border-radius: 999px;
  transition: width 0.25s ease;
}

.tutorial-instruction-card {
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  border-radius: 12px;
  padding: 0.8rem 0.95rem;
  min-height: 82px;
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.tutorial-step-title {
  font-size: 0.96rem;
  font-weight: 800;
  color: #0f172a;
  margin: 0 0 0.2rem;
}

.tutorial-step-desc {
  font-size: 0.86rem;
  color: #1e293b;
  line-height: 1.45;
  margin: 0;
}

.tutorial-nav-footer {
  display: flex;
  justify-content: space-between;
  gap: 0.75rem;
  padding-top: 0.15rem;
}

.btn-tutorial-back,
.btn-tutorial-next,
.btn-restart-guide,
.btn-back-home {
  flex: 1;
  padding: 0.72rem 1rem;
  border-radius: 10px;
  font-size: 0.9rem;
  font-weight: 700;
  cursor: pointer;
}

.btn-tutorial-back,
.btn-restart-guide {
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #0f172a;
}

.btn-tutorial-back:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.btn-tutorial-next,
.btn-back-home {
  border: none;
  background: #165dfc;
  color: #ffffff;
}

.complete-actions {
  display: flex;
  gap: 0.75rem;
  max-width: 380px;
  margin: 0 auto;
}

.step-fade-enter-active,
.step-fade-leave-active {
  transition: opacity 0.16s ease, transform 0.16s ease;
}

.step-fade-enter-from {
  opacity: 0;
  transform: translateX(6px);
}

.step-fade-leave-to {
  opacity: 0;
  transform: translateX(-6px);
}
</style>
