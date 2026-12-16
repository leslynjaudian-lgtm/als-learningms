<template>
  <div class="mock-study-page">
    <!-- Loading State -->
    <div v-if="isLoading" class="loading-state-container">
      <div class="spinner-circle"></div>
      <p class="loading-text">Loading module content...</p>
    </div>

    <!-- Error State -->
    <div v-else-if="loadError" class="error-state-container">
      <div class="error-icon-box">
        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#ef4444" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="10"/>
          <line x1="12" y1="8" x2="12" y2="12"/>
          <line x1="12" y1="16" x2="12.01" y2="16"/>
        </svg>
      </div>
      <p class="error-msg">{{ loadError }}</p>
      <button type="button" class="btn-primary retry-btn" @click="fetchModuleData">
        Retry
      </button>
    </div>

    <!-- Main Module Study View -->
    <template v-else>
      <!-- Consistent Back Navigation Bar: Outside and above the main content card -->
      <div class="module-back-bar">
        <RouterLink v-if="currentStep === 0" to="/modules" class="module-back-btn" @click="handleModulesBackClick($event)">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <line x1="19" y1="12" x2="5" y2="12"></line>
            <polyline points="12 19 5 12 12 5"></polyline>
          </svg>
          <span>My Learning Modules</span>
        </RouterLink>
        <button v-else type="button" class="module-back-btn" @click="goToOverview">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <line x1="19" y1="12" x2="5" y2="12"></line>
            <polyline points="12 19 5 12 12 5"></polyline>
          </svg>
          <span>Back</span>
        </button>
      </div>

      <!-- Subpage Heading Card (visible only when inside Steps 1, 3, or 4) -->
      <div v-if="currentStep === 1 || currentStep === 3 || currentStep === 4" class="subpage-nav-bar">
        <div class="subpage-heading-group">
          <div class="subpage-title-counter-row">
            <h1 class="subpage-title-text">
              {{
                isPreTestResultsView
                  ? 'Pre-Test Results'
                  : isPostTestResultsView
                    ? 'Post-Test Results'
                    : getSubpageTitle(currentStep)
              }}
            </h1>
            <span
              v-if="currentStep === 1 && !isPreTestResultsView && preTestQuestions.length > 0"
              class="question-counter-pill"
            >
              {{ currentPreQIndex + 1 }} of {{ preTestQuestions.length }}
            </span>
            <span
              v-else-if="currentStep === 3 && !isPostTestResultsView && postTestQuestions.length > 0"
              class="question-counter-pill"
            >
              {{ currentPostQIndex + 1 }} of {{ postTestQuestions.length }}
            </span>
          </div>
          <p
            v-if="currentStep === 1 && !isPreTestResultsView && preTestQuestions.length > 0"
            class="subpage-instruction-text"
          >
            Let's find out what you already know.
          </p>
          <p
            v-else-if="currentStep === 3 && !isPostTestResultsView && postTestQuestions.length > 0"
            class="subpage-instruction-text"
          >
            Let's see what you have learned.
          </p>
        </div>
      </div>

      <!-- ============================================================ -->
      <!-- STEP 0: MODULE DETAILS (Step-by-Step Checklist)              -->
      <!-- ============================================================ -->
      <div v-if="currentStep === 0" class="module-details-container">
        <!-- Section 1: Module Information Card -->
        <div class="module-header-card">
          <div class="header-titles">
            <div v-if="moduleStrandCode || moduleSubheading" class="module-strand-meta-row">
              <span v-if="moduleStrandCode" class="module-code-pill">{{ moduleStrandCode }}</span>
              <span v-if="moduleSubheading" class="module-strand-label">{{ moduleSubheading }}</span>
            </div>
            <h1 class="module-main-title">{{ moduleTitle }}</h1>

            <!-- Start Date & Deadline Info Box -->
            <div class="module-dates-box">
              <div class="module-dates-grid">
                <div class="module-date-item">
                  <div class="module-date-icon" aria-hidden="true">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
                      <line x1="16" y1="2" x2="16" y2="6"/>
                      <line x1="8" y1="2" x2="8" y2="6"/>
                      <line x1="3" y1="10" x2="21" y2="10"/>
                    </svg>
                  </div>
                  <div class="module-date-text">
                    <span class="module-date-label">Start Date</span>
                    <span class="module-date-value">{{ formattedModuleStartDate }}</span>
                  </div>
                </div>

                <div class="module-date-item">
                  <div class="module-date-icon" aria-hidden="true">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M21 7.5V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h3.5"/>
                      <path d="M16 2v4"/>
                      <path d="M8 2v4"/>
                      <path d="M3 10h5"/>
                      <circle cx="16" cy="16" r="6"/>
                      <path d="M16 14v2l1 1"/>
                    </svg>
                  </div>
                  <div class="module-date-text">
                    <span class="module-date-label">Deadline</span>
                    <span class="module-date-value">{{ formattedModuleDeadline }}</span>
                  </div>
                </div>
              </div>

              <div class="module-deadline-status" :class="`tone-${deadlineCountdownInfo.tone}`">
                <p class="module-deadline-main">{{ deadlineCountdownInfo.text }}</p>
                <p v-if="deadlineCountdownInfo.extraMessage" class="module-deadline-extra">
                  {{ deadlineCountdownInfo.extraMessage }}
                </p>
              </div>
            </div>

            <template v-if="sanitizedModuleInstructions">
              <div
                class="module-instructions-inline rich-instructions-content"
                v-html="displayModuleInstructions"
              ></div>
              <div class="translate-action-row">
                <TranslateBisayaButton
                  :loading="getTranslation('module-instructions').loading"
                  :active="getTranslation('module-instructions').visible"
                  :error="getTranslation('module-instructions').error"
                  @toggle="toggleTextTranslation('module-instructions', sanitizedModuleInstructions, { format: 'html', approvedText: moduleData?.instructionsBisaya })"
                />
              </div>
              <div
                v-if="getTranslation('module-instructions').visible"
                class="bisaya-translation-box rich-instructions-content"
                v-html="getTranslation('module-instructions').text"
              ></div>
            </template>
          </div>

          <div class="overview-divider"></div>

          <div class="header-progress-wrap">
            <div class="header-progress-row">
              <span class="header-progress-label">Your Progress</span>
              <span class="header-progress-percent">{{ computedProgressPercentage }}% Complete</span>
            </div>
            <div class="header-progress-track" role="progressbar" :aria-valuenow="computedProgressPercentage" aria-valuemin="0" aria-valuemax="100">
              <div class="header-progress-fill" :style="{ width: `${computedProgressPercentage}%` }"></div>
            </div>
          </div>
        </div>

        <!-- Section 2: Your Learning Activities -->
        <div class="learning-activities-section">
          <div class="activities-info-card">
            <div class="activities-info-icon-wrap">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"></path>
                <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"></path>
              </svg>
            </div>
            <div class="activities-info-content">
              <h2 class="activities-info-title">Your Learning Activities</h2>
              <p class="activities-info-desc">
                Answer first ang Pre-Test para ma-open ang learning module. After reading, answer ang Post-Test ug i-submit imong activity.
              </p>
            </div>
          </div>

          <div class="activities-checklist">
            <!-- Step 1 Card: Pre-Test -->
            <div
              class="activity-card"
              :class="{
                'is-active-step': currentActiveStep === 1,
                'is-completed': isStepCompleted(1),
                'is-locked': !isStepUnlocked(1)
              }"
            >
              <div class="card-top-row">
                <div
                  class="card-icon-badge"
                  :class="{
                    'badge-completed': isStepCompleted(1),
                    'badge-active': currentActiveStep === 1,
                    'badge-locked': !isStepUnlocked(1)
                  }"
                >
                  <svg v-if="isStepCompleted(1)" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
                    <polyline points="20 6 9 17 4 12"></polyline>
                  </svg>
                  <svg v-else-if="!isStepUnlocked(1)" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
                    <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                  </svg>
                  <span v-else>1</span>
                </div>

                <div class="card-title-group">
                  <span class="card-step-label">Step 1</span>
                  <h3 class="card-activity-title">Pre-Test (Let's See What You Already Know)</h3>
                </div>

                <div class="card-status-col">
                  <span v-if="isStepCompleted(1)" class="card-status-pill status-completed">Completed</span>
                  <span v-else-if="!isStepUnlocked(1)" class="card-status-pill status-locked">Locked</span>
                  <span v-else class="card-status-pill status-ready">Ready</span>
                </div>
              </div>

              <p class="card-description">Answer ang questions before mag-read sa learning module.</p>

              <div class="card-bottom-row">
                <div class="card-bottom-left">
                  <div v-if="isStepCompleted(1)" class="card-score-pill">
                    <span class="score-label">Score:</span>
                    <strong class="score-val">{{ progress.preTestScore ?? 0 }}/{{ preTestTotal }}</strong>
                  </div>
                </div>

                <div class="card-bottom-right">
                  <button
                    v-if="isStepCompleted(1)"
                    type="button"
                    class="activity-btn btn-primary"
                    @click="goToStep(1)"
                  >
                    <span>View Results</span>
                  </button>
                  <button
                    v-else-if="isStepUnlocked(1)"
                    type="button"
                    class="activity-btn btn-primary"
                    @click="goToStep(1)"
                  >
                    <span>Start Pre-Test</span>
                  </button>
                  <button
                    v-else
                    type="button"
                    class="activity-btn btn-locked"
                    disabled
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                      <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
                      <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                    </svg>
                    <span>Locked</span>
                  </button>
                </div>
              </div>
            </div>

            <!-- Step 2 Card: Read the Learning Module -->
            <div
              class="activity-card"
              :class="{
                'is-active-step': currentActiveStep === 2,
                'is-completed': isStepCompleted(2),
                'is-locked': !isStepUnlocked(2)
              }"
            >
              <div class="card-top-row">
                <div
                  class="card-icon-badge"
                  :class="{
                    'badge-completed': isStepCompleted(2),
                    'badge-active': currentActiveStep === 2,
                    'badge-locked': !isStepUnlocked(2)
                  }"
                >
                  <svg v-if="isStepCompleted(2)" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
                    <polyline points="20 6 9 17 4 12"></polyline>
                  </svg>
                  <svg v-else-if="!isStepUnlocked(2)" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
                    <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                  </svg>
                  <span v-else>2</span>
                </div>

                <div class="card-title-group">
                  <span class="card-step-label">Step 2</span>
                  <h3 class="card-activity-title">Read the Learning Module</h3>
                </div>

                <div class="card-status-col">
                  <span v-if="!isStepUnlocked(2)" class="card-status-pill status-locked">Locked</span>
                  <span v-else-if="isStepCompleted(2)" class="card-status-pill status-completed">Completed</span>
                  <span v-else-if="progress.readingStarted || (progress.pagesRead && progress.pagesRead.length > 0)" class="card-status-pill status-in-progress">In Progress</span>
                  <span v-else class="card-status-pill status-ready">Ready</span>
                </div>
              </div>

              <p class="card-description">Basaha ang learning module ug sabta ang lesson.</p>

              <div class="card-bottom-row">
                <div class="card-bottom-left">
                  <div v-if="isStepCompleted(2) || progress.readingStarted || (progress.pagesRead && progress.pagesRead.length > 0) || progress.pdfCurrentPage" class="card-reading-progress">
                    <span>Page {{ progress.pdfCurrentPage || 1 }} of {{ progress.pdfTotalPages || 29 }}</span>
                  </div>
                </div>

                <div class="card-bottom-right">
                  <button
                    v-if="isStepCompleted(2)"
                    type="button"
                    class="activity-btn btn-primary"
                    @click="goToStep(2)"
                  >
                    <span>Read Again</span>
                  </button>
                  <button
                    v-else-if="isStepUnlocked(2)"
                    type="button"
                    class="activity-btn btn-primary"
                    @click="goToStep(2)"
                  >
                    <span>{{ (progress.readingStarted || (progress.pagesRead && progress.pagesRead.length > 0)) ? 'Continue Reading' : 'Read Module' }}</span>
                  </button>
                  <button
                    v-else
                    type="button"
                    class="activity-btn btn-locked"
                    disabled
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                      <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
                      <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                    </svg>
                    <span>Locked</span>
                  </button>
                </div>
              </div>
            </div>

            <!-- Step 3 Card: Post-Test -->
            <div
              class="activity-card"
              :class="{
                'is-active-step': currentActiveStep === 3,
                'is-completed': isStepCompleted(3),
                'is-locked': !isStepUnlocked(3)
              }"
            >
              <div class="card-top-row">
                <div
                  class="card-icon-badge"
                  :class="{
                    'badge-completed': isStepCompleted(3),
                    'badge-active': currentActiveStep === 3,
                    'badge-locked': !isStepUnlocked(3)
                  }"
                >
                  <svg v-if="isStepCompleted(3)" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
                    <polyline points="20 6 9 17 4 12"></polyline>
                  </svg>
                  <svg v-else-if="!isStepUnlocked(3)" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
                    <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                  </svg>
                  <span v-else>3</span>
                </div>

                <div class="card-title-group">
                  <span class="card-step-label">Step 3</span>
                  <h3 class="card-activity-title">Post-Test (What Have You Learned?)</h3>
                </div>

                <div class="card-status-col">
                  <span v-if="!isStepUnlocked(3)" class="card-status-pill status-locked">Locked</span>
                  <span v-else-if="isStepCompleted(3)" class="card-status-pill status-completed">Completed</span>
                  <span v-else class="card-status-pill status-ready">Ready</span>
                </div>
              </div>

              <p class="card-description">Answer ang questions after mag-read sa learning module.</p>

              <div class="card-bottom-row">
                <div class="card-bottom-left">
                  <div v-if="isStepCompleted(3)" class="card-score-pill">
                    <span class="score-label">Score:</span>
                    <strong class="score-val">{{ progress.postTestScore ?? 0 }}/{{ postTestTotal }}</strong>
                  </div>
                </div>

                <div class="card-bottom-right">
                  <button
                    v-if="isStepCompleted(3)"
                    type="button"
                    class="activity-btn btn-primary"
                    @click="goToStep(3)"
                  >
                    <span>View Results</span>
                  </button>
                  <button
                    v-else-if="isStepUnlocked(3)"
                    type="button"
                    class="activity-btn btn-primary"
                    @click="goToStep(3)"
                  >
                    <span>Start Post-Test</span>
                  </button>
                  <button
                    v-else
                    type="button"
                    class="activity-btn btn-locked"
                    disabled
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                      <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
                      <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                    </svg>
                    <span>Locked</span>
                  </button>
                </div>
              </div>
            </div>

            <!-- Step 4 Card: Submit Your Activity -->
            <div
              class="activity-card"
              :class="{
                'is-active-step': currentActiveStep === 4,
                'is-completed': isStepCompleted(4),
                'is-locked': !isStepUnlocked(4)
              }"
            >
              <div class="card-top-row">
                <div
                  class="card-icon-badge"
                  :class="{
                    'badge-completed': isStepCompleted(4),
                    'badge-active': currentActiveStep === 4,
                    'badge-locked': !isStepUnlocked(4)
                  }"
                >
                  <svg v-if="isStepCompleted(4)" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
                    <polyline points="20 6 9 17 4 12"></polyline>
                  </svg>
                  <svg v-else-if="!isStepUnlocked(4)" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
                    <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                  </svg>
                  <span v-else>4</span>
                </div>

                <div class="card-title-group">
                  <span class="card-step-label">Step 4</span>
                  <h3 class="card-activity-title">Submit Your Activity</h3>
                </div>

                <div class="card-status-col">
                  <span v-if="!isStepUnlocked(4)" class="card-status-pill status-locked">Locked</span>
                  <span v-else-if="isStepCompleted(4)" class="card-status-pill status-completed">Completed</span>
                  <span v-else class="card-status-pill status-ready">Ready</span>
                </div>
              </div>

              <p class="card-description">I-upload ang picture sa imong answers or PDF file.</p>

              <div class="card-bottom-row">
                <div class="card-bottom-left card-submission-meta-col">
                  <span v-if="isStepCompleted(4) && progress.submittedFilesMeta?.length" class="card-submission-meta">
                    {{ progress.submittedFilesMeta.length }} file{{ progress.submittedFilesMeta.length > 1 ? 's' : '' }} submitted
                  </span>
                  <span v-if="isStepCompleted(4)" class="card-review-pill" :class="{ 'is-reviewed': isReviewFinalized }">
                    {{ isReviewFinalized ? 'Reviewed by Teacher' : 'Submitted' }}
                  </span>
                  <span v-if="isSubmissionClosed && !isReviewFinalized" class="card-deadline-closed">
                    Deadline Passed
                  </span>
                  <span v-else-if="moduleData?.submissionDeadline" class="card-deadline-date">
                    Deadline: {{ formatSubmissionDeadline(moduleData.submissionDeadline) }}
                  </span>
                </div>

                <div class="card-bottom-right">
                  <button
                    v-if="isStepCompleted(4)"
                    type="button"
                    class="activity-btn btn-primary"
                    @click="goToStep(4)"
                  >
                    <span>View Submission</span>
                  </button>
                  <button
                    v-else-if="isStepUnlocked(4)"
                    type="button"
                    class="activity-btn btn-primary"
                    @click="goToStep(4)"
                  >
                    <span>Submit Activity</span>
                  </button>
                  <button
                    v-else
                    type="button"
                    class="activity-btn btn-locked"
                    disabled
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                      <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
                      <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                    </svg>
                    <span>Locked</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

    <!-- ============================================================ -->
    <!-- STEP 1: PRE-TEST (Multiple-Choice Questions)                 -->
    <!-- ============================================================ -->
    <div v-else-if="currentStep === 1" class="step-content-card" :class="{ 'results-view-mode': isPreTestResultsView }">
      <!-- No Pre-Test Questions Configured -->
      <div v-if="preTestQuestions.length === 0" class="score-summary-box">
        <div class="score-icon-badge">
          <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#165dfc" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
            <polyline points="22 4 12 14.01 9 11.01"/>
          </svg>
        </div>

        <span class="summary-status-pill">Ready to Study</span>
        <h2 class="summary-title">No Pre-Test Required</h2>
        <p class="summary-desc">
          This module does not require a pre-test. You can proceed directly to read the module.
        </p>

        <button
          type="button"
          class="btn-primary summary-action-btn"
          @click="proceedToModuleReader"
        >
          <span>Proceed to Read Module</span>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="9 18 15 12 9 6"></polyline>
          </svg>
        </button>
      </div>

      <!-- In Progress: Question by Question -->
      <template v-else-if="!progress.preTestCompleted && !showingPreTestScore">
        <!-- Pre-Test Instructions (when provided by teacher) -->
        <div v-if="sanitizedPreTestInstructions" class="assessment-instructions">
          <div
            class="assessment-instructions-text rich-instructions-content"
            v-html="displayPreTestInstructions"
          ></div>
          <div class="translate-action-row">
            <TranslateBisayaButton
              :loading="getTranslation('pre-instructions').loading"
              :active="getTranslation('pre-instructions').visible"
              :error="getTranslation('pre-instructions').error"
              @toggle="toggleTextTranslation('pre-instructions', sanitizedPreTestInstructions, { format: 'html' })"
            />
          </div>
          <div
            v-if="getTranslation('pre-instructions').visible"
            class="bisaya-translation-box rich-instructions-content"
            v-html="getTranslation('pre-instructions').text"
          ></div>
        </div>

        <!-- Question Prompt -->
        <div class="question-body">
          <h2 class="question-text">
            {{ currentPreQIndex + 1 }}. {{ currentPreQ.question }}
          </h2>
          <div class="translate-action-row">
            <TranslateBisayaButton
              :loading="getTranslation(`pre-q-${currentPreQ.id || currentPreQIndex}`).loading"
              :active="getTranslation(`pre-q-${currentPreQ.id || currentPreQIndex}`).visible"
              :error="getTranslation(`pre-q-${currentPreQ.id || currentPreQIndex}`).error"
              @toggle="toggleQuestionTranslation(`pre-q-${currentPreQ.id || currentPreQIndex}`, currentPreQ.question, currentPreQ.options, isPreSubmitted ? { feedbackText: getQuestionFeedback(currentPreQ, isPreAnswerCorrect) } : null)"
            />
          </div>
          <div
            v-if="getTranslation(`pre-q-${currentPreQ.id || currentPreQIndex}`).visible"
            class="bisaya-translation-box"
          >
            {{ currentPreQIndex + 1 }}. {{ getTranslation(`pre-q-${currentPreQ.id || currentPreQIndex}`).questionText }}
          </div>

          <!-- Options -->
          <div class="options-list">
            <button
              v-for="opt in currentPreQ.options"
              :key="opt.id"
              type="button"
              class="option-item"
              :class="{
                selected: isOptionSelectedPre(opt.id),
                correct: isPreSubmitted && opt.id === currentPreQ.correctAnswer,
                incorrect: isPreSubmitted && isOptionSelectedPre(opt.id) && opt.id !== currentPreQ.correctAnswer,
                locked: isPreSubmitted
              }"
              :disabled="isPreSubmitted"
              @click="onSelectPreAnswer(opt.id)"
            >
              <div
                class="opt-choice-indicator opt-letter-circle"
                :class="isCheckboxQuestion(currentPreQ) ? 'is-checkbox' : 'is-radio'"
              >
                <!-- Pre-Test Submitted Feedback States -->
                <template v-if="isPreSubmitted">
                  <svg v-if="opt.id === currentPreQ.correctAnswer" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <polyline points="20 6 9 17 4 12"></polyline>
                  </svg>
                  <svg v-else-if="isOptionSelectedPre(opt.id)" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <line x1="18" y1="6" x2="6" y2="18"/>
                    <line x1="6" y1="6" x2="18" y2="18"/>
                  </svg>
                </template>

                <!-- Checkbox Question: Selected Checkmark -->
                <template v-else-if="isCheckboxQuestion(currentPreQ)">
                  <svg v-if="isOptionSelectedPre(opt.id)" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <polyline points="20 6 9 17 4 12"></polyline>
                  </svg>
                </template>

                <!-- Radio Question: Blue Filled Center Dot when selected, Empty when unselected -->
                <template v-else>
                  <span v-if="isOptionSelectedPre(opt.id)" class="radio-inner-dot"></span>
                </template>
              </div>
              <div class="opt-text-stack">
                <span class="opt-text">{{ opt.text }}</span>
                <span
                  v-if="
                    getTranslation(`pre-q-${currentPreQ.id || currentPreQIndex}`).visible &&
                    getTranslation(`pre-q-${currentPreQ.id || currentPreQIndex}`).optionsMap[opt.id]
                  "
                  class="opt-bisaya-sub"
                >
                  {{ getTranslation(`pre-q-${currentPreQ.id || currentPreQIndex}`).optionsMap[opt.id] }}
                </span>
              </div>
            </button>
          </div>
        </div>

        <!-- Feedback Card (after submission) -->
        <div
          v-if="isPreSubmitted"
          class="feedback-card"
          :class="isPreAnswerCorrect ? 'feedback-correct' : 'feedback-incorrect'"
        >
          <div class="feedback-heading">
            <svg v-if="isPreAnswerCorrect" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
              <polyline points="22 4 12 14.01 9 11.01"/>
            </svg>
            <svg v-else width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="12" cy="12" r="10"/>
              <line x1="12" y1="8" x2="12" y2="12"/>
              <line x1="12" y1="16" x2="12.01" y2="16"/>
            </svg>
            <strong>{{ isPreAnswerCorrect ? 'Correct!' : 'Incorrect!' }}</strong>
          </div>
          <template v-if="getQuestionFeedback(currentPreQ, isPreAnswerCorrect)">
            <p class="feedback-detail">{{ getQuestionFeedback(currentPreQ, isPreAnswerCorrect) }}</p>
            <div
              v-if="getTranslation(`pre-q-${currentPreQ.id || currentPreQIndex}`).visible && getTranslation(`pre-q-${currentPreQ.id || currentPreQIndex}`).feedbackText"
              class="bisaya-translation-box"
            >
              {{ getTranslation(`pre-q-${currentPreQ.id || currentPreQIndex}`).feedbackText }}
            </div>
            <div v-else class="translate-action-row">
              <TranslateBisayaButton
                :loading="getTranslation(`pre-fb-${currentPreQ.id || currentPreQIndex}-${isPreAnswerCorrect}`).loading"
                :active="getTranslation(`pre-fb-${currentPreQ.id || currentPreQIndex}-${isPreAnswerCorrect}`).visible"
                :error="getTranslation(`pre-fb-${currentPreQ.id || currentPreQIndex}-${isPreAnswerCorrect}`).error"
                @toggle="toggleTextTranslation(`pre-fb-${currentPreQ.id || currentPreQIndex}-${isPreAnswerCorrect}`, getQuestionFeedback(currentPreQ, isPreAnswerCorrect))"
              />
            </div>
            <div
              v-if="!getTranslation(`pre-q-${currentPreQ.id || currentPreQIndex}`).visible && getTranslation(`pre-fb-${currentPreQ.id || currentPreQIndex}-${isPreAnswerCorrect}`).visible"
              class="bisaya-translation-box"
            >
              {{ getTranslation(`pre-fb-${currentPreQ.id || currentPreQIndex}-${isPreAnswerCorrect}`).text }}
            </div>
          </template>
        </div>

        <!-- Action Buttons -->
        <div class="assessment-actions">
          <button
            v-if="!isPreSubmitted"
            type="button"
            class="btn-primary action-btn"
            :disabled="hasNoPreAnswer"
            @click="submitPreAnswer"
          >
            Submit Answer
          </button>
          <button
            v-else
            type="button"
            class="btn-primary action-btn"
            @click="nextPreQuestion"
          >
            <span>{{ currentPreQIndex + 1 < preTestQuestions.length ? 'Next Question' : 'View Results' }}</span>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="9 18 15 12 9 6"></polyline>
            </svg>
          </button>
        </div>
      </template>

      <!-- Pre-Test Completed / Score Summary & Review View -->
      <template v-else>
        <AssessmentResultsReview
          test-type="preTest"
          :score="progress.preTestScore ?? 0"
          :total="preTestTotal"
          :percent="preTestPercent"
          :questions="preTestQuestions"
          :answers="progress.preTestAnswers"
          :get-feedback="getQuestionFeedback"
          @proceed="proceedToModuleReader"
        />
      </template>
    </div>

    <!-- ============================================================ -->
    <!-- STEP 2: LEARNING MODULE (PDF Viewer)                         -->
    <!-- ============================================================ -->
    <div v-else-if="currentStep === 2" class="step-reader-wrapper">
      <ModulePdfViewer
        :moduleId="effectiveModuleId"
        :pdfUrl="pdfUrl"
        :title="moduleTitle"
        :code="moduleCode"
        :subtitle="moduleSubheading"
        :downloadFileName="moduleDownloadFileName"
        :initialPage="progress.pdfCurrentPage || 1"
        :initialMode="progress.pdfViewMode || 'long'"
        :initialPagesRead="progress.pagesRead || []"
        @back="onViewerBack"
        @proceed-to-post-test="onViewerProceedToPostTest"
        @update-progress="onViewerProgressUpdate"
      />
    </div>

    <!-- ============================================================ -->
    <!-- STEP 3: POST-TEST (Multiple-Choice Questions)                -->
    <!-- ============================================================ -->
    <div v-else-if="currentStep === 3" class="step-content-card" :class="{ 'results-view-mode': isPostTestResultsView }">
      <!-- No Post-Test Questions Configured -->
      <div v-if="postTestQuestions.length === 0" class="score-summary-box">
        <div class="score-icon-badge post-badge-circle">
          <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#16a34a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
          </svg>
        </div>

        <span class="summary-status-pill post-pill">Post-Test Skipped</span>
        <h2 class="summary-title">No Post-Test Required</h2>
        <p class="summary-desc">
          This module does not require a post-test. Continue to submit your activity.
        </p>

        <button
          type="button"
          class="btn-primary summary-action-btn"
          @click="proceedToActivitySubmission"
        >
          <span>Proceed to Submit Activity</span>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="9 18 15 12 9 6"></polyline>
          </svg>
        </button>
      </div>

      <!-- In Progress: Question by Question -->
      <template v-else-if="!progress.postTestCompleted && !showingPostTestScore">
        <!-- Post-Test Instructions (when provided by teacher) -->
        <div v-if="sanitizedPostTestInstructions" class="assessment-instructions">
          <div
            class="assessment-instructions-text rich-instructions-content"
            v-html="displayPostTestInstructions"
          ></div>
          <div class="translate-action-row">
            <TranslateBisayaButton
              :loading="getTranslation('post-instructions').loading"
              :active="getTranslation('post-instructions').visible"
              :error="getTranslation('post-instructions').error"
              @toggle="toggleTextTranslation('post-instructions', sanitizedPostTestInstructions, { format: 'html' })"
            />
          </div>
          <div
            v-if="getTranslation('post-instructions').visible"
            class="bisaya-translation-box rich-instructions-content"
            v-html="getTranslation('post-instructions').text"
          ></div>
        </div>

        <!-- Question Prompt -->
        <div class="question-body">
          <h2 class="question-text">
            {{ currentPostQIndex + 1 }}. {{ currentPostQ.question }}
          </h2>
          <div class="translate-action-row">
            <TranslateBisayaButton
              :loading="getTranslation(`post-q-${currentPostQ.id || currentPostQIndex}`).loading"
              :active="getTranslation(`post-q-${currentPostQ.id || currentPostQIndex}`).visible"
              :error="getTranslation(`post-q-${currentPostQ.id || currentPostQIndex}`).error"
              @toggle="toggleQuestionTranslation(`post-q-${currentPostQ.id || currentPostQIndex}`, currentPostQ.question, currentPostQ.options, isPostSubmitted ? { feedbackText: getQuestionFeedback(currentPostQ, isPostAnswerCorrect) } : null)"
            />
          </div>
          <div
            v-if="getTranslation(`post-q-${currentPostQ.id || currentPostQIndex}`).visible"
            class="bisaya-translation-box"
          >
            {{ currentPostQIndex + 1 }}. {{ getTranslation(`post-q-${currentPostQ.id || currentPostQIndex}`).questionText }}
          </div>

          <!-- Options -->
          <div class="options-list">
            <button
              v-for="opt in currentPostQ.options"
              :key="opt.id"
              type="button"
              class="option-item"
              :class="{
                selected: isOptionSelectedPost(opt.id),
                correct: isPostSubmitted && (Array.isArray(currentPostQ.correctAnswer) ? currentPostQ.correctAnswer.includes(opt.id) : opt.id === currentPostQ.correctAnswer),
                incorrect: isPostSubmitted && isOptionSelectedPost(opt.id) && !(Array.isArray(currentPostQ.correctAnswer) ? currentPostQ.correctAnswer.includes(opt.id) : opt.id === currentPostQ.correctAnswer),
                locked: isPostSubmitted
              }"
              :disabled="isPostSubmitted"
              @click="onSelectPostAnswer(opt.id)"
            >
              <div
                class="opt-choice-indicator opt-letter-circle"
                :class="isCheckboxQuestion(currentPostQ) ? 'is-checkbox' : 'is-radio'"
              >
                <!-- Submitted Feedback State -->
                <template v-if="isPostSubmitted">
                  <svg v-if="Array.isArray(currentPostQ.correctAnswer) ? currentPostQ.correctAnswer.includes(opt.id) : opt.id === currentPostQ.correctAnswer" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <polyline points="20 6 9 17 4 12"></polyline>
                  </svg>
                  <svg v-else-if="isOptionSelectedPost(opt.id)" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <line x1="18" y1="6" x2="6" y2="18"></line>
                    <line x1="6" y1="6" x2="18" y2="18"></line>
                  </svg>
                </template>

                <!-- Checkbox Question: Selected Checkmark -->
                <template v-else-if="isCheckboxQuestion(currentPostQ)">
                  <svg v-if="isOptionSelectedPost(opt.id)" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <polyline points="20 6 9 17 4 12"></polyline>
                  </svg>
                </template>

                <!-- Radio Question: Blue Filled Center Dot when selected, Empty when unselected -->
                <template v-else>
                  <span v-if="isOptionSelectedPost(opt.id)" class="radio-inner-dot"></span>
                </template>
              </div>
              <div class="opt-text-stack">
                <span class="opt-text">{{ opt.text }}</span>
                <span
                  v-if="
                    getTranslation(`post-q-${currentPostQ.id || currentPostQIndex}`).visible &&
                    getTranslation(`post-q-${currentPostQ.id || currentPostQIndex}`).optionsMap[opt.id]
                  "
                  class="opt-bisaya-sub"
                >
                  {{ getTranslation(`post-q-${currentPostQ.id || currentPostQIndex}`).optionsMap[opt.id] }}
                </span>
              </div>
            </button>
          </div>
        </div>

        <!-- Immediate Feedback Section (Displayed only after answer submission) -->
        <div
          v-if="isPostSubmitted"
          class="feedback-card"
          :class="isPostAnswerCorrect ? 'feedback-correct' : 'feedback-incorrect'"
        >
          <div class="feedback-heading">
            <svg v-if="isPostAnswerCorrect" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
              <polyline points="22 4 12 14.01 9 11.01"></polyline>
            </svg>
            <svg v-else width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="12" cy="12" r="10"></circle>
              <line x1="15" y1="9" x2="9" y2="15"></line>
              <line x1="9" y1="9" x2="15" y2="15"></line>
            </svg>
            <span>{{ isPostAnswerCorrect ? 'Correct!' : 'Incorrect!' }}</span>
          </div>
          <template v-if="getQuestionFeedback(currentPostQ, isPostAnswerCorrect)">
            <p class="feedback-detail">{{ getQuestionFeedback(currentPostQ, isPostAnswerCorrect) }}</p>
            <div
              v-if="getTranslation(`post-q-${currentPostQ.id || currentPostQIndex}`).visible && getTranslation(`post-q-${currentPostQ.id || currentPostQIndex}`).feedbackText"
              class="bisaya-translation-box"
            >
              {{ getTranslation(`post-q-${currentPostQ.id || currentPostQIndex}`).feedbackText }}
            </div>
            <div v-else class="translate-action-row">
              <TranslateBisayaButton
                :loading="getTranslation(`post-fb-${currentPostQ.id || currentPostQIndex}-${isPostAnswerCorrect}`).loading"
                :active="getTranslation(`post-fb-${currentPostQ.id || currentPostQIndex}-${isPostAnswerCorrect}`).visible"
                :error="getTranslation(`post-fb-${currentPostQ.id || currentPostQIndex}-${isPostAnswerCorrect}`).error"
                @toggle="toggleTextTranslation(`post-fb-${currentPostQ.id || currentPostQIndex}-${isPostAnswerCorrect}`, getQuestionFeedback(currentPostQ, isPostAnswerCorrect))"
              />
            </div>
            <div
              v-if="!getTranslation(`post-q-${currentPostQ.id || currentPostQIndex}`).visible && getTranslation(`post-fb-${currentPostQ.id || currentPostQIndex}-${isPostAnswerCorrect}`).visible"
              class="bisaya-translation-box"
            >
              {{ getTranslation(`post-fb-${currentPostQ.id || currentPostQIndex}-${isPostAnswerCorrect}`).text }}
            </div>
          </template>
        </div>

        <!-- Actions -->
        <div class="assessment-actions">
          <button
            v-if="!isPostSubmitted"
            type="button"
            class="btn-primary action-btn"
            :disabled="hasNoPostAnswer"
            @click="submitPostAnswer"
          >
            Submit Answer
          </button>
          <button
            v-else
            type="button"
            class="btn-primary action-btn"
            :disabled="isSubmittingPostAssessment"
            @click="nextPostQuestion"
          >
            <span>{{ currentPostQIndex + 1 < postTestQuestions.length ? 'Next Question' : (isSubmittingPostAssessment ? 'Submitting...' : 'View Results') }}</span>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="9 18 15 12 9 6"></polyline>
            </svg>
          </button>
        </div>
      </template>

      <!-- Post-Test Completed / Score Summary & Review View -->
      <template v-else>
        <AssessmentResultsReview
          test-type="postTest"
          :score="progress.postTestScore ?? 0"
          :total="postTestTotal"
          :percent="postTestPercent"
          :questions="postTestQuestions"
          :answers="progress.postTestAnswers"
          :get-feedback="getQuestionFeedback"
          @proceed="proceedToActivitySubmission"
        />
      </template>
    </div>

    <!-- ============================================================ -->
    <!-- STEP 4: SUBMIT ACTIVITY                                      -->
    <!-- ============================================================ -->
    <div v-else-if="currentStep === 4" class="step-content-card">
      <div class="activity-upload-section">
        <!-- Upload Instruction -->
        <div class="activity-header">
          <p class="activity-desc">
            Answeri ang activities sa module. Picturi imong answers ug i-upload diri.
          </p>
        </div>

        <!-- Finalized Notice if Teacher checked work -->
        <div v-if="isReviewFinalized" class="review-finalized-banner">
          <div class="banner-icon-col">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#165dfc" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="12" cy="12" r="10"/>
              <line x1="12" y1="16" x2="12" y2="12"/>
              <line x1="12" y1="8" x2="12.01" y2="8"/>
            </svg>
          </div>
          <div class="banner-text-col">
            <h3 class="banner-title">Nahuman na ang Pag-check</h3>
            <p class="banner-subtext">Nacheck na sa imong ALS Teacher ang imong Activity. Dili na nimo kini mailisan o matangtang.</p>
          </div>
        </div>

        <!-- Submission Closed Notice if Deadline Passed -->
        <div v-else-if="isSubmissionClosed" class="submission-closed-banner">
          <div class="banner-icon-col">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#d97706" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="12" cy="12" r="10"/>
              <line x1="12" y1="8" x2="12" y2="12"/>
              <line x1="12" y1="16" x2="12.01" y2="16"/>
            </svg>
          </div>
          <div class="banner-text-col">
            <h3 class="banner-title">Submission Closed</h3>
            <p class="banner-subtext">
              Lapas na sa deadline. Dili na ka pwede mag-upload, mag-edit, o mag-delete og file.
            </p>
          </div>
        </div>

        <!-- Success Message if Submitted & Not Finalized & Not Closed -->
        <div v-else-if="progress.activitySubmitted" class="sent-success-banner">
          <div class="banner-icon-col">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#16a34a" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="12" cy="12" r="10"/>
              <polyline points="8 12 11 15 16 9"/>
            </svg>
          </div>
          <div class="banner-text-col">
            <h3 class="sent-title">Submitted!</h3>
            <p class="sent-subtext">Na-submit na imong activity sa teacher.</p>
          </div>
        </div>

        <!-- File Upload Area (Dropzone) if Not Submitted and Not Closed -->
        <div
          v-if="!progress.activitySubmitted && !isSubmissionClosed"
          class="dropzone-box"
          :class="{ 'is-dragging': isDragging }"
          @dragover.prevent="isDragging = true"
          @dragleave.prevent="isDragging = false"
          @drop.prevent="onDropFiles"
          @click="triggerFileInput"
        >
          <input
            type="file"
            ref="fileInputRef"
            style="display: none;"
            accept=".jpg,.jpeg,.png,image/jpeg,image/png"
            multiple
            @change="onFilesSelected"
          />

          <div class="dropzone-icon">
            <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#165dfc" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
              <polyline points="17 8 12 3 7 8"/>
              <line x1="12" y1="3" x2="12" y2="15"/>
            </svg>
          </div>

          <div class="dropzone-title-text">Upload File</div>
          <div class="dropzone-main-text">Pili og picture.</div>
          <div class="dropzone-sub-text">
            JPG, JPEG, PNG (15MB per file)
          </div>
        </div>

        <!-- Validation Error Message -->
        <div v-if="uploadError" class="upload-error-alert" role="alert">
          {{ uploadError }}
        </div>

        <!-- Files List -->
        <div v-if="displayFilesList.length > 0" class="selected-files-container">
          <div class="files-header-row">
            <h3 class="files-heading">
              {{ progress.activitySubmitted ? `Submitted Files (${displayFilesList.length})` : `Uploaded Files (${displayFilesList.length})` }}
            </h3>
            <span
              v-if="!progress.activitySubmitted && draftSaved"
              class="draft-saved-badge"
              role="status"
              aria-live="polite"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              <span>Draft saved</span>
            </span>
          </div>
          <p class="files-subhint">Pindota ang file para makita imong gi-submit.</p>

          <div class="files-grid">
            <div
              v-for="f in displayFilesList"
              :key="`file-${f.index}-${f.name}`"
              class="file-item-card"
            >
              <!-- Directly Clickable File Area -->
              <button
                type="button"
                class="file-card-main-btn"
                :aria-label="`Tan-awa ang ${f.name}`"
                @click="handleViewFile(f)"
              >
                <div class="file-thumb-wrap">
                  <img
                    v-if="isImageFile(f) && (f.previewUrl || f.fileUrl)"
                    :src="f.previewUrl || resolveFileUrl(f.fileUrl)"
                    :alt="f.name"
                    class="file-img-preview"
                  />
                  <div v-else class="file-pdf-thumb">
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#ef4444" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                      <polyline points="14 2 14 8 20 8"/>
                    </svg>
                    <span class="pdf-tag">PDF</span>
                  </div>
                </div>

                <div class="file-details">
                  <span class="file-name" :title="f.name">{{ f.name }}</span>
                  <span class="file-size">{{ formatFileSize(f.size) }}</span>
                </div>
              </button>

              <!-- Simple Red X Delete Button (only when editable / not submitted and not closed) -->
              <button
                v-if="!progress.activitySubmitted && canModifyFiles"
                type="button"
                class="file-delete-x-btn"
                :disabled="isUpdatingFiles"
                :aria-label="`Delete ${f.name}`"
                title="Delete File"
                @click.stop="promptRemoveFile(f.index)"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <line x1="18" y1="6" x2="6" y2="18"/>
                  <line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            </div>
          </div>
        </div>

        <!-- Empty State before deadline when no files selected yet -->
        <p v-else-if="!progress.activitySubmitted && !isSubmissionClosed" class="files-empty-hint">
          Wala pa kay na-upload nga file.
        </p>

        <!-- Action Buttons Area -->
        <div class="activity-actions">
          <!-- When Not Submitted Yet -->
          <div v-if="!progress.activitySubmitted" class="submitted-actions-wrap">
            <div
              v-if="isSubmissionClosed"
              class="submission-closed-indicator"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
                <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
              </svg>
              <span>Submission Closed</span>
            </div>
            <template v-else>
              <button
                type="button"
                class="btn-primary submit-activities-btn"
                :disabled="isSubmittingActivity"
                @click="handleSubmitActivities"
              >
                <span>{{ isSubmittingActivity ? 'Submitting...' : 'I-submit' }}</span>
              </button>
              <p class="action-helper-text">
                Pindota ang I-submit para ma-send imong activity sa teacher.
              </p>
            </template>
          </div>

          <!-- When Already Submitted -->
          <div v-else class="submitted-actions-wrap">
            <template v-if="canModifyFiles">
              <button
                type="button"
                class="btn-unsubmit-outline"
                :disabled="isUnsubmitting"
                @click="handleUnsubmitClick"
              >
                <span>{{ isUnsubmitting ? 'Updating...' : 'I-Unsubmit' }}</span>
              </button>
              <p class="action-helper-text">
                Pindota ang I-Unsubmit kung gusto nimo mag-add, mag-ilis, o mag-delete og file.
              </p>
            </template>

            <!-- Clear Submission Closed indicator if deadline passed and not finalized -->
            <div
              v-else-if="isSubmissionClosed && !isReviewFinalized"
              class="submission-closed-indicator"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
                <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
              </svg>
              <span>Submission Closed</span>
            </div>
          </div>
        </div>
      </div>
    </div>
    </template>

    <!-- Warning Modal: No File Attached -->
    <ConfirmModal
      :open="showNoFileWarningModal"
      title="No File Attached"
      message="Wala pa kay na-upload nga file. I-upload una ang picture o file sa imong activity before mag-submit."
      confirm-text="OK"
      role="alertdialog"
      title-id="no-file-modal-title"
      :single-action="true"
      @confirm="showNoFileWarningModal = false"
      @cancel="showNoFileWarningModal = false"
    >
      <template #icon>
        <div class="warning-icon-circle" aria-hidden="true">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#d97706" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
            <line x1="12" y1="9" x2="12" y2="13"/>
            <line x1="12" y1="17" x2="12.01" y2="17"/>
          </svg>
        </div>
      </template>
    </ConfirmModal>

    <!-- Confirmation Modal: Submit Activity -->
    <ConfirmModal
      :open="showSubmitConfirmModal"
      title="Submit Activity?"
      message="Ready na ba imong activity? Ma-send na kini sa imong teacher."
      cancel-text="Cancel"
      :confirm-text="isSubmittingActivity ? 'Submitting...' : 'I-submit'"
      title-id="submit-modal-title"
      :loading="isSubmittingActivity"
      @cancel="showSubmitConfirmModal = false"
      @confirm="confirmSubmitActivities"
    />

    <!-- Confirmation Modal: Unsubmit Activity -->
    <ConfirmModal
      :open="showUnsubmitConfirmModal"
      title="Unsubmit Activity?"
      message="Pwede na nimo i-edit imong files. Ayaw kalimot og submit balik."
      cancel-text="Cancel"
      :confirm-text="isUnsubmitting ? 'Updating...' : 'I-Unsubmit'"
      title-id="unsubmit-modal-title"
      :loading="isUnsubmitting"
      @cancel="showUnsubmitConfirmModal = false"
      @confirm="confirmUnsubmitActivity"
    />

    <!-- Confirmation Modal: Delete File -->
    <ConfirmModal
      :open="fileToRemove !== null"
      title="Delete File?"
      message="Sure ka nga gusto nimo i-delete kini nga file?"
      cancel-text="Cancel"
      :confirm-text="isUpdatingFiles ? 'Deleting...' : 'Delete'"
      variant="danger"
      title-id="remove-modal-title"
      :loading="isUpdatingFiles"
      @cancel="cancelRemoveFile"
      @confirm="confirmRemoveFile"
    />

    <!-- Confirmation Modal: Unsubmitted Files Before Leaving Module -->
    <ConfirmModal
      :open="showUnsavedLeaveModal"
      title="Wala pa na-submit ang imong files"
      :message="unsavedLeaveMessage"
      cancel-text="Cancel"
      confirm-text="Leave"
      variant="danger"
      title-id="unsaved-modal-title"
      @cancel="cancelLeaveModule"
      @confirm="confirmLeaveModule"
    />

    <!-- PDF Viewer Overlay for Uploaded PDFs -->
    <div v-if="previewingFile && isPdfFile(previewingFile)" class="pdf-preview-fullscreen-overlay" role="dialog" aria-modal="true">
      <ModulePdfViewer
        :pdf-url="previewingFile.previewUrl || resolveFileUrl(previewingFile.fileUrl)"
        :title="previewingFile.name"
        code="PDF"
        :subtitle="formatFileSize(previewingFile.size)"
        :download-file-name="previewingFile.name"
        :preview-only="true"
        @back="closeFilePreview"
      />
    </div>

    <!-- Preview Modal: View Image or Other File -->
    <Teleport to="body">
      <div v-if="previewingFile && !isPdfFile(previewingFile)" class="custom-modal-overlay" @click.self="closeFilePreview">
        <div class="preview-modal-box" role="dialog" aria-modal="true">
          <div class="preview-modal-header">
            <span class="preview-file-title" :title="previewingFile.name">{{ previewingFile.name }}</span>
            <button
              type="button"
              class="preview-close-btn"
              @click="closeFilePreview"
              aria-label="Close preview"
            >
              &times;
            </button>
          </div>
          <div class="preview-modal-body">
            <img
              v-if="isImageFile(previewingFile)"
              :src="previewingFile.previewUrl || resolveFileUrl(previewingFile.fileUrl)"
              :alt="previewingFile.name"
              class="preview-img-full"
            />
            <div v-else class="preview-doc-box">
              <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#ef4444" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                <polyline points="14 2 14 8 20 8"/>
              </svg>
              <p class="preview-doc-name">{{ previewingFile.name }}</p>
              <p class="preview-doc-sub">{{ formatFileSize(previewingFile.size) }}</p>
              <a
                v-if="previewingFile.fileUrl || previewingFile.previewUrl"
                :href="previewingFile.previewUrl || resolveFileUrl(previewingFile.fileUrl)"
                target="_blank"
                rel="noopener noreferrer"
                class="btn-primary open-in-tab-btn"
              >
                Ablihi ang File
              </a>
            </div>
          </div>
          <div class="preview-modal-footer">
            <a
              v-if="previewingFile.fileUrl || previewingFile.previewUrl"
              :href="previewingFile.previewUrl || resolveFileUrl(previewingFile.fileUrl)"
              :download="previewingFile.name"
              class="modal-btn modal-download-btn"
            >
              I-download
            </a>
            <button
              type="button"
              class="modal-btn modal-cancel-btn"
              @click="closeFilePreview"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { RouterLink, useRoute, useRouter, onBeforeRouteLeave } from 'vue-router';
import api from '../api/axios';
import ModulePdfViewer from '../components/ModulePdfViewer.vue';
import { useToast } from '../composables/useToast.js';
import AssessmentResultsReview from '../components/AssessmentResultsReview.vue';
import ConfirmModal from '../components/ConfirmModal.vue';
import {
  calculateReadingProgressPercent,
  isReadingStepCompleted,
  calculateOverallModuleProgress
} from '../utils/moduleProgress.js';
import {
  formatStrandCode,
  formatStrandName,
  formatStrandAndCode,
} from '../utils/formatStrand.js';
import { sanitizeRichText } from '../utils/sanitizeRichText.js';
import {
  getAuthenticatedLearnerId,
  getActiveSchoolYearId,
  getModuleProgressStorageKey,
  clearLegacySharedModuleProgressKeys,
} from '../utils/learnerStorage.js';
import {
  saveActivityDraft,
  loadActivityDraft,
  clearActivityDraft,
} from '../utils/activityDraftDb.js';
import {
  MOCK_MODULE,
  PRE_TEST_QUESTIONS,
  POST_TEST_QUESTIONS,
  loadMockProgress,
  saveMockProgress
} from '../data/mockModuleData';
import TranslateBisayaButton from '../components/TranslateBisayaButton.vue';
import { useBisayaTranslation } from '../composables/useBisayaTranslation.js';
import { useAchievements } from '../composables/useAchievements.js';

const {
  getEntry: getTranslation,
  prefetchModuleTranslations,
  toggleTextTranslation,
  toggleQuestionTranslation,
  ensureQuestionFeedbackTranslated,
} = useBisayaTranslation();

const { handleEngagementPayload } = useAchievements();

const props = defineProps({
  moduleId: {
    type: [String, Number],
    default: null
  },
  demoMode: {
    type: Boolean,
    default: false
  },
  demoState: {
    type: Object,
    default: null
  }
});

const route = useRoute();
const router = useRouter();

const effectiveModuleId = computed(() => {
  return props.moduleId || route.params.id;
});

const isMock = computed(() => false);

// Loading & error state
const isLoading = ref(true);
const loadError = ref('');
const moduleData = ref(null);
const realPreTest = ref(null);
const realPostTest = ref(null);
const rawPreQuestions = ref([]);
const rawPostQuestions = ref([]);
const isSubmittingActivity = ref(false);

function getChoiceLetter(idx) {
  return idx >= 0 && idx < 26 ? String.fromCharCode(65 + idx) : String(idx + 1);
}

function normalizeQuestion(q, index) {
  const isCheckbox = q.questionType === 'CHECKBOX' || q.type === 'CHECKBOX' || q.isMultipleSelect === true;
  if (q.options && q.options[0]?.text && q.correctAnswer !== undefined) {
    return {
      id: q.id,
      question: q.question || q.questionText,
      questionType: isCheckbox ? 'CHECKBOX' : (q.questionType || 'MULTIPLE_CHOICE'),
      options: q.options.map((opt, oIdx) => ({
        id: opt.id,
        letter: opt.letter || (typeof opt.id === 'string' && opt.id.length === 1 ? opt.id : getChoiceLetter(oIdx)),
        text: opt.text || opt.optionText,
        rawId: opt.rawId || opt.id,
        isCorrect: opt.isCorrect ?? (opt.id === q.correctAnswer)
      })),
      correctAnswer: q.correctAnswer,
      correctFeedback: q.correctFeedback ? String(q.correctFeedback).trim() : '',
      incorrectFeedback: q.incorrectFeedback ? String(q.incorrectFeedback).trim() : '',
      feedback: q.feedback || q.explanation || (q.options.find((o) => o.isCorrect || o.id === q.correctAnswer)?.text ? `The correct answer is: ${q.options.find((o) => o.isCorrect || o.id === q.correctAnswer)?.text}` : 'Review the module lessons to understand this concept.')
    };
  }

  const opts = Array.isArray(q.options) ? q.options : [];
  const correctOpt = opts.find((o) => o.isCorrect);
  const correctOptId = correctOpt ? correctOpt.id : (opts[0]?.id || 1);

  return {
    id: q.id,
    question: q.questionText || q.prompt || `Question ${index + 1}`,
    questionType: isCheckbox ? 'CHECKBOX' : (q.questionType || 'MULTIPLE_CHOICE'),
    options: opts.map((o, oIdx) => ({
      id: o.id,
      letter: getChoiceLetter(oIdx),
      text: o.optionText || o.text || '',
      rawId: o.id,
      isCorrect: Boolean(o.isCorrect)
    })),
    correctAnswer: correctOptId,
    correctFeedback: q.correctFeedback ? String(q.correctFeedback).trim() : '',
    incorrectFeedback: q.incorrectFeedback ? String(q.incorrectFeedback).trim() : '',
    feedback: q.explanation?.trim() || (correctOpt?.optionText ? `The correct answer is: ${correctOpt.optionText}` : 'Correct answer verified.')
  };
}

function getQuestionFeedback(q, isCorrect) {
  if (!q) return '';
  if (isCorrect && q.correctFeedback && String(q.correctFeedback).trim()) {
    return String(q.correctFeedback).trim();
  }
  if (!isCorrect && q.incorrectFeedback && String(q.incorrectFeedback).trim()) {
    return String(q.incorrectFeedback).trim();
  }
  return q.feedback || '';
}

// Progress State (strictly scoped to authenticated learnerId + moduleId)
function getDefaultProgress() {
  return {
    currentStep: 0,
    highestUnlockedStep: 1,
    preTestCompleted: false,
    preTestScore: null,
    preTestAnswers: {},
    readingStarted: false,
    readingConfirmed: false,
    pdfCurrentPage: 1,
    pdfTotalPages: 29,
    pdfViewMode: 'long',
    pagesRead: [],
    completedPages: 0,
    postTestCompleted: false,
    postTestScore: null,
    postTestAnswers: {},
    activitySubmitted: false,
    submittedFilesMeta: [],
    completedAt: null
  };
}

function getStorageKey() {
  return getModuleProgressStorageKey(
    effectiveModuleId.value,
    isMock.value,
    moduleData.value?.schoolYearId || getActiveSchoolYearId()
  );
}

function loadProgress() {
  clearLegacySharedModuleProgressKeys();
  if (isMock.value) {
    return loadMockProgress();
  }
  const activeLearnerId = getAuthenticatedLearnerId();
  const key = getStorageKey();
  if (!activeLearnerId || !key) {
    return getDefaultProgress();
  }
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (
        !parsed ||
        String(parsed.learnerId || '') !== String(activeLearnerId) ||
        (parsed.moduleId != null && String(parsed.moduleId) !== String(effectiveModuleId.value))
      ) {
        localStorage.removeItem(key);
        return getDefaultProgress();
      }
      const pagesReadArr = Array.isArray(parsed.pagesRead)
        ? Array.from(new Set(parsed.pagesRead.map(Number).filter(n => n > 0))).sort((a, b) => a - b)
        : [];
      const totalPages = Number(parsed.pdfTotalPages) || 29;
      const isReadingComplete = Boolean(totalPages > 0 && pagesReadArr.length >= totalPages);

      return {
        currentStep: parsed.currentStep !== undefined ? parsed.currentStep : 0,
        highestUnlockedStep: parsed.highestUnlockedStep || 1,
        preTestCompleted: Boolean(parsed.preTestCompleted),
        preTestScore: parsed.preTestScore != null ? Number(parsed.preTestScore) : null,
        preTestAnswers: parsed.preTestAnswers || {},
        readingStarted: Boolean(parsed.readingStarted || pagesReadArr.length > 0),
        readingConfirmed: isReadingComplete,
        pdfCurrentPage: parsed.pdfCurrentPage || 1,
        pdfTotalPages: totalPages,
        pdfViewMode: parsed.pdfViewMode || 'long',
        pagesRead: pagesReadArr,
        completedPages: pagesReadArr.length,
        postTestCompleted: Boolean(parsed.postTestCompleted),
        postTestScore: parsed.postTestScore != null ? Number(parsed.postTestScore) : null,
        postTestAnswers: parsed.postTestAnswers || {},
        activitySubmitted: Boolean(parsed.activitySubmitted),
        submittedFilesMeta: Array.isArray(parsed.submittedFilesMeta) ? parsed.submittedFilesMeta : [],
        completedAt: parsed.completedAt || null
      };
    }
  } catch (e) {
    console.warn('Could not read module progress from storage:', e);
  }
  return getDefaultProgress();
}

function saveProgress(val, notify = true) {
  const activeLearnerId = getAuthenticatedLearnerId();
  if (!activeLearnerId) return;
  const p = val || progress.value;
  if (isMock.value) {
    saveMockProgress(p);
  } else {
    const key = getStorageKey();
    if (!key) return;
    try {
      localStorage.setItem(
        key,
        JSON.stringify({
          ...p,
          learnerId: String(activeLearnerId),
          moduleId: String(effectiveModuleId.value)
        })
      );
    } catch (e) {
      console.warn('Could not save module progress to storage:', e);
    }
  }
  if (notify) {
    try {
      window.dispatchEvent(
        new CustomEvent('als-progress-updated', {
          detail: { learnerId: activeLearnerId, moduleId: effectiveModuleId?.value, progress: p }
        })
      );
    } catch (e) {}
  }
}

const progress = ref(loadProgress());
const currentStep = ref(progress.value.currentStep !== undefined ? progress.value.currentStep : 0);

// Overview Progress Computed Values
const readingProgressPercent = computed(() => {
  const total = Number(progress.value.pdfTotalPages) || Number(moduleData.value?._count?.pages) || 29;
  const count = Array.isArray(progress.value.pagesRead)
    ? progress.value.pagesRead.length
    : (Number(progress.value.completedPages) || 0);

  return calculateReadingProgressPercent(count, total);
});

const computedProgressPercentage = computed(() => {
  const total = Number(progress.value.pdfTotalPages) || Number(moduleData.value?._count?.pages) || 29;
  const count = Array.isArray(progress.value.pagesRead)
    ? progress.value.pagesRead.length
    : (Number(progress.value.completedPages) || 0);
  const curPage = Number(progress.value.pdfCurrentPage) || 1;
  const preDone = isStepCompleted(1);
  const postDone = isStepCompleted(3);
  const actDone = isStepCompleted(4);
  const isFullDone = Boolean(progress.value.completedAt && actDone && postDone && preDone);

  return calculateOverallModuleProgress({
    preTestCompleted: preDone,
    currentPage: curPage,
    highestPageReached: count,
    totalPages: total,
    postTestCompleted: postDone,
    activitySubmitted: actDone,
    isLegitimateFullCompletion: isFullDone
  });
});

const currentActiveStep = computed(() => {
  if (!isStepCompleted(1)) return 1;
  if (!isStepCompleted(2)) return 2;
  if (!isStepCompleted(3)) return 3;
  if (!isStepCompleted(4)) return 4;
  return null;
});

function formatModuleDateManila(raw) {
  if (!raw) return '';
  const rawStr = String(raw).trim();
  const ymd = rawStr.split('T')[0];
  let d = null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(ymd)) {
    d = new Date(`${ymd}T00:00:00+08:00`);
  } else {
    d = new Date(rawStr);
  }
  if (!d || isNaN(d.getTime())) return rawStr;
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Manila',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(d);
}

function getManilaYmd(dateObj) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(dateObj);
}

function formatSubmissionDeadline(raw) {
  return formatModuleDateManila(raw);
}

const formattedModuleStartDate = computed(() => {
  const raw = moduleData.value?.dateStarted;
  return raw ? formatModuleDateManila(raw) : 'Not set';
});

const effectiveModuleDeadlineRaw = computed(() => {
  return (
    moduleData.value?.submissionDeadline ||
    moduleData.value?.dueDate ||
    moduleData.value?.dateEnded ||
    null
  );
});

const formattedModuleDeadline = computed(() => {
  return effectiveModuleDeadlineRaw.value
    ? formatModuleDateManila(effectiveModuleDeadlineRaw.value)
    : 'No deadline';
});

const deadlineCountdownInfo = computed(() => {
  const raw = effectiveModuleDeadlineRaw.value;
  if (!raw) {
    return {
      text: 'No deadline set.',
      extraMessage: '',
      tone: 'neutral',
    };
  }

  const rawStr = String(raw).trim();
  const ymd = rawStr.split('T')[0];
  let deadlineYmd = ymd;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(deadlineYmd)) {
    const parsed = new Date(rawStr);
    if (!isNaN(parsed.getTime())) {
      deadlineYmd = getManilaYmd(parsed);
    }
  }

  const todayYmd = getManilaYmd(new Date());
  const deadlineMs = /^\d{4}-\d{2}-\d{2}$/.test(deadlineYmd)
    ? Date.parse(`${deadlineYmd}T00:00:00+08:00`)
    : NaN;
  const todayMs = Date.parse(`${todayYmd}T00:00:00+08:00`);
  const diffDays =
    !isNaN(deadlineMs) && !isNaN(todayMs)
      ? Math.round((deadlineMs - todayMs) / 86400000)
      : null;

  if (isSubmissionClosed.value || (diffDays !== null && diffDays < 0)) {
    return {
      text: 'Deadline has passed.',
      extraMessage: 'Lapas na sa deadline. Dili na ka pwede mag-submit o mag-change sa imong activity.',
      tone: 'expired',
    };
  }

  if (diffDays === 0) {
    return {
      text: 'Deadline is today.',
      extraMessage: '',
      tone: 'warning',
    };
  }

  if (diffDays === 1) {
    return {
      text: '1 day left before deadline.',
      extraMessage: '',
      tone: 'warning',
    };
  }

  if (diffDays !== null && diffDays <= 3) {
    return {
      text: `${diffDays} days left before deadline.`,
      extraMessage: '',
      tone: 'warning',
    };
  }

  if (diffDays !== null) {
    return {
      text: `${diffDays} days left before deadline.`,
      extraMessage: '',
      tone: 'neutral',
    };
  }

  return {
    text: 'No deadline set.',
    extraMessage: '',
    tone: 'neutral',
  };
});

function prependInlineInstruksyonLabel(html) {
  const raw = String(html || '').trim();
  if (!raw) return '';
  const plain = raw.replace(/<[^>]*>/g, '').trim();
  if (/^(instruksyon|instructions)\s*:/i.test(plain)) {
    return raw;
  }
  const blockMatch = raw.match(/^(\s*<(?:p|div|span|li)(?:\s[^>]*)?>)/i);
  if (blockMatch) {
    return `${blockMatch[1]}<strong class="instruksyon-inline-label">Instructions:</strong> ${raw.slice(blockMatch[1].length).trimStart()}`;
  }
  return `<strong class="instruksyon-inline-label">Instructions:</strong> ${raw}`;
}

const displayModuleInstructions = computed(() =>
  prependInlineInstruksyonLabel(sanitizedModuleInstructions.value)
);

const displayPreTestInstructions = computed(() =>
  prependInlineInstruksyonLabel(sanitizedPreTestInstructions.value)
);

const displayPostTestInstructions = computed(() =>
  prependInlineInstruksyonLabel(sanitizedPostTestInstructions.value)
);

function getSubpageTitle(step) {
  if (step === 1) return 'Before You Learn';
  if (step === 2) return 'Basaha ang Module';
  if (step === 3) return 'Check Your Learning';
  if (step === 4) return 'Submit Activity';
  return '';
}

const overallStatusLabel = computed(() => {
  if (computedProgressPercentage.value === 100) return 'Completed';
  if (computedProgressPercentage.value > 0) return 'In Progress';
  return 'Not Started';
});

const overallStatusClass = computed(() => {
  if (computedProgressPercentage.value === 100) return 'status-completed';
  if (computedProgressPercentage.value > 0) return 'status-in-progress';
  return 'status-not-started';
});

function goToOverview() {
  currentStep.value = 0;
  progress.value.currentStep = 0;
  saveProgress();
  if (router && effectiveModuleId.value && router.currentRoute?.value?.path !== `/modules/${effectiveModuleId.value}`) {
    router.push(`/modules/${effectiveModuleId.value}`);
  }
}

function goToStep(stepNum) {
  if (!isStepUnlocked(stepNum)) return;
  currentStep.value = stepNum;
  progress.value.currentStep = stepNum;
  if (stepNum === 2) {
    progress.value.readingStarted = true;
  }
  saveProgress();
}

// Step 1: Pre-test state
const currentPreQIndex = ref(0);
const selectedPreAnswer = ref('');
const isPreSubmitted = ref(false);
const showingPreTestScore = ref(false);
const isSubmittingPreAssessment = ref(false);

// Step 3: Post-test state
const currentPostQIndex = ref(0);
const selectedPostAnswer = ref('');
const isPostSubmitted = ref(false);
const showingPostTestScore = ref(false);
const isSubmittingPostAssessment = ref(false);

function isAssessmentQuestionCorrect(question, userAnswer) {
  if (!question || userAnswer == null) return false;
  if (Array.isArray(question.correctAnswer)) {
    const selectedArr = Array.isArray(userAnswer) ? userAnswer : [userAnswer];
    return (
      selectedArr.length === question.correctAnswer.length &&
      question.correctAnswer.every((id) => selectedArr.includes(id))
    );
  }
  if (Array.isArray(userAnswer)) {
    return userAnswer.length === 1 && userAnswer[0] === question.correctAnswer;
  }
  return userAnswer === question.correctAnswer;
}

const isPreTestResultsView = computed(() => {
  return currentStep.value === 1 && Boolean(progress.value.preTestCompleted || showingPreTestScore.value);
});

const isPostTestResultsView = computed(() => {
  return currentStep.value === 3 && Boolean(progress.value.postTestCompleted || showingPostTestScore.value);
});

const isAssessmentResultsView = computed(() => {
  return isPreTestResultsView.value || isPostTestResultsView.value;
});

// Step 4: Activity submission & correction state
const fileInputRef = ref(null);
const addMoreFileInputRef = ref(null);
const selectedFiles = ref([]);
const draftSaved = ref(false);
const isSavingDraft = ref(false);
const isDragging = ref(false);
const uploadError = ref('');
const isReviewingPdfOutside = ref(false);
const submissionRecord = ref(null);
const previewingFile = ref(null);
const fileToRemove = ref(null);
const isUpdatingFiles = ref(false);
const toastMessage = ref('');
const deadlinePassedOverride = ref(false);

const isSubmissionClosed = computed(() => {
  if (isMock.value) return false;
  if (deadlinePassedOverride.value) return true;

  // Prefer module-level deadline (which includes learner-specific assignment dueDate extensions)
  if (moduleData.value) {
    if (moduleData.value.isSubmissionClosed) return true;
    const modDeadline =
      moduleData.value.dueDate ||
      moduleData.value.submissionDeadline ||
      moduleData.value.dateEnded;
    if (modDeadline) {
      return evaluateDeadlinePassed(modDeadline);
    }
    return false;
  }

  if (submissionRecord.value?.isSubmissionClosed) return true;
  const subDeadline = submissionRecord.value?.dueDate || submissionRecord.value?.dateEnded;
  return subDeadline ? evaluateDeadlinePassed(subDeadline) : false;
});

function evaluateDeadlinePassed(rawDeadline) {
  if (!rawDeadline) return false;
  try {
    const rawStr = String(rawDeadline).trim();
    const ymd = rawStr.split('T')[0];
    if (/^\d{4}-\d{2}-\d{2}$/.test(ymd)) {
      // End of day in Asia/Manila (UTC+8) is 23:59:59.999+08:00
      const deadlineDate = new Date(`${ymd}T23:59:59.999+08:00`);
      return Date.now() > deadlineDate.getTime();
    }
    const d = new Date(rawDeadline);
    if (!isNaN(d.getTime())) {
      return Date.now() > d.getTime();
    }
  } catch (err) {
    console.warn('Error evaluating submission deadline:', err);
  }
  return false;
}

const { showToast: triggerPortalToast } = useToast();

function showToast(msg, durationOrType = 3500) {
  if (typeof durationOrType === 'string') {
    triggerPortalToast(msg, durationOrType);
  } else {
    triggerPortalToast(msg, 'success', durationOrType || 3500);
  }
}

const showUnsavedLeaveModal = ref(false);
let pendingLeaveCallback = null;

function getActivityDraftScope() {
  const learnerId = getAuthenticatedLearnerId();
  const moduleId = effectiveModuleId.value;
  const schoolYearId =
    moduleData.value?.schoolYearId ||
    submissionRecord.value?.schoolYearId ||
    getActiveSchoolYearId() ||
    'active';
  return { learnerId, moduleId, schoolYearId };
}

function revokeLocalPreviewUrls(list) {
  if (!Array.isArray(list)) return;
  for (const f of list) {
    if (f?.previewUrl && String(f.previewUrl).startsWith('blob:')) {
      try {
        URL.revokeObjectURL(f.previewUrl);
      } catch (_) {}
    }
  }
}

async function persistSelectedFilesDraft() {
  if (isMock.value || progress.value.activitySubmitted) return;
  const scope = getActivityDraftScope();
  if (!scope.learnerId || !scope.moduleId) return;

  if (!selectedFiles.value || selectedFiles.value.length === 0) {
    draftSaved.value = false;
    await clearActivityDraft(scope);
    return;
  }

  isSavingDraft.value = true;
  try {
    const saved = await saveActivityDraft({
      ...scope,
      files: selectedFiles.value,
    });
    draftSaved.value = Boolean(saved && selectedFiles.value.length > 0);
  } finally {
    isSavingDraft.value = false;
  }
}

async function clearCurrentModuleDraft() {
  draftSaved.value = false;
  if (isMock.value) return;
  const scope = getActivityDraftScope();
  if (!scope.learnerId || !scope.moduleId) return;
  await clearActivityDraft(scope);
}

async function restoreSelectedFilesDraft(serverDraftFiles = []) {
  const scope = getActivityDraftScope();
  const normalizedServerFiles = Array.isArray(serverDraftFiles)
    ? serverDraftFiles.map((df) => ({
        ...df,
        previewUrl: df.fileUrl ? resolveFileUrl(df.fileUrl) : null,
        isUploaded: true,
      }))
    : [];

  let localFiles = [];
  if (!isMock.value && scope.learnerId && scope.moduleId) {
    const loaded = await loadActivityDraft(scope);
    localFiles = Array.isArray(loaded?.files) ? loaded.files : [];
  }

  // Merge local IndexedDB draft files with any server DRAFT files (deduplicating by fileUrl or name+size)
  const merged = [];
  const seenKeys = new Set();
  const pushUnique = (item) => {
    const key = item.fileUrl
      ? `url:${String(item.fileUrl).trim().toLowerCase()}`
      : `file:${String(item.name || '').trim().toLowerCase()}::${Number(item.size || 0)}`;
    if (seenKeys.has(key)) {
      if (item.previewUrl && String(item.previewUrl).startsWith('blob:')) {
        try { URL.revokeObjectURL(item.previewUrl); } catch (_) {}
      }
      return;
    }
    seenKeys.add(key);
    merged.push(item);
  };

  localFiles.forEach((f) => {
    if (f.isUploaded && f.fileUrl && !f.previewUrl) {
      f.previewUrl = resolveFileUrl(f.fileUrl);
    }
    pushUnique(f);
  });
  normalizedServerFiles.forEach(pushUnique);

  revokeLocalPreviewUrls(selectedFiles.value);
  selectedFiles.value = merged;
  draftSaved.value = merged.length > 0;
}

let allowConfirmedLeave = false;

const unsavedLeaveMessage = computed(() => {
  if (draftSaved.value) {
    return 'Naka-save na ang imong files as draft, pero wala pa kini na-submit sa teacher. Gusto ka nga mo-leave sa page?';
  }
  return 'Wala na-save as draft ang imong files. Kung mogawas ka, mawala ang imong napili nga files.';
});

function hasUnsubmittedFiles() {
  return Boolean(
    !progress.value.activitySubmitted &&
      selectedFiles.value &&
      selectedFiles.value.length > 0
  );
}

function handleModulesBackClick(event) {
  if (hasUnsubmittedFiles()) {
    if (event) event.preventDefault();
    pendingLeaveCallback = () => {
      router.push('/modules');
    };
    showUnsavedLeaveModal.value = true;
  }
}

function cancelLeaveModule() {
  showUnsavedLeaveModal.value = false;
  pendingLeaveCallback = null;
}

function confirmLeaveModule() {
  // Preserve the saved IndexedDB draft so files are automatically restored when returning
  allowConfirmedLeave = true;
  showUnsavedLeaveModal.value = false;
  if (pendingLeaveCallback) {
    const cb = pendingLeaveCallback;
    pendingLeaveCallback = null;
    cb();
  }
}

function handleBeforeUnload(e) {
  if (hasUnsubmittedFiles() && !draftSaved.value) {
    e.preventDefault();
    e.returnValue = '';
  }
}

onMounted(() => {
  if (!props.demoMode) {
    window.addEventListener('beforeunload', handleBeforeUnload);
  }
});

onUnmounted(() => {
  if (!props.demoMode) {
    window.removeEventListener('beforeunload', handleBeforeUnload);
  }
  revokeLocalPreviewUrls(selectedFiles.value);
});

onBeforeRouteLeave((to, from, next) => {
  if (props.demoMode) {
    next();
    return;
  }
  if (allowConfirmedLeave) {
    allowConfirmedLeave = false;
    next();
    return;
  }
  if (hasUnsubmittedFiles() && !showUnsavedLeaveModal.value) {
    pendingLeaveCallback = () => next();
    showUnsavedLeaveModal.value = true;
    next(false);
  } else {
    next();
  }
});

const isReviewFinalized = computed(() => {
  if (isMock.value) return false;
  const sub = submissionRecord.value;
  if (!sub) return false;
  if (sub.isReviewFinalized) return true;
  const st = String(sub.status || '').toLowerCase().replace(/_/g, ' ').trim();
  if (st === 'graded' || st === 'mastered' || st === 'not mastered' || st === 'completed') {
    return true;
  }
  if (sub.grade != null && String(sub.grade).trim() !== '') {
    return true;
  }
  return false;
});

function resolveFileUrl(url) {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('blob:') || url.startsWith('data:')) {
    return url;
  }
  const apiUrl = import.meta.env.VITE_API_URL || '';
  if (apiUrl && apiUrl.startsWith('http')) {
    const root = apiUrl.replace(/\/api\/?$/, '');
    return `${root}${url.startsWith('/') ? '' : '/'}${url}`;
  }
  return url;
}

function isImageFile(f) {
  if (!f) return false;
  const type = String(f.type || f.fileType || f.mimeType || '').toLowerCase();
  if (type.startsWith('image/')) return true;
  const name = String(f.name || f.fileName || f.fileUrl || '').toLowerCase();
  return (
    name.endsWith('.jpg') ||
    name.endsWith('.jpeg') ||
    name.endsWith('.png') ||
    name.endsWith('.webp') ||
    name.endsWith('.gif')
  );
}

const displayFilesList = computed(() => {
  if (progress.value.activitySubmitted && Array.isArray(progress.value.submittedFilesMeta) && progress.value.submittedFilesMeta.length > 0) {
    return progress.value.submittedFilesMeta.map((f, idx) => ({
      index: idx,
      name: f.name || f.fileName || `Activity File ${idx + 1}`,
      size: f.size || f.fileSize || 0,
      type: f.type || f.fileType || f.mimeType || '',
      fileUrl: f.fileUrl || '',
      previewUrl: f.previewUrl || (f.fileUrl ? resolveFileUrl(f.fileUrl) : null),
      isSaved: true
    }));
  }
  return selectedFiles.value.map((f, idx) => ({
    index: idx,
    name: f.name,
    size: f.size,
    type: f.type,
    fileUrl: '',
    previewUrl: f.previewUrl,
    isSaved: false
  }));
});

const canModifyFiles = computed(() => {
  return !isReviewFinalized.value && !isSubmissionClosed.value;
});

function isPdfFile(f) {
  if (!f) return false;
  const type = String(f.type || f.fileType || f.mimeType || '').toLowerCase();
  if (type === 'application/pdf') return true;
  const name = String(f.name || f.fileName || f.fileUrl || '').toLowerCase().split('?')[0];
  return name.endsWith('.pdf');
}

function handleViewFile(file) {
  previewingFile.value = file;
}

function closeFilePreview() {
  previewingFile.value = null;
}

function promptRemoveFile(idx) {
  if (!canModifyFiles.value) return;
  fileToRemove.value = idx;
}

function cancelRemoveFile() {
  if (isUpdatingFiles.value) return;
  fileToRemove.value = null;
}

const steps = [
  { step: 1, label: "Pre-Test (Let's See What You Already Know)" },
  { step: 2, label: 'Learning Module' },
  { step: 3, label: "Post-Test (What Have You Learned?)" },
  { step: 4, label: 'Submit Your Activity' }
];

// Computed Questions
const preTestQuestions = computed(() => {
  if (isMock.value) return PRE_TEST_QUESTIONS;
  return rawPreQuestions.value.map((q, idx) => normalizeQuestion(q, idx));
});

const postTestQuestions = computed(() => {
  if (isMock.value) return POST_TEST_QUESTIONS;
  return rawPostQuestions.value.map((q, idx) => normalizeQuestion(q, idx));
});

const sanitizedPreTestInstructions = computed(() => {
  if (isMock.value) return '';
  const raw =
    moduleData.value?.preTestInstructions ||
    realPreTest.value?.instructions ||
    realPreTest.value?.description ||
    '';
  const trimmed = String(raw).trim();
  const title = String(moduleData.value?.title || '').trim();
  if (!trimmed || (title && trimmed === `Pre-Test (Assessment) for ${title}`)) return '';
  return sanitizeRichText(trimmed);
});

const sanitizedPostTestInstructions = computed(() => {
  if (isMock.value) return '';
  const raw =
    moduleData.value?.postTestInstructions ||
    realPostTest.value?.instructions ||
    realPostTest.value?.description ||
    '';
  const trimmed = String(raw).trim();
  const title = String(moduleData.value?.title || '').trim();
  if (!trimmed || (title && trimmed === `Post-Test for ${title}`)) return '';
  return sanitizeRichText(trimmed);
});

function isCheckboxQuestion(q) {
  if (!q) return false;
  const t = String(q.questionType || q.type || '').toUpperCase();
  return t === 'CHECKBOX' || t === 'MULTIPLE_SELECT' || q.isMultipleSelect === true;
}

function isOptionSelectedPre(optId) {
  if (Array.isArray(selectedPreAnswer.value)) {
    return selectedPreAnswer.value.includes(optId);
  }
  return selectedPreAnswer.value === optId;
}

function isOptionSelectedPost(optId) {
  if (Array.isArray(selectedPostAnswer.value)) {
    return selectedPostAnswer.value.includes(optId);
  }
  return selectedPostAnswer.value === optId;
}

const currentPreQ = computed(() => preTestQuestions.value[currentPreQIndex.value] || preTestQuestions.value[0] || {});

const hasNoPreAnswer = computed(() => {
  if (Array.isArray(selectedPreAnswer.value)) {
    return selectedPreAnswer.value.length === 0;
  }
  return !selectedPreAnswer.value;
});

const isPreAnswerCorrect = computed(() => {
  if (isCheckboxQuestion(currentPreQ.value)) {
    const userAns = Array.isArray(selectedPreAnswer.value) ? [...selectedPreAnswer.value].map(String).sort() : [String(selectedPreAnswer.value)];
    const correctAns = Array.isArray(currentPreQ.value.correctAnswer) ? [...currentPreQ.value.correctAnswer].map(String).sort() : [String(currentPreQ.value.correctAnswer)];
    return userAns.length === correctAns.length && userAns.every((val, i) => val === correctAns[i]);
  }
  return selectedPreAnswer.value === currentPreQ.value.correctAnswer;
});

const currentPostQ = computed(() => postTestQuestions.value[currentPostQIndex.value] || postTestQuestions.value[0] || {});

const hasNoPostAnswer = computed(() => {
  if (Array.isArray(selectedPostAnswer.value)) {
    return selectedPostAnswer.value.length === 0;
  }
  return !selectedPostAnswer.value;
});

const isPostAnswerCorrect = computed(() => {
  if (isCheckboxQuestion(currentPostQ.value)) {
    const userAns = Array.isArray(selectedPostAnswer.value) ? [...selectedPostAnswer.value].map(String).sort() : [String(selectedPostAnswer.value)];
    const correctAns = Array.isArray(currentPostQ.value.correctAnswer) ? [...currentPostQ.value.correctAnswer].map(String).sort() : [String(currentPostQ.value.correctAnswer)];
    return userAns.length === correctAns.length && userAns.every((val, i) => val === correctAns[i]);
  }
  return selectedPostAnswer.value === currentPostQ.value.correctAnswer;
});

// Dynamic Module Metadata
const moduleTitle = computed(() => {
  if (isMock.value) return MOCK_MODULE.title;
  return moduleData.value?.title || 'Learning Module';
});

const moduleCode = computed(() => {
  if (isMock.value) return MOCK_MODULE.code;
  return (
    moduleData.value?.code ||
    moduleData.value?.moduleCode ||
    moduleData.value?.learningArea?.code ||
    `MOD-${effectiveModuleId.value}`
  );
});

const moduleStrandCode = computed(() => {
  if (isMock.value) return formatStrandCode(MOCK_MODULE.strandCode);
  const candidate =
    moduleData.value?.code ||
    moduleData.value?.strandCode ||
    moduleData.value?.learningArea?.code ||
    '';
  return formatStrandCode(candidate);
});

const moduleSubheading = computed(() => {
  if (isMock.value) return formatStrandName(MOCK_MODULE.strand, MOCK_MODULE.strandCode);
  const raw = moduleData.value?.learningArea?.name || moduleData.value?.strand || 'General Curriculum';
  return formatStrandName(raw, moduleData.value?.learningArea?.code || moduleStrandCode.value);
});

const strandAndCodeText = computed(() => {
  const code = moduleStrandCode.value;
  const name = moduleSubheading.value;
  if (code && name && code !== 'LS') {
    return `${code} · ${name}`;
  }
  return name || code || '';
});

const moduleInstructions = computed(() => {
  if (isMock.value) return (MOCK_MODULE.instructions || MOCK_MODULE.description || '').trim();
  const raw = moduleData.value?.instructions || moduleData.value?.description || '';
  return String(raw).trim();
});

const sanitizedModuleInstructions = computed(() => {
  return sanitizeRichText(moduleInstructions.value);
});

const pdfUrl = computed(() => {
  if (isMock.value) return MOCK_MODULE.fileUrl;
  const rawUrl = String(moduleData.value?.fileUrl || '').trim();
  if (!rawUrl) return '/modules/animals-love-them-and-care-for-them.pdf';
  if (rawUrl.startsWith('http://') || rawUrl.startsWith('https://')) {
    return rawUrl;
  }
  const normalizedPath = rawUrl.startsWith('/') ? rawUrl : `/${rawUrl}`;
  if (normalizedPath.startsWith('/uploads/')) {
    return resolveFileUrl(normalizedPath);
  }
  return normalizedPath;
});

const moduleDownloadFileName = computed(() => {
  if (moduleData.value?.downloadFileName) {
    return moduleData.value.downloadFileName;
  }
  const rawTitle = String(moduleTitle.value || 'Learning_Module')
    .trim()
    .replace(/\.pdf$/i, '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const rawStrand = String(moduleStrandCode.value || '').trim().toUpperCase();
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
});

const preTestTotal = computed(() => {
  return preTestQuestions.value.length || 10;
});

const postTestTotal = computed(() => {
  return postTestQuestions.value.length || 10;
});

const preTestPercent = computed(() => {
  const tot = preTestTotal.value || 1;
  const sc = progress.value.preTestScore ?? 0;
  return Math.round((sc / tot) * 100);
});

const postTestPercent = computed(() => {
  const tot = postTestTotal.value || 1;
  const sc = progress.value.postTestScore ?? 0;
  return Math.round((sc / tot) * 100);
});

// Score Improvement calculation (Post score - Pre score in percentage points)
const scoreImprovement = computed(() => {
  const preTot = preTestTotal.value || 1;
  const postTot = postTestTotal.value || 1;
  const prePct = Math.round(((progress.value.preTestScore || 0) / preTot) * 100);
  const postPct = Math.round(((progress.value.postTestScore || 0) / postTot) * 100);
  return postPct - prePct;
});

// Step unlock and completion logic
function isStepCompleted(stepNum) {
  if (stepNum === 1) return Boolean(progress.value.preTestCompleted || preTestQuestions.value.length === 0);
  if (stepNum === 2) {
    const total = Number(progress.value.pdfTotalPages) || Number(moduleData.value?._count?.pages) || 29;
    const count = Array.isArray(progress.value.pagesRead)
      ? progress.value.pagesRead.length
      : (Number(progress.value.completedPages) || 0);
    const isFullDone = Boolean(progress.value.completedAt && progress.value.activitySubmitted && progress.value.postTestCompleted);
    const isPostDone = Boolean(progress.value.postTestCompleted);
    return isReadingStepCompleted(count, total, isFullDone, isPostDone);
  }
  if (stepNum === 3) return Boolean(progress.value.postTestCompleted || postTestQuestions.value.length === 0);
  if (stepNum === 4) return Boolean(progress.value.activitySubmitted);
  return false;
}

function isStepUnlocked(stepNum) {
  if (stepNum === 1) return true;
  if (stepNum === 2) return isStepCompleted(1);
  if (stepNum === 3) return isStepCompleted(2) || (progress.value.highestUnlockedStep || 1) >= 3 || Boolean(progress.value.postTestCompleted);
  if (stepNum === 4) return isStepCompleted(3) || (progress.value.highestUnlockedStep || 1) >= 4 || Boolean(progress.value.activitySubmitted);
  return false;
}

function onStepClick(stepNum) {
  if (!isStepUnlocked(stepNum)) return;
  currentStep.value = stepNum;
  progress.value.currentStep = stepNum;
  if (stepNum === 2) {
    progress.value.readingStarted = true;
  }
  saveProgress();
}

// ==========================================
// PRE-TEST LOGIC
// ==========================================
function onSelectPreAnswer(optId) {
  if (isPreSubmitted.value) return;
  if (isCheckboxQuestion(currentPreQ.value)) {
    const list = Array.isArray(selectedPreAnswer.value)
      ? [...selectedPreAnswer.value]
      : (selectedPreAnswer.value ? [selectedPreAnswer.value] : []);
    const idx = list.indexOf(optId);
    if (idx >= 0) {
      list.splice(idx, 1);
    } else {
      list.push(optId);
    }
    selectedPreAnswer.value = list;
  } else {
    selectedPreAnswer.value = optId;
  }
}

function submitPreAnswer() {
  if (isPreSubmitted.value || hasNoPreAnswer.value) return;

  const qId = currentPreQ.value?.id;
  if (!qId) return;
  const existingAnswer = progress.value.preTestAnswers[qId];
  const hasExisting = Array.isArray(existingAnswer) ? existingAnswer.length > 0 : Boolean(existingAnswer);
  if (hasExisting) {
    selectedPreAnswer.value = existingAnswer;
    isPreSubmitted.value = true;
    return;
  }

  isPreSubmitted.value = true;

  // Record answer locally
  progress.value.preTestAnswers[qId] = selectedPreAnswer.value;
  saveProgress();

  // If this question is currently translated to Bisaya, translate its newly revealed feedback too
  const qKey = `pre-q-${qId || currentPreQIndex.value}`;
  if (getTranslation(qKey).visible) {
    const fb = getQuestionFeedback(currentPreQ.value, isPreAnswerCorrect.value);
    if (fb) ensureQuestionFeedbackTranslated(qKey, fb);
  }
}

async function nextPreQuestion() {
  if (currentPreQIndex.value + 1 < preTestQuestions.value.length) {
    currentPreQIndex.value += 1;
    const saved = progress.value.preTestAnswers[currentPreQ.value.id];
    const hasSaved = Array.isArray(saved) ? saved.length > 0 : Boolean(saved);
    isPreSubmitted.value = hasSaved;
    selectedPreAnswer.value = hasSaved ? saved : '';
  } else {
    if (isSubmittingPreAssessment.value) return;
    if (progress.value.preTestCompleted) {
      showingPreTestScore.value = true;
      return;
    }

    // Finish Pre-test & calculate score locally
    let score = 0;
    preTestQuestions.value.forEach((q) => {
      if (isAssessmentQuestionCorrect(q, progress.value.preTestAnswers[q.id])) {
        score += 1;
      }
    });

    progress.value.preTestScore = score;
    progress.value.preTestCompleted = true;
    progress.value.highestUnlockedStep = Math.max(progress.value.highestUnlockedStep || 1, 2);
    saveProgress();
    showingPreTestScore.value = true;

    // Submit attempt to backend if real module
    if (!isMock.value && realPreTest.value?.id) {
      isSubmittingPreAssessment.value = true;
      try {
        const res = await api.post(`/modules/${effectiveModuleId.value}/attempt`, {
          assessmentId: realPreTest.value.id,
          answers: progress.value.preTestAnswers
        });
        if (res.data?.score != null) {
          progress.value.preTestScore = res.data.score;
          saveProgress();
        }
        handleEngagementPayload({
          moduleId: effectiveModuleId.value,
          moduleTitle: moduleTitle.value,
          justCompletedModule: Boolean(res.data?.justCompletedModule),
          newlyEarnedAchievements: res.data?.newlyEarnedAchievements || [],
        });
      } catch (err) {
        if (err?.response?.data?.alreadyCompleted && err.response.data.score != null) {
          progress.value.preTestScore = Number(err.response.data.score);
          saveProgress();
        } else {
          console.warn('Could not sync pre-test attempt to server:', err);
        }
      } finally {
        isSubmittingPreAssessment.value = false;
      }
    }
  }
}

function proceedToModuleReader() {
  currentStep.value = 2;
  progress.value.currentStep = 2;
  progress.value.readingStarted = true;
  saveProgress();
  window.scrollTo({ top: 0, behavior: 'smooth' });

  if (!isMock.value) {
    const isCompleted = Boolean(
      (progress.value.postTestCompleted || isStepCompleted(3)) &&
      (progress.value.activitySubmitted || isStepCompleted(4))
    );
    api.post(`/modules/${effectiveModuleId.value}/progress`, {
      status: isCompleted ? 'COMPLETED' : 'IN_PROGRESS',
      completedPages: progress.value.pdfCurrentPage || 1,
      totalPages: Number(progress.value.pdfTotalPages) || 29
    }).catch(() => {});
  }
}

// ==========================================
// PDF VIEWER EVENTS
// ==========================================
let syncTimeout = null;
let isSyncingProgress = false;
let pendingSyncPayload = null;

function syncReadingProgressToBackend() {
  if (isMock.value) return;
  const currentTotal = Number(progress.value.pdfTotalPages) || moduleData.value?._count?.pages || 29;
  const currentPagesRead = progress.value.pagesRead || [];
  const currentCompleted = currentPagesRead.length;
  const curPage = Number(progress.value.pdfCurrentPage) || 1;
  const isDone = Boolean(currentTotal > 0 && currentCompleted >= currentTotal);

  const payload = {
    status: isDone ? 'COMPLETED' : 'IN_PROGRESS',
    completedPages: currentCompleted,
    currentPage: curPage,
    totalPages: currentTotal,
    pagesRead: currentPagesRead,
    viewMode: progress.value.pdfViewMode || 'long'
  };

  if (isSyncingProgress) {
    pendingSyncPayload = payload;
    return;
  }

  isSyncingProgress = true;
  api.post(`/modules/${effectiveModuleId.value}/progress`, payload).then((res) => {
    if (res.data?.pagesRead && Array.isArray(res.data.pagesRead)) {
      const serverPages = Array.from(new Set(res.data.pagesRead.map(Number).filter(n => n > 0))).sort((a, b) => a - b);
      const merged = Array.from(new Set([...(progress.value.pagesRead || []), ...serverPages])).sort((a, b) => a - b);
      progress.value.pagesRead = merged;
      progress.value.completedPages = merged.length;
      progress.value.readingConfirmed = Boolean(currentTotal > 0 && merged.length >= currentTotal);
      saveProgress(progress.value, false);
    }
  }).catch((err) => {
    console.warn('Failed to sync reading progress to backend:', err);
  }).finally(() => {
    isSyncingProgress = false;
    if (pendingSyncPayload) {
      pendingSyncPayload = null;
      syncReadingProgressToBackend();
    }
  });
}

function debounceSyncReadingProgress() {
  if (syncTimeout) clearTimeout(syncTimeout);
  syncTimeout = setTimeout(() => {
    syncReadingProgressToBackend();
  }, 400);
}

function onViewerBack(payload) {
  if (payload?.currentPage || payload?.page) {
    progress.value.pdfCurrentPage = payload.currentPage || payload.page;
  }
  if (payload?.mode) {
    progress.value.pdfViewMode = payload.mode;
  }
  if (payload?.totalPages) {
    progress.value.pdfTotalPages = payload.totalPages;
  }
  if (syncTimeout) {
    clearTimeout(syncTimeout);
    syncTimeout = null;
  }
  saveProgress();
  syncReadingProgressToBackend();
  goToOverview();
}

function onViewerProceedToPostTest() {
  const currentTotal = Number(progress.value.pdfTotalPages) || 29;
  const currentPages = progress.value.pagesRead || [];
  progress.value.readingConfirmed = Boolean(currentTotal > 0 && currentPages.length >= currentTotal);
  progress.value.highestUnlockedStep = Math.max(progress.value.highestUnlockedStep || 1, 3);
  currentStep.value = 3;
  progress.value.currentStep = 3;
  saveProgress();

  if (syncTimeout) {
    clearTimeout(syncTimeout);
    syncTimeout = null;
  }
  syncReadingProgressToBackend();
}

function onViewerProgressUpdate(payload) {
  const page = payload?.currentPage || payload?.page;
  if (page) {
    progress.value.pdfCurrentPage = page;
  }
  if (payload?.mode) {
    progress.value.pdfViewMode = payload.mode;
  }
  if (payload?.totalPages) {
    progress.value.pdfTotalPages = payload.totalPages;
  }
  if (Array.isArray(payload?.pagesRead)) {
    const existing = new Set(progress.value.pagesRead || []);
    payload.pagesRead.forEach((p) => {
      const num = Number(p);
      if (num > 0) existing.add(num);
    });
    progress.value.pagesRead = Array.from(existing).sort((a, b) => a - b);
    progress.value.completedPages = progress.value.pagesRead.length;
  }
  if ((progress.value.pagesRead?.length || 0) > 0 || (progress.value.pdfCurrentPage && progress.value.pdfCurrentPage > 0)) {
    progress.value.readingStarted = true;
  }

  const total = Number(progress.value.pdfTotalPages) || 29;
  progress.value.readingConfirmed = Boolean(total > 0 && (progress.value.pagesRead?.length || 0) >= total);

  saveProgress();
  debounceSyncReadingProgress();
}

function reopenPdfViewer() {
  currentStep.value = 2;
}

// ==========================================
// POST-TEST LOGIC
// ==========================================
function onSelectPostAnswer(optId) {
  if (isPostSubmitted.value) return;
  if (isCheckboxQuestion(currentPostQ.value)) {
    const list = Array.isArray(selectedPostAnswer.value)
      ? [...selectedPostAnswer.value]
      : (selectedPostAnswer.value ? [selectedPostAnswer.value] : []);
    const idx = list.indexOf(optId);
    if (idx >= 0) {
      list.splice(idx, 1);
    } else {
      list.push(optId);
    }
    selectedPostAnswer.value = list;
  } else {
    selectedPostAnswer.value = optId;
  }
}

function submitPostAnswer() {
  if (isPostSubmitted.value || hasNoPostAnswer.value) return;

  const qId = currentPostQ.value?.id;
  if (!qId) return;
  const existingAnswer = progress.value.postTestAnswers[qId];
  const hasExisting = Array.isArray(existingAnswer) ? existingAnswer.length > 0 : Boolean(existingAnswer);
  if (hasExisting) {
    selectedPostAnswer.value = existingAnswer;
    isPostSubmitted.value = true;
    return;
  }

  isPostSubmitted.value = true;

  // Record answer locally after submission
  progress.value.postTestAnswers[qId] = selectedPostAnswer.value;
  saveProgress();

  // If this question is currently translated to Bisaya, translate its newly revealed feedback too
  const qKey = `post-q-${qId || currentPostQIndex.value}`;
  if (getTranslation(qKey).visible) {
    const fb = getQuestionFeedback(currentPostQ.value, isPostAnswerCorrect.value);
    if (fb) ensureQuestionFeedbackTranslated(qKey, fb);
  }
}

async function nextPostQuestion() {
  if (currentPostQIndex.value + 1 < postTestQuestions.value.length) {
    currentPostQIndex.value += 1;
    const saved = progress.value.postTestAnswers[currentPostQ.value.id];
    const hasSaved = Array.isArray(saved) ? saved.length > 0 : Boolean(saved);
    isPostSubmitted.value = hasSaved;
    selectedPostAnswer.value = hasSaved ? saved : '';
  } else {
    if (isSubmittingPostAssessment.value) return;
    if (progress.value.postTestCompleted) {
      showingPostTestScore.value = true;
      return;
    }

    // Finish Post-test & calculate score locally
    let score = 0;
    postTestQuestions.value.forEach((q) => {
      if (isAssessmentQuestionCorrect(q, progress.value.postTestAnswers[q.id])) {
        score += 1;
      }
    });

    progress.value.postTestScore = score;
    progress.value.postTestCompleted = true;
    progress.value.highestUnlockedStep = Math.max(progress.value.highestUnlockedStep || 1, 4);
    saveProgress();
    showingPostTestScore.value = true;

    // Submit attempt to backend if real module
    if (!isMock.value && realPostTest.value?.id) {
      isSubmittingPostAssessment.value = true;
      try {
        const res = await api.post(`/modules/${effectiveModuleId.value}/attempt`, {
          assessmentId: realPostTest.value.id,
          answers: progress.value.postTestAnswers
        });
        if (res.data?.score != null) {
          progress.value.postTestScore = res.data.score;
          saveProgress();
        }
        handleEngagementPayload({
          moduleId: effectiveModuleId.value,
          moduleTitle: moduleTitle.value,
          justCompletedModule: Boolean(res.data?.justCompletedModule),
          newlyEarnedAchievements: res.data?.newlyEarnedAchievements || [],
        });
      } catch (err) {
        if (err?.response?.data?.alreadyCompleted && err.response.data.score != null) {
          progress.value.postTestScore = Number(err.response.data.score);
          saveProgress();
        } else {
          console.warn('Could not sync post-test attempt to server:', err);
        }
      } finally {
        isSubmittingPostAssessment.value = false;
      }
    }
  }
}

function proceedToActivitySubmission() {
  currentStep.value = 4;
  progress.value.currentStep = 4;
  saveProgress();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ==========================================
// STEP 4: ACTIVITY SUBMISSION
// ==========================================
function triggerFileInput() {
  if (isSubmissionClosed.value) return;
  if (fileInputRef.value) {
    fileInputRef.value.click();
  }
}

function onFilesSelected(e) {
  if (e.target.files) {
    addFiles(Array.from(e.target.files));
  }
}

function onDropFiles(e) {
  isDragging.value = false;
  if (e.dataTransfer && e.dataTransfer.files) {
    addFiles(Array.from(e.dataTransfer.files));
  }
}

function addFiles(files) {
  uploadError.value = '';
  const validExtensions = ['.jpg', '.jpeg', '.png'];
  const validMimes = ['image/jpeg', 'image/jpg', 'image/png'];
  const maxBytes = 15 * 1024 * 1024; // 15MB

  files.forEach((file) => {
    const ext = '.' + (file.name.split('.').pop() || '').toLowerCase();
    const mime = String(file.type || '').toLowerCase();
    if (!validExtensions.includes(ext) || (mime && !validMimes.includes(mime))) {
      uploadError.value = 'Picture ra ang pwede i-upload (JPG, JPEG, PNG).';
      return;
    }
    if (file.size > maxBytes) {
      uploadError.value = `Ang file nga "${file.name}" milapas sa 15MB nga limit.`;
      return;
    }

    const previewUrl = URL.createObjectURL(file);

    selectedFiles.value.push({
      draftItemId: `draft_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      file,
      name: file.name,
      size: file.size,
      type: file.type,
      lastModified: file.lastModified || Date.now(),
      previewUrl
    });
  });

  if (selectedFiles.value.length > 0) {
    persistSelectedFilesDraft();
  }
}

function removeFile(index) {
  const item = selectedFiles.value[index];
  if (item?.previewUrl && String(item.previewUrl).startsWith('blob:')) {
    URL.revokeObjectURL(item.previewUrl);
  }
  selectedFiles.value.splice(index, 1);
  persistSelectedFilesDraft();
}

function formatFileSize(bytes) {
  if (!bytes) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

const showNoFileWarningModal = ref(false);
const showSubmitConfirmModal = ref(false);
const showUnsubmitConfirmModal = ref(false);
const isUnsubmitting = ref(false);

function handleSubmitActivities() {
  if (isSubmissionClosed.value) return;
  if (selectedFiles.value.length === 0) {
    showNoFileWarningModal.value = true;
    return;
  }
  showSubmitConfirmModal.value = true;
}

function confirmSubmitActivities() {
  if (isSubmissionClosed.value || isSubmittingActivity.value) return;
  showSubmitConfirmModal.value = false;
  if (isMock.value) {
    submitMockActivities();
  } else {
    submitRealActivities();
  }
}

function handleUnsubmitClick() {
  if (!canModifyFiles.value || isUnsubmitting.value) return;
  showUnsubmitConfirmModal.value = true;
}

async function confirmUnsubmitActivity() {
  if (!canModifyFiles.value || isUnsubmitting.value) return;
  isUnsubmitting.value = true;
  uploadError.value = '';

  try {
    let retainedFiles = [];
    if (!isMock.value) {
      const res = await api.post('/submissions/unsubmit', {
        moduleId: Number(effectiveModuleId.value),
      });
      submissionRecord.value = res.data;
      const serverFiles = Array.isArray(res.data?.files) ? res.data.files : [];
      retainedFiles = serverFiles.map((sf) => ({
        name: sf.fileName || sf.name || 'Submitted Activity',
        size: sf.fileSize || 0,
        type: sf.fileType || sf.mimeType || '',
        fileUrl: sf.fileUrl || '',
        previewUrl: sf.fileUrl ? resolveFileUrl(sf.fileUrl) : null,
        uploadedAt: sf.submittedAt || new Date().toISOString(),
        isUploaded: true,
      }));
    } else {
      retainedFiles = (progress.value.submittedFilesMeta || []).map((f) => ({
        ...f,
        previewUrl: f.previewUrl || (f.fileUrl ? resolveFileUrl(f.fileUrl) : null),
        isUploaded: true,
      }));
    }

    selectedFiles.value = retainedFiles;
    progress.value.activitySubmitted = false;
    progress.value.submittedFilesMeta = [];
    progress.value.completedAt = null;
    saveProgress();
    await persistSelectedFilesDraft();
    showUnsubmitConfirmModal.value = false;
    showToast('Pwede na nimo i-edit imong files.');
  } catch (err) {
    console.error('Failed to unsubmit activity:', err);
    showUnsubmitConfirmModal.value = false;
    if (err.response?.status === 403 && (err.response?.data?.isDeadlinePassed || /deadline/i.test(err.response?.data?.error || ''))) {
      deadlinePassedOverride.value = true;
      uploadError.value = 'Lapas na sa deadline. Dili na ka pwede mag-upload, mag-edit, o mag-delete og file.';
    } else {
      uploadError.value = err.response?.data?.error || 'Wala na-unsubmit ang activity. Please try again.';
    }
  } finally {
    isUnsubmitting.value = false;
  }
}

function submitMockActivities() {
  if (selectedFiles.value.length === 0) {
    uploadError.value = 'Palihug pagpili og bisan usa ka litrato o PDF sa imong Activity.';
    return;
  }

  const meta = selectedFiles.value.map((f) => ({
    name: f.name,
    size: f.size,
    type: f.type,
    uploadedAt: new Date().toISOString()
  }));

  progress.value.activitySubmitted = true;
  progress.value.submittedFilesMeta = meta;
  progress.value.completedAt = new Date().toISOString();
  saveProgress();
  selectedFiles.value = [];
  showToast('Naipasa na ang imong Activity sa imong teacher.');
}

async function submitRealActivities() {
  if (selectedFiles.value.length === 0) {
    uploadError.value = 'Palihug pagpili og bisan usa ka litrato o PDF sa imong Activity.';
    return;
  }

  isSubmittingActivity.value = true;
  uploadError.value = '';

  try {
    const uploadedFilesMeta = [];
    const uploadedFilesPayload = [];

    for (const f of selectedFiles.value) {
      let uploadedFileUrl = f.isUploaded ? (f.fileUrl || null) : null;
      let uploadedFileSize = f.size || null;
      let uploadedFileType = f.type || '';
      if (!isMock.value && !f.isUploaded && f.file) {
        const formData = new FormData();
        formData.append('file', f.file);
        const upRes = await api.post('/submissions/upload', formData, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
        uploadedFileUrl = upRes.data?.fileUrl;
        if (!uploadedFileUrl) {
          throw new Error(`Napakyas ang pag-upload sa "${f.name}". Palihug sulayi pag-usab.`);
        }
        if (upRes.data?.fileSize) uploadedFileSize = upRes.data.fileSize;
        if (upRes.data?.fileType) uploadedFileType = upRes.data.fileType;
      }

      const nowIso = new Date().toISOString();
      uploadedFilesPayload.push({
        fileUrl: uploadedFileUrl || null,
        fileName: f.name,
        fileSize: uploadedFileSize,
        fileType: uploadedFileType,
        submittedAt: nowIso
      });

      uploadedFilesMeta.push({
        name: f.name,
        size: uploadedFileSize || f.size,
        type: uploadedFileType || f.type,
        fileUrl: uploadedFileUrl || null,
        uploadedAt: nowIso
      });
    }

    const firstFile = uploadedFilesPayload[0] || {};
    const subRes = await api.post('/submissions', {
      moduleId: Number(effectiveModuleId.value),
      title: `${moduleTitle.value} - Activity Output`,
      fileUrl: firstFile.fileUrl || null,
      fileName: firstFile.fileName || null,
      fileSize: firstFile.fileSize || null,
      fileType: firstFile.fileType || '',
      files: uploadedFilesPayload,
      replaceFiles: true,
      content: `Uploaded ${uploadedFilesPayload.length} activity output file(s)`
    });
    submissionRecord.value = subRes.data;

    // Update LearnerProgress to COMPLETED
    const progRes = await api.post(`/modules/${effectiveModuleId.value}/progress`, {
      status: 'COMPLETED',
      completedPages: 29,
      totalPages: 29
    }).catch(() => null);

    const combinedNewAchievements = [
      ...(subRes.data?.newlyEarnedAchievements || []),
      ...(progRes?.data?.newlyEarnedAchievements || []),
    ];
    const uniqueNewAchievements = Array.from(
      new Map(combinedNewAchievements.map((b) => [b.code, b])).values()
    );
    const justCompleted = Boolean(
      subRes.data?.justCompletedModule || progRes?.data?.justCompletedModule
    );
    handleEngagementPayload({
      moduleId: effectiveModuleId.value,
      moduleTitle: moduleTitle.value,
      justCompletedModule: justCompleted,
      newlyEarnedAchievements: uniqueNewAchievements,
    });

    const syncedMeta = Array.isArray(subRes.data?.files) && subRes.data.files.length > 0
      ? subRes.data.files.map((sf) => ({
          name: sf.fileName || sf.name || 'Submitted Activity',
          size: sf.fileSize || 0,
          type: sf.fileType || sf.mimeType || '',
          fileUrl: sf.fileUrl || '',
          uploadedAt: sf.submittedAt || subRes.data?.submittedAt || new Date().toISOString()
        }))
      : uploadedFilesMeta;

    progress.value.activitySubmitted = true;
    progress.value.submittedFilesMeta = syncedMeta;
    progress.value.completedAt = new Date().toISOString();
    saveProgress();
    revokeLocalPreviewUrls(selectedFiles.value);
    selectedFiles.value = [];
    await clearCurrentModuleDraft();
    showToast('Na-submit na imong activity!');
  } catch (err) {
    console.error('Failed to submit activities:', err);
    const status = err?.response?.status;
    const data = err?.response?.data || {};
    const serverMsg = String(data?.error || '');

    if (!err?.response) {
      uploadError.value = 'Palihug susiha imong internet ug sulayi pag-usab.';
    } else if (status === 401 || data.code === 'SESSION_EXPIRED') {
      uploadError.value = 'Palihug sign in pag-usab.';
    } else if (status === 403 && (data.isDeadlinePassed || data.code === 'DEADLINE_PASSED' || /deadline/i.test(serverMsg))) {
      deadlinePassedOverride.value = true;
      uploadError.value = 'Human na ang deadline sa submission.';
    } else if (status === 403) {
      uploadError.value = 'Dili ka makasubmit sa activity karon. Palihug kontaka imong teacher.';
    } else if (status === 400 && serverMsg) {
      uploadError.value = serverMsg;
    } else {
      uploadError.value = 'Dili ka makasubmit sa activity karon. Palihug sulayi pag-usab.';
    }
  } finally {
    isSubmittingActivity.value = false;
  }
}

async function confirmRemoveFile() {
  if (fileToRemove.value === null || !canModifyFiles.value) return;
  const idx = fileToRemove.value;
  fileToRemove.value = null;
  isUpdatingFiles.value = true;
  uploadError.value = '';

  try {
    if (progress.value.activitySubmitted) {
      const currentList = [...(progress.value.submittedFilesMeta || [])];
      const [removedItem] = currentList.splice(idx, 1);

      let syncedList = currentList;
      let isDeletedAll = currentList.length === 0;

      if (!isMock.value) {
        const payloadFiles = currentList.map((f) => ({
          fileName: f.name || f.fileName,
          fileSize: f.size || f.fileSize,
          fileType: f.type || f.fileType,
          fileUrl: f.fileUrl || null,
          submittedAt: f.uploadedAt || f.submittedAt || new Date().toISOString()
        }));

        const res = await api.post('/submissions', {
          moduleId: Number(effectiveModuleId.value),
          title: `${moduleTitle.value} - Activity Output`,
          files: payloadFiles,
          replaceFiles: true,
          action: 'FILE_REMOVED',
          content: `Updated activity outputs (${payloadFiles.length} file(s) remaining)`
        });

        if (res.data?.deleted || !Array.isArray(res.data?.files) || res.data.files.length === 0) {
          submissionRecord.value = null;
          syncedList = [];
          isDeletedAll = true;
        } else {
          submissionRecord.value = res.data;
          syncedList = res.data.files.map((sf) => ({
            name: sf.fileName || sf.name || 'Submitted Activity',
            size: sf.fileSize || 0,
            type: sf.fileType || sf.mimeType || '',
            fileUrl: sf.fileUrl || '',
            uploadedAt: sf.submittedAt || res.data?.submittedAt || new Date().toISOString()
          }));
          isDeletedAll = false;
        }
      }

      if (removedItem?.previewUrl && String(removedItem.previewUrl).startsWith('blob:')) {
        try { URL.revokeObjectURL(removedItem.previewUrl); } catch {}
      }

      progress.value.submittedFilesMeta = syncedList;
      if (isDeletedAll) {
        submissionRecord.value = null;
        progress.value.activitySubmitted = false;
        progress.value.completedAt = null;
      }
      saveProgress();
      showToast('File removed successfully.', 3000);
    } else {
      removeFile(idx);
      showToast('File removed successfully.', 3000);
    }
  } catch (err) {
    console.error('Failed to remove file:', err);
    if (err.response?.status === 403 && (err.response?.data?.isDeadlinePassed || /deadline/i.test(err.response?.data?.error || ''))) {
      deadlinePassedOverride.value = true;
    }
    uploadError.value = 'Dili matangtang ang file. Sulayi pag-usab.';
  } finally {
    isUpdatingFiles.value = false;
  }
}

function triggerAddFiles() {
  if (!canModifyFiles.value) return;
  if (addMoreFileInputRef.value) {
    addMoreFileInputRef.value.value = '';
    addMoreFileInputRef.value.click();
  }
}

async function onAddMoreFilesSelected(e) {
  if (!canModifyFiles.value) return;
  const files = Array.from(e.target.files || []);
  if (files.length === 0) return;

  if (!progress.value.activitySubmitted) {
    addFiles(files);
    return;
  }

  isUpdatingFiles.value = true;
  uploadError.value = '';

  try {
    const newItems = [];
    const validExtensions = ['.jpg', '.jpeg', '.png'];
    const validMimes = ['image/jpeg', 'image/jpg', 'image/png'];
    const maxBytes = 15 * 1024 * 1024;

    for (const file of files) {
      const ext = '.' + (file.name.split('.').pop() || '').toLowerCase();
      const mime = String(file.type || '').toLowerCase();
      if (!validExtensions.includes(ext) || (mime && !validMimes.includes(mime))) {
        uploadError.value = 'Picture ra ang pwede i-upload (JPG, JPEG, PNG).';
        continue;
      }
      if (file.size > maxBytes) {
        uploadError.value = `Ang file nga "${file.name}" milapas sa 15MB nga limit.`;
        continue;
      }

      const previewUrl = URL.createObjectURL(file);

      let uploadedFileUrl = null;
      let uploadedFileSize = file.size;
      let uploadedFileType = file.type;

      if (!isMock.value) {
        const formData = new FormData();
        formData.append('file', file);
        const upRes = await api.post('/submissions/upload', formData, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
        uploadedFileUrl = upRes.data?.fileUrl;
        if (!uploadedFileUrl) {
          throw new Error(`Napakyas ang pag-upload sa "${file.name}". Palihug sulayi pag-usab.`);
        }
        if (upRes.data?.fileSize) uploadedFileSize = upRes.data.fileSize;
        if (upRes.data?.fileType) uploadedFileType = upRes.data.fileType;
      }

      const nowIso = new Date().toISOString();
      newItems.push({
        name: file.name,
        size: uploadedFileSize,
        type: uploadedFileType,
        fileUrl: uploadedFileUrl || null,
        previewUrl,
        uploadedAt: nowIso
      });
    }

    if (newItems.length > 0) {
      const combined = [...(progress.value.submittedFilesMeta || []), ...newItems];
      let finalCombined = combined;

      if (!isMock.value) {
        const payloadFiles = combined.map((f) => ({
          fileName: f.name || f.fileName,
          fileSize: f.size || f.fileSize,
          fileType: f.type || f.fileType,
          fileUrl: f.fileUrl || null,
          submittedAt: f.uploadedAt || new Date().toISOString()
        }));

        const res = await api.post('/submissions', {
          moduleId: Number(effectiveModuleId.value),
          title: `${moduleTitle.value} - Activity Output`,
          files: payloadFiles,
          replaceFiles: true,
          action: 'FILES_ADDED',
          content: `Added ${newItems.length} activity file(s)`
        });
        submissionRecord.value = res.data;
        if (Array.isArray(res.data?.files) && res.data.files.length > 0) {
          finalCombined = res.data.files.map((sf, sfIdx) => ({
            name: sf.fileName || sf.name || 'Submitted Activity',
            size: sf.fileSize || 0,
            type: sf.fileType || sf.mimeType || '',
            fileUrl: sf.fileUrl || '',
            previewUrl: combined[sfIdx]?.previewUrl || '',
            uploadedAt: sf.submittedAt || new Date().toISOString()
          }));
        }
      }

      progress.value.submittedFilesMeta = finalCombined;
      progress.value.activitySubmitted = finalCombined.length > 0;
      saveProgress();
      showToast('Nadugang na ang bag-ong file.');
    }
  } catch (err) {
    console.error('Failed to add files:', err);
    if (err.response?.status === 403 && (err.response?.data?.isDeadlinePassed || /deadline/i.test(err.response?.data?.error || ''))) {
      deadlinePassedOverride.value = true;
      uploadError.value = 'Milapas na ang deadline. Dili na makadugang og file.';
    } else {
      uploadError.value = 'Napakyas ang pagdugang sa file. Palihug sulayi pag-usab.';
    }
  } finally {
    isUpdatingFiles.value = false;
  }
}

// Fetch Module Data
let isFetchingModule = false;
let fetchAbortController = null;

function resetStudyState() {
  moduleData.value = null;
  submissionRecord.value = null;
  realPreTest.value = null;
  realPostTest.value = null;
  rawPreQuestions.value = [];
  rawPostQuestions.value = [];
  progress.value = getDefaultProgress();
  currentStep.value = 0;
  currentPreQIndex.value = 0;
  selectedPreAnswer.value = '';
  isPreSubmitted.value = false;
  showingPreTestScore.value = false;
  isSubmittingPreAssessment.value = false;
  currentPostQIndex.value = 0;
  selectedPostAnswer.value = '';
  isPostSubmitted.value = false;
  showingPostTestScore.value = false;
  isSubmittingPostAssessment.value = false;
  revokeLocalPreviewUrls(selectedFiles.value);
  selectedFiles.value = [];
  draftSaved.value = false;
  uploadError.value = '';
  deadlinePassedOverride.value = false;
}

function applyDemoStudyState() {
  if (!props.demoMode || !props.demoState) return;
  const ds = props.demoState;
  moduleData.value = ds.moduleData || null;
  rawPreQuestions.value = Array.isArray(ds.preQuestions) ? ds.preQuestions : [];
  rawPostQuestions.value = Array.isArray(ds.postQuestions) ? ds.postQuestions : [];
  realPreTest.value = ds.realPreTest || null;
  realPostTest.value = ds.realPostTest || null;
  if (ds.progress) {
    progress.value = { ...progress.value, ...ds.progress };
  }
  currentStep.value = ds.currentStep !== undefined ? ds.currentStep : 0;
  selectedFiles.value = Array.isArray(ds.selectedFiles) ? ds.selectedFiles : [];
  submissionRecord.value = ds.submissionRecord || null;
  draftSaved.value = Boolean(ds.draftSaved);
  showSubmitConfirmModal.value = Boolean(ds.showSubmitConfirmModal);
  isLoading.value = false;
  loadError.value = '';
}

watch(
  () => props.demoState,
  () => {
    if (props.demoMode) applyDemoStudyState();
  },
  { deep: true }
);

async function fetchModuleData() {
  if (props.demoMode) {
    applyDemoStudyState();
    return;
  }
  if (!effectiveModuleId.value || effectiveModuleId.value === 'ls2-mock-001') {
    router.replace('/modules');
    return;
  }

  const requestLearnerId = getAuthenticatedLearnerId();
  if (!requestLearnerId) {
    resetStudyState();
    isLoading.value = false;
    router.replace({ name: 'Login' });
    return;
  }

  // Prevent concurrent duplicate requests
  if (isFetchingModule) {
    return;
  }

  if (fetchAbortController) {
    try {
      fetchAbortController.abort();
    } catch (_) {}
  }
  fetchAbortController = new AbortController();

  isFetchingModule = true;
  isLoading.value = true;
  loadError.value = '';
  resetStudyState();

  try {
    const res = await api.get(`/modules/${effectiveModuleId.value}`, {
      signal: fetchAbortController.signal
    });
    if (getAuthenticatedLearnerId() !== requestLearnerId) {
      return;
    }
    const mod = res.data?.data || res.data;
    moduleData.value = mod;
    if (mod?.id) {
      prefetchModuleTranslations(mod.id);
    }

    // Load strictly learner-scoped local progress (for in-progress quiz selections/view preferences only)
    const local = loadProgress();
    progress.value = local;

    // Extract assessments
    const assessments = Array.isArray(mod.assessments) ? mod.assessments : [];
    realPreTest.value = assessments.find((a) => a.type === 'PRE_TEST') || mod.preTest || null;
    realPostTest.value = assessments.find((a) => a.type === 'POST_TEST') || mod.postTest || null;

    rawPreQuestions.value = realPreTest.value?.questions || [];
    rawPostQuestions.value = realPostTest.value?.questions || [];

    // Restore Pre-Test authoritatively from backend database
    const preAttempt = realPreTest.value?.attempts?.[0];
    if (rawPreQuestions.value.length === 0) {
      progress.value.preTestCompleted = true;
    } else if (preAttempt) {
      progress.value.preTestCompleted = true;
      if (preAttempt.score != null) {
        progress.value.preTestScore = Number(preAttempt.score);
      }
      if (Array.isArray(preAttempt.answers) && preAttempt.answers.length > 0) {
        progress.value.preTestAnswers = {};
        preAttempt.answers.forEach((ans) => {
          if (ans.questionId && (ans.selectedOptionId || ans.textAnswer)) {
            progress.value.preTestAnswers[ans.questionId] = ans.selectedOptionId || ans.textAnswer;
          }
        });
      }
    } else if (mod.preTestScore != null) {
      progress.value.preTestScore = Number(mod.preTestScore);
      progress.value.preTestCompleted = true;
    } else {
      progress.value.preTestCompleted = false;
      progress.value.preTestScore = null;
    }

    // Restore Post-Test authoritatively from backend database
    const postAttempt = realPostTest.value?.attempts?.[0];
    if (rawPostQuestions.value.length === 0) {
      progress.value.postTestCompleted = true;
    } else if (postAttempt) {
      progress.value.postTestCompleted = true;
      if (postAttempt.score != null) {
        progress.value.postTestScore = Number(postAttempt.score);
      }
      if (Array.isArray(postAttempt.answers) && postAttempt.answers.length > 0) {
        progress.value.postTestAnswers = {};
        postAttempt.answers.forEach((ans) => {
          if (ans.questionId && (ans.selectedOptionId || ans.textAnswer)) {
            progress.value.postTestAnswers[ans.questionId] = ans.selectedOptionId || ans.textAnswer;
          }
        });
      }
    } else if (mod.postTestScore != null) {
      progress.value.postTestScore = Number(mod.postTestScore);
      progress.value.postTestCompleted = true;
    } else {
      progress.value.postTestCompleted = false;
      progress.value.postTestScore = null;
    }

    // Restore in-progress Pre-Test / Post-Test question state on page reload
    if (!progress.value.preTestCompleted && preTestQuestions.value.length > 0) {
      const firstUnansweredPreIdx = preTestQuestions.value.findIndex((q) => {
        const ans = progress.value.preTestAnswers?.[q.id];
        return Array.isArray(ans) ? ans.length === 0 : !ans;
      });
      if (firstUnansweredPreIdx >= 0) {
        currentPreQIndex.value = firstUnansweredPreIdx;
        selectedPreAnswer.value = '';
        isPreSubmitted.value = false;
      } else {
        const lastIdx = preTestQuestions.value.length - 1;
        currentPreQIndex.value = lastIdx;
        selectedPreAnswer.value = progress.value.preTestAnswers?.[preTestQuestions.value[lastIdx].id] || '';
        isPreSubmitted.value = true;
      }
    }

    if (!progress.value.postTestCompleted && postTestQuestions.value.length > 0) {
      const firstUnansweredPostIdx = postTestQuestions.value.findIndex((q) => {
        const ans = progress.value.postTestAnswers?.[q.id];
        return Array.isArray(ans) ? ans.length === 0 : !ans;
      });
      if (firstUnansweredPostIdx >= 0) {
        currentPostQIndex.value = firstUnansweredPostIdx;
        selectedPostAnswer.value = '';
        isPostSubmitted.value = false;
      } else {
        const lastIdx = postTestQuestions.value.length - 1;
        currentPostQIndex.value = lastIdx;
        selectedPostAnswer.value = progress.value.postTestAnswers?.[postTestQuestions.value[lastIdx].id] || '';
        isPostSubmitted.value = true;
      }
    }

    // Restore Reading Progress authoritatively from backend learnerProgress or module payload
    const lp = mod.learnerProgress?.[0];
    const serverPagesRead = Array.isArray(mod.pagesRead)
      ? mod.pagesRead
      : (Array.isArray(lp?.pagesRead) ? lp.pagesRead : []);

    const serverTotalPages = Number(mod.totalPages) || Number(lp?.totalPages) || 29;
    if (serverTotalPages > 0) {
      progress.value.pdfTotalPages = serverTotalPages;
    }

    // Restore Current Page & View Mode
    const serverCurrentPage = Number(mod.currentPage) || Number(lp?.currentPage) || 0;
    const localCurrentPage = Number(local.pdfCurrentPage) || 0;
    const restoredCurrentPage = serverCurrentPage > 0
      ? serverCurrentPage
      : (localCurrentPage > 0 ? localCurrentPage : 1);

    progress.value.pdfCurrentPage = Math.max(1, Math.min(restoredCurrentPage, serverTotalPages));
    progress.value.pdfViewMode = mod.viewMode || lp?.viewMode || local.pdfViewMode || 'long';

    if (serverPagesRead.length > 0) {
      const highestServer = Math.max(...serverPagesRead.map(Number).filter((n) => n > 0 && n <= serverTotalPages));
      const localPages = Array.isArray(local.pagesRead) ? local.pagesRead.map(Number).filter(n => n > 0 && n <= serverTotalPages) : [];
      const highestLocal = localPages.length > 0 ? Math.max(...localPages) : 0;
      const highest = Math.min(Math.max(highestServer, highestLocal), serverTotalPages);
      const mergedPages = Array.from({ length: highest }, (_, i) => i + 1);

      progress.value.pagesRead = mergedPages;
      progress.value.completedPages = mergedPages.length;
      progress.value.readingStarted = mergedPages.length > 0;

      if (highest > highestServer) {
        api.post(`/modules/${effectiveModuleId.value}/progress`, {
          status: mergedPages.length >= serverTotalPages ? 'COMPLETED' : 'IN_PROGRESS',
          completedPages: mergedPages.length,
          currentPage: progress.value.pdfCurrentPage || 1,
          viewMode: progress.value.pdfViewMode || 'long',
          totalPages: serverTotalPages,
          pagesRead: mergedPages
        }).catch(() => {});
      }
    } else if (mod.completed || lp?.completedAt) {
      progress.value.completedPages = serverTotalPages;
      progress.value.pagesRead = Array.from({ length: serverTotalPages }, (_, i) => i + 1);
      progress.value.readingStarted = true;
    } else if (progress.value.preTestCompleted && Array.isArray(local.pagesRead) && local.pagesRead.length > 0) {
      const highest = Math.min(Math.max(...local.pagesRead.map(Number).filter(n => n > 0)), serverTotalPages);
      const cleanLocal = Array.from({ length: highest }, (_, i) => i + 1);
      progress.value.pagesRead = cleanLocal;
      progress.value.completedPages = cleanLocal.length;
      progress.value.readingStarted = cleanLocal.length > 0;
      api.post(`/modules/${effectiveModuleId.value}/progress`, {
        status: cleanLocal.length >= serverTotalPages ? 'COMPLETED' : 'IN_PROGRESS',
        completedPages: cleanLocal.length,
        currentPage: progress.value.pdfCurrentPage || 1,
        viewMode: progress.value.pdfViewMode || 'long',
        totalPages: serverTotalPages,
        pagesRead: cleanLocal
      }).catch(() => {});
    } else {
      progress.value.pagesRead = [];
      progress.value.completedPages = 0;
      progress.value.readingStarted = false;
    }

    const isAllPagesRead = Boolean(progress.value.pdfTotalPages > 0 && (progress.value.pagesRead?.length || 0) >= progress.value.pdfTotalPages);
    progress.value.readingConfirmed = Boolean(isAllPagesRead || (mod.completed && progress.value.activitySubmitted));

    // Fetch existing submissions for the authenticated learner
    try {
      const subRes = await api.get(`/submissions?moduleId=${effectiveModuleId.value}`, {
        params: { _t: Date.now() },
        signal: fetchAbortController?.signal
      });
      if (getAuthenticatedLearnerId() !== requestLearnerId) {
        return;
      }
      const subs = Array.isArray(subRes.data) ? subRes.data : [];
      const activeSubs = subs.filter(
        (s) => s && s.hasSubmitted !== false && String(s.status || '').toUpperCase() !== 'DRAFT'
      );
      const draftSubs = subs.filter(
        (s) => s && String(s.status || '').toUpperCase() === 'DRAFT'
      );
      const mapServerFiles = (rows) => {
        const list = [];
        rows.forEach((s) => {
          if (Array.isArray(s.files) && s.files.length > 0) {
            s.files.forEach((f) => {
              if (!f.fileUrl && !f.fileName && !f.name) return;
              list.push({
                name: f.fileName || f.name || 'Submitted Activity',
                size: f.fileSize || f.size || 0,
                type: f.mimeType || f.fileType || '',
                fileUrl: f.fileUrl || '',
                uploadedAt: f.submittedAt || s.submittedAt || new Date().toISOString()
              });
            });
          } else if (s.fileUrl) {
            list.push({
              name: s.fileName || s.title || 'Submitted Activity',
              size: s.fileSize || 0,
              type: s.fileType || '',
              fileUrl: s.fileUrl || '',
              uploadedAt: s.submittedAt || s.createdAt || new Date().toISOString()
            });
          }
        });
        return list;
      };

      const allServerFiles = mapServerFiles(activeSubs);
      if (activeSubs.length > 0 && allServerFiles.length > 0) {
        submissionRecord.value = activeSubs[0];
        progress.value.activitySubmitted = true;
        progress.value.submittedFilesMeta = allServerFiles;
        await clearCurrentModuleDraft();
      } else {
        submissionRecord.value = draftSubs[0] || null;
        progress.value.activitySubmitted = false;
        progress.value.submittedFilesMeta = [];
        const draftFiles = mapServerFiles(draftSubs);
        await restoreSelectedFilesDraft(draftFiles);
      }
    } catch (subErr) {
      if (subErr?.name === 'CanceledError' || subErr?.code === 'ERR_CANCELED' || subErr?.__CANCEL__) {
        return;
      }
      console.warn('Could not check submissions:', subErr);
    }

    // Recompute unlocked steps strictly from restored backend state
    let unlocked = 1;
    if (progress.value.preTestCompleted) unlocked = 2;
    if (isStepCompleted(2)) unlocked = 3;
    if (progress.value.postTestCompleted || progress.value.activitySubmitted || mod.completed) unlocked = 4;
    progress.value.highestUnlockedStep = unlocked;

    const candidateStep = Number(progress.value.currentStep || 0);
    currentStep.value = (candidateStep >= 0 && candidateStep <= unlocked) ? candidateStep : 0;
    progress.value.currentStep = currentStep.value;

    // Save strictly scoped local cache silently
    saveProgress(progress.value, false);
  } catch (err) {
    if (err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED' || err?.__CANCEL__) {
      return;
    }
    console.error('Failed to load module data:', err);
    loadError.value = 'Unable to load the module. Please try again.';
  } finally {
    isLoading.value = false;
    isFetchingModule = false;
  }
}

function handleSessionChanged() {
  resetStudyState();
  if (getAuthenticatedLearnerId() && effectiveModuleId.value && effectiveModuleId.value !== 'ls2-mock-001') {
    fetchModuleData();
  }
}

watch(
  () => effectiveModuleId.value,
  () => {
    resetStudyState();
    fetchModuleData();
  }
);

onMounted(() => {
  if (!props.demoMode) {
    window.addEventListener('als-learner-session-changed', handleSessionChanged);
  }
  fetchModuleData();
});

onUnmounted(() => {
  window.removeEventListener('als-learner-session-changed', handleSessionChanged);
  if (fetchAbortController) {
    try {
      fetchAbortController.abort();
    } catch (_) {}
  }
});
</script>

<style scoped>
.mock-study-page {
  display: flex;
  flex-direction: column;
  min-height: auto;
  padding-bottom: 0.5rem;
  box-sizing: border-box;
  width: 100%;
  max-width: 100%;
}

/* Loading & Error States */
.loading-state-container,
.error-state-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 4rem 1.5rem;
  text-align: center;
  gap: 1rem;
}

.spinner-circle {
  width: 44px;
  height: 44px;
  border: 3.5px solid #e2e8f0;
  border-top-color: #165dfc;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.loading-text {
  font-size: 0.95rem;
  font-weight: 600;
  color: #64748b;
  margin: 0;
}

.error-icon-box {
  width: 54px;
  height: 54px;
  border-radius: 50%;
  background: #fef2f2;
  display: flex;
  align-items: center;
  justify-content: center;
}

.error-msg {
  font-size: 0.95rem;
  font-weight: 600;
  color: #ef4444;
  max-width: 380px;
  margin: 0;
}

.retry-btn {
  padding: 0.65rem 1.5rem;
  font-size: 0.9rem;
  border-radius: 8px;
}

/* Consistent Back Navigation (Outside and above the main content card) */
.module-back-bar {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  width: 100%;
  max-width: 100%;
  margin: 0 0 0.85rem 0;
  box-sizing: border-box;
}

.module-back-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  font-family: inherit;
  font-size: 0.875rem;
  font-weight: 700;
  color: #165dfc;
  background: none;
  border: none;
  padding: 0.45rem 0.6rem 0.45rem 0;
  cursor: pointer;
  text-decoration: none;
  line-height: 1.4;
  transition: color 0.15s ease, opacity 0.15s ease;
  -webkit-tap-highlight-color: transparent;
  user-select: none;
}

.module-back-btn:hover {
  color: #165dfc;
}

.module-back-btn:active {
  opacity: 0.75;
}

.module-back-btn svg {
  flex-shrink: 0;
}

/* Subpage Navigation Bar (Steps 1, 3, 4) - Option 1: Card & Stepper Style */
.subpage-nav-bar {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 1.15rem 1.25rem;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.03);
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  margin-bottom: 1.25rem;
  width: 100%;
  box-sizing: border-box;
}

.subpage-heading-group {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.subpage-meta-row {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  flex-wrap: wrap;
}

.subpage-step-label {
  display: inline-block;
  font-size: 0.75rem;
  font-weight: 800;
  letter-spacing: 0.05em;
  color: #165dfc;
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  padding: 0.15rem 0.5rem;
  border-radius: 4px;
  width: fit-content;
  text-transform: uppercase;
}

.subpage-completed-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  font-size: 0.7rem;
  font-weight: 800;
  color: #15803d;
  background: #dcfce7;
  border: 1px solid #bbf7d0;
  padding: 0.15rem 0.5rem;
  border-radius: 4px;
  line-height: 1.2;
}

.subpage-title-text {
  font-size: 1.25rem;
  font-weight: 800;
  color: #0f172a;
  line-height: 1.35;
  margin: 0;
  word-break: break-word;
}

.subpage-instruction-text {
  font-size: 0.875rem;
  color: #64748b;
  line-height: 1.5;
  margin: 0.25rem 0 0 0;
  text-align: left;
  font-weight: 400;
  word-break: normal;
  overflow-wrap: break-word;
}

/* Card Content */
.step-content-card {
  background: #ffffff;
  border-radius: 14px;
  border: 1px solid #e2e8f0;
  padding: 1.25rem;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.03);
  margin: 0;
  max-width: 100%;
  width: 100%;
  box-sizing: border-box;
}

.step-content-card.results-view-mode {
  background: transparent;
  border: none;
  box-shadow: none;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  width: 100%;
  max-width: 100%;
  min-width: 0;
}

/* Assessment Header */
.assessment-header {
  margin-bottom: 1.25rem;
}

.assessment-eyebrow {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 0.65rem;
}

.step-badge {
  font-size: 0.7rem;
  font-weight: 800;
  background: #eff6ff;
  color: #165dfc;
  padding: 0.2rem 0.55rem;
  border-radius: 6px;
  text-transform: uppercase;
}

.post-badge {
  background: #f0fdf4;
  color: #16a34a;
}

.q-counter {
  font-size: 0.775rem;
  font-weight: 700;
  color: #64748b;
}

.assessment-progress-bar {
  height: 6px;
  background: #f1f5f9;
  border-radius: 3px;
  overflow: hidden;
}

.bar-fill {
  height: 100%;
  background: #165dfc;
  border-radius: 3px;
  transition: width 0.25s ease;
}

.post-fill {
  background: #16a34a;
}

/* Question Body */
.question-body {
  margin-bottom: 1.25rem;
}

.question-text {
  font-size: 1.05rem;
  font-weight: 800;
  color: #0f172a;
  line-height: 1.45;
  margin: 0 0 1.25rem 0;
}

.options-list {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.option-item {
  display: flex;
  align-items: center;
  gap: 0.85rem;
  padding: 0.85rem 1rem;
  background: #f8fafc;
  border: 1.5px solid #e2e8f0;
  border-radius: 12px;
  cursor: pointer;
  text-align: left;
  transition: all 0.15s ease;
  min-height: 52px;
  width: 100%;
}

.option-item:hover:not(:disabled) {
  border-color: #94a3b8;
  background: #f1f5f9;
}

.option-item.selected {
  border-color: #165dfc;
  background: #eff6ff;
}

.option-item.correct {
  border-color: #16a34a;
  background: #f0fdf4;
}

.option-item.incorrect {
  border-color: #ef4444;
  background: #fef2f2;
}

.opt-choice-indicator,
.opt-letter-circle {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: #ffffff;
  border: 2px solid #cbd5e1;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  transition: all 0.15s ease;
  box-sizing: border-box;
}

.opt-choice-indicator.is-checkbox {
  border-radius: 6px;
}

.option-item:hover:not(:disabled) .opt-choice-indicator,
.option-item:hover:not(:disabled) .opt-letter-circle {
  border-color: #94a3b8;
}

.option-item.selected .opt-choice-indicator,
.option-item.selected .opt-letter-circle {
  border-color: #165dfc;
  background: #ffffff;
}

.option-item.selected .opt-choice-indicator.is-checkbox {
  background: #165dfc;
  border-color: #165dfc;
  color: #ffffff;
}

.radio-inner-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #165dfc;
  display: block;
  flex-shrink: 0;
}

.option-item.correct .opt-choice-indicator,
.option-item.correct .opt-letter-circle {
  background: #16a34a;
  border-color: #16a34a;
  color: #ffffff;
}

.option-item.incorrect .opt-choice-indicator,
.option-item.incorrect .opt-letter-circle {
  background: #ef4444;
  border-color: #ef4444;
  color: #ffffff;
}

.opt-text {
  font-size: 0.9rem;
  font-weight: 600;
  color: #1e293b;
  line-height: 1.4;
  flex: 1;
}

/* Feedback Card */
.feedback-card {
  border-radius: 12px;
  padding: 0.85rem 1rem;
  margin-bottom: 1.25rem;
  animation: fadeIn 0.2s ease;
}

.feedback-correct {
  background: #f0fdf4;
  border: 1px solid #bbf7d0;
  color: #166534;
}

.feedback-incorrect {
  background: #fef2f2;
  border: 1px solid #fecaca;
  color: #991b1b;
}

.feedback-heading {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  font-size: 0.9rem;
  margin-bottom: 0.35rem;
}

.feedback-detail {
  font-size: 0.825rem;
  line-height: 1.45;
  margin: 0;
}

/* Actions */
.assessment-actions {
  display: flex;
  margin-top: 0.5rem;
}

.action-btn {
  width: 100%;
  padding: 0.85rem 1.25rem;
  font-size: 0.95rem;
  font-weight: 700;
  border-radius: 10px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
}

/* Score Summary Box */
.score-summary-box {
  text-align: center;
  padding: 1.5rem 0.5rem;
}

.score-icon-badge {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background: #eff6ff;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto 1rem;
}

.post-badge-circle {
  background: #f0fdf4;
}

.summary-status-pill {
  font-size: 0.725rem;
  font-weight: 800;
  color: #165dfc;
  background: #eff6ff;
  padding: 0.25rem 0.65rem;
  border-radius: 20px;
  display: inline-block;
  margin-bottom: 0.5rem;
}

.post-pill {
  color: #16a34a;
  background: #f0fdf4;
}

.summary-title {
  font-size: 1.35rem;
  font-weight: 800;
  color: #0f172a;
  margin: 0 0 0.45rem 0;
}

.summary-desc {
  font-size: 0.875rem;
  color: #64748b;
  line-height: 1.45;
  max-width: 380px;
  margin: 0 auto 1.25rem auto;
}

.score-highlight-card {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  padding: 1.25rem;
  max-width: 260px;
  margin: 0 auto 1.25rem auto;
}

.score-number-display {
  display: flex;
  align-items: baseline;
  justify-content: center;
  gap: 0.25rem;
}

.score-big {
  font-size: 2.75rem;
  font-weight: 900;
  color: #165dfc;
  line-height: 1;
}

.score-divider {
  font-size: 1.5rem;
  color: #94a3b8;
  font-weight: 700;
}

.score-total {
  font-size: 1.5rem;
  color: #64748b;
  font-weight: 800;
}

.score-percentage-tag {
  font-size: 0.85rem;
  font-weight: 700;
  color: #475569;
  margin-top: 0.35rem;
}

.instruction-box {
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  border-radius: 12px;
  padding: 0.85rem 1rem;
  font-size: 0.825rem;
  color: #1e40af;
  line-height: 1.5;
  text-align: left;
  max-width: 440px;
  margin: 0 auto 1.5rem auto;
}

.summary-action-btn {
  width: 100%;
  max-width: 360px;
  padding: 0.85rem 1.25rem;
  font-size: 0.95rem;
  font-weight: 700;
  border-radius: 10px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
}

/* Post-Test Dynamic Comparison Grid */
.comparison-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 0.65rem;
  max-width: 460px;
  margin: 0 auto 1.25rem auto;
}

.comp-card {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 0.75rem 0.5rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.2rem;
}

.comp-card.highlight-post {
  background: #f0fdf4;
  border-color: #bbf7d0;
}

.comp-card.highlight-delta {
  background: #eff6ff;
  border-color: #bfdbfe;
}

.comp-label {
  font-size: 0.675rem;
  font-weight: 700;
  color: #64748b;
  white-space: nowrap;
}

.comp-val {
  font-size: 1.25rem;
  font-weight: 800;
  color: #0f172a;
}

.text-green {
  color: #16a34a;
}

.text-blue {
  color: #165dfc;
}

.text-amber {
  color: #d97706;
}

.comp-sub {
  font-size: 0.65rem;
  font-weight: 600;
  color: #64748b;
}

/* Activity Upload Section */
.activity-header {
  margin-bottom: 1.25rem;
}

.activity-title {
  font-size: 1.25rem;
  font-weight: 800;
  color: #0f172a;
  margin: 0.45rem 0 0.35rem 0;
}

.activity-desc {
  font-size: 0.85rem;
  color: #64748b;
  line-height: 1.45;
  margin: 0;
}

.submitted-demo-banner {
  background: #f0fdf4;
  border: 1px solid #bbf7d0;
  border-radius: 14px;
  padding: 1rem 1.15rem;
  margin-bottom: 1.25rem;
}

.demo-badge-wrap {
  display: flex;
  align-items: flex-start;
  gap: 0.65rem;
  margin-bottom: 0.45rem;
}

.demo-success-title {
  font-size: 1rem;
  font-weight: 800;
  color: #15803d;
  margin: 0 0 0.2rem 0;
}

.demo-success-text {
  font-size: 0.85rem;
  color: #166534;
  margin: 0;
}

.demo-disclaimer {
  font-size: 0.775rem;
  color: #15803d;
  line-height: 1.4;
  margin: 0;
  padding-top: 0.45rem;
  border-top: 1px dashed #bbf7d0;
}

/* Activity Upload Section */
.activity-upload-section {
  display: flex;
  flex-direction: column;
  width: 100%;
  padding-bottom: 0.25rem;
  box-sizing: border-box;
}

.activity-header {
  margin-bottom: 0.85rem;
}

.activity-desc {
  font-size: 0.92rem;
  color: #334155;
  margin: 0;
  line-height: 1.45;
}

/* Dropzone Box */
.dropzone-box {
  border: 2px dashed #93c5fd;
  background: #f8fafc;
  border-radius: 16px;
  padding: 1.75rem 1rem;
  text-align: center;
  cursor: pointer;
  transition: all 0.15s ease;
  margin-bottom: 1.25rem;
}

.dropzone-box:hover,
.dropzone-box.is-dragging {
  background: #eff6ff;
  border-color: #165dfc;
}

.dropzone-icon {
  margin-bottom: 0.65rem;
}

.dropzone-main-text {
  font-size: 0.95rem;
  color: #0f172a;
  margin-bottom: 0.25rem;
}

.dropzone-main-text strong {
  color: #165dfc;
}

.dropzone-sub-text {
  font-size: 0.775rem;
  color: #64748b;
}

.upload-error-alert {
  background: #fef2f2;
  border: 1px solid #fecaca;
  color: #991b1b;
  padding: 0.65rem 0.85rem;
  border-radius: 8px;
  font-size: 0.8rem;
  margin-bottom: 1rem;
}

/* Selected Files */
.selected-files-container {
  margin-bottom: 1.25rem;
}

.files-header-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  margin-bottom: 0.45rem;
}

.files-heading {
  font-size: 0.85rem;
  font-weight: 700;
  color: #334155;
  margin: 0;
}

.draft-saved-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.2rem 0.55rem;
  border-radius: 999px;
  background: #EAF6EE;
  color: #15803D;
  border: 1px solid #BBF7D0;
  font-size: 0.72rem;
  font-weight: 600;
  line-height: 1.2;
  white-space: nowrap;
  flex-shrink: 0;
}

.files-grid {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.file-item-card {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem;
  background: #ffffff;
  border: 1.5px solid #e2e8f0;
  border-radius: 12px;
  transition: border-color 0.15s ease, background-color 0.15s ease;
  box-sizing: border-box;
}

.file-item-card:hover {
  border-color: #93c5fd;
  background-color: #f8fafc;
}

.file-card-main-btn {
  flex: 1;
  min-width: 0;
  min-height: 48px;
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.25rem;
  background: transparent;
  border: none;
  border-radius: 8px;
  cursor: pointer;
  text-align: left;
  font-family: inherit;
  user-select: none;
  -webkit-tap-highlight-color: transparent;
}

.file-card-main-btn:focus-visible {
  outline: 2px solid #165dfc;
  outline-offset: 2px;
}

.file-card-main-btn:active {
  opacity: 0.85;
}

.file-thumb-wrap {
  width: 48px;
  height: 48px;
  border-radius: 8px;
  overflow: hidden;
  background: #f1f5f9;
  border: 1px solid #e2e8f0;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}

.file-img-preview {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.file-pdf-thumb {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}

.pdf-tag {
  font-size: 0.6rem;
  font-weight: 800;
  color: #ef4444;
  line-height: 1;
}

.file-details {
  flex: 1;
  min-width: 0;
}

.file-name {
  font-size: 0.825rem;
  font-weight: 700;
  color: #0f172a;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  display: block;
}

.file-size {
  font-size: 0.725rem;
  color: #64748b;
}

.file-remove-btn {
  background: transparent;
  border: none;
  font-size: 1.35rem;
  color: #94a3b8;
  cursor: pointer;
  padding: 0 0.35rem;
  line-height: 1;
}

.file-remove-btn:hover {
  color: #ef4444;
}

/* Toast feedback alert */
.files-toast-alert {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  background: #f0fdf4;
  border: 1px solid #86efac;
  color: #15803d;
  padding: 0.85rem 1rem;
  border-radius: 8px;
  font-size: 0.875rem;
  font-weight: 600;
  margin-bottom: 1.25rem;
  box-shadow: 0 2px 4px rgba(22, 163, 74, 0.08);
}

/* Sent Success Banner */
.sent-success-banner {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  background: #f0fdf4;
  border: 1px solid #bbf7d0;
  border-radius: 10px;
  padding: 0.75rem 1rem;
  margin-bottom: 1.15rem;
}

.sent-title {
  font-size: 0.95rem;
  font-weight: 700;
  color: #166534;
  margin: 0 0 0.15rem 0;
}

.sent-subtext {
  font-size: 0.825rem;
  color: #15803d;
  line-height: 1.35;
  margin: 0;
}

/* Review Finalized Banner */
.review-finalized-banner {
  display: flex;
  align-items: flex-start;
  gap: 0.85rem;
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  border-radius: 10px;
  padding: 1rem 1.15rem;
  margin-bottom: 1.25rem;
}

.review-finalized-banner .banner-title {
  font-size: 0.95rem;
  font-weight: 700;
  color: #1e40af;
  margin: 0 0 0.25rem 0;
}

.review-finalized-banner .banner-subtext {
  font-size: 0.85rem;
  color: #1e3a8a;
  line-height: 1.45;
  margin: 0;
}

/* Submission Closed Banner */
.submission-closed-banner {
  display: flex;
  align-items: flex-start;
  gap: 0.85rem;
  background: #fffbeb;
  border: 1px solid #fde68a;
  border-radius: 10px;
  padding: 1rem 1.15rem;
  margin-bottom: 1.25rem;
}

.submission-closed-banner .banner-title {
  font-size: 0.95rem;
  font-weight: 700;
  color: #92400e;
  margin: 0 0 0.25rem 0;
}

.submission-closed-banner .banner-subtext {
  font-size: 0.85rem;
  color: #78350f;
  line-height: 1.45;
  margin: 0;
}

.submission-closed-indicator {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 0.7rem 1.25rem;
  background: #f1f5f9;
  color: #64748b;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  font-size: 0.875rem;
  font-weight: 600;
  cursor: not-allowed;
  user-select: none;
}

.files-empty-hint {
  font-size: 0.85rem;
  color: #64748b;
  margin: 0 0 1rem 0;
}

/* Red X Delete Button (minimum 44x44 touch target, visually separate) */
.file-delete-x-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  min-width: 44px;
  min-height: 44px;
  border-radius: 10px;
  background: #fef2f2;
  border: 1px solid #fecaca;
  color: #ef4444;
  cursor: pointer;
  flex-shrink: 0;
  padding: 0;
  transition: background-color 0.12s ease, border-color 0.12s ease, transform 0.1s ease;
  -webkit-tap-highlight-color: transparent;
}

.file-delete-x-btn:hover:not(:disabled) {
  background: #fee2e2;
  border-color: #f87171;
  color: #b91c1c;
}

.file-delete-x-btn:active:not(:disabled) {
  background: #fecaca;
  transform: scale(0.95);
}

.file-delete-x-btn:focus-visible {
  outline: 2px solid #ef4444;
  outline-offset: 2px;
}

.file-delete-x-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.pdf-preview-fullscreen-overlay {
  position: fixed;
  inset: 0;
  z-index: 1200;
  background: #0f172a;
  display: flex;
  flex-direction: column;
}

.modal-download-btn {
  background: #eff6ff;
  color: #165dfc;
  border: 1px solid #bfdbfe;
  text-decoration: none;
}

.modal-download-btn:hover {
  background: #dbeafe;
}

/* File Actions Row in Submitted State */
.submitted-actions-wrap {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
}

.add-more-btn {
  width: 100%;
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  min-height: 44px;
  height: 44px;
  padding: 0 1.25rem;
  font-size: 0.875rem;
  font-weight: 600;
  border-radius: 8px;
  background: var(--btn-primary-bg, #165dfc);
  color: #ffffff;
  border: none;
  cursor: pointer;
  transition: all 0.15s ease;
  font-family: inherit;
}

.add-more-btn:hover:not(:disabled) {
  background: var(--btn-primary-hover, #1e40af);
}

.add-more-btn:disabled {
  opacity: 0.7;
  cursor: not-allowed;
}

.btn-bottom-go-back {
  width: 100%;
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  padding: 0.85rem 1.25rem;
  font-size: 0.95rem;
  font-weight: 700;
  border-radius: 10px;
  background: #ffffff;
  color: #1e293b;
  border: 1px solid #d1d5db;
  text-decoration: none;
  cursor: pointer;
  transition: all 0.15s ease;
  font-family: inherit;
  line-height: 1.4;
  -webkit-tap-highlight-color: transparent;
}

.btn-bottom-go-back:hover {
  background: #f8fafc;
  border-color: #9ca3af;
  color: #0f172a;
}

.btn-bottom-go-back:active {
  background: #f1f5f9;
  opacity: 0.9;
}

.btn-bottom-go-back svg {
  flex-shrink: 0;
}

.btn-back-modules {
  width: 100%;
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  min-height: 44px;
  height: 44px;
  padding: 0 1.25rem;
  font-size: 0.875rem;
  font-weight: 600;
  border-radius: 8px;
  background: #ffffff;
  color: #1e293b;
  border: 1.5px solid #cbd5e1;
  text-decoration: none;
  cursor: pointer;
  transition: all 0.15s ease;
  font-family: inherit;
}

.btn-back-modules:hover {
  background: #f8fafc;
  border-color: #94a3b8;
  color: #0f172a;
}

/* Modals */
.custom-modal-overlay {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100vh;
  height: 100dvh;
  background: rgba(15, 23, 42, 0.6);
  backdrop-filter: blur(2px);
  -webkit-backdrop-filter: blur(2px);
  z-index: 10000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
  overflow-y: auto;
  overscroll-behavior: contain;
  box-sizing: border-box;
}

.custom-modal-box {
  background: #ffffff;
  border-radius: 12px;
  padding: 1.5rem;
  max-width: 400px;
  width: 100%;
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.15);
  box-sizing: border-box;
}

.custom-modal-title {
  font-size: 1.15rem;
  font-weight: 700;
  color: #0f172a;
  margin: 0 0 0.5rem 0;
}

.custom-modal-text {
  font-size: 0.9rem;
  color: #475569;
  line-height: 1.5;
  margin: 0 0 1.25rem 0;
}

.custom-modal-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 0.75rem;
}

.modal-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 42px;
  height: 42px;
  padding: 0 1.15rem;
  font-size: 0.875rem;
  font-weight: 600;
  border-radius: 8px;
  cursor: pointer;
  border: none;
  font-family: inherit;
}

.modal-cancel-btn {
  background: #f1f5f9;
  color: #475569;
}

.modal-cancel-btn:hover {
  background: #e2e8f0;
  color: #1e293b;
}

.modal-danger-btn {
  background: #ef4444;
  color: #ffffff;
}

.modal-danger-btn:hover:not(:disabled) {
  background: #b91c1c;
}

.delete-confirm-modal-box {
  text-align: center;
}

.delete-confirm-modal-box .custom-modal-title,
.delete-confirm-modal-box .custom-modal-text {
  text-align: center;
}

.delete-confirm-modal-box .custom-modal-actions {
  justify-content: center;
  flex-wrap: wrap;
}

.delete-confirm-modal-box .modal-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  text-align: center;
  line-height: 1;
}

@media (max-width: 480px) {
  .delete-confirm-modal-box .custom-modal-actions {
    justify-content: center;
    gap: 0.75rem;
  }

  .delete-confirm-modal-box .modal-btn {
    align-items: center;
    justify-content: center;
    text-align: center;
  }
}

/* Preview Modal */
.preview-modal-box {
  background: #ffffff;
  border-radius: 12px;
  max-width: 720px;
  width: 100%;
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25);
  overflow: hidden;
  box-sizing: border-box;
}

.preview-modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 1rem 1.25rem;
  border-bottom: 1px solid #e2e8f0;
}

.preview-file-title {
  font-size: 0.95rem;
  font-weight: 700;
  color: #0f172a;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.preview-close-btn {
  background: transparent;
  border: none;
  font-size: 1.5rem;
  line-height: 1;
  color: #64748b;
  cursor: pointer;
  padding: 0.25rem;
}

.preview-modal-body {
  padding: 1rem;
  overflow-y: auto;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #f8fafc;
  min-height: 250px;
}

.preview-img-full {
  max-width: 100%;
  max-height: 65vh;
  object-fit: contain;
  border-radius: 6px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
}

.preview-doc-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  padding: 2rem 1rem;
  gap: 0.5rem;
}

.preview-doc-name {
  font-weight: 700;
  color: #1e293b;
  font-size: 0.95rem;
  margin: 0;
}

.preview-doc-sub {
  color: #64748b;
  font-size: 0.825rem;
  margin: 0 0 1rem 0;
}

.preview-modal-footer {
  padding: 0.75rem 1.25rem;
  border-top: 1px solid #e2e8f0;
  display: flex;
  justify-content: flex-end;
  gap: 0.65rem;
  background: #ffffff;
}

.open-in-tab-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0.65rem 1.15rem;
  font-size: 0.85rem;
  font-weight: 600;
  border-radius: 8px;
  text-decoration: none;
}

/* Activity Actions */
.submit-activities-btn {
  width: 100%;
  padding: 0.85rem 1.25rem;
  font-size: 0.95rem;
  font-weight: 700;
  border-radius: 10px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
}

.completed-nav-buttons {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.re-read-btn {
  width: 100%;
  padding: 0.75rem 1.25rem;
  font-size: 0.875rem;
  font-weight: 700;
  border-radius: 10px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  border: 1.5px solid #cbd5e1;
  color: #334155;
  background: #ffffff;
  cursor: pointer;
}

.re-read-btn:hover {
  background: #f8fafc;
}

.return-modules-btn {
  width: 100%;
  padding: 0.85rem 1.25rem;
  font-size: 0.95rem;
  font-weight: 700;
  border-radius: 10px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  text-decoration: none;
}

/* ============================================================ */
/* MODULE DETAILS OVERVIEW (Clean Google Classroom Style)       */
/* ============================================================ */
.module-details-container {
  width: 100%;
  max-width: 100%;
  margin: 0;
  padding: 0 0 0.5rem;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

/* Section 1: Module Header / Overview Card */
.module-header-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 1.15rem 1.25rem;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.03);
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  box-sizing: border-box;
  width: 100%;
  max-width: 100%;
  margin: 0;
}

.header-titles {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.module-strand-meta-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.45rem;
  margin-bottom: 0.1rem;
}

.module-code-pill {
  display: inline-flex;
  align-items: center;
  padding: 0.15rem 0.5rem;
  border-radius: 9999px;
  background: #eff6ff;
  color: #165dfc;
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.02em;
}

.module-strand-label {
  font-size: 0.8rem;
  font-weight: 600;
  color: #475569;
  line-height: 1.3;
}

.module-main-title {
  font-size: 1.25rem;
  font-weight: 800;
  color: #0f172a;
  line-height: 1.35;
  margin: 0;
  word-break: break-word;
}

.module-dates-box {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 0.7rem 0.85rem;
  margin-top: 0.25rem;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.module-dates-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.65rem;
}

.module-date-item {
  display: flex;
  align-items: flex-start;
  gap: 0.45rem;
  min-width: 0;
}

.module-date-icon {
  color: #475569;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  margin-top: 2px;
}

.module-date-text {
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
  min-width: 0;
}

.module-date-label {
  font-size: 0.72rem;
  font-weight: 600;
  color: #64748b;
  line-height: 1.2;
}

.module-date-value {
  font-size: 0.84rem;
  font-weight: 700;
  color: #0f172a;
  line-height: 1.25;
  overflow-wrap: break-word;
}

.module-deadline-status {
  border-top: 1px solid #e2e8f0;
  padding-top: 0.45rem;
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}

.module-deadline-main {
  font-size: 0.8rem;
  font-weight: 700;
  margin: 0;
  line-height: 1.35;
}

.module-deadline-extra {
  font-size: 0.78rem;
  font-weight: 500;
  margin: 0;
  line-height: 1.35;
}

.module-deadline-status.tone-neutral .module-deadline-main {
  color: #475569;
}

.module-deadline-status.tone-warning .module-deadline-main {
  color: #d97706;
}

.module-deadline-status.tone-expired .module-deadline-main,
.module-deadline-status.tone-expired .module-deadline-extra {
  color: #ef4444;
}

.module-instructions-inline {
  font-size: 0.875rem;
  font-weight: 400;
  color: #475569;
  line-height: 1.55;
  margin: 0.25rem 0 0;
  white-space: pre-line;
  word-break: break-word;
}

.module-instructions-inline :deep(.instruksyon-inline-label) {
  font-weight: 700;
  color: #0f172a;
}

.rich-instructions-content {
  white-space: normal;
  overflow-wrap: break-word;
  word-wrap: break-word;
}

.rich-instructions-content :deep(p) {
  margin: 0 0 0.45rem;
}

.rich-instructions-content :deep(p:last-child) {
  margin-bottom: 0;
}

.rich-instructions-content :deep(ul) {
  margin: 0.35rem 0 0.45rem;
  padding-left: 1.3rem;
  list-style-type: disc;
}

.rich-instructions-content :deep(ol) {
  margin: 0.35rem 0 0.45rem;
  padding-left: 1.3rem;
  list-style-type: decimal;
}

.rich-instructions-content :deep(li) {
  margin-bottom: 0.15rem;
}

.rich-instructions-content :deep(li p) {
  margin: 0;
}

.rich-instructions-content :deep(strong),
.rich-instructions-content :deep(b) {
  font-weight: 700;
}

.rich-instructions-content :deep(em),
.rich-instructions-content :deep(i) {
  font-style: italic;
}

.rich-instructions-content :deep(u) {
  text-decoration: underline;
}

.overview-divider {
  width: 100%;
  height: 1px;
  background-color: #f1f5f9;
  margin: 0.15rem 0;
  border: none;
}

.header-progress-wrap {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
  margin-top: 0;
  padding-top: 0;
  border-top: none;
}

.header-progress-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.header-progress-label {
  font-size: 0.825rem;
  font-weight: 600;
  color: #475569;
}

.header-progress-percent {
  font-size: 0.825rem;
  font-weight: 700;
  color: #165dfc;
}

.header-progress-track {
  width: 100%;
  height: 8px;
  background: #e2e8f0;
  border-radius: 9999px;
  overflow: hidden;
}

.header-progress-fill {
  height: 100%;
  background: #165dfc;
  border-radius: 9999px;
  transition: width 0.3s ease;
}

/* Section: Teacher's Instructions Card */
.module-instructions-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 1.15rem 1.25rem;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.03);
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  box-sizing: border-box;
  width: 100%;
  max-width: 100%;
  margin: 0;
}

.instructions-header {
  display: flex;
  align-items: center;
  gap: 0.55rem;
}

.instructions-icon-badge {
  width: 28px;
  height: 28px;
  border-radius: 6px;
  background: #eff6ff;
  color: #165dfc;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.instructions-title {
  font-size: 1rem;
  font-weight: 700;
  color: #0f172a;
  margin: 0;
  line-height: 1.3;
}

.instructions-body {
  width: 100%;
}

.instructions-text {
  font-size: 0.9375rem;
  line-height: 1.65;
  color: #334155;
  margin: 0;
  white-space: pre-line;
  word-break: break-word;
  overflow-wrap: break-word;
}

.instructions-empty-text {
  font-size: 0.875rem;
  font-style: italic;
  color: #64748b;
  margin: 0;
  line-height: 1.5;
}

/* Section 2: Learning Activities Section */
.learning-activities-section {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
  width: 100%;
  max-width: 100%;
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

/* Subtle Light-Blue Information Container for Your Learning Activities */
.activities-info-card {
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  border-radius: 12px;
  padding: 1rem 1.15rem;
  display: flex;
  align-items: flex-start;
  gap: 0.75rem;
  width: 100%;
  max-width: 100%;
  box-sizing: border-box;
  box-shadow: 0 1px 2px rgba(22, 93, 252, 0.04);
}

.activities-info-icon-wrap {
  color: #165dfc;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  margin-top: 2px;
}

.activities-info-content {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  min-width: 0;
  flex: 1;
  text-align: left;
}

.activities-info-title {
  font-size: 1.05rem;
  font-weight: 800;
  color: #0f172a;
  margin: 0;
  padding: 0;
  line-height: 1.3;
  text-align: left;
}

.activities-info-desc {
  font-size: 0.875rem;
  line-height: 1.5;
  color: #475569;
  margin: 0;
  padding: 0;
  text-align: left;
  word-break: break-word;
}

.activities-checklist {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  width: 100%;
  max-width: 100%;
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

/* Activity Card */
.activity-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 1rem 1.15rem;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.03);
  box-sizing: border-box;
  width: 100%;
  max-width: 100%;
  margin: 0;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
  overflow: hidden;
}

/* Highlight only the current available step with subtle blue border */
.activity-card.is-active-step {
  border: 2px solid #165dfc;
  box-shadow: 0 1px 4px rgba(22, 93, 252, 0.08);
}

/* Completed step: light gray border (NO green border or green background!) */
.activity-card.is-completed {
  border: 1px solid #e2e8f0;
  background: #ffffff;
}

/* Locked step: light gray border */
.activity-card.is-locked {
  border: 1px solid #e2e8f0;
  background: #fbfcfd;
}

/* Top Row: Icon, Title Group, Status */
.card-top-row {
  display: flex;
  align-items: flex-start;
  gap: 0.65rem;
  width: 100%;
}

.card-icon-badge {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.85rem;
  font-weight: 800;
  flex-shrink: 0;
  background: #f1f5f9;
  color: #64748b;
  margin-top: 1px;
}

.card-icon-badge.badge-active {
  background: #eff6ff;
  color: #165dfc;
}

/* Small green check icon on completed */
.card-icon-badge.badge-completed {
  background: #dcfce7;
  color: #16a34a;
}

.card-icon-badge.badge-locked {
  background: #f1f5f9;
  color: #94a3b8;
}

.card-title-group {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  min-width: 0;
  flex: 1 1 auto;
  margin-right: 0.5rem;
}

.card-step-label {
  font-size: 0.6875rem;
  font-weight: 700;
  color: #64748b;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  line-height: 1;
}

.card-activity-title {
  font-size: 0.95rem;
  font-weight: 800;
  color: #0f172a;
  margin: 0;
  line-height: 1.3;
  word-break: normal;
  overflow-wrap: break-word;
}

.card-status-col {
  margin-left: auto;
  flex-shrink: 0;
  align-self: flex-start;
  margin-top: 2px;
}

.card-status-pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 0.7rem;
  font-weight: 700;
  padding: 0.2rem 0.55rem;
  border-radius: 9999px;
  line-height: 1.2;
  white-space: nowrap;
}

.card-status-pill.status-completed {
  background: #f0fdf4;
  color: #16a34a;
  border: 1px solid #bbf7d0;
}

.card-status-pill.status-locked {
  background: #f1f5f9;
  color: #94a3b8;
  border: 1px solid #e2e8f0;
}

.card-status-pill.status-in-progress {
  background: #eff6ff;
  color: #165dfc;
  border: 1px solid #bfdbfe;
}

.card-status-pill.status-ready {
  background: #f8fafc;
  color: #475569;
  border: 1px solid #e2e8f0;
}

/* Middle: Description */
.card-description {
  font-size: 0.825rem;
  color: #64748b;
  line-height: 1.4;
  margin: 0.45rem 0 0.65rem 0;
}

/* Bottom Row */
.card-bottom-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  border-top: 1px solid #f1f5f9;
  padding-top: 0.65rem;
}

.card-bottom-left {
  display: flex;
  align-items: center;
  min-height: 28px;
  min-width: 0;
}

.card-score-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.785rem;
  color: #15803d;
  background: #f0fdf4;
  border: 1px solid #bbf7d0;
  padding: 0.2rem 0.55rem;
  border-radius: 6px;
  white-space: nowrap;
}

.card-score-pill .score-label {
  font-weight: 600;
  color: #166534;
}

.card-score-pill .score-val {
  font-weight: 800;
  color: #15803d;
}

.card-reading-progress {
  font-size: 0.775rem;
  font-weight: 600;
  color: #165dfc;
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  padding: 0.2rem 0.5rem;
  border-radius: 6px;
  white-space: nowrap;
}

.card-submission-meta {
  font-size: 0.775rem;
  font-weight: 600;
  color: #15803d;
}

.card-bottom-right {
  margin-left: auto;
  display: flex;
  align-items: center;
}

/* Standardized Activity Action Buttons */
.activity-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  min-height: 44px;
  height: 44px;
  padding: 0 1.25rem;
  font-size: 0.875rem;
  font-weight: 600;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.15s ease;
  white-space: nowrap;
  font-family: inherit;
  box-sizing: border-box;
  text-decoration: none;
}

.activity-btn.btn-primary {
  background: var(--btn-primary-bg, #165dfc);
  color: #ffffff;
  border: 1.5px solid var(--btn-primary-border, #165dfc);
}

.activity-btn.btn-primary:hover:not(:disabled) {
  background: var(--btn-primary-hover, #1e40af);
  border-color: var(--btn-primary-hover, #1e40af);
}

.activity-btn.btn-secondary {
  background: #ffffff;
  color: #1e293b;
  border: 1.5px solid #cbd5e1;
}

.activity-btn.btn-secondary:hover:not(:disabled) {
  background: #f8fafc;
  border-color: #94a3b8;
  color: #0f172a;
}

.activity-btn.btn-locked {
  background: #f1f5f9;
  color: #94a3b8;
  border: 1.5px solid #e2e8f0;
  cursor: not-allowed;
}

.btn-primary {
  background: var(--btn-primary-bg, #165dfc);
  color: #ffffff;
  border: none;
}

.btn-primary:hover:not(:disabled) {
  background: var(--btn-primary-hover, #1e40af);
}

.btn-outline {
  background: #ffffff;
  color: #165dfc;
  border: 1.5px solid var(--btn-primary-border, #165dfc);
}

.btn-outline:hover:not(:disabled) {
  background: #eff6ff;
}

.btn-disabled {
  background: #f1f5f9;
  color: #94a3b8;
  border: 1px solid #e2e8f0;
  cursor: not-allowed;
}

/* Pre-Test Notice Banner */
.pretest-notice-banner {
  display: flex;
  align-items: flex-start;
  gap: 0.85rem;
  background: #f0fdf4;
  border: 1.5px solid #86efac;
  border-radius: 12px;
  padding: 1rem 1.15rem;
  margin-bottom: 1.25rem;
  animation: fadeIn 0.2s ease;
}

.banner-icon-badge {
  background: #dcfce7;
  border-radius: 50%;
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.banner-text-wrap {
  flex: 1;
}

.banner-status-tag {
  font-size: 0.725rem;
  font-weight: 800;
  color: #15803d;
  text-transform: uppercase;
  letter-spacing: 0.03em;
  display: block;
  margin-bottom: 0.25rem;
}

.banner-message {
  font-size: 0.85rem;
  font-weight: 600;
  color: #166534;
  line-height: 1.45;
  margin: 0;
}

/* Assessment Instructions */
.assessment-instructions {
  text-align: left;
  margin: 0;
  max-width: 100%;
}

.assessment-instructions-label {
  font-size: 0.95rem;
  font-weight: 700;
  color: #0f172a;
  line-height: 1.45;
  margin: 0 0 0.25rem 0;
}

.assessment-instructions-text {
  margin: 0;
  max-width: 100%;
  font-size: 0.9375rem;
  font-weight: 400;
  color: #0f172a;
  line-height: 1.55;
  white-space: normal;
  overflow-wrap: anywhere;
  word-wrap: break-word;
}

.assessment-instructions-divider {
  border: 0;
  border-top: 1px solid #e2e8f0;
  width: 100%;
  margin: 1rem 0 1.25rem 0;
}

.summary-button-group {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  max-width: 360px;
  margin: 0 auto;
}

.overview-btn {
  width: 100%;
  padding: 0.75rem 1.25rem;
  font-size: 0.875rem;
  font-weight: 700;
  border-radius: 10px;
  background: #ffffff;
  color: #475569;
  border: 1.5px solid #cbd5e1;
  cursor: pointer;
}

.overview-btn:hover {
  background: #f8fafc;
  color: #1e293b;
}

/* Compact Results Score Card */
.results-score-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 1rem 1.15rem;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.03);
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  margin-bottom: 0.85rem;
  width: 100%;
  box-sizing: border-box;
  min-width: 0;
  max-width: 100%;
}

.results-score-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.5rem;
  width: 100%;
  box-sizing: border-box;
}

.results-score-badge {
  display: inline-flex;
  align-items: baseline;
  gap: 0.35rem;
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  padding: 0.35rem 0.75rem;
  border-radius: 8px;
}

.results-score-val {
  font-size: 1.25rem;
  font-weight: 800;
  color: #165dfc;
  line-height: 1;
}

.results-score-percent {
  font-size: 0.85rem;
  font-weight: 700;
  color: #165dfc;
}

.results-score-confirm {
  font-size: 0.825rem;
  font-weight: 600;
  color: #15803d;
  margin: 0;
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
}

.results-comp-pills {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.4rem;
  padding-top: 0.35rem;
  border-top: 1px solid #f1f5f9;
}

.comp-pill {
  font-size: 0.75rem;
  font-weight: 700;
  color: #475569;
  background: #f1f5f9;
  padding: 0.2rem 0.55rem;
  border-radius: 6px;
}

.comp-pill.pill-gain {
  background: #dcfce7;
  color: #15803d;
}

.comp-pill.pill-loss {
  background: #fef3c7;
  color: #b45309;
}

.results-actions-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  width: 100%;
}

.results-primary-btn {
  width: 100%;
  min-height: 44px;
  padding: 0.7rem 1.25rem;
  font-size: 0.875rem;
  font-weight: 700;
  border-radius: 8px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  box-sizing: border-box;
}

/* Read-Only Review Section */
.readonly-review-section {
  width: 100%;
  max-width: 100%;
  min-width: 0;
  box-sizing: border-box;
  text-align: left;
  padding-bottom: 2.5rem;
}

.review-section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  margin-bottom: 0.75rem;
  width: 100%;
  box-sizing: border-box;
}

.review-title {
  font-size: 1rem;
  font-weight: 800;
  color: #0f172a;
  margin: 0;
}

.review-count {
  font-size: 0.725rem;
  font-weight: 700;
  background: #f1f5f9;
  color: #64748b;
  padding: 0.2rem 0.55rem;
  border-radius: 12px;
  white-space: nowrap;
}

.review-questions-list {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
  width: 100%;
  max-width: 100%;
  min-width: 0;
  box-sizing: border-box;
}

.review-question-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 1rem 1.15rem;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.03);
  box-sizing: border-box;
  width: 100%;
  max-width: 100%;
  min-width: 0;
}

.review-q-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  margin-bottom: 0.5rem;
  width: 100%;
  box-sizing: border-box;
}

.q-num-pill {
  font-size: 0.725rem;
  font-weight: 800;
  color: #64748b;
  text-transform: uppercase;
}

.q-result-tag {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  font-size: 0.725rem;
  font-weight: 700;
  padding: 0.2rem 0.55rem;
  border-radius: 6px;
  white-space: nowrap;
}

.q-result-tag.tag-correct {
  background: #dcfce7;
  color: #15803d;
}

.q-result-tag.tag-incorrect {
  background: #fee2e2;
  color: #b91c1c;
}

.review-q-text {
  font-size: 0.95rem;
  font-weight: 700;
  color: #0f172a;
  margin: 0 0 0.75rem 0;
  line-height: 1.45;
  width: 100%;
  max-width: 100%;
  min-width: 0;
  box-sizing: border-box;
  overflow-wrap: anywhere;
  word-break: break-word;
}

.review-options-list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin-bottom: 0.65rem;
  width: 100%;
  max-width: 100%;
  min-width: 0;
  box-sizing: border-box;
}

.review-opt-item {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 0.35rem;
  padding: 0.65rem 0.75rem;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  font-size: 0.875rem;
  font-weight: 600;
  color: #334155;
  position: relative;
  box-sizing: border-box;
  width: 100%;
  max-width: 100%;
  min-width: 0;
  overflow-wrap: anywhere;
  word-break: break-word;
}

.review-opt-item.chosen-correct {
  background: #f0fdf4;
  border-color: #86efac;
  color: #166534;
}

.review-opt-item.chosen-wrong {
  background: #fef2f2;
  border-color: #fca5a5;
  color: #991b1b;
}

.review-opt-item.is-correct-target {
  background: #f0fdf4;
  border-color: #86efac;
  border-style: dashed;
  color: #166534;
}

.review-opt-label-row {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  width: 100%;
  max-width: 100%;
  min-width: 0;
  box-sizing: border-box;
  margin-bottom: 0.15rem;
}

.badge-user-choice {
  font-size: 0.675rem;
  font-weight: 800;
  background: #fee2e2;
  color: #b91c1c;
  border: 1px solid #fecaca;
  padding: 0.15rem 0.45rem;
  border-radius: 4px;
  line-height: 1.2;
  width: fit-content;
  max-width: 100%;
  white-space: nowrap;
}

.badge-choice-correct {
  background: #dcfce7;
  color: #15803d;
  border-color: #bbf7d0;
}

.badge-choice-wrong {
  background: #fee2e2;
  color: #b91c1c;
  border-color: #fecaca;
}

.badge-correct-choice {
  font-size: 0.675rem;
  font-weight: 800;
  background: #dcfce7;
  color: #15803d;
  border: 1px solid #bbf7d0;
  padding: 0.15rem 0.45rem;
  border-radius: 4px;
  line-height: 1.2;
  width: fit-content;
  max-width: 100%;
  white-space: nowrap;
}

.review-opt-content {
  display: flex;
  align-items: flex-start;
  gap: 0.55rem;
  width: 100%;
  max-width: 100%;
  min-width: 0;
  box-sizing: border-box;
}

.review-opt-circle {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: #ffffff;
  border: 2px solid #cbd5e1;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  margin-top: 2px;
  box-sizing: border-box;
}

.review-opt-item.chosen-correct .review-opt-circle,
.review-opt-item.is-correct-target .review-opt-circle {
  background: #dcfce7;
  border-color: #16a34a;
}

.review-opt-item.chosen-wrong .review-opt-circle {
  background: #fee2e2;
  border-color: #ef4444;
}

.review-opt-text {
  flex: 1;
  min-width: 0;
  max-width: 100%;
  overflow-wrap: anywhere;
  word-break: break-word;
  line-height: 1.4;
  box-sizing: border-box;
}

.review-feedback-card {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-left: 3px solid #165dfc;
  border-radius: 6px;
  padding: 0.65rem 0.85rem;
  font-size: 0.825rem;
  color: #334155;
  line-height: 1.45;
  width: 100%;
  max-width: 100%;
  min-width: 0;
  box-sizing: border-box;
  overflow-wrap: anywhere;
  word-break: break-word;
  margin-top: 0.5rem;
}

/* Fullscreen Reader Wrapper */
.step-reader-wrapper {
  flex: 1;
  display: flex;
  flex-direction: column;
  width: 100%;
  max-width: 100%;
  margin: 0;
  box-sizing: border-box;
}

/* Responsive adjustments */
@media (min-width: 768px) {
  .module-back-bar,
  .subpage-nav-bar,
  .step-content-card {
    max-width: 680px;
    margin-left: auto;
    margin-right: auto;
  }

  .module-details-container {
    max-width: 680px;
    margin: 0 auto;
    padding: 0.5rem 0 1rem;
  }

  .module-header-card {
    padding: 1.5rem 1.75rem;
    width: 100%;
    max-width: 100%;
    margin: 0;
  }

  .learning-activities-section {
    width: 100%;
    max-width: 100%;
    margin: 0;
    padding: 0;
  }

  .activities-info-card {
    padding: 1.15rem 1.35rem;
  }

  .activities-info-title {
    font-size: 1.15rem;
  }

  .activities-info-desc {
    font-size: 0.9rem;
  }

  .activities-checklist {
    width: 100%;
    max-width: 100%;
    margin: 0;
    padding: 0;
  }

  .activity-card {
    padding: 1.35rem 1.5rem;
    width: 100%;
    max-width: 100%;
    margin: 0;
  }

  .step-content-card {
    padding: 1.75rem 2rem;
  }
}

@media (max-width: 480px) {
  .module-details-container {
    padding: 0 0 0.5rem;
    gap: 0.75rem;
    width: 100%;
    max-width: 100%;
    margin: 0;
  }

  .module-header-card {
    padding: 1rem 1.15rem;
    width: 100%;
    max-width: 100%;
    margin: 0;
  }

  .subpage-nav-bar {
    padding: 1rem 1.15rem;
    width: 100%;
    margin: 0 0 1rem 0;
  }

  .module-main-title,
  .subpage-title-text {
    font-size: 1.15rem;
  }

  .subpage-instruction-text {
    font-size: 0.8125rem;
    line-height: 1.45;
  }

  .learning-activities-section {
    width: 100%;
    max-width: 100%;
    margin: 0;
    padding: 0;
  }

  .activities-info-card {
    padding: 0.9rem 1rem;
    gap: 0.65rem;
  }

  .activities-info-title {
    font-size: 1rem;
  }

  .activities-info-desc {
    font-size: 0.85rem;
  }

  .activities-checklist {
    width: 100%;
    max-width: 100%;
    margin: 0;
    padding: 0;
  }

  .activity-card {
    padding: 1rem 1.15rem;
    width: 100%;
    max-width: 100%;
    margin: 0;
  }

  .step-content-card {
    margin: 0;
    width: 100%;
    max-width: 100%;
    padding: 1.15rem 1rem;
    box-sizing: border-box;
  }

  .step-content-card.results-view-mode {
    padding: 0;
  }

  .results-score-card {
    padding: 0.85rem 1rem;
    gap: 0.65rem;
  }

  .review-question-card {
    padding: 0.85rem 0.95rem;
    border-radius: 10px;
  }

  .review-opt-item {
    padding: 0.55rem 0.65rem;
  }

  .review-q-text {
    font-size: 0.9rem;
  }

  .readonly-review-section {
    padding-bottom: 3.5rem;
  }
}

@media (max-width: 360px) {
  .module-details-container {
    gap: 0.65rem;
    width: 100%;
    max-width: 100%;
    margin: 0;
    padding: 0 0 0.5rem;
  }

  .module-header-card {
    padding: 0.9rem 1rem;
    width: 100%;
    max-width: 100%;
    margin: 0;
  }

  .learning-activities-section {
    width: 100%;
    max-width: 100%;
    margin: 0;
    padding: 0;
  }

  .activities-info-card {
    padding: 0.85rem 0.9rem;
    gap: 0.55rem;
  }

  .activities-info-title {
    font-size: 0.95rem;
  }

  .activities-info-desc {
    font-size: 0.825rem;
  }

  .activities-checklist {
    width: 100%;
    max-width: 100%;
    margin: 0;
    padding: 0;
  }

  .subpage-nav-bar {
    padding: 0.9rem 1rem;
    width: 100%;
    margin: 0 0 0.85rem 0;
  }

  .module-main-title,
  .subpage-title-text {
    font-size: 1.05rem;
  }

  .results-score-card {
    padding: 0.75rem 0.85rem;
  }

  .results-score-badge {
    padding: 0.3rem 0.55rem;
  }

  .results-score-val {
    font-size: 1.15rem;
  }

  .results-score-confirm {
    font-size: 0.775rem;
  }

  .review-question-card {
    padding: 0.75rem 0.85rem;
  }

  .review-opt-item {
    padding: 0.5rem 0.6rem;
  }

  .review-opt-text {
    font-size: 0.825rem;
  }

  .activity-card {
    padding: 0.9rem 1rem;
    width: 100%;
    max-width: 100%;
    margin: 0;
  }

  .card-top-row {
    gap: 0.5rem;
    align-items: flex-start;
  }

  .card-icon-badge {
    width: 28px;
    height: 28px;
    font-size: 0.75rem;
    margin-top: 1px;
  }

  .card-title-group {
    margin-right: 0.35rem;
  }

  .card-activity-title {
    font-size: 0.875rem;
    line-height: 1.3;
  }

  .card-status-col {
    margin-top: 1px;
  }

  .card-status-pill {
    font-size: 0.65rem;
    padding: 0.18rem 0.45rem;
    white-space: nowrap;
  }

  .card-description {
    font-size: 0.785rem;
    margin: 0.35rem 0 0.5rem 0;
  }

  .card-bottom-row {
    padding-top: 0.5rem;
  }

  .card-score-pill {
    font-size: 0.725rem;
    padding: 0.18rem 0.45rem;
  }

  .card-reading-progress,
  .card-submission-meta {
    font-size: 0.725rem;
  }

  .activity-btn {
    min-height: 44px;
    height: 44px;
    padding: 0 1rem;
    font-size: 0.85rem;
  }

  .comparison-grid {
    grid-template-columns: 1fr;
    gap: 0.5rem;
  }

  .activity-title {
    font-size: 0.95rem;
  }

  .activity-upload-section {
    padding-bottom: 0;
  }
}

/* ============================================================ */
/* MODULE DETAILS OVERVIEW (Step-by-Step Checklist Style)       */
/* ============================================================ */
.module-details-container {
  width: 100%;
  max-width: 100%;
  margin: 0;
  padding: 0 0 1.25rem;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.module-header-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 1.15rem 1.25rem;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  box-sizing: border-box;
  width: 100%;
  max-width: 100%;
  margin: 0;
}

.header-titles {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.module-strand-meta-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.45rem;
  margin-bottom: 0.1rem;
}

.module-code-pill {
  display: inline-flex;
  align-items: center;
  padding: 0.15rem 0.5rem;
  border-radius: 9999px;
  background: #eff6ff;
  color: #165dfc;
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.02em;
}

.module-strand-label {
  font-size: 0.8rem;
  font-weight: 600;
  color: #475569;
  line-height: 1.3;
}

.module-main-title {
  font-size: 1.25rem;
  font-weight: 800;
  color: #0f172a;
  line-height: 1.35;
  margin: 0;
  word-break: break-word;
}

.module-dates-box {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 0.7rem 0.85rem;
  margin-top: 0.25rem;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.module-dates-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.65rem;
}

.module-date-item {
  display: flex;
  align-items: flex-start;
  gap: 0.45rem;
  min-width: 0;
}

.module-date-icon {
  color: #475569;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  margin-top: 2px;
}

.module-date-text {
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
  min-width: 0;
}

.module-date-label {
  font-size: 0.72rem;
  font-weight: 600;
  color: #64748b;
  line-height: 1.2;
}

.module-date-value {
  font-size: 0.84rem;
  font-weight: 700;
  color: #0f172a;
  line-height: 1.25;
  overflow-wrap: break-word;
}

.module-deadline-status {
  border-top: 1px solid #e2e8f0;
  padding-top: 0.45rem;
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}

.module-deadline-main {
  font-size: 0.8rem;
  font-weight: 700;
  margin: 0;
  line-height: 1.35;
}

.module-deadline-extra {
  font-size: 0.78rem;
  font-weight: 500;
  margin: 0;
  line-height: 1.35;
}

.module-deadline-status.tone-neutral .module-deadline-main {
  color: #475569;
}

.module-deadline-status.tone-warning .module-deadline-main {
  color: #d97706;
}

.module-deadline-status.tone-expired .module-deadline-main,
.module-deadline-status.tone-expired .module-deadline-extra {
  color: #ef4444;
}

.module-instructions-inline {
  font-size: 0.875rem;
  font-weight: 400;
  color: #475569;
  line-height: 1.55;
  margin: 0.25rem 0 0;
  white-space: pre-line;
  word-break: break-word;
}

.module-instructions-inline :deep(.instruksyon-inline-label) {
  font-weight: 700;
  color: #0f172a;
}

.rich-instructions-content {
  white-space: normal;
  overflow-wrap: break-word;
  word-wrap: break-word;
}

.rich-instructions-content :deep(p) {
  margin: 0 0 0.45rem;
}

.rich-instructions-content :deep(p:last-child) {
  margin-bottom: 0;
}

.rich-instructions-content :deep(ul) {
  margin: 0.35rem 0 0.45rem;
  padding-left: 1.3rem;
  list-style-type: disc;
}

.rich-instructions-content :deep(ol) {
  margin: 0.35rem 0 0.45rem;
  padding-left: 1.3rem;
  list-style-type: decimal;
}

.rich-instructions-content :deep(li) {
  margin-bottom: 0.15rem;
}

.rich-instructions-content :deep(li p) {
  margin: 0;
}

.overview-divider {
  width: 100%;
  height: 1px;
  background-color: #f1f5f9;
  margin: 0.15rem 0;
  border: none;
}

.header-progress-wrap {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

.header-progress-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.header-progress-label {
  font-size: 0.825rem;
  font-weight: 600;
  color: #475569;
}

.header-progress-percent {
  font-size: 0.825rem;
  font-weight: 700;
  color: #165dfc;
}

.header-progress-track {
  width: 100%;
  height: 8px;
  background: #e2e8f0;
  border-radius: 9999px;
  overflow: hidden;
}

.header-progress-fill {
  height: 100%;
  background: #165dfc;
  border-radius: 9999px;
  transition: width 0.3s ease;
}

.learning-activities-section {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
  width: 100%;
  max-width: 100%;
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

.activities-info-card {
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  border-radius: 12px;
  padding: 1rem 1.15rem;
  display: flex;
  align-items: flex-start;
  gap: 0.75rem;
  width: 100%;
  max-width: 100%;
  box-sizing: border-box;
}

.activities-info-icon-wrap {
  color: #165dfc;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  margin-top: 2px;
}

.activities-info-content {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  min-width: 0;
  flex: 1;
  text-align: left;
}

.activities-info-title {
  font-size: 1.05rem;
  font-weight: 800;
  color: #0f172a;
  margin: 0;
  padding: 0;
  line-height: 1.3;
  text-align: left;
}

.activities-info-desc {
  font-size: 0.875rem;
  line-height: 1.5;
  color: #475569;
  margin: 0;
  padding: 0;
  text-align: left;
  word-break: break-word;
}

.activities-checklist {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  width: 100%;
  max-width: 100%;
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

.activity-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 1rem 1.15rem;
  box-sizing: border-box;
  width: 100%;
  max-width: 100%;
  margin: 0;
  transition: border-color 0.2s ease;
  overflow: hidden;
}

.activity-card.is-active-step {
  border: 2px solid #165dfc;
}

.activity-card.is-completed {
  border: 1px solid #e2e8f0;
  background: #ffffff;
}

.activity-card.is-locked {
  border: 1px solid #e2e8f0;
  background: #fbfcfd;
}

.card-top-row {
  display: flex;
  align-items: flex-start;
  gap: 0.65rem;
  width: 100%;
}

.card-icon-badge {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.85rem;
  font-weight: 800;
  flex-shrink: 0;
  background: #f1f5f9;
  color: #64748b;
  margin-top: 1px;
}

.card-icon-badge.badge-active {
  background: #eff6ff;
  color: #165dfc;
}

.card-icon-badge.badge-completed {
  background: #dcfce7;
  color: #16a34a;
}

.card-icon-badge.badge-locked {
  background: #f1f5f9;
  color: #94a3b8;
}

.card-title-group {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  min-width: 0;
  flex: 1 1 auto;
  margin-right: 0.5rem;
}

.card-step-label {
  font-size: 0.6875rem;
  font-weight: 700;
  color: #64748b;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  line-height: 1;
}

.card-activity-title {
  font-size: 0.95rem;
  font-weight: 800;
  color: #0f172a;
  margin: 0;
  line-height: 1.3;
  word-break: normal;
  overflow-wrap: break-word;
}

.card-status-col {
  margin-left: auto;
  flex-shrink: 0;
  align-self: flex-start;
  margin-top: 2px;
}

.card-status-pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 0.7rem;
  font-weight: 700;
  padding: 0.2rem 0.55rem;
  border-radius: 9999px;
  line-height: 1.2;
  white-space: nowrap;
}

.card-status-pill.status-completed {
  background: #f0fdf4;
  color: #16a34a;
  border: 1px solid #bbf7d0;
}

.card-status-pill.status-locked {
  background: #f1f5f9;
  color: #94a3b8;
  border: 1px solid #e2e8f0;
}

.card-status-pill.status-in-progress {
  background: #eff6ff;
  color: #165dfc;
  border: 1px solid #bfdbfe;
}

.card-status-pill.status-ready {
  background: #f8fafc;
  color: #475569;
  border: 1px solid #e2e8f0;
}

.card-description {
  font-size: 0.825rem;
  color: #64748b;
  line-height: 1.4;
  margin: 0.45rem 0 0.65rem 0;
}

.card-bottom-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  border-top: 1px solid #f1f5f9;
  padding-top: 0.65rem;
}

.card-bottom-left {
  display: flex;
  align-items: center;
  min-height: 28px;
  min-width: 0;
}

.card-submission-meta-col {
  flex-wrap: wrap;
  gap: 0.35rem;
}

.card-score-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.785rem;
  color: #15803d;
  background: #f0fdf4;
  border: 1px solid #bbf7d0;
  padding: 0.2rem 0.55rem;
  border-radius: 6px;
  white-space: nowrap;
}

.card-score-pill .score-label {
  font-weight: 600;
  color: #166534;
}

.card-score-pill .score-val {
  font-weight: 800;
  color: #15803d;
}

.card-reading-progress {
  font-size: 0.775rem;
  font-weight: 600;
  color: #165dfc;
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  padding: 0.2rem 0.5rem;
  border-radius: 6px;
  white-space: nowrap;
}

.card-submission-meta {
  font-size: 0.775rem;
  font-weight: 600;
  color: #15803d;
}

.card-review-pill {
  font-size: 0.72rem;
  font-weight: 700;
  padding: 0.18rem 0.5rem;
  border-radius: 6px;
  background: #f0fdf4;
  color: #15803d;
  border: 1px solid #bbf7d0;
}

.card-review-pill.is-reviewed {
  background: #eff6ff;
  color: #165dfc;
  border-color: #bfdbfe;
}

.card-deadline-closed {
  font-size: 0.72rem;
  font-weight: 700;
  color: #ef4444;
}

.card-deadline-date {
  font-size: 0.72rem;
  font-weight: 600;
  color: #64748b;
}

.card-bottom-right {
  margin-left: auto;
  display: flex;
  align-items: center;
}

.activity-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  min-height: 44px;
  height: 44px;
  padding: 0 1.15rem;
  font-size: 0.875rem;
  font-weight: 600;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.15s ease;
  white-space: nowrap;
  font-family: inherit;
  box-sizing: border-box;
  text-decoration: none;
}

.activity-btn.btn-primary {
  background: var(--btn-primary-bg, #165dfc);
  color: #ffffff;
  border: 1.5px solid var(--btn-primary-border, #165dfc);
}

.activity-btn.btn-primary:hover:not(:disabled) {
  background: var(--btn-primary-hover, #1e40af);
  border-color: var(--btn-primary-hover, #1e40af);
}

.activity-btn.btn-locked {
  background: #f1f5f9;
  color: #94a3b8;
  border: 1.5px solid #e2e8f0;
  cursor: not-allowed;
}

@media (max-width: 480px) {
  .module-header-card {
    padding: 1rem 1.15rem;
  }
  .module-main-title {
    font-size: 1.15rem;
  }
  .activities-info-card {
    padding: 0.9rem 1rem;
    gap: 0.65rem;
  }
  .activities-info-title {
    font-size: 1rem;
  }
  .activities-info-desc {
    font-size: 0.85rem;
  }
  .activity-card {
    padding: 1rem 1.15rem;
  }
}

@media (max-width: 360px) {
  .module-header-card,
  .activity-card {
    padding: 0.9rem 1rem;
  }
  .card-icon-badge {
    width: 28px;
    height: 28px;
    font-size: 0.75rem;
  }
  .card-activity-title {
    font-size: 0.875rem;
  }
  .card-status-pill {
    font-size: 0.65rem;
    padding: 0.18rem 0.45rem;
  }
  .card-description {
    font-size: 0.785rem;
  }
  .activity-btn {
    padding: 0 0.9rem;
    font-size: 0.84rem;
  }
}

.subpage-title-counter-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.question-counter-pill {
  font-size: 0.85rem;
  font-weight: 800;
  color: #165dfc;
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  padding: 0.25rem 0.65rem;
  border-radius: 9999px;
  white-space: nowrap;
  flex-shrink: 0;
}

.dropzone-title-text {
  font-size: 1rem;
  font-weight: 800;
  color: #0b1e36;
  margin-bottom: 0.15rem;
}

.files-subhint {
  font-size: 0.8rem;
  color: #64748b;
  margin: -0.25rem 0 0.65rem;
}

.action-helper-text {
  font-size: 0.8rem;
  color: #64748b;
  text-align: center;
  margin: 0.45rem 0 0;
  line-height: 1.4;
}

.btn-unsubmit-outline {
  width: 100%;
  min-height: 48px;
  padding: 0.75rem 1.25rem;
  background: #ffffff;
  color: #165dfc;
  border: 1.5px solid var(--btn-primary-border, #165dfc);
  border-radius: 12px;
  font-size: 0.95rem;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background-color 0.15s ease;
  -webkit-tap-highlight-color: transparent;
}

.btn-unsubmit-outline:hover:not(:disabled) {
  background: #eff6ff;
}

.btn-unsubmit-outline:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}

.no-file-modal-box {
  text-align: center;
}

.no-file-modal-actions,
.centered-modal-actions {
  justify-content: center;
}

.centered-modal-actions .modal-btn {
  min-width: 112px;
}

.warning-icon-circle {
  width: 52px;
  height: 52px;
  margin: 0 auto 0.75rem;
  border-radius: 50%;
  background: #fffbeb;
  border: 1.5px solid #fde68a;
  display: flex;
  align-items: center;
  justify-content: center;
}

.modal-primary-btn {
  background: var(--btn-primary-bg, #165dfc);
  color: #ffffff;
  border: none;
}

.modal-primary-btn:hover:not(:disabled) {
  background: var(--btn-primary-hover, #1e40af);
}

.translate-action-row {
  margin-top: 0.55rem;
  margin-bottom: 0.5rem;
}

.bisaya-translation-box {
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  border-radius: 10px;
  padding: 0.7rem 0.85rem;
  font-size: 0.925rem;
  color: #0b1e36;
  line-height: 1.5;
  white-space: pre-line;
  overflow-wrap: break-word;
  word-break: break-word;
  margin-bottom: 0.75rem;
}

.opt-text-stack {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  flex: 1;
  min-width: 0;
  text-align: left;
}

.opt-bisaya-sub {
  font-size: 0.82rem;
  font-weight: 500;
  color: #475569;
  line-height: 1.35;
}

.assessment-instructions-text {
  text-align: left;
  font-weight: 400;
}

.assessment-instructions-text :deep(.instruksyon-inline-label) {
  font-weight: 700;
  color: #0b1e36;
}
</style>
