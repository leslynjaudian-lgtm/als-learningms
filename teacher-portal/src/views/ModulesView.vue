<template>
  <div class="page-container modules-page">
    <!-- Standardized Page Header -->
    <PageHeader
      title="Modules"
      :breadcrumbs="[
        { label: 'Dashboard', to: '/dashboard' },
        { label: 'Modules', to: '/dashboard/modules' },
        { label: activeLevel },
      ]"
    >
      <template #description>
        View and manage learning modules for <strong>{{ activeLevel }}</strong>.
      </template>

      <template #actions>
        <button
          v-if="!isCreatingModule && hasActiveAssignment"
          type="button"
          class="btn btn-primary btn-upload-module"
          @click="startModuleCreation"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <line x1="12" y1="5" x2="12" y2="19"/>
            <line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
          <span>Upload Module</span>
        </button>

        <button
          v-else-if="isCreatingModule"
          type="button"
          class="btn btn-secondary"
          @click="cancelModuleCreation"
        >
          Cancel
        </button>
      </template>
    </PageHeader>

    <!-- VIEW 1: LEARNING FEED (Main Content when not creating) -->
    <div v-if="!isCreatingModule" class="learning-feed-container">
      <!-- Loading State -->
      <div v-if="loading" class="state-container">
        <div class="state-icon-circle">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="animate-spin">
            <line x1="12" y1="2" x2="12" y2="6"/>
            <line x1="12" y1="18" x2="12" y2="22"/>
            <line x1="4.93" y1="4.93" x2="7.76" y2="7.76"/>
            <line x1="16.24" y1="16.24" x2="19.07" y2="19.07"/>
            <line x1="2" y1="12" x2="6" y2="12"/>
            <line x1="18" y1="12" x2="22" y2="12"/>
            <line x1="4.93" y1="19.07" x2="7.76" y2="16.24"/>
            <line x1="16.24" y1="7.76" x2="19.07" y2="4.93"/>
          </svg>
        </div>
        <h3 class="state-title">Loading learning modules...</h3>
      </div>

      <!-- Empty State -->
      <div v-else-if="!hasActiveAssignment" class="state-container empty-feed-card">
        <h3 class="empty-title">No Active Assignment</h3>
        <p class="empty-desc">Your account is active, but you have not been assigned to a Learning Center or ALS Level for the current school year. Please contact your ALS District Coordinator.</p>
      </div>

      <div v-else-if="modules.length === 0" class="state-container empty-feed-card">
        <div class="empty-graphic-wrapper">
          <svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="#93c5fd" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/>
            <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>
          </svg>
        </div>
        <h3 class="empty-title">No modules available for {{ activeLevel }} yet.</h3>
        <p class="empty-desc">You haven't uploaded or created any modules for {{ activeLevel }} yet. Click "+ Upload Module" to create your first learning package.</p>
        <button type="button" class="btn btn-primary" style="margin-top: 1.25rem;" @click="startModuleCreation">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <line x1="12" y1="5" x2="12" y2="19"/>
            <line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
          <span>Upload Module</span>
        </button>
      </div>

      <!-- Learning Feed List -->
      <div v-else class="modules-feed-wrapper">
        <!-- Module Filters: All / Recent / Older (Right-aligned directly below Upload Module button) -->
        <div class="modules-filter-row">
          <div class="modules-filter-tabs">
            <button
              type="button"
              class="module-filter-btn"
              :class="{ active: activeFilter === 'all' }"
              @click="activeFilter = 'all'"
            >
              <span>All</span>
              <span class="tab-count">{{ filterCounts.all }}</span>
            </button>
            <button
              type="button"
              class="module-filter-btn"
              :class="{ active: activeFilter === 'recent' }"
              @click="activeFilter = 'recent'"
            >
              <span>Recent</span>
              <span class="tab-count">{{ filterCounts.recent }}</span>
            </button>
            <button
              type="button"
              class="module-filter-btn"
              :class="{ active: activeFilter === 'older' }"
              @click="activeFilter = 'older'"
            >
              <span>Older</span>
              <span class="tab-count">{{ filterCounts.older }}</span>
            </button>
            <button
              type="button"
              class="module-filter-btn"
              :class="{ active: activeFilter === 'archived' }"
              @click="activeFilter = 'archived'"
            >
              <span>Archived</span>
              <span class="tab-count">{{ filterCounts.archived }}</span>
            </button>
          </div>
        </div>

        <div class="feed-header-info">
          <span class="feed-count-text">
            Showing <strong>{{ filteredModules.length }}</strong>
            {{ activeFilter === 'archived' ? 'archived' : 'published' }}
            {{ filteredModules.length === 1 ? 'module' : 'modules' }} ({{ activeLevel }})
          </span>
        </div>

        <!-- Empty Filter State when no modules match the active filter -->
        <div v-if="filteredModules.length === 0" class="state-container empty-feed-card empty-filter-state">
          <div class="empty-graphic-wrapper">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/>
              <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>
            </svg>
          </div>
          <h3 class="empty-title">
            {{
              activeFilter === 'archived'
                ? 'No archived modules found'
                : activeFilter === 'recent'
                  ? 'No recent modules found'
                  : activeFilter === 'older'
                    ? 'No older modules found'
                    : 'No active modules found'
            }}
          </h3>
          <p class="empty-desc">
            {{
              activeFilter === 'archived'
                ? 'There are no archived modules for ' + activeLevel + '.'
                : activeFilter === 'recent'
                  ? 'There are no modules uploaded within the last 2 days for ' + activeLevel + '.'
                  : activeFilter === 'older'
                    ? 'There are no modules uploaded 3 or more days ago for ' + activeLevel + '.'
                    : 'All modules for ' + activeLevel + ' are currently archived.'
            }}
          </p>
          <button type="button" class="btn btn-secondary" style="margin-top: 1rem;" @click="activeFilter = 'all'">
            Show All Modules
          </button>
        </div>

        <div v-else class="learning-feed-list">
          <div
            v-for="item in filteredModules"
            :key="item.id"
            class="feed-card-item is-clickable"
            title="Click this to open the uploaded module."
            @click="openModuleDetails(item.id)"
          >
            <!-- Module Thumbnail (First page of uploaded PDF) -->
            <ModuleThumbnail
              :file-url="item.fileUrl"
              :cover-image-url="item.coverImageUrl"
              :title="item.title"
              :module-id="item.id"
            />

            <!-- Feed Content -->
            <div class="feed-info-content">
              <div class="feed-badge-row">
                <span class="feed-status-badge" :class="{ 'is-archived': isModuleArchived(item) }">
                  <span class="status-dot"></span>
                  {{ isModuleArchived(item) ? 'Archived' : (item.status || 'Published') }}
                </span>
                <span v-if="item.code" class="feed-code-tag">{{ item.code }}</span>
                <span class="feed-strand-tag">{{ item.strand }}</span>
                <span class="feed-level-pill">{{ item.level }}</span>
              </div>

              <h2 class="feed-card-title">{{ item.title }}</h2>

              <p v-if="getPlainInstructionsPreview(item)" class="feed-card-desc">
                {{ getPlainInstructionsPreview(item) }}
              </p>

              <div class="feed-meta-bottom">
                <span class="feed-author-name">Created by {{ item.teacherName || item.author || teacherName || 'Teacher' }}</span>
                <span class="meta-dot">&bull;</span>
                <span class="feed-date-text">{{ formatDisplayDate(item.createdAt || item.date) }}</span>
                <span v-if="item.learningCenter" class="meta-dot">&bull;</span>
                <span v-if="item.learningCenter" class="feed-clc-text">{{ item.learningCenter }}</span>
                <span v-if="item.dateStarted && item.dateEnded" class="meta-dot">&bull;</span>
                <span v-if="item.dateStarted && item.dateEnded" class="feed-duration-text">
                  Duration: {{ formatDisplayDate(item.dateStarted) }} &ndash; {{ formatDisplayDate(item.dateEnded) }}
                </span>
              </div>
            </div>

            <!-- Feed Card Right Actions / File Info -->
            <div class="feed-card-actions">
              <button
                v-if="item.fileUrl"
                type="button"
                class="btn-view-material"
                title="View Learning Material"
                :disabled="openingMaterialId === item.id"
                @click.stop="handleOpenModuleMaterial(item)"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                  <polyline points="14 2 14 8 20 8"/>
                  <line x1="16" y1="13" x2="8" y2="13"/>
                  <line x1="16" y1="17" x2="8" y2="17"/>
                  <polyline points="10 9 9 9 8 9"/>
                </svg>
                <span>{{ openingMaterialId === item.id ? 'Opening...' : 'Material' }}</span>
              </button>

              <button
                type="button"
                class="btn-module-chevron"
                title="Open Module Details"
                aria-label="Open Module Details"
                @click.stop="openModuleDetails(item.id)"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <polyline points="9 18 15 12 9 6"/>
                </svg>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- VIEW 2: CREATE MODULE WIZARD (When + Upload Module is clicked) -->
    <div v-else class="creation-wizard-card">
      <!-- Wizard Stepper Header -->
      <div class="wizard-stepper-header">
        <div
          v-for="(step, idx) in wizardSteps"
          :key="step.key"
          class="wizard-step-node"
          :class="{ active: currentStepIndex === idx, completed: currentStepIndex > idx }"
        >
          <div class="step-badge">{{ idx + 1 }}</div>
          <div class="step-text">
            <span class="step-label">Step {{ idx + 1 }}</span>
            <span class="step-title">{{ step.title }}</span>
          </div>
          <div v-if="idx < wizardSteps.length - 1" class="step-divider"></div>
        </div>
      </div>

      <!-- Wizard Body -->
      <div ref="wizardBodyRef" class="wizard-body-content">
        <!-- STEP 1: MODULE INFORMATION -->
        <div v-if="currentStepIndex === 0" class="step-form-pane">
          <div class="pane-header-info">
            <h3>Step 1: Module Information</h3>
            <p>Define the title, instructions, target ALS level, learning strand, learning center, learning strand code, and learner assignments.</p>
          </div>

          <div class="form-grid-2">
            <!-- ROW 1 — FULL WIDTH: Module Title * -->
            <div class="field-item full-width">
              <label class="field-lbl" for="step1-title">Module Title <span class="req">*</span></label>
              <input
                id="step1-title"
                v-model="newModule.title"
                type="text"
                class="field-input-box"
                :class="{ 'field-has-error': Boolean(step1Errors.title) }"
                placeholder="e.g., Communication Skills: Reading Comprehension"
                required
                @input="clearStep1Error('title')"
              />
              <span v-if="step1Errors.title" class="field-error-text">{{ step1Errors.title }}</span>
            </div>

            <!-- ROW 2 — FULL WIDTH: Instructions -->
            <div class="field-item full-width">
              <label class="field-lbl">Instructions</label>
              <InstructionsRichEditor
                v-model="newModule.instructions"
                placeholder="Enter instructions or directions for this module..."
              />
            </div>

            <!-- ROW 1 — TWO COLUMNS: Target ALS Level * | Learning Strand * -->
            <div class="field-item">
              <label class="field-lbl">Target ALS Level <span class="req">*</span></label>
              <div class="locked-level-box">
                <LockedFieldTooltip message="This field cannot be edited.">
                  <input
                    type="text"
                    :value="activeLevel"
                    class="field-input-box is-locked"
                    readonly
                    title="This field cannot be edited."
                  />
                </LockedFieldTooltip>
                <span class="locked-level-badge">Locked to {{ activeLevel }}</span>
              </div>
            </div>

            <div class="field-item">
              <label class="field-lbl" for="step1-learning-strand">Learning Strand <span class="req">*</span></label>
              <select
                id="step1-learning-strand"
                v-model="newModule.learningAreaId"
                class="field-select-box"
                :class="{ 'field-has-error': Boolean(step1Errors.learningAreaId) }"
                required
                @change="onLearningStrandChange"
              >
                <option value="" disabled>
                  {{ loadingLearningAreas ? 'Loading Learning Strands...' : 'Select Learning Strand' }}
                </option>
                <option v-for="area in activeLearningAreas" :key="area.id" :value="area.id">
                  {{ area.name }}
                </option>
              </select>
              <span v-if="step1Errors.learningAreaId" class="field-error-text">{{ step1Errors.learningAreaId }}</span>
            </div>

            <!-- ROW 2 — TWO COLUMNS: Learning Center * | Learning Strand Code * -->
            <div class="field-item">
              <label class="field-lbl" for="step1-learning-center">Learning Center <span class="req">*</span></label>
              <div v-if="availableLearningCenters.length === 1" class="locked-level-box">
                <LockedFieldTooltip message="This field cannot be edited.">
                  <input
                    id="step1-learning-center"
                    type="text"
                    :value="availableLearningCenters[0].name"
                    class="field-input-box is-locked"
                    readonly
                    title="This field cannot be edited."
                  />
                </LockedFieldTooltip>
                <span class="locked-level-badge">Locked to your assigned Learning Center</span>
              </div>
              <div v-else-if="availableLearningCenters.length === 0" class="locked-level-box">
                <input
                  id="step1-learning-center"
                  type="text"
                  :value="loadingCurrentCenters ? 'Loading assigned Learning Center...' : 'No active Learning Center assigned'"
                  class="field-input-box is-locked field-has-error"
                  readonly
                />
                <span v-if="!loadingCurrentCenters" class="field-error-text">
                  {{ step1Errors.learningCenterId || 'No active Community Learning Center assignment found for the current school year. Please contact your administrator.' }}
                </span>
              </div>
              <template v-else>
                <select
                  id="step1-learning-center"
                  v-model="newModule.learningCenterId"
                  class="field-select-box"
                  :class="{ 'field-has-error': Boolean(step1Errors.learningCenterId) }"
                  required
                  @change="clearStep1Error('learningCenterId')"
                >
                  <option value="" disabled>Select Assigned Learning Center</option>
                  <option v-for="c in availableLearningCenters" :key="c.id" :value="c.id">
                    {{ c.name }}
                  </option>
                </select>
                <span v-if="step1Errors.learningCenterId" class="field-error-text">{{ step1Errors.learningCenterId }}</span>
              </template>
            </div>

            <div class="field-item">
              <label class="field-lbl">Learning Strand Code <span class="req">*</span></label>
              <LockedFieldTooltip message="This field cannot be edited.">
                <input
                  type="text"
                  :value="displayedLearningStrandCode"
                  class="field-input-box is-readonly"
                  readonly
                  title="This field cannot be edited."
                />
              </LockedFieldTooltip>
            </div>

            <!-- ROW 3 — FULL WIDTH: Assign Module To * -->
            <div
              id="step1-assign-learners"
              class="field-item full-width"
              :class="{ 'assign-has-error': Boolean(step1Errors.learners) }"
            >
              <AssignModuleToDropdown
                v-model:is-all-learners="newModule.isAllLearners"
                v-model:selected-learner-ids="newModule.selectedLearnerIds"
                :eligible-learners="eligibleLearners"
                :active-level="activeLevel"
                :center-name="currentSelectedCenterName"
                label-id="assign-module-label"
              />
              <span v-if="step1Errors.learners" class="field-error-text">{{ step1Errors.learners }}</span>
            </div>

            <!-- ROW 5 — TWO COLUMNS: Date Started * | Date Ended * -->
            <div class="field-item">
              <label class="field-lbl" for="step1-date-started">Date Started <span class="req">*</span></label>
              <input
                id="step1-date-started"
                v-model="newModule.dateStarted"
                type="date"
                class="field-input-box"
                :class="{ 'field-has-error': Boolean(step1Errors.dateStarted) }"
                required
                @input="onDateStartedChange"
              />
              <span v-if="step1Errors.dateStarted" class="field-error-text">{{ step1Errors.dateStarted }}</span>
            </div>

            <div class="field-item">
              <label class="field-lbl" for="step1-date-ended">Date Ended <span class="req">*</span></label>
              <input
                id="step1-date-ended"
                v-model="newModule.dateEnded"
                type="date"
                class="field-input-box"
                :class="{ 'field-has-error': Boolean(step1Errors.dateEnded || dateRangeError) }"
                :min="newModule.dateStarted || undefined"
                required
                @input="clearStep1Error('dateEnded')"
              />
              <span v-if="step1Errors.dateEnded || dateRangeError" class="field-error-text">
                {{ step1Errors.dateEnded || dateRangeError }}
              </span>
            </div>
          </div>
        </div>

        <!-- STEP 2: PRE-TEST (Assessment) -->
        <div v-else-if="currentStepIndex === 1" class="step-form-pane">
          <div class="pane-header-info">
            <h3>Step 2: Pre-Test (Assessment)</h3>
            <p>Add multiple-choice questions to assess learners' prior knowledge before the module. Click the circle beside the correct answer and provide feedback for both correct and incorrect answers.</p>
          </div>

          <div class="assessment-instructions-block">
            <label class="field-lbl">Instructions</label>
            <InstructionsRichEditor
              v-model="newModule.preTestInstructions"
              placeholder="Enter instructions for the pre-test..."
            />
          </div>

          <!-- Pre-Test Questions List -->
          <div id="preTest-questions-list" class="gf-questions-container">
            <span v-if="step2ListError" class="field-error-text">{{ step2ListError }}</span>
            <div
              v-for="(q, qIdx) in newModule.preTest"
              :key="q.uid || qIdx"
              :id="`preTest-q-card-${qIdx}`"
              :data-question-uid="q.uid || `preTest-${qIdx}`"
              class="gf-question-card"
              :class="{ 'gf-card-has-error': hasQuestionErrors(q) }"
            >
              <!-- Question Input Row -->
              <div class="gf-question-row">
                <span class="gf-question-number">{{ qIdx + 1 }}.</span>
                <input
                  :id="`preTest-q-prompt-${qIdx}`"
                  v-model="q.prompt"
                  type="text"
                  class="gf-question-input"
                  :class="{ 'field-has-error': Boolean(q.validationErrors?.prompt) }"
                  placeholder="Type question here."
                  @input="clearQuestionPromptError(q)"
                />
              </div>
              <span v-if="q.validationErrors?.prompt" class="field-error-text gf-inline-err">
                {{ q.validationErrors.prompt }}
              </span>

              <!-- Vertical Multiple-Choice Options List -->
              <div class="gf-options-list">
                <div
                  v-for="(choice, cIdx) in q.choices"
                  :key="cIdx"
                  class="gf-option-item-wrap"
                >
                  <div
                    class="gf-option-row"
                    :class="{
                      'is-correct-choice': q.correctAnswer === cIdx
                    }"
                  >
                    <input
                      type="radio"
                      class="gf-option-radio"
                      :name="`pretest-correct-${q.uid || qIdx}`"
                      :value="cIdx"
                      :checked="q.correctAnswer === cIdx"
                      title="Click circle to select as correct answer"
                      @change="selectCorrectAnswer(q, cIdx, 'preTest')"
                    />
                    <input
                      :id="`option-input-preTest-${q.uid || qIdx}-${cIdx}`"
                      :ref="(el) => setOptionInputRef(`preTest-${q.uid || qIdx}-${cIdx}`, el)"
                      v-model="q.choices[cIdx]"
                      type="text"
                      class="gf-option-input"
                      :class="{ 'field-has-error': Boolean(q.validationErrors?.choices?.[cIdx]) }"
                      placeholder="Type option here."
                      @input="clearQuestionChoiceError(q, cIdx)"
                    />
                    <span
                      v-if="q.correctAnswer === cIdx"
                      class="gf-correct-tag"
                    >
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                        <polyline points="20 6 9 17 4 12"/>
                      </svg>
                      <span>Correct</span>
                    </span>
                    <button
                      type="button"
                      class="gf-remove-option-btn"
                      title="Remove option"
                      aria-label="Remove option"
                      @click="removeOptionFromQuestion(q, cIdx, 'preTest')"
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <line x1="18" y1="6" x2="6" y2="18"/>
                        <line x1="6" y1="6" x2="18" y2="18"/>
                      </svg>
                    </button>
                  </div>
                  <span v-if="q.validationErrors?.choices?.[cIdx]" class="field-error-text gf-inline-err">
                    {{ q.validationErrors.choices[cIdx] }}
                  </span>
                </div>
              </div>
              <span v-if="q.validationErrors?.choicesCount" class="field-error-text gf-inline-err">
                {{ q.validationErrors.choicesCount }}
              </span>
              <span v-if="q.validationErrors?.emptyChoices" class="field-error-text gf-inline-err">
                {{ q.validationErrors.emptyChoices }}
              </span>
              <span v-if="q.validationErrors?.duplicateChoice" class="field-error-text gf-inline-err">
                {{ q.validationErrors.duplicateChoice }}
              </span>
              <span v-if="q.validationErrors?.correctAnswer" class="field-error-text gf-inline-err">
                {{ q.validationErrors.correctAnswer }}
              </span>

              <!-- Add Option Control -->
              <div class="gf-add-option-row">
                <span class="gf-radio-deco" aria-hidden="true"></span>
                <button
                  type="button"
                  class="gf-add-option-btn"
                  @click="addOptionToQuestion(q, 'preTest')"
                >
                  Add option
                </button>
              </div>

              <!-- Inline Feedback Section (Correct Answer & Incorrect Answer Feedback) -->
              <div
                v-if="isFeedbackVisible(q)"
                :id="`feedback-panel-${q.uid || qIdx}`"
                class="gf-inline-feedback-container"
              >
                <div class="gf-inline-feedback-header">
                  <span class="gf-inline-feedback-title">Question Feedback</span>
                  <div class="gf-inline-feedback-actions">
                    <button
                      type="button"
                      class="gf-feedback-save-btn"
                      title="Save question feedback"
                      @click="saveQuestionFeedback(q)"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      class="gf-feedback-close-btn"
                      title="Close Feedback"
                      aria-label="Close Feedback"
                      @click="closeQuestionFeedback(q)"
                    >
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <line x1="18" y1="6" x2="6" y2="18"/>
                        <line x1="6" y1="6" x2="18" y2="18"/>
                      </svg>
                    </button>
                  </div>
                </div>

                <div v-if="q.feedbackError" class="gf-feedback-error-msg" role="alert">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                    <circle cx="12" cy="12" r="10"/>
                    <line x1="12" y1="8" x2="12" y2="12"/>
                    <line x1="12" y1="16" x2="12.01" y2="16"/>
                  </svg>
                  <span>{{ q.feedbackError }}</span>
                </div>

                <div class="gf-feedback-field">
                  <div class="gf-feedback-field-header">
                    <label class="gf-feedback-label">
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" class="gf-feedback-icon correct">
                        <polyline points="20 6 9 17 4 12"/>
                      </svg>
                      <span>Correct Answer Feedback</span>
                    </label>
                    <span class="gf-feedback-helper-text">Feedback displayed when the learner selects the correct answer.</span>
                  </div>
                  <textarea
                    :id="`feedback-correct-${q.uid || qIdx}`"
                    v-model="q.correctFeedback"
                    rows="2"
                    class="gf-feedback-input"
                    placeholder="e.g. Great job! That's correct."
                    @input="q.feedbackError = ''"
                  ></textarea>
                </div>

                <div class="gf-feedback-field">
                  <div class="gf-feedback-field-header">
                    <label class="gf-feedback-label">
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" class="gf-feedback-icon incorrect">
                        <line x1="18" y1="6" x2="6" y2="18"/>
                        <line x1="6" y1="6" x2="18" y2="18"/>
                      </svg>
                      <span>Incorrect Answer Feedback</span>
                    </label>
                    <span class="gf-feedback-helper-text">Feedback displayed when the learner selects an incorrect answer.</span>
                  </div>
                  <textarea
                    v-model="q.incorrectFeedback"
                    rows="2"
                    class="gf-feedback-input"
                    placeholder="e.g. Review page 5 of the module for the correct explanation."
                    @input="q.feedbackError = ''"
                  ></textarea>
                </div>
              </div>

              <!-- Question Card Footer: Add feedback answer & Delete -->
              <div class="gf-card-footer">
                <div class="gf-footer-left">
                  <button
                    type="button"
                    class="gf-add-feedback-btn"
                    :class="{
                      'has-feedback': q.correctFeedback?.trim() || q.incorrectFeedback?.trim(),
                      'is-open': isFeedbackVisible(q),
                      'gf-feedback-btn-error': Boolean(q.validationErrors?.correctFeedback || q.validationErrors?.incorrectFeedback)
                    }"
                    @click="toggleQuestionFeedback(q, qIdx)"
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
                    </svg>
                    <span>Add feedback answer</span>
                  </button>
                  <span
                    v-if="q.feedbackSavedMessage && !isFeedbackVisible(q)"
                    class="gf-feedback-saved-badge"
                    role="status"
                  >
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                      <polyline points="20 6 9 17 4 12"/>
                    </svg>
                    <span>{{ q.feedbackSavedMessage }}</span>
                  </span>
                </div>

                <div class="gf-footer-right">
                  <button
                    type="button"
                    class="gf-delete-q-btn"
                    title="Delete question"
                    @click="removeQuestion('preTest', qIdx)"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <polyline points="3 6 5 6 21 6"/>
                      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                    </svg>
                    <span>Delete</span>
                  </button>
                </div>
              </div>
              <div
                v-if="q.validationErrors?.correctFeedback || q.validationErrors?.incorrectFeedback"
                class="gf-feedback-validation-list"
              >
                <span v-if="q.validationErrors?.correctFeedback" class="field-error-text">
                  {{ q.validationErrors.correctFeedback }}
                </span>
                <span v-if="q.validationErrors?.incorrectFeedback" class="field-error-text">
                  {{ q.validationErrors.incorrectFeedback }}
                </span>
              </div>
            </div>
          </div>

          <!-- Bottom Bar: Total Questions on Left, + Add Question on Right -->
          <div class="gf-questions-bottom-bar">
            <div class="gf-total-questions">
              Total Questions: <strong>{{ newModule.preTest.length }}</strong>
            </div>
            <button
              type="button"
              class="gf-btn-add-question"
              @click="addBlankQuestion('preTest')"
            >
              + Add Question
            </button>
          </div>
        </div>

        <!-- STEP 3: LEARNING MODULE (PDF / DOCX Upload with replace & remove) -->
        <div v-else-if="currentStepIndex === 2" class="step-form-pane">
          <div class="pane-header-info">
            <h3>Step 3: Learning Module Files</h3>
            <p>Upload your instructional material file (PDF or DOCX). This will be linked to the module record.</p>
          </div>

          <!-- File Upload Dropzone -->
          <div
            class="dropzone-box"
            :class="{ 'has-file': newModule.uploadedFile }"
            @dragover.prevent
            @drop.prevent="handleFileDrop"
          >
            <input
              ref="fileInputRef"
              type="file"
              accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              style="display: none;"
              @change="handleFileInputChange"
            />

            <!-- Empty Dropzone State -->
            <div v-if="!newModule.uploadedFile" class="dropzone-empty-state" @click="triggerFileInput">
              <div class="upload-icon-circle">
                <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                  <polyline points="17 8 12 3 7 8"/>
                  <line x1="12" y1="3" x2="12" y2="15"/>
                </svg>
              </div>
              <p class="dropzone-title">Click to select or drag &amp; drop file here</p>
              <p class="dropzone-types">Supported Formats: PDF, DOCX (up to 50MB)</p>
            </div>

            <!-- Attached File State with Replace and Remove -->
            <div v-else class="file-attached-preview">
              <div class="file-meta-icon" :class="`type-${newModule.fileType.toLowerCase()}`">
                {{ newModule.fileType }}
              </div>
              <div class="file-meta-info">
                <span class="file-meta-name">{{ newModule.fileName }}</span>
                <span class="file-meta-size">{{ newModule.fileSize }} &bull; Ready to publish</span>
              </div>
              <div class="file-meta-actions">
                <button type="button" class="btn-replace-file" :disabled="isSubmitting" @click="triggerFileInput">
                  Replace File
                </button>
                <button type="button" class="btn-remove-file" :disabled="isSubmitting" @click="removeSelectedFile">
                  Remove File
                </button>
              </div>
            </div>
          </div>

          <div v-if="step3FileError" class="wizard-submit-error" role="alert" style="margin-top: 12px;">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="12" cy="12" r="10"/>
              <line x1="12" y1="8" x2="12" y2="12"/>
              <line x1="12" y1="16" x2="12.01" y2="16"/>
            </svg>
            <span>{{ step3FileError }}</span>
          </div>
        </div>

        <!-- STEP 4: POST-TEST -->
        <div v-else-if="currentStepIndex === 3" class="step-form-pane">
          <div class="pane-header-info">
            <div class="pane-header-title-bar">
              <h3>Step 4: Post-Test</h3>
              <button
                type="button"
                class="btn-duplicate-pretest"
                :disabled="!hasValidPreTestQuestions"
                :title="!hasValidPreTestQuestions ? 'No Pre-Test questions available to duplicate.' : 'Duplicate all questions created in Step 2: Pre-Test'"
                @click="handleDuplicateClick"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
                  <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
                </svg>
                <span>Duplicate from Pre-Test</span>
              </button>
            </div>
            <p>Add multiple-choice questions to assess what learners have learned after completing the module. Click the circle beside the correct answer and provide feedback for both correct and incorrect answers.</p>
          </div>

          <div class="assessment-instructions-block">
            <label class="field-lbl">Instructions</label>
            <InstructionsRichEditor
              v-model="newModule.postTestInstructions"
              placeholder="Enter instructions for the post-test..."
            />
          </div>

          <!-- Post-Test Questions List -->
          <div id="postTest-questions-list" class="gf-questions-container">
            <span v-if="step4ListError" class="field-error-text">{{ step4ListError }}</span>
            <div
              v-for="(q, qIdx) in newModule.postTest"
              :key="q.uid || qIdx"
              :id="`postTest-q-card-${qIdx}`"
              :data-question-uid="q.uid || `postTest-${qIdx}`"
              class="gf-question-card"
              :class="{ 'gf-card-has-error': hasQuestionErrors(q) }"
            >
              <!-- Question Input Row -->
              <div class="gf-question-row">
                <span class="gf-question-number">{{ qIdx + 1 }}.</span>
                <input
                  :id="`postTest-q-prompt-${qIdx}`"
                  v-model="q.prompt"
                  type="text"
                  class="gf-question-input"
                  :class="{ 'field-has-error': Boolean(q.validationErrors?.prompt) }"
                  placeholder="Type question here."
                  @input="clearQuestionPromptError(q)"
                />
              </div>
              <span v-if="q.validationErrors?.prompt" class="field-error-text gf-inline-err">
                {{ q.validationErrors.prompt }}
              </span>

              <!-- Vertical Multiple-Choice Options List -->
              <div class="gf-options-list">
                <div
                  v-for="(choice, cIdx) in q.choices"
                  :key="cIdx"
                  class="gf-option-item-wrap"
                >
                  <div
                    class="gf-option-row"
                    :class="{
                      'is-correct-choice': q.correctAnswer === cIdx
                    }"
                  >
                    <input
                      type="radio"
                      class="gf-option-radio"
                      :name="`posttest-correct-${q.uid || qIdx}`"
                      :value="cIdx"
                      :checked="q.correctAnswer === cIdx"
                      title="Click circle to select as correct answer"
                      @change="selectCorrectAnswer(q, cIdx, 'postTest')"
                    />
                    <input
                      :id="`option-input-postTest-${q.uid || qIdx}-${cIdx}`"
                      :ref="(el) => setOptionInputRef(`postTest-${q.uid || qIdx}-${cIdx}`, el)"
                      v-model="q.choices[cIdx]"
                      type="text"
                      class="gf-option-input"
                      :class="{ 'field-has-error': Boolean(q.validationErrors?.choices?.[cIdx]) }"
                      placeholder="Type option here."
                      @input="clearQuestionChoiceError(q, cIdx)"
                    />
                    <span
                      v-if="q.correctAnswer === cIdx"
                      class="gf-correct-tag"
                    >
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                        <polyline points="20 6 9 17 4 12"/>
                      </svg>
                      <span>Correct</span>
                    </span>
                    <button
                      type="button"
                      class="gf-remove-option-btn"
                      title="Remove option"
                      aria-label="Remove option"
                      @click="removeOptionFromQuestion(q, cIdx, 'postTest')"
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <line x1="18" y1="6" x2="6" y2="18"/>
                        <line x1="6" y1="6" x2="18" y2="18"/>
                      </svg>
                    </button>
                  </div>
                  <span v-if="q.validationErrors?.choices?.[cIdx]" class="field-error-text gf-inline-err">
                    {{ q.validationErrors.choices[cIdx] }}
                  </span>
                </div>
              </div>
              <span v-if="q.validationErrors?.choicesCount" class="field-error-text gf-inline-err">
                {{ q.validationErrors.choicesCount }}
              </span>
              <span v-if="q.validationErrors?.emptyChoices" class="field-error-text gf-inline-err">
                {{ q.validationErrors.emptyChoices }}
              </span>
              <span v-if="q.validationErrors?.duplicateChoice" class="field-error-text gf-inline-err">
                {{ q.validationErrors.duplicateChoice }}
              </span>
              <span v-if="q.validationErrors?.correctAnswer" class="field-error-text gf-inline-err">
                {{ q.validationErrors.correctAnswer }}
              </span>

              <!-- Add Option Control -->
              <div class="gf-add-option-row">
                <span class="gf-radio-deco" aria-hidden="true"></span>
                <button
                  type="button"
                  class="gf-add-option-btn"
                  @click="addOptionToQuestion(q, 'postTest')"
                >
                  Add option
                </button>
              </div>

              <!-- Inline Feedback Section (Correct Answer & Incorrect Answer Feedback) -->
              <div
                v-if="isFeedbackVisible(q)"
                :id="`feedback-panel-${q.uid || qIdx}`"
                class="gf-inline-feedback-container"
              >
                <div class="gf-inline-feedback-header">
                  <span class="gf-inline-feedback-title">Question Feedback</span>
                  <div class="gf-inline-feedback-actions">
                    <button
                      type="button"
                      class="gf-feedback-save-btn"
                      title="Save question feedback"
                      @click="saveQuestionFeedback(q)"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      class="gf-feedback-close-btn"
                      title="Close Feedback"
                      aria-label="Close Feedback"
                      @click="closeQuestionFeedback(q)"
                    >
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <line x1="18" y1="6" x2="6" y2="18"/>
                        <line x1="6" y1="6" x2="18" y2="18"/>
                      </svg>
                    </button>
                  </div>
                </div>

                <div v-if="q.feedbackError" class="gf-feedback-error-msg" role="alert">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                    <circle cx="12" cy="12" r="10"/>
                    <line x1="12" y1="8" x2="12" y2="12"/>
                    <line x1="12" y1="16" x2="12.01" y2="16"/>
                  </svg>
                  <span>{{ q.feedbackError }}</span>
                </div>

                <div class="gf-feedback-field">
                  <div class="gf-feedback-field-header">
                    <label class="gf-feedback-label">
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" class="gf-feedback-icon correct">
                        <polyline points="20 6 9 17 4 12"/>
                      </svg>
                      <span>Correct Answer Feedback</span>
                    </label>
                    <span class="gf-feedback-helper-text">Feedback displayed when the learner selects the correct answer.</span>
                  </div>
                  <textarea
                    :id="`feedback-correct-${q.uid || qIdx}`"
                    v-model="q.correctFeedback"
                    rows="2"
                    class="gf-feedback-input"
                    placeholder="e.g. Great job! That's correct."
                    @input="q.feedbackError = ''"
                  ></textarea>
                </div>

                <div class="gf-feedback-field">
                  <div class="gf-feedback-field-header">
                    <label class="gf-feedback-label">
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" class="gf-feedback-icon incorrect">
                        <line x1="18" y1="6" x2="6" y2="18"/>
                        <line x1="6" y1="6" x2="18" y2="18"/>
                      </svg>
                      <span>Incorrect Answer Feedback</span>
                    </label>
                    <span class="gf-feedback-helper-text">Feedback displayed when the learner selects an incorrect answer.</span>
                  </div>
                  <textarea
                    v-model="q.incorrectFeedback"
                    rows="2"
                    class="gf-feedback-input"
                    placeholder="e.g. Review page 5 of the module for the correct explanation."
                    @input="q.feedbackError = ''"
                  ></textarea>
                </div>
              </div>

              <!-- Question Card Footer: Add feedback answer & Delete -->
              <div class="gf-card-footer">
                <div class="gf-footer-left">
                  <button
                    type="button"
                    class="gf-add-feedback-btn"
                    :class="{
                      'has-feedback': q.correctFeedback?.trim() || q.incorrectFeedback?.trim(),
                      'is-open': isFeedbackVisible(q),
                      'gf-feedback-btn-error': Boolean(q.validationErrors?.correctFeedback || q.validationErrors?.incorrectFeedback)
                    }"
                    @click="toggleQuestionFeedback(q, qIdx)"
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
                    </svg>
                    <span>Add feedback answer</span>
                  </button>
                  <span
                    v-if="q.feedbackSavedMessage && !isFeedbackVisible(q)"
                    class="gf-feedback-saved-badge"
                    role="status"
                  >
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                      <polyline points="20 6 9 17 4 12"/>
                    </svg>
                    <span>{{ q.feedbackSavedMessage }}</span>
                  </span>
                </div>

                <div class="gf-footer-right">
                  <button
                    type="button"
                    class="gf-delete-q-btn"
                    title="Delete question"
                    @click="removeQuestion('postTest', qIdx)"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <polyline points="3 6 5 6 21 6"/>
                      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                    </svg>
                    <span>Delete</span>
                  </button>
                </div>
              </div>
              <div
                v-if="q.validationErrors?.correctFeedback || q.validationErrors?.incorrectFeedback"
                class="gf-feedback-validation-list"
              >
                <span v-if="q.validationErrors?.correctFeedback" class="field-error-text">
                  {{ q.validationErrors.correctFeedback }}
                </span>
                <span v-if="q.validationErrors?.incorrectFeedback" class="field-error-text">
                  {{ q.validationErrors.incorrectFeedback }}
                </span>
              </div>
            </div>
          </div>

          <!-- Bottom Bar: Total Questions on Left, + Add Question on Right -->
          <div class="gf-questions-bottom-bar">
            <div class="gf-total-questions">
              Total Questions: <strong>{{ newModule.postTest.length }}</strong>
            </div>
            <button
              type="button"
              class="gf-btn-add-question"
              @click="addBlankQuestion('postTest')"
            >
              + Add Question
            </button>
          </div>
        </div>
      </div>

      <!-- Error Banner on Save Failure / Timeout -->
      <div v-if="submitError" class="wizard-submit-error" role="alert">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="10"/>
          <line x1="12" y1="8" x2="12" y2="12"/>
          <line x1="12" y1="16" x2="12.01" y2="16"/>
        </svg>
        <span>{{ submitError }}</span>
      </div>

      <!-- Wizard Navigation Footer -->
      <div class="wizard-footer-actions">
        <button
          type="button"
          class="btn btn-secondary"
          :disabled="isSubmitting"
          @click="prevStep"
        >
          {{ currentStepIndex === 0 ? 'Cancel' : '&larr; Back' }}
        </button>

        <div class="wizard-right-btns">
          <button
            v-if="currentStepIndex < wizardSteps.length - 1"
            type="button"
            class="btn btn-primary"
            @click="nextStep"
          >
            Next: {{ wizardSteps[currentStepIndex + 1].title }} &rarr;
          </button>
          <button
            v-else
            type="button"
            class="btn btn-publish-success"
            :disabled="isSubmitting"
            @click="publishCompleteModule"
          >
            <svg v-if="!isSubmitting" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="20 6 9 17 4 12"/>
            </svg>
            <span v-if="isSubmitting">{{ processingStatusText || 'Saving Module...' }}</span>
            <span v-else>Save &amp; Publish Module</span>
          </button>
        </div>
      </div>
    </div>

    <!-- Confirmation Dialog: Duplicate from Pre-Test -->
    <Teleport to="body">
      <div
        v-if="showDuplicateConfirmModal"
        class="modal-overlay"
        @click.self="showDuplicateConfirmModal = false"
      >
        <div
          class="modal-box duplicate-confirm-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="dup-confirm-title"
        >
          <div class="dup-modal-header">
            <div class="dup-modal-icon-circle">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
              </svg>
            </div>
            <div class="dup-modal-title-group">
              <h3 id="dup-confirm-title" class="dup-modal-title">Duplicate Pre-Test Questions?</h3>
              <p class="dup-modal-desc">
                This will replace your current Post-Test questions with copies of your Pre-Test questions. Any unsaved Post-Test questions will be removed.
              </p>
            </div>
          </div>
          <div class="dup-modal-actions">
            <button
              type="button"
              class="btn-dup-cancel"
              @click="showDuplicateConfirmModal = false"
            >
              Cancel
            </button>
            <button
              type="button"
              class="btn-dup-confirm"
              @click="confirmDuplicate"
            >
              Duplicate Questions
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted, onBeforeUnmount, watch, nextTick } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import PageHeader from '../components/PageHeader.vue';
import { useTeacherSession } from '../composables/useTeacherSession.js';
import AssignModuleToDropdown from '../components/AssignModuleToDropdown.vue';
import LockedFieldTooltip from '../components/LockedFieldTooltip.vue';
import ModuleThumbnail from '../components/ModuleThumbnail.vue';
import InstructionsRichEditor from '../components/InstructionsRichEditor.vue';
import { formatRichTextPreview, sanitizeRichText } from '../utils/sanitizeRichText.js';
import { getModules, createModule, uploadModuleFile } from '../api/modules.js';
import { validateSelectedModuleFile } from '../utils/moduleFileValidation.js';
import { openModuleMaterialInNewTab } from '../utils/materialViewer.js';
import { useToast } from '../composables/useToast.js';
import { getLearningAreas } from '../api/learningAreas.js';
import { getAssignedLearners } from '../api/learners.js';
import { getTeacherLearningCentersBySchoolYear } from '../api/schoolYears.js';
import { getManilaTodayKey, toDateKey } from '../utils/manilaTime.js';

const props = defineProps({
  defaultLevelSlug: {
    type: String,
    default: '',
  },
  defaultLevel: {
    type: String,
    default: '',
  },
});

const route = useRoute();
const router = useRouter();
const { showToast } = useToast();
const openingMaterialId = ref(null);

async function handleOpenModuleMaterial(item) {
  if (!item || openingMaterialId.value === item.id) return;
  openingMaterialId.value = item.id;
  try {
    const result = await openModuleMaterialInNewTab({
      moduleId: item.id,
      title: item.title || '',
      fileUrl: item.fileUrl || '',
    });
    if (!result.ok && result.error) {
      showToast(result.error, 'error');
    }
  } finally {
    openingMaterialId.value = null;
  }
}
const {
  teacherName,
  teacherId,
  currentTeacher,
  assignedCenters,
  assignedProgramLevel,
  hasActiveAssignment,
  setActiveModuleLevel,
  cacheModuleLevel,
} = useTeacherSession();

// Resolve the stable database AlsLevel enum ('ELEMENTARY' or 'JUNIOR') directly from the active route
const activeTargetLevel = computed(() => {
  const path = (route.path || '').toLowerCase();
  const query = (route.query?.level || route.query?.targetLevel || '').toLowerCase();
  const param = (route.params?.levelSlug || '').toLowerCase();

  if (
    path.includes('junior') ||
    path.includes('jhs') ||
    query.includes('junior') ||
    query.includes('jhs') ||
    param.includes('junior')
  ) {
    return 'JUNIOR';
  }
  if (path.includes('elem') || query.includes('elem') || param.includes('elem')) {
    return 'ELEMENTARY';
  }

  // Fallback to teacher assignment
  const spec = (assignedProgramLevel.value || '').toLowerCase();
  if (spec.includes('junior') || spec.includes('jhs')) {
    if (!spec.includes('elem') && !spec.includes('both')) {
      return 'JUNIOR';
    }
  }
  return 'ELEMENTARY';
});

// Official display label for the active ALS Level
const activeLevel = computed(() => {
  return activeTargetLevel.value === 'ELEMENTARY' ? 'A&E Elementary' : 'A&E Junior High';
});

function openModuleDetails(moduleId) {
  if (!moduleId) return;
  const matched = (modules.value || []).find((m) => Number(m.id) === Number(moduleId));
  setActiveModuleLevel(
    matched?.targetLevel || matched?.level || matched?.programLevel || activeTargetLevel.value,
    moduleId
  );
  router.push(`/dashboard/modules/${moduleId}`);
}

// Modules data from database
const modules = ref([]);
const loading = ref(true);
const isSubmitting = ref(false);

// Module Upload Age Filter: 'all' | 'recent' (0–2 days old) | 'older' (3+ days old)
const activeFilter = ref(route.query?.filter === 'archived' ? 'archived' : 'all');

function getModuleAgeInDays(createdAt, now = new Date()) {
  if (!createdAt) return 999999;
  const todayKey = getManilaTodayKey(now);
  const createdKey = toDateKey(createdAt);
  if (!createdKey || createdKey.length < 10) return 999999;

  const [tY, tM, tD] = todayKey.split('-').map(Number);
  const [cY, cM, cD] = createdKey.split('-').map(Number);

  const todayUtc = Date.UTC(tY, tM - 1, tD);
  const createdUtc = Date.UTC(cY, cM - 1, cD);

  const diffMs = todayUtc - createdUtc;
  const diffDays = Math.floor(diffMs / (24 * 3600 * 1000));
  return Math.max(0, diffDays);
}

function isModuleArchived(mod) {
  return String(mod?.status || '').trim().toUpperCase() === 'ARCHIVED';
}

const filterCounts = computed(() => {
  const list = modules.value || [];
  const activeList = list.filter((m) => !isModuleArchived(m));
  const archivedCount = list.length - activeList.length;
  let recent = 0;
  let older = 0;
  for (const m of activeList) {
    const age = getModuleAgeInDays(m.createdAt);
    if (age <= 2) {
      recent++;
    } else {
      older++;
    }
  }
  return {
    all: activeList.length,
    recent,
    older,
    archived: archivedCount,
  };
});

const filteredModules = computed(() => {
  const list = modules.value || [];
  if (activeFilter.value === 'archived') {
    return list.filter((m) => isModuleArchived(m));
  }
  const activeList = list.filter((m) => !isModuleArchived(m));
  if (activeFilter.value === 'recent') {
    return activeList.filter((m) => getModuleAgeInDays(m.createdAt) <= 2);
  }
  if (activeFilter.value === 'older') {
    return activeList
      .filter((m) => getModuleAgeInDays(m.createdAt) >= 3)
      .slice()
      .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
  }
  return activeList;
});

// Teacher's assigned learners list
const teacherLearners = ref([]);
const learnerDropdownOpen = ref(false);

// Module creation wizard state
const isCreatingModule = ref(false);
const currentStepIndex = ref(0);
const step1Errors = reactive({
  title: '',
  learningAreaId: '',
  learningCenterId: '',
  learners: '',
  dateStarted: '',
  dateEnded: '',
});
const step2ListError = ref('');
const step4ListError = ref('');

function clearAllStepErrors() {
  step1Errors.title = '';
  step1Errors.learningAreaId = '';
  step1Errors.learningCenterId = '';
  step1Errors.learners = '';
  step1Errors.dateStarted = '';
  step1Errors.dateEnded = '';
  step2ListError.value = '';
  step4ListError.value = '';
  for (const q of newModule.preTest || []) {
    q.validationErrors = null;
  }
  for (const q of newModule.postTest || []) {
    q.validationErrors = null;
  }
}

function clearStep1Error(field) {
  if (field && step1Errors[field] !== undefined) {
    step1Errors[field] = '';
  }
}

function onLearningStrandChange() {
  clearStep1Error('learningAreaId');
  syncSelectedLearningStrand();
}

function onDateStartedChange() {
  clearStep1Error('dateStarted');
  if (newModule.dateEnded && (!newModule.dateStarted || new Date(newModule.dateEnded) >= new Date(newModule.dateStarted))) {
    clearStep1Error('dateEnded');
  }
}

function scrollToInvalidField(selectorOrId) {
  if (!selectorOrId) return;
  nextTick(() => {
    const target =
      typeof selectorOrId === 'string'
        ? document.getElementById(selectorOrId) || document.querySelector(selectorOrId)
        : selectorOrId;
    if (!target) return;

    const topbar = document.querySelector('.topbar');
    const stepper = document.querySelector('.wizard-stepper-header');
    const topbarH = topbar ? topbar.getBoundingClientRect().height : 64;
    const stepperH = stepper ? stepper.getBoundingClientRect().height : 76;
    const offset = topbarH + stepperH + 20;

    const fieldWrap =
      target.closest('.field-item') ||
      target.closest('.gf-question-card') ||
      target.closest('.dropzone-box') ||
      target;
    const rect = fieldWrap.getBoundingClientRect();
    const targetTop = window.scrollY + rect.top - offset;

    window.scrollTo({
      top: Math.max(0, targetTop),
      behavior: 'smooth',
    });

    const focusable = target.matches('input, select, textarea, button, [tabindex]')
      ? target
      : target.querySelector('input, select, textarea, button, [tabindex]');
    if (focusable && typeof focusable.focus === 'function') {
      try {
        focusable.focus({ preventScroll: true });
      } catch {
        focusable.focus();
      }
    }
  });
}

function hasQuestionErrors(q) {
  const err = q?.validationErrors;
  if (!err) return false;
  if (
    err.prompt ||
    err.choicesCount ||
    err.emptyChoices ||
    err.duplicateChoice ||
    err.correctAnswer ||
    err.correctFeedback ||
    err.incorrectFeedback
  ) {
    return true;
  }
  return Boolean(err.choices && Object.values(err.choices).some(Boolean));
}

function clearQuestionPromptError(q) {
  if (q?.validationErrors) {
    q.validationErrors.prompt = '';
  }
}

function clearQuestionChoiceError(q, cIdx) {
  if (!q?.validationErrors) return;
  if (q.validationErrors.choices) {
    delete q.validationErrors.choices[cIdx];
  }
  const choices = Array.isArray(q.choices) ? q.choices : [];
  if (choices.length >= 2) {
    q.validationErrors.choicesCount = '';
  }
  if (choices.every((c) => String(c ?? '').trim() !== '')) {
    q.validationErrors.emptyChoices = '';
  }
  const nonEmpty = choices.map((c) => String(c ?? '').trim().toLowerCase()).filter(Boolean);
  if (new Set(nonEmpty).size === nonEmpty.length) {
    q.validationErrors.duplicateChoice = '';
  }
}

let questionUidCounter = 0;

function createBlankQuestion() {
  questionUidCounter += 1;
  return {
    uid: `q-${questionUidCounter}-${Date.now()}`,
    id: null,
    prompt: '',
    choices: [''],
    optionIds: [null],
    correctAnswer: null,
    correctFeedback: '',
    incorrectFeedback: '',
    savedCorrectFeedback: '',
    savedIncorrectFeedback: '',
    showFeedback: false,
    feedbackError: '',
    feedbackSavedMessage: '',
  };
}

function isFeedbackVisible(q) {
  return Boolean(q && q.showFeedback);
}

function getScrollableParent(el) {
  let curr = el?.parentElement;
  while (curr && curr !== document.body && curr !== document.documentElement) {
    const style = window.getComputedStyle(curr);
    const overflowY = style.overflowY;
    if ((overflowY === 'auto' || overflowY === 'scroll') && curr.scrollHeight > curr.clientHeight) {
      return curr;
    }
    curr = curr.parentElement;
  }
  return null;
}

function scrollToElementWithStickyOffset(el, { onlyIfNeeded = false } = {}) {
  if (!el) return;
  const scrollContainer = getScrollableParent(el);

  if (scrollContainer) {
    const containerRect = scrollContainer.getBoundingClientRect();
    const elRect = el.getBoundingClientRect();
    const pad = 16;
    if (onlyIfNeeded) {
      const aboveTop = elRect.top < containerRect.top + pad;
      const belowBottom = elRect.bottom > containerRect.bottom - pad;
      if (!aboveTop && !belowBottom) return;
    }
    const targetTop = scrollContainer.scrollTop + (elRect.top - containerRect.top) - pad;
    scrollContainer.scrollTo({
      top: Math.max(0, targetTop),
      behavior: 'smooth',
    });
    return;
  }

  const topbar = document.querySelector('.topbar');
  const stepper = document.querySelector('.wizard-stepper-header');
  const topbarH = topbar ? topbar.getBoundingClientRect().height : 64;
  const stepperH = stepper ? stepper.getBoundingClientRect().height : 76;
  const offset = topbarH + stepperH + 16;
  const rect = el.getBoundingClientRect();

  if (onlyIfNeeded) {
    const aboveHeader = rect.top < offset;
    const belowViewport = rect.bottom > window.innerHeight - 24;
    if (!aboveHeader && !belowViewport) return;
  }

  const targetTop = Math.max(0, window.scrollY + rect.top - offset);
  window.scrollTo({
    top: targetTop,
    behavior: 'smooth',
  });
}

function focusElementSafely(el) {
  if (!el || typeof el.focus !== 'function') return;
  try {
    el.focus({ preventScroll: true });
  } catch {
    el.focus();
  }
  if (typeof el.setSelectionRange === 'function') {
    const len = (el.value || '').length;
    el.setSelectionRange(len, len);
  }
}

function toggleQuestionFeedback(q, qIdx = 0) {
  if (!q) return;
  q.feedbackError = '';
  q.feedbackSavedMessage = '';
  if (!isFeedbackVisible(q)) {
    if (q.savedCorrectFeedback !== undefined && !q.correctFeedback) {
      q.correctFeedback = q.savedCorrectFeedback;
    }
    if (q.savedIncorrectFeedback !== undefined && !q.incorrectFeedback) {
      q.incorrectFeedback = q.savedIncorrectFeedback;
    }
    q.showFeedback = true;
  } else {
    q.showFeedback = true;
  }

  const key = q.uid || qIdx;
  nextTick(() => {
    const panelEl = document.getElementById(`feedback-panel-${key}`);
    const inputEl = document.getElementById(`feedback-correct-${key}`);
    if (panelEl) {
      scrollToElementWithStickyOffset(panelEl);
    }
    focusElementSafely(inputEl);
  });
}

function scrollQuestionCardIntoView(cardEl, activeInputEl = null) {
  if (!cardEl) return;
  const scrollContainer = getScrollableParent(cardEl);

  if (scrollContainer) {
    const containerRect = scrollContainer.getBoundingClientRect();
    const cardRect = cardEl.getBoundingClientRect();
    const pad = 12;
    let targetTop = scrollContainer.scrollTop + (cardRect.top - containerRect.top) - pad;

    if (activeInputEl) {
      const inputRect = activeInputEl.getBoundingClientRect();
      const availableH = scrollContainer.clientHeight - pad * 2;
      if (cardRect.height > availableH) {
        const delta = targetTop - scrollContainer.scrollTop;
        const projectedInputBottom = inputRect.bottom - delta;
        const maxBottom = containerRect.bottom - 20;
        if (projectedInputBottom > maxBottom) {
          targetTop += projectedInputBottom - maxBottom;
        }
      }
    }

    scrollContainer.scrollTo({
      top: Math.max(0, targetTop),
      behavior: 'smooth',
    });
    return;
  }

  const topbar = document.querySelector('.topbar');
  const stepper = document.querySelector('.wizard-stepper-header');
  const topbarH = topbar ? topbar.getBoundingClientRect().height : 64;
  const stepperH = stepper ? stepper.getBoundingClientRect().height : 76;
  const offset = topbarH + stepperH + 12;
  const cardRect = cardEl.getBoundingClientRect();
  let targetTop = window.scrollY + cardRect.top - offset;

  if (activeInputEl) {
    const inputRect = activeInputEl.getBoundingClientRect();
    const availableH = window.innerHeight - offset - 20;
    if (cardRect.height > availableH) {
      const delta = targetTop - window.scrollY;
      const projectedInputBottom = inputRect.bottom - delta;
      const maxBottom = window.innerHeight - 24;
      if (projectedInputBottom > maxBottom) {
        targetTop += projectedInputBottom - maxBottom;
      }
    }
  }

  window.scrollTo({
    top: Math.max(0, targetTop),
    behavior: 'smooth',
  });
}

function findQuestionCardByQuestion(q) {
  if (!q?.uid) return null;
  return document.querySelector(`.gf-question-card[data-question-uid="${q.uid}"]`);
}

function closeQuestionFeedback(q) {
  if (!q || typeof q !== 'object') return;
  q.feedbackError = '';
  q.correctFeedback = q.savedCorrectFeedback ?? '';
  q.incorrectFeedback = q.savedIncorrectFeedback ?? '';
  q.showFeedback = false;

  nextTick(() => {
    const cardEl = findQuestionCardByQuestion(q);
    if (cardEl) {
      scrollQuestionCardIntoView(cardEl);
    }
  });
}

function saveQuestionFeedback(q) {
  if (!q || typeof q !== 'object') return false;
  q.feedbackError = '';
  q.feedbackSavedMessage = '';

  try {
    const correctTxt = String(q.correctFeedback ?? '').trim();
    const incorrectTxt = String(q.incorrectFeedback ?? '').trim();

    if (!correctTxt && !incorrectTxt) {
      q.feedbackError = 'Please provide Correct Answer Feedback and Incorrect Answer Feedback.';
      q.showFeedback = true;
      return false;
    }
    if (!correctTxt) {
      q.feedbackError = 'Please provide Correct Answer Feedback.';
      q.showFeedback = true;
      return false;
    }
    if (!incorrectTxt) {
      q.feedbackError = 'Please provide Incorrect Answer Feedback.';
      q.showFeedback = true;
      return false;
    }

    q.correctFeedback = correctTxt;
    q.incorrectFeedback = incorrectTxt;
    q.savedCorrectFeedback = correctTxt;
    q.savedIncorrectFeedback = incorrectTxt;
    q.showFeedback = false;
    q.feedbackSavedMessage = 'Feedback saved.';
    if (q.validationErrors) {
      q.validationErrors.correctFeedback = '';
      q.validationErrors.incorrectFeedback = '';
    }

    nextTick(() => {
      const cardEl = findQuestionCardByQuestion(q);
      if (cardEl) {
        scrollQuestionCardIntoView(cardEl);
      }
    });

    setTimeout(() => {
      if (q && q.feedbackSavedMessage === 'Feedback saved.') {
        q.feedbackSavedMessage = '';
      }
    }, 4000);

    return true;
  } catch (err) {
    console.error('Failed to save question feedback:', err);
    q.feedbackError = 'Unable to save question feedback. Please try again.';
    q.showFeedback = true;
    return false;
  }
}

const wizardSteps = [
  { key: 'info', title: 'Module Information' },
  { key: 'preTest', title: 'Pre-Test' },
  { key: 'material', title: 'Learning Module' },
  { key: 'postTest', title: 'Post-Test' },
];

// Dynamic Active Learning Areas from Admin Portal (MySQL)
const activeLearningAreas = ref([]);
const loadingLearningAreas = ref(false);

async function loadLearningAreas() {
  loadingLearningAreas.value = true;
  try {
    const res = await getLearningAreas({ status: 'active', _t: Date.now() });
    const list = Array.isArray(res.data) ? res.data : (Array.isArray(res.data?.data) ? res.data.data : []);
    activeLearningAreas.value = list
      .filter((a) => String(a.status || 'Active').toLowerCase() === 'active')
      .map((a) => ({
        ...a,
        id: Number(a.id),
        code: String(a.code || '').trim(),
        name: String(a.name || '').trim(),
      }));
  } catch (err) {
    console.error('Failed to load active learning areas:', err);
    activeLearningAreas.value = [];
  } finally {
    loadingLearningAreas.value = false;
  }
}

function generateClientRequestId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `mod-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

const submitError = ref('');
const step3FileError = ref('');
const processingStatusText = ref('');

const newModule = reactive({
  clientRequestId: generateClientRequestId(),
  title: '',
  learningAreaId: '',
  strand: '',
  level: 'A&E Elementary',
  learningCenterId: '',
  code: '',
  dateStarted: '',
  dateEnded: '',
  instructions: '',
  description: '',
  isAllLearners: true,
  selectedLearnerIds: [],
  preTestInstructions: '',
  preTest: [createBlankQuestion()],
  uploadedFile: null,
  uploadedFileUrl: null,
  fileName: '',
  fileType: 'PDF',
  fileSize: '',
  postTestInstructions: '',
  postTest: [createBlankQuestion()],
});

function getPlainInstructionsPreview(item) {
  return formatRichTextPreview(item?.instructions || item?.description || '');
}

const displayedLearningStrandCode = computed(() => {
  if (!newModule.learningAreaId) return '';
  const matched = activeLearningAreas.value.find(
    (a) => Number(a.id) === Number(newModule.learningAreaId)
  );
  if (matched) {
    return String(matched.code || '').trim();
  }
  return String(newModule.code || '').trim();
});

function syncSelectedLearningStrand() {
  if (!newModule.learningAreaId) {
    newModule.strand = '';
    newModule.code = '';
    return;
  }
  const matched = activeLearningAreas.value.find(
    (a) => Number(a.id) === Number(newModule.learningAreaId)
  );
  if (matched) {
    newModule.strand = matched.name || '';
    newModule.code = String(matched.code || '').trim();
  } else {
    newModule.strand = '';
    newModule.code = '';
  }
}

// Watch Learning Area ID to automatically populate Learning Strand Name and Learning Strand Code
watch(
  () => [newModule.learningAreaId, activeLearningAreas.value],
  () => {
    syncSelectedLearningStrand();
  },
  { immediate: true }
);

// Current School Year CLC Assignments (authoritative from backend)
const currentAssignedCenters = ref([]);
const activeSchoolYearId = ref(null);
const loadingCurrentCenters = ref(false);
const hasLoadedCurrentCenters = ref(false);

async function loadCurrentTeacherCenters() {
  loadingCurrentCenters.value = true;
  try {
    const res = await getTeacherLearningCentersBySchoolYear();
    activeSchoolYearId.value = res.data?.activeSchoolYear?.id || null;
    const rows = Array.isArray(res.data?.currentAssignments) ? res.data.currentAssignments : [];
    const map = new Map();
    for (const r of rows) {
      const cid = Number(r.learningCenterId || r.id);
      if (cid && r.name && r.name !== '—') {
        map.set(cid, {
          id: cid,
          name: r.name,
          code: r.code || '',
          programLevel: r.programLevel || '',
        });
      }
    }
    currentAssignedCenters.value = Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
    hasLoadedCurrentCenters.value = true;
  } catch (err) {
    console.error('Failed to load current teacher CLC assignments:', err);
    currentAssignedCenters.value = [];
    hasLoadedCurrentCenters.value = false;
  } finally {
    loadingCurrentCenters.value = false;
  }
}

// Available Learning Centers: strictly the teacher's active CLC assignment(s) for the current school year
const availableLearningCenters = computed(() => {
  if (hasLoadedCurrentCenters.value) {
    return currentAssignedCenters.value;
  }
  const map = new Map();
  (assignedCenters.value || []).forEach((c) => {
    if (c.id && c.name && c.name !== '—') {
      map.set(Number(c.id), { id: Number(c.id), name: c.name });
    }
  });
  return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
});

// Selected learning center display name
const currentSelectedCenterName = computed(() => {
  if (!newModule.learningCenterId) return 'Selected Center';
  const c = availableLearningCenters.value.find((item) => Number(item.id) === Number(newModule.learningCenterId));
  return c ? c.name : 'Selected Center';
});

// Eligible learners filtered by Target ALS Level and selected Learning Center, authorized for the teacher
const eligibleLearners = computed(() => {
  const targetEnum = activeTargetLevel.value; // 'ELEMENTARY' or 'JUNIOR'
  if (!newModule.learningCenterId) return [];
  const selectedCenterId = Number(newModule.learningCenterId);

  return (teacherLearners.value || []).filter((l) => {
    // 1. Must be active
    const isActive = (l.status || 'Active').toLowerCase() === 'active';
    if (!isActive) return false;

    // 2. Level filter
    const lTarget = l.targetLevel || (String(l.level || '').toLowerCase().includes('elem') ? 'ELEMENTARY' : 'JUNIOR');
    if (lTarget !== targetEnum) {
      return false;
    }

    // 3. Learning Center filter
    if (l.learningCenterId) {
      if (Number(l.learningCenterId) !== selectedCenterId) {
        return false;
      }
    } else if (l.learningCenter && currentSelectedCenterName.value !== 'Selected Center') {
      if (l.learningCenter !== currentSelectedCenterName.value) {
        return false;
      }
    }

    return true;
  });
});

// Watch level and learning center changes to dynamically update selection for AssignModuleToDropdown
watch(
  () => [newModule.learningCenterId, newModule.level, activeTargetLevel.value],
  () => {
    const validIds = new Set(eligibleLearners.value.map((l) => Number(l.id)));
    if (!newModule.isAllLearners && Array.isArray(newModule.selectedLearnerIds)) {
      newModule.selectedLearnerIds = newModule.selectedLearnerIds.filter((id) => validIds.has(Number(id)));
      if (validIds.size > 0 && newModule.selectedLearnerIds.length === validIds.size) {
        newModule.isAllLearners = true;
      }
    } else if (newModule.isAllLearners) {
      newModule.selectedLearnerIds = Array.from(validIds);
    }
  }
);

const dateRangeError = computed(() => {
  if (newModule.dateStarted && newModule.dateEnded) {
    if (new Date(newModule.dateEnded) < new Date(newModule.dateStarted)) {
      return 'Date Ended must not be earlier than Date Started.';
    }
  }
  return '';
});

const fileInputRef = ref(null);

function validateStep1() {
  clearStep1Error('title');
  clearStep1Error('learningAreaId');
  clearStep1Error('learningCenterId');
  clearStep1Error('learners');
  clearStep1Error('dateStarted');
  clearStep1Error('dateEnded');

  let firstErrorTarget = null;
  const setFirst = (id) => {
    if (!firstErrorTarget) firstErrorTarget = id;
  };

  if (!newModule.title || !newModule.title.trim()) {
    step1Errors.title = 'Please enter a module title.';
    setFirst('step1-title');
  }

  if (!newModule.learningAreaId) {
    step1Errors.learningAreaId = 'Please select a Learning Strand.';
    setFirst('step1-learning-strand');
  } else {
    const selectedArea = activeLearningAreas.value.find(
      (a) => Number(a.id) === Number(newModule.learningAreaId)
    );
    if (!selectedArea || String(selectedArea.status || 'Active').toLowerCase() !== 'active') {
      step1Errors.learningAreaId = 'Selected Learning Strand is inactive or unavailable.';
      setFirst('step1-learning-strand');
    } else if (!newModule.code || !String(selectedArea.code || '').trim()) {
      step1Errors.learningAreaId = 'No valid Learning Strand Code is configured for the selected Learning Strand.';
      setFirst('step1-learning-strand');
    } else if (newModule.code !== String(selectedArea.code).trim()) {
      step1Errors.learningAreaId = `Learning Strand Code (${newModule.code}) does not match the registered Learning Area (${selectedArea.code}).`;
      setFirst('step1-learning-strand');
    }
  }

  if (availableLearningCenters.value.length === 0) {
    step1Errors.learningCenterId =
      'No active Community Learning Center assignment found for the current school year. Please contact your administrator.';
    setFirst('step1-learning-center');
  } else if (!newModule.learningCenterId) {
    step1Errors.learningCenterId = 'Please select a Learning Center.';
    setFirst('step1-learning-center');
  }

  if (eligibleLearners.value.length === 0) {
    step1Errors.learners = 'No eligible learners found for the selected Learning Center and ALS Level.';
    setFirst('step1-assign-learners');
  } else if (!newModule.isAllLearners && (!newModule.selectedLearnerIds || newModule.selectedLearnerIds.length === 0)) {
    step1Errors.learners = 'Please select the learner(s).';
    setFirst('step1-assign-learners');
  }

  if (!newModule.dateStarted) {
    step1Errors.dateStarted = 'Please select a start date.';
    setFirst('step1-date-started');
  }

  if (!newModule.dateEnded) {
    step1Errors.dateEnded = 'Please select an end date.';
    setFirst('step1-date-ended');
  } else if (newModule.dateStarted && new Date(newModule.dateEnded) < new Date(newModule.dateStarted)) {
    step1Errors.dateEnded = 'End date must not be earlier than the start date.';
    setFirst('step1-date-ended');
  }

  return {
    valid: !firstErrorTarget,
    firstErrorTarget,
  };
}

function validateAssessmentQuestions(questionsArray, label, prefix) {
  let firstErrorCardId = null;
  const setFirstCard = (cardId) => {
    if (!firstErrorCardId) firstErrorCardId = cardId;
  };

  if (!Array.isArray(questionsArray) || questionsArray.length === 0) {
    return {
      valid: false,
      listError: `Please add at least 1 question in ${label} before proceeding.`,
      firstErrorTarget: `${prefix}-questions-list`,
      firstErrorCardId: `${prefix}-questions-list`,
    };
  }

  for (let i = 0; i < questionsArray.length; i++) {
    const q = questionsArray[i];
    if (!q) continue;
    const cardId = `${prefix}-q-card-${i}`;
    const errs = {
      prompt: '',
      choices: {},
      choicesCount: '',
      emptyChoices: '',
      duplicateChoice: '',
      correctAnswer: '',
      correctFeedback: '',
      incorrectFeedback: '',
    };

    const prompt = String(q.prompt || '').trim();
    if (!prompt) {
      errs.prompt = 'Please enter the question.';
      setFirstCard(cardId);
    }

    const choices = Array.isArray(q.choices) ? q.choices : [];
    if (choices.length < 2) {
      errs.choicesCount = 'Please provide at least two answer options.';
      setFirstCard(cardId);
    }

    const seen = new Set();
    for (let j = 0; j < choices.length; j++) {
      const optText = String(choices[j] ?? '').trim();
      if (!optText) {
        errs.choices[j] = true;
        errs.emptyChoices = 'Please complete all answer options.';
        setFirstCard(cardId);
      } else {
        const lower = optText.toLowerCase();
        if (seen.has(lower)) {
          errs.choices[j] = true;
          errs.duplicateChoice = 'Duplicate answer options are not allowed.';
          setFirstCard(cardId);
        }
        seen.add(lower);
      }
    }

    if (
      q.correctAnswer === null ||
      q.correctAnswer === undefined ||
      q.correctAnswer < 0 ||
      q.correctAnswer >= choices.length
    ) {
      errs.correctAnswer = 'Please select the correct answer.';
      setFirstCard(cardId);
    }

    if (!String(q.savedCorrectFeedback || '').trim()) {
      errs.correctFeedback = 'Please provide Correct Answer Feedback.';
      setFirstCard(cardId);
    }

    if (!String(q.savedIncorrectFeedback || '').trim()) {
      errs.incorrectFeedback = 'Please provide Incorrect Answer Feedback.';
      setFirstCard(cardId);
    }

    q.validationErrors = errs;
  }

  return {
    valid: !firstErrorCardId,
    listError: '',
    firstErrorTarget: firstErrorCardId,
    firstErrorCardId,
  };
}

// Fetch modules from database for the currently logged-in teacher and selected ALS Level
async function loadModules() {
  loading.value = true;
  modules.value = []; // Immediately clear previous list to ensure no stale data appears
  try {
    const tid = teacherId.value || currentTeacher.value?.id;
    const targetEnum = activeTargetLevel.value; // 'ELEMENTARY' or 'JUNIOR'
    const params = {
      targetLevel: targetEnum,
      level: targetEnum,
    };
    if (tid) params.teacherId = tid;
    const res = await getModules(params);
    if (Array.isArray(res.data)) {
      // Filter strictly by the actual stored ALS Level (m.targetLevel)
      modules.value = res.data.filter((m) => {
        if (m.id) {
          cacheModuleLevel(m.id, m.targetLevel || m.level || m.programLevel);
        }
        const modTarget = String(m.targetLevel || '').toUpperCase().trim();
        if (modTarget === 'ELEMENTARY' || modTarget === 'JUNIOR') {
          return modTarget === targetEnum;
        }
        const lvl = String(m.level || m.programLevel || '').toUpperCase();
        if (targetEnum === 'ELEMENTARY') {
          return lvl.includes('ELEM');
        } else {
          return lvl.includes('JUN') || lvl.includes('SEC');
        }
      });
    } else {
      modules.value = [];
    }
  } catch (err) {
    console.error('Error fetching modules:', err);
    modules.value = [];
  } finally {
    loading.value = false;
  }
}

// Fetch assigned learners for the currently logged-in teacher (current school year)
async function loadTeacherLearners() {
  const tid = teacherId.value || currentTeacher.value?.id;
  if (!tid) return;
  try {
    const params = { teacherId: tid };
    if (activeSchoolYearId.value) {
      params.schoolYearId = activeSchoolYearId.value;
    }
    const { data } = await getAssignedLearners(params);
    teacherLearners.value = (data || []).map((l) => {
      const isElem =
        l.targetLevel === 'ELEMENTARY' ||
        l.rawLevel === 'ELEMENTARY' ||
        l.level === 'ELEMENTARY' ||
        String(l.level || '').toLowerCase().includes('elem');
      return {
        id: Number(l.id),
        name: l.name || l.fullName || `${l.firstName || ''} ${l.lastName || ''}`.trim() || 'Learner',
        fullName: l.fullName || l.name || `${l.firstName || ''} ${l.lastName || ''}`.trim() || 'Learner',
        level: isElem ? 'A&E Elementary' : 'A&E Junior High',
        targetLevel: isElem ? 'ELEMENTARY' : 'JUNIOR',
        learningCenterId: l.learningCenterId ? Number(l.learningCenterId) : null,
        learningCenter: l.learningCenter || '',
        assignedTeacherId: l.assignedTeacherId ? Number(l.assignedTeacherId) : null,
        status: l.status || 'Active',
      };
    });
  } catch (err) {
    console.error('Failed to load teacher learners:', err);
    teacherLearners.value = [];
  }
}

async function startModuleCreation() {
  resetWizard();
  await Promise.all([loadLearningAreas(), loadCurrentTeacherCenters()]);
  await loadTeacherLearners();
  // Automatically populate from the teacher's active current school year CLC assignment
  if (availableLearningCenters.value && availableLearningCenters.value.length > 0) {
    newModule.learningCenterId = availableLearningCenters.value[0].id;
  } else {
    newModule.learningCenterId = '';
  }
  // Automatically lock to the currently active ALS Level
  newModule.level = activeLevel.value;
  newModule.isAllLearners = true;
  newModule.selectedLearnerIds = eligibleLearners.value.map((l) => Number(l.id));
  isCreatingModule.value = true;
  currentStepIndex.value = 0;
  clearAllStepErrors();
}

function cancelModuleCreation() {
  isCreatingModule.value = false;
  clearAllStepErrors();
}

watch(
  [() => newModule.isAllLearners, () => newModule.selectedLearnerIds, () => eligibleLearners.value.length],
  ([isAll, selectedIds, eligibleLen]) => {
    if (eligibleLen > 0 && (isAll || (Array.isArray(selectedIds) && selectedIds.length > 0))) {
      clearStep1Error('learners');
    }
  },
  { deep: true }
);

const wizardBodyRef = ref(null);

function scrollToStepStart() {
  nextTick(() => {
    const bodyEl = wizardBodyRef.value || document.querySelector('.wizard-body-content');
    if (!bodyEl) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const topbar = document.querySelector('.topbar');
    const stepper = document.querySelector('.wizard-stepper-header');
    const topbarH = topbar ? topbar.getBoundingClientRect().height : 64;
    const stepperH = stepper ? stepper.getBoundingClientRect().height : 76;
    const offset = topbarH + stepperH + 8;

    const rect = bodyEl.getBoundingClientRect();
    const targetTop = Math.max(0, window.scrollY + rect.top - offset);

    window.scrollTo({
      top: targetTop,
      behavior: 'smooth',
    });
  });
}

function nextStep() {
  if (currentStepIndex.value === 0) {
    const check1 = validateStep1();
    if (!check1.valid) {
      scrollToInvalidField(check1.firstErrorTarget);
      return;
    }
  } else if (currentStepIndex.value === 1) {
    step2ListError.value = '';
    const check2 = validateAssessmentQuestions(newModule.preTest, 'Pre-Test', 'preTest');
    if (!check2.valid) {
      step2ListError.value = check2.listError;
      scrollToInvalidField(check2.firstErrorTarget);
      return;
    }
  }
  if (currentStepIndex.value < wizardSteps.length - 1) {
    currentStepIndex.value++;
    scrollToStepStart();
  }
}

function prevStep() {
  if (currentStepIndex.value > 0) {
    currentStepIndex.value--;
    scrollToStepStart();
  } else {
    isCreatingModule.value = false;
    clearAllStepErrors();
  }
}

function addBlankQuestion(targetKey) {
  if (targetKey === 'preTest') step2ListError.value = '';
  if (targetKey === 'postTest') step4ListError.value = '';

  const label = targetKey === 'preTest' ? 'Pre-Test' : 'Post-Test';
  if (Array.isArray(newModule[targetKey]) && newModule[targetKey].length > 0) {
    const check = validateAssessmentQuestions(newModule[targetKey], label, targetKey);
    if (!check.valid) {
      nextTick(() => {
        const firstCard = check.firstErrorCardId
          ? document.getElementById(check.firstErrorCardId)
          : null;
        if (firstCard) {
          scrollQuestionCardIntoView(firstCard);
        }
      });
      return;
    }
  }

  const blankQ = createBlankQuestion();
  newModule[targetKey].push(blankQ);
  const newIdx = newModule[targetKey].length - 1;
  nextTick(() => {
    const cardEl = document.getElementById(`${targetKey}-q-card-${newIdx}`);
    const promptEl = document.getElementById(`${targetKey}-q-prompt-${newIdx}`);
    if (cardEl) {
      scrollQuestionCardIntoView(cardEl, promptEl);
    }
    focusElementSafely(promptEl);
  });
}

function removeQuestion(targetKey, index) {
  if (targetKey === 'preTest') step2ListError.value = '';
  if (targetKey === 'postTest') step4ListError.value = '';
  newModule[targetKey].splice(index, 1);
}

// Template refs map for autofocusing newly created option inputs
const optionInputRefs = new Map();

function setOptionInputRef(key, el) {
  if (el) {
    optionInputRefs.set(key, el);
  } else {
    optionInputRefs.delete(key);
  }
}

function addOptionToQuestion(q, targetKey) {
  if (targetKey === 'preTest') step2ListError.value = '';
  if (targetKey === 'postTest') step4ListError.value = '';
  if (q?.validationErrors) q.validationErrors.choicesCount = '';
  if (!Array.isArray(q.choices)) {
    q.choices = [];
  }
  const newIdx = q.choices.length;
  q.choices.push('');
  if (Array.isArray(q.optionIds)) {
    q.optionIds.push(null);
  }

  if (!q.uid) {
    questionUidCounter += 1;
    q.uid = `q-${questionUidCounter}-${Date.now()}`;
  }
  const qKey = q.uid;
  const targetId = `option-input-${targetKey}-${qKey}-${newIdx}`;
  const refKey = `${targetKey}-${qKey}-${newIdx}`;

  nextTick(() => {
    const el = optionInputRefs.get(refKey) || document.getElementById(targetId);
    if (el) {
      const cardEl = el.closest('.gf-question-card') || findQuestionCardByQuestion(q);
      if (cardEl) {
        scrollQuestionCardIntoView(cardEl, el);
      } else {
        scrollToElementWithStickyOffset(el, { onlyIfNeeded: true });
      }
      focusElementSafely(el);
    }
  });
}

function removeOptionFromQuestion(q, cIdx, targetKey) {
  if (targetKey === 'preTest') step2ListError.value = '';
  if (targetKey === 'postTest') step4ListError.value = '';
  if (!Array.isArray(q.choices)) return;

  // If the deleted option was selected as the correct answer, clear the Answer Key
  if (q.correctAnswer === cIdx) {
    q.correctAnswer = null;
  } else if (q.correctAnswer !== null && q.correctAnswer !== undefined && q.correctAnswer > cIdx) {
    q.correctAnswer -= 1;
  }

  q.choices.splice(cIdx, 1);
  if (Array.isArray(q.optionIds)) {
    q.optionIds.splice(cIdx, 1);
  }
  if (q?.validationErrors) {
    q.validationErrors.choices = {};
    if (q.choices.every((c) => String(c ?? '').trim() !== '')) {
      q.validationErrors.emptyChoices = '';
    }
    const nonEmpty = q.choices.map((c) => String(c ?? '').trim().toLowerCase()).filter(Boolean);
    if (new Set(nonEmpty).size === nonEmpty.length) {
      q.validationErrors.duplicateChoice = '';
    }
  }
}

function selectCorrectAnswer(q, cIdx, targetKey) {
  if (targetKey === 'preTest') step2ListError.value = '';
  if (targetKey === 'postTest') step4ListError.value = '';
  q.correctAnswer = cIdx;
  if (q?.validationErrors) {
    q.validationErrors.correctAnswer = '';
  }
}

// --- DUPLICATE PRE-TEST TO POST-TEST ---
const showDuplicateConfirmModal = ref(false);

function isQuestionEmpty(q) {
  if (!q) return true;
  const hasPrompt = !!(q.prompt && String(q.prompt).trim());
  const hasChoices = Array.isArray(q.choices) && q.choices.some((c) => c && String(c).trim());
  const hasFeedback = !!(q.correctFeedback?.trim() || q.incorrectFeedback?.trim());
  return !hasPrompt && !hasChoices && !hasFeedback;
}

const hasValidPreTestQuestions = computed(() => {
  if (!Array.isArray(newModule.preTest) || newModule.preTest.length === 0) return false;
  return newModule.preTest.some((q) => !isQuestionEmpty(q));
});

function hasExistingPostTestQuestions() {
  if (!Array.isArray(newModule.postTest) || newModule.postTest.length === 0) {
    return false;
  }
  if (newModule.postTest.length > 1) {
    return true;
  }
  return !isQuestionEmpty(newModule.postTest[0]);
}

function duplicatePreTestQuestions() {
  if (!Array.isArray(newModule.preTest)) return;
  const sourceQuestions = newModule.preTest.filter((q) => !isQuestionEmpty(q));
  if (sourceQuestions.length === 0) return;

  const copied = sourceQuestions.map((q) => {
    questionUidCounter += 1;
    const choices = Array.isArray(q.choices) && q.choices.length > 0 ? [...q.choices] : [''];
    const cFb = q.correctFeedback ? String(q.correctFeedback) : '';
    const iFb = q.incorrectFeedback ? String(q.incorrectFeedback) : '';
    return {
      uid: `q-${questionUidCounter}-${Date.now()}`,
      id: null,
      prompt: q.prompt ? String(q.prompt) : '',
      choices: choices,
      optionIds: choices.map(() => null),
      correctAnswer: q.correctAnswer !== null && q.correctAnswer !== undefined ? q.correctAnswer : null,
      correctFeedback: cFb,
      incorrectFeedback: iFb,
      savedCorrectFeedback: cFb,
      savedIncorrectFeedback: iFb,
      showFeedback: false,
      feedbackError: '',
      feedbackSavedMessage: '',
    };
  });

  newModule.postTest = copied;
  step4ListError.value = '';
}

function handleDuplicateClick() {
  if (!hasValidPreTestQuestions.value) return;
  if (hasExistingPostTestQuestions()) {
    showDuplicateConfirmModal.value = true;
  } else {
    duplicatePreTestQuestions();
  }
}

function confirmDuplicate() {
  duplicatePreTestQuestions();
  showDuplicateConfirmModal.value = false;
}

function triggerFileInput() {
  if (fileInputRef.value) {
    fileInputRef.value.click();
  }
}

function handleFileInputChange(e) {
  const file = e.target.files?.[0];
  if (file) {
    processSelectedFile(file);
  }
}

async function handleFileDrop(e) {
  const file = e.dataTransfer?.files?.[0];
  if (file) {
    await processSelectedFile(file);
  }
}

async function processSelectedFile(file) {
  step3FileError.value = '';
  const check = await validateSelectedModuleFile(file);
  if (!check.valid) {
    step3FileError.value = check.error;
    if (fileInputRef.value) {
      fileInputRef.value.value = '';
    }
    showToast(check.error, 'error');
    return;
  }

  newModule.uploadedFile = file;
  newModule.uploadedFileUrl = null;
  newModule.fileName = file.name;
  newModule.fileSize = `${(file.size / (1024 * 1024)).toFixed(1)} MB`;
  newModule.fileType = check.fileType;
}

function removeSelectedFile() {
  step3FileError.value = '';
  newModule.uploadedFile = null;
  newModule.uploadedFileUrl = null;
  newModule.fileName = '';
  newModule.fileSize = '';
  newModule.fileType = 'PDF';
  if (fileInputRef.value) {
    fileInputRef.value.value = '';
  }
}

function resetWizard() {
  newModule.clientRequestId = generateClientRequestId();
  newModule.title = '';
  newModule.learningAreaId = '';
  newModule.strand = '';
  newModule.level = activeLevel.value;
  newModule.learningCenterId = '';
  newModule.code = '';
  newModule.dateStarted = '';
  newModule.dateEnded = '';
  newModule.instructions = '';
  newModule.description = '';
  newModule.isAllLearners = true;
  newModule.selectedLearnerIds = [];
  newModule.preTestInstructions = '';
  newModule.preTest = [createBlankQuestion()];
  newModule.postTestInstructions = '';
  newModule.postTest = [createBlankQuestion()];
  newModule.uploadedFile = null;
  newModule.uploadedFileUrl = null;
  newModule.fileName = '';
  newModule.fileType = 'PDF';
  newModule.fileSize = '';
  submitError.value = '';
  step3FileError.value = '';
  processingStatusText.value = '';
  currentStepIndex.value = 0;
  clearAllStepErrors();
}

async function publishCompleteModule() {
  const check1 = validateStep1();
  if (!check1.valid) {
    currentStepIndex.value = 0;
    scrollToInvalidField(check1.firstErrorTarget);
    return;
  }

  step2ListError.value = '';
  const preCheck = validateAssessmentQuestions(newModule.preTest, 'Pre-Test', 'preTest');
  if (!preCheck.valid) {
    step2ListError.value = preCheck.listError;
    currentStepIndex.value = 1;
    scrollToInvalidField(preCheck.firstErrorTarget);
    return;
  }

  step4ListError.value = '';
  const postCheck = validateAssessmentQuestions(newModule.postTest, 'Post-Test', 'postTest');
  if (!postCheck.valid) {
    step4ListError.value = postCheck.listError;
    currentStepIndex.value = 3;
    scrollToInvalidField(postCheck.firstErrorTarget);
    return;
  }

  if (isSubmitting.value) return;

  submitError.value = '';
  isSubmitting.value = true;
  processingStatusText.value =
    newModule.fileType === 'DOCX' ? 'Processing learning module...' : 'Uploading learning module...';
  try {
    let uploadedFileUrl = newModule.uploadedFileUrl || null;

    // 1. Upload file if selected and not already uploaded in a previous attempt
    if (!uploadedFileUrl && newModule.uploadedFile instanceof File) {
      if (newModule.fileType === 'DOCX') {
        processingStatusText.value = 'Preparing document for reading...';
      }
      const formData = new FormData();
      formData.append('file', newModule.uploadedFile);
      const uploadRes = await uploadModuleFile(formData);
      if (uploadRes.data?.fileUrl) {
        uploadedFileUrl = uploadRes.data.fileUrl;
        newModule.uploadedFileUrl = uploadedFileUrl;
      }
    }
    processingStatusText.value = 'Publishing learning module...';

    const sanitizedInstructions = sanitizeRichText(newModule.instructions);
    const sanitizedDescription = sanitizeRichText(newModule.description);

    // 2. Prepare payload to save to database (including idempotency clientRequestId)
    const payload = {
      clientRequestId: newModule.clientRequestId,
      title: newModule.title.trim(),
      code: newModule.code,
      moduleCode: newModule.code,
      dateStarted: newModule.dateStarted,
      dateEnded: newModule.dateEnded,
      instructions: sanitizedInstructions,
      description: sanitizedInstructions || sanitizedDescription,
      learningAreaId: Number(newModule.learningAreaId),
      strand: newModule.strand,
      level: newModule.level,
      learningCenterId: newModule.learningCenterId || (assignedCenters.value[0] ? assignedCenters.value[0].id : null),
      isAllLearners: newModule.isAllLearners,
      assignedLearnerIds: newModule.isAllLearners ? [] : (newModule.selectedLearnerIds || []).map(Number),
      fileUrl: uploadedFileUrl,
      fileName: newModule.fileName || null,
      preTestInstructions: sanitizeRichText(newModule.preTestInstructions),
      postTestInstructions: sanitizeRichText(newModule.postTestInstructions),
      preTest: newModule.preTest.map((q, idx) => ({
        questionText: q.prompt.trim(),
        options: q.choices.map((c, cIdx) => ({
          optionText: String(c ?? '').trim(),
          isCorrect: q.correctAnswer === cIdx,
        })),
        correctFeedback: q.correctFeedback ? q.correctFeedback.trim() : null,
        incorrectFeedback: q.incorrectFeedback ? q.incorrectFeedback.trim() : null,
        points: 1,
        sortOrder: idx + 1,
      })),
      postTest: newModule.postTest.map((q, idx) => ({
        questionText: q.prompt.trim(),
        options: q.choices.map((c, cIdx) => ({
          optionText: String(c ?? '').trim(),
          isCorrect: q.correctAnswer === cIdx,
        })),
        correctFeedback: q.correctFeedback ? q.correctFeedback.trim() : null,
        incorrectFeedback: q.incorrectFeedback ? q.incorrectFeedback.trim() : null,
        points: 1,
        sortOrder: idx + 1,
      })),
      status: 'PUBLISHED',
    };

    // 3. Save to database via API
    const createRes = await createModule(payload);
    const createdMod = createRes.data?.data || createRes.data;

    // 4. Reset loading & wizard state BEFORE redirecting
    isSubmitting.value = false;
    resetWizard();
    isCreatingModule.value = false;
    showToast('Module published successfully.', 'success');

    if (createdMod?.id) {
      await router.push(`/dashboard/modules/${createdMod.id}`);
    } else {
      await loadModules();
    }
  } catch (err) {
    console.error('Error creating module:', err);
    const isTimeout =
      err?.code === 'ECONNABORTED' ||
      String(err?.message || '').toLowerCase().includes('timeout');
    const friendlyMessage = isTimeout
      ? 'Saving the module took longer than expected and timed out. Your module details, questions, and uploaded file are preserved—please click "Save & Publish Module" again to retry safely.'
      : (err?.response?.data?.error ||
        err?.response?.data?.message ||
        'Failed to save module. Your entered details and uploaded file have been preserved—please try again.');
    submitError.value = friendlyMessage;
    showToast(friendlyMessage, 'error');
  } finally {
    isSubmitting.value = false;
    processingStatusText.value = '';
  }
}

function formatDisplayDate(dateVal) {
  if (!dateVal) return 'Recent';
  try {
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return String(dateVal);
    return d.toLocaleDateString('en-US', {
      timeZone: 'Asia/Manila',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return String(dateVal);
  }
}

watch(teacherId, (newId) => {
  if (newId) {
    loadModules();
    loadTeacherLearners();
  }
});

// React immediately whenever route path changes (e.g. from /elementary to /junior-high)
watch(
  () => route.path,
  async (newPath, oldPath) => {
    if (newPath !== oldPath) {
      activeFilter.value = 'all';
      newModule.level = activeLevel.value;
      await loadModules();
      await loadTeacherLearners();
    }
  }
);

watch(
  () => activeTargetLevel.value,
  async (newTarget) => {
    if (newTarget) {
      activeFilter.value = 'all';
      setActiveModuleLevel(newTarget);
      newModule.level = activeLevel.value;
      await loadModules();
      await loadTeacherLearners();
    }
  }
);

onMounted(async () => {
  setActiveModuleLevel(activeTargetLevel.value);
  newModule.level = activeLevel.value;
  await loadCurrentTeacherCenters();
  await Promise.all([loadModules(), loadTeacherLearners(), loadLearningAreas()]);
  if (route.query.action === 'create') {
    startModuleCreation();
    router.replace({ path: route.path, query: {} });
  } else if (route.query.reuseModuleId) {
    await handleReuseArchivedModule(route.query.reuseModuleId);
    router.replace({ path: route.path, query: {} });
  }
});

async function handleReuseArchivedModule(modId) {
  try {
    await startModuleCreation();
    const res = await api.get(`/modules/${modId}`);
    const src = res.data;
    if (src) {
      newModule.title = `${src.title} (Copy)`;
      newModule.learningAreaId = src.learningAreaId || '';
      newModule.strand = src.strand || src.learningArea?.name || '';
      newModule.instructions = src.instructions || src.description || '';
      newModule.fileUrl = src.fileUrl || '';
      newModule.sourceArchivedModuleId = src.id;
    }
  } catch (err) {
    console.error('Failed to reuse archived module:', err);
  }
}

watch(
  () => route.query.action,
  (actionVal) => {
    if (actionVal === 'create') {
      startModuleCreation();
      router.replace({ path: route.path, query: {} });
    }
  }
);
</script>

<style scoped>
.modules-page {
  width: 100%;
  max-width: 100%;
  padding-bottom: 3rem;
  box-sizing: border-box;
}

.page-header-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  margin-bottom: 1.75rem;
}

.page-title-group h1 {
  font-size: 1.625rem;
  font-weight: 700;
  color: #092440;
  letter-spacing: -0.01em;
  margin: 0 0 0.35rem;
}

.page-title-group p {
  font-size: 0.875rem;
  color: #64748b;
  margin: 0;
}

.header-action-group {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.btn-upload-module {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  background: var(--btn-primary-bg, #103C78);
  color: #ffffff;
  padding: 0.65rem 1.25rem;
  border-radius: 8px;
  font-weight: 600;
  font-size: 0.875rem;
  border: none;
  cursor: pointer;
  transition: all 0.15s ease;
  box-shadow: 0 1px 2px rgba(16, 60, 120, 0.2);
}

.btn-upload-module:hover {
  background: var(--btn-primary-hover, #0D3163);
  /* standardized without glow */
}

/* Learning Feed Container */
.learning-feed-container {
  width: 100%;
}

/* Module Upload Age Filter Row (Right-aligned directly below Upload Module button) */
.modules-filter-row {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  margin-top: -0.25rem;
  margin-bottom: 1.25rem;
}

.modules-filter-tabs {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.module-filter-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.45rem 0.9rem;
  border: 1px solid transparent;
  border-radius: 8px;
  background: #f1f5f9;
  color: #475569;
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s ease;
  white-space: nowrap;
}

.module-filter-btn:hover {
  background: #e2e8f0;
  color: #092440;
}

.module-filter-btn.active {
  background: #103C78;
  color: #ffffff;
}

.module-filter-btn .tab-count {
  font-size: 0.72rem;
  font-weight: 700;
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.08);
  color: inherit;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  line-height: 1.2;
}

.module-filter-btn.active .tab-count {
  background: rgba(255, 255, 255, 0.25);
  color: #ffffff;
}

.empty-filter-state {
  margin-top: 1rem;
  padding: 3rem 1.5rem;
}

@media (max-width: 640px) {
  .modules-filter-row {
    justify-content: flex-start;
    overflow-x: auto;
    padding-bottom: 4px;
    -webkit-overflow-scrolling: touch;
  }
}

.feed-header-info {
  margin-bottom: 1rem;
}

.feed-count-text {
  font-size: 0.85rem;
  color: #64748b;
}

.feed-count-text strong {
  color: #092440;
}

.learning-feed-list {
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
}

.feed-card-item {
  width: 100%;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  padding: 1.5rem 1.75rem;
  display: flex;
  align-items: center;
  gap: 1.35rem;
  transition: all 0.18s ease;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.03);
  box-sizing: border-box;
}

.feed-card-item:hover {
  border-color: #93c5fd;
  box-shadow: 0 6px 16px rgba(16, 60, 120, 0.08);
}

.feed-card-item.is-clickable {
  cursor: pointer;
}

.feed-card-item.is-clickable:hover {
  border-color: #3b82f6;
  box-shadow: 0 8px 20px rgba(16, 60, 120, 0.12);
  transform: translateY(-2px);
}

.feed-icon-box {
  width: 52px;
  height: 52px;
  background: #eef3fa;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.feed-info-content {
  flex: 1;
  min-width: 0;
  min-height: 110px;
  display: flex;
  flex-direction: column;
}

.feed-badge-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 0.25rem;
  line-height: 1.2;
  flex-wrap: wrap;
}

.feed-status-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.75rem;
  font-weight: 700;
  color: #15803d;
  background: #dcfce7;
  padding: 0.2rem 0.6rem;
  border-radius: 9999px;
}

.feed-status-badge.is-archived {
  color: #b45309;
  background: #fef3c7;
}

.feed-status-badge.is-archived .status-dot {
  background: #d97706;
}

.status-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #16a34a;
}

.feed-strand-tag {
  font-size: 0.75rem;
  font-weight: 600;
  color: #0D3163;
  background: #eef3fa;
  padding: 0.2rem 0.6rem;
  border-radius: 6px;
}

.feed-level-pill {
  font-size: 0.75rem;
  font-weight: 600;
  color: #475569;
  background: #f1f5f9;
  padding: 0.2rem 0.6rem;
  border-radius: 9999px;
}

.feed-card-title {
  font-size: 1.15rem;
  font-weight: 700;
  color: #092440;
  margin: 0 0 0.2rem 0;
  line-height: 1.25;
  overflow-wrap: anywhere;
}

.feed-card-desc {
  font-size: 0.875rem;
  color: #475569;
  margin: 0 0 0.3rem 0;
  line-height: 1.38;
  white-space: pre-line;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  overflow: hidden;
  overflow-wrap: anywhere;
  text-overflow: ellipsis;
}

.feed-meta-bottom {
  margin-top: auto;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.8125rem;
  line-height: 1.2;
  color: #64748b;
  flex-wrap: wrap;
}

.feed-author-name {
  font-weight: 600;
  color: #334155;
}

.meta-dot {
  color: #cbd5e1;
}

.feed-date-text {
  color: #64748b;
}

.feed-clc-text {
  color: #0369a1;
  font-weight: 500;
}

.feed-card-actions {
  flex-shrink: 0;
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.btn-view-material {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  padding: 0.5rem 0.85rem;
  background: #ffffff;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  font-family: inherit;
  font-size: 0.8rem;
  font-weight: 600;
  color: #103C78;
  text-decoration: none;
  cursor: pointer;
  transition: all 0.15s ease;
  height: 36px;
  box-sizing: border-box;
}

.btn-view-material:hover {
  background: #eef3fa;
  border-color: var(--btn-primary-hover, #0D3163);
  color: #103C78;
}

.btn-module-chevron {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  border: none;
  box-shadow: none;
  color: #64748b;
  cursor: pointer;
  padding: 0 6px;
  min-width: 28px;
  height: 36px;
  transition: color 0.15s ease;
  box-sizing: border-box;
}

.btn-module-chevron:hover {
  background: transparent;
  color: #103C78;
}

.btn-module-chevron:focus-visible {
  outline: 2px solid #103C78;
  outline-offset: 2px;
  border-radius: 4px;
}

/* Creation Wizard Card */
.creation-wizard-card {
  width: 100%;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  overflow: visible;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.03);
}

.wizard-stepper-header {
  position: sticky;
  top: var(--header-height, 64px);
  z-index: 30;
  display: flex;
  align-items: center;
  background: #f8fafc;
  padding: 1.25rem 2rem;
  border-bottom: 1px solid #e2e8f0;
  border-top-left-radius: 16px;
  border-top-right-radius: 16px;
}

.wizard-step-node {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  flex: 1;
}

.step-badge {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: #e2e8f0;
  color: #64748b;
  font-weight: 700;
  font-size: 0.875rem;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s ease;
}

.wizard-step-node.active .step-badge {
  background: #103C78;
  color: #ffffff;
  box-shadow: 0 0 0 4px rgba(16, 60, 120, 0.15);
}

.wizard-step-node.completed .step-badge {
  background: #16a34a;
  color: #ffffff;
}

.step-text {
  display: flex;
  flex-direction: column;
}

.step-label {
  font-size: 0.7rem;
  font-weight: 600;
  text-transform: uppercase;
  color: #94a3b8;
  letter-spacing: 0.04em;
}

.step-title {
  font-size: 0.85rem;
  font-weight: 600;
  color: #475569;
}

.wizard-step-node.active .step-title {
  color: #092440;
  font-weight: 700;
}

.step-divider {
  flex: 1;
  height: 2px;
  background: #e2e8f0;
  margin: 0 1rem;
}

.wizard-step-node.completed .step-divider {
  background: #86efac;
}

.wizard-body-content {
  padding: 2.25rem;
}

.pane-header-info {
  margin-bottom: 1.75rem;
  border-bottom: 1px solid #f1f5f9;
  padding-bottom: 1rem;
}

.pane-header-info h3 {
  font-size: 1.25rem;
  font-weight: 700;
  color: #092440;
  margin: 0 0 0.35rem 0;
}

.pane-header-info p {
  font-size: 0.875rem;
  color: #64748b;
  margin: 0;
}

.pane-header-title-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
  margin-bottom: 0.35rem;
}

.pane-header-title-bar h3 {
  margin: 0;
}

.btn-duplicate-pretest {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.45rem 0.85rem;
  font-size: 0.8125rem;
  font-weight: 600;
  color: #103C78;
  background-color: #ffffff;
  border: 1.5px solid var(--btn-primary-border, #103C78);
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.15s ease-in-out;
  line-height: 1.25;
}

.btn-duplicate-pretest:hover:not(:disabled) {
  background-color: #eef3fa;
  border-color: var(--btn-primary-hover, #0D3163);
  color: #103C78;
}

.btn-duplicate-pretest:disabled {
  opacity: 0.5;
  cursor: not-allowed;
  border-color: #cbd5e1;
  color: #94a3b8;
  background-color: #f8fafc;
}

/* Modal: Duplicate Questions Confirmation */
.modal-overlay {
  position: fixed;
  inset: 0;
  background-color: rgba(15, 23, 42, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  padding: 1rem;
}

.duplicate-confirm-modal {
  max-width: 480px;
  width: 90%;
  padding: 1.6rem;
  border-radius: 12px;
  background: #ffffff;
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04);
}

.dup-modal-header {
  display: flex;
  align-items: flex-start;
  gap: 1rem;
  margin-bottom: 1.5rem;
}

.dup-modal-icon-circle {
  flex-shrink: 0;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background-color: #eef3fa;
  color: #103C78;
  display: flex;
  align-items: center;
  justify-content: center;
}

.dup-modal-title-group {
  flex: 1;
}

.dup-modal-title {
  font-size: 1.125rem;
  font-weight: 700;
  color: #092440;
  margin: 0 0 0.45rem 0;
}

.dup-modal-desc {
  font-size: 0.875rem;
  color: #64748b;
  line-height: 1.5;
  margin: 0;
}

.dup-modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.75rem;
}

.btn-dup-cancel {
  padding: 0.55rem 1rem;
  font-size: 0.875rem;
  font-weight: 600;
  color: #475569;
  background-color: #f1f5f9;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.15s ease-in-out;
}

.btn-dup-cancel:hover {
  background-color: #e2e8f0;
  color: #1e293b;
}

.btn-dup-confirm {
  padding: 0.55rem 1.15rem;
  font-size: 0.875rem;
  font-weight: 600;
  color: #ffffff;
  background-color: var(--btn-primary-bg, #103C78);
  border: 1px solid var(--btn-primary-border, #103C78);
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.15s ease-in-out;
}

.btn-dup-confirm:hover {
  background-color: var(--btn-primary-hover, #0D3163);
  border-color: var(--btn-primary-hover, #0D3163);
}

.form-grid-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1.35rem;
}

@media (max-width: 640px) {
  .form-grid-2 {
    grid-template-columns: 1fr;
    gap: 1rem;
  }
}

.field-item {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.field-item.full-width {
  grid-column: 1 / -1;
}

.field-lbl {
  font-size: 0.8rem;
  font-weight: 600;
  color: #334155;
}

.req {
  color: #ef4444;
}

.field-input-box,
.field-select-box,
.field-textarea-box {
  width: 100%;
  padding: 0.65rem 0.85rem;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  font-size: 0.875rem;
  font-family: inherit;
  color: #092440;
  background: #ffffff;
  outline: none;
  transition: all 0.15s ease;
  box-sizing: border-box;
}

.field-input-box,
.field-select-box {
  height: 42px;
  min-height: 42px;
}

.field-input-box:focus,
.field-select-box:focus,
.field-textarea-box:focus {
  border-color: #103C78;
  box-shadow: 0 0 0 3px rgba(16, 60, 120, 0.12);
}

.instructions-auto-textarea {
  min-height: 150px;
  resize: none;
  overflow-y: hidden;
  overflow-x: hidden;
  overflow-wrap: break-word;
  word-wrap: break-word;
  white-space: pre-wrap;
  line-height: 1.5;
  box-sizing: border-box;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.assessment-instructions-block {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  margin-bottom: 1.25rem;
}

.field-input-box.is-locked,
.field-select-box.is-locked {
  background-color: #f8fafc;
  color: #334155;
  cursor: not-allowed;
  font-weight: 600;
  border-color: #cbd5e1;
}

.locked-level-box {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.locked-level-badge {
  font-size: 0.75rem;
  color: #64748b;
  font-style: italic;
}

.form-error-banner {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  background: #fef2f2;
  border: 1px solid #fecaca;
  color: #b91c1c;
  padding: 0.75rem 1rem;
  border-radius: 8px;
  font-size: 0.85rem;
  font-weight: 500;
  margin-bottom: 1.25rem;
}

.form-error-banner svg {
  flex-shrink: 0;
  color: #dc2626;
}

.field-error-text {
  display: block;
  font-size: 0.78rem;
  color: #dc2626;
  font-weight: 600;
  margin-top: 0.3rem;
}

.field-has-error {
  border-color: #dc2626 !important;
  background-color: #fef2f2;
}

.field-has-error:focus {
  border-color: #dc2626 !important;
  box-shadow: 0 0 0 3px rgba(220, 38, 38, 0.12) !important;
}

#step1-assign-learners.assign-has-error :deep(.custom-dropdown-trigger) {
  border-color: #dc2626 !important;
}

.gf-card-has-error {
  border-color: #fca5a5 !important;
}

.gf-option-item-wrap {
  display: flex;
  flex-direction: column;
}

.gf-inline-err {
  margin-top: 0.25rem;
  margin-bottom: 0.35rem;
}

.gf-feedback-btn-error {
  border-color: #dc2626 !important;
  color: #dc2626 !important;
  background-color: #fef2f2 !important;
}

.gf-feedback-validation-list {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  margin-top: 0.35rem;
}

.feed-code-tag {
  font-size: 0.75rem;
  font-weight: 700;
  color: #0369a1;
  background: #e0f2fe;
  padding: 0.2rem 0.6rem;
  border-radius: 6px;
}

.feed-duration-text {
  font-size: 0.75rem;
  font-weight: 600;
  color: #475569;
}

/* Simplified Google Forms-Inspired Question Builder */
.gf-questions-container {
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
  margin-bottom: 1.25rem;
}

.gf-question-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 1.25rem 1.35rem 1rem 1.35rem;
  box-sizing: border-box;
}

.gf-question-row {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  margin-bottom: 1rem;
}

.gf-question-number {
  font-size: 0.95rem;
  font-weight: 700;
  color: #1e293b;
  min-width: 1.35rem;
  flex-shrink: 0;
}

.gf-question-input {
  flex: 1;
  width: 100%;
  padding: 0.65rem 0.85rem;
  font-size: 0.925rem;
  font-weight: 500;
  color: #092440;
  background: #f8fafc;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  outline: none;
  font-family: inherit;
  transition: border-color 0.15s ease, background-color 0.15s ease;
  box-sizing: border-box;
}

.gf-question-input::placeholder {
  color: #94a3b8;
  font-weight: 400;
}

.gf-question-input:focus {
  background: #ffffff;
  border-color: #64748b;
}

.gf-answer-key-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.55rem 0.85rem;
  margin-bottom: 0.85rem;
  background: #f8fafc;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  font-size: 0.8125rem;
  color: #334155;
  font-weight: 600;
}

.gf-ak-banner-text {
  display: flex;
  align-items: center;
  gap: 0.45rem;
}

.gf-ak-banner-text svg {
  color: #16a34a;
  flex-shrink: 0;
}

.gf-ak-done-btn {
  padding: 0.35rem 0.85rem;
  background: var(--btn-primary-bg, #103C78);
  color: #ffffff;
  border: none;
  border-radius: 6px;
  font-size: 0.8125rem;
  font-weight: 600;
  cursor: pointer;
  flex-shrink: 0;
}

.gf-options-list {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  margin-bottom: 0.75rem;
}

.gf-option-row {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  padding: 0.2rem 0.25rem;
  border-radius: 8px;
  transition: background-color 0.15s ease;
}

.gf-option-row.is-correct-choice {
  background: #eef3fa;
}

.gf-option-radio {
  width: 18px;
  height: 18px;
  margin: 0;
  cursor: pointer;
  accent-color: #103C78;
  flex-shrink: 0;
}

.gf-option-input {
  flex: 1;
  width: 100%;
  padding: 0.55rem 0.75rem;
  font-size: 0.875rem;
  color: #1e293b;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 7px;
  outline: none;
  font-family: inherit;
  transition: border-color 0.15s ease;
  box-sizing: border-box;
}

.gf-option-input::placeholder {
  color: #94a3b8;
}

.gf-option-input:focus {
  border-color: #64748b;
}

.gf-option-row.is-correct-choice .gf-option-input {
  border-color: #93c5fd;
  background: #ffffff;
}

.gf-correct-tag {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.2rem 0.55rem;
  border-radius: 999px;
  background: #dce6f5;
  color: #103C78;
  font-size: 0.725rem;
  font-weight: 700;
  flex-shrink: 0;
  white-space: nowrap;
}

.gf-remove-option-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  padding: 0;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: #94a3b8;
  cursor: pointer;
  flex-shrink: 0;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.gf-remove-option-btn:hover {
  background: #fef2f2;
  color: #dc2626;
}

.gf-add-option-row {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  padding: 0.15rem 0.25rem 0.65rem 0.25rem;
}

.gf-radio-deco {
  width: 16px;
  height: 16px;
  border-radius: 50%;
  border: 1.5px solid #cbd5e1;
  flex-shrink: 0;
  box-sizing: border-box;
}

.gf-add-option-btn {
  padding: 0.3rem 0.5rem;
  background: transparent;
  border: none;
  border-radius: 6px;
  font-size: 0.85rem;
  font-weight: 600;
  color: #103C78;
  cursor: pointer;
  font-family: inherit;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.gf-add-option-btn:hover {
  background: #f1f5f9;
  color: #103C78;
}

/* Inline Feedback Container */
.gf-inline-feedback-container {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding: 0.85rem 1rem;
  margin-top: 0.5rem;
  margin-bottom: 0.85rem;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
}

.gf-inline-feedback-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  margin-bottom: 0.1rem;
}

.gf-inline-feedback-actions {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
}

.gf-inline-feedback-title {
  font-size: 0.75rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: #64748b;
}

.gf-feedback-save-btn {
  padding: 0.28rem 0.75rem;
  font-size: 0.75rem;
  font-weight: 600;
  color: #ffffff;
  background: var(--btn-primary-bg, #103C78);
  border: 1px solid var(--btn-primary-border, #103C78);
  cursor: pointer;
  border-radius: 6px;
  font-family: inherit;
  line-height: 1.2;
  transition: background-color 0.15s ease, border-color 0.15s ease;
}

.gf-feedback-save-btn:hover {
  background: var(--btn-primary-hover, #0D3163);
  border-color: var(--btn-primary-hover, #0D3163);
}

.gf-feedback-close-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  padding: 0;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: #64748b;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.gf-feedback-close-btn:hover {
  background: #e2e8f0;
  color: #334155;
}

.gf-feedback-error-msg {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.45rem 0.65rem;
  border-radius: 6px;
  background: #fef2f2;
  border: 1px solid #fecaca;
  color: #b91c1c;
  font-size: 0.76rem;
  font-weight: 600;
}

.gf-feedback-saved-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  font-size: 0.76rem;
  font-weight: 600;
  color: #15803d;
  background: #f0fdf4;
  border: 1px solid #bbf7d0;
  padding: 0.25rem 0.6rem;
  border-radius: 6px;
}

.gf-feedback-field {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.gf-feedback-field-header {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}

.gf-feedback-label {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.8125rem;
  font-weight: 700;
  color: #1e293b;
}

.gf-feedback-icon.correct {
  color: #16a34a;
}

.gf-feedback-icon.incorrect {
  color: #dc2626;
}

.gf-feedback-helper-text {
  font-size: 0.75rem;
  color: #64748b;
  line-height: 1.35;
}

.gf-feedback-input {
  width: 100%;
  padding: 0.5rem 0.75rem;
  font-size: 0.85rem;
  font-family: inherit;
  color: #1e293b;
  background: #ffffff;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  resize: vertical;
  min-height: 52px;
  outline: none;
  box-sizing: border-box;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.gf-feedback-input:focus {
  border-color: #103C78;
  box-shadow: 0 0 0 3px rgba(16, 60, 120, 0.12);
}

.gf-card-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding-top: 0.85rem;
  border-top: 1px solid #f1f5f9;
  flex-wrap: wrap;
}

.gf-footer-left {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  flex-wrap: wrap;
}

.gf-add-feedback-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.42rem 0.75rem;
  background: #ffffff;
  border: 1px solid #cbd5e1;
  border-radius: 7px;
  font-size: 0.8125rem;
  font-weight: 600;
  color: #103C78;
  cursor: pointer;
  font-family: inherit;
  transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
}

.gf-add-feedback-btn:hover {
  background: #eef3fa;
  border-color: #93c5fd;
  color: #103C78;
}

.gf-add-feedback-btn.has-feedback,
.gf-add-feedback-btn.is-open {
  background: #eef3fa;
  border-color: #93c5fd;
  color: #103C78;
}

.gf-footer-right {
  display: flex;
  align-items: center;
}

.gf-delete-q-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.4rem 0.7rem;
  background: transparent;
  border: 1px solid transparent;
  border-radius: 7px;
  font-size: 0.8125rem;
  font-weight: 600;
  color: #dc2626;
  cursor: pointer;
  font-family: inherit;
}

.gf-delete-q-btn svg {
  color: #dc2626;
}

.gf-delete-q-btn:hover {
  background: #fef2f2;
  border-color: #fecaca;
  color: #b91c1c;
}

.gf-questions-bottom-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.85rem 1.1rem;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  flex-wrap: wrap;
}

.gf-btn-add-question {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0.55rem 1.15rem;
  background: var(--btn-primary-bg, #103C78);
  color: #ffffff;
  border: none;
  border-radius: 8px;
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
  font-family: inherit;
  transition: background-color 0.15s ease;
}

.gf-btn-add-question:hover {
  background: var(--btn-primary-hover, #0D3163);
}

.gf-total-questions {
  font-size: 0.875rem;
  color: #475569;
  font-weight: 500;
}

.gf-total-questions strong {
  color: #092440;
  font-weight: 700;
}

@media (max-width: 640px) {
  .gf-question-card {
    padding: 1rem 0.95rem 0.85rem 0.95rem;
  }

  .gf-question-row {
    align-items: flex-start;
  }

  .gf-question-number {
    padding-top: 0.55rem;
  }

  .gf-card-footer {
    flex-direction: column;
    align-items: stretch;
  }

  .gf-footer-right {
    justify-content: flex-end;
  }

  .gf-questions-bottom-bar {
    flex-direction: column;
    align-items: stretch;
    text-align: center;
  }
}

/* Dropzone Box for File Upload */
.dropzone-box {
  width: 100%;
  border: 2px dashed #cbd5e1;
  border-radius: 14px;
  padding: 3rem 2rem;
  text-align: center;
  background: #f8fafc;
  cursor: pointer;
  transition: all 0.2s ease;
  box-sizing: border-box;
}

.dropzone-box:hover {
  border-color: #103C78;
  background: #eef3fa;
}

.dropzone-box.has-file {
  border-style: solid;
  border-color: #93c5fd;
  background: #f0f9ff;
  padding: 1.75rem 2rem;
  cursor: default;
}

.upload-icon-circle {
  width: 60px;
  height: 60px;
  border-radius: 50%;
  background: #eef3fa;
  color: #103C78;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto 1rem auto;
}

.dropzone-title {
  font-size: 1rem;
  font-weight: 600;
  color: #092440;
  margin: 0 0 0.35rem 0;
}

.dropzone-types {
  font-size: 0.8rem;
  color: #64748b;
  margin: 0;
}

.file-attached-preview {
  display: flex;
  align-items: center;
  gap: 1.25rem;
  text-align: left;
}

.file-meta-icon {
  width: 48px;
  height: 48px;
  border-radius: 10px;
  background: #103C78;
  color: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: 0.8rem;
  flex-shrink: 0;
}

.file-meta-info {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.file-meta-name {
  font-size: 0.95rem;
  font-weight: 600;
  color: #092440;
  word-break: break-all;
}

.file-meta-size {
  font-size: 0.8rem;
  color: #64748b;
  margin-top: 0.15rem;
}

.file-meta-actions {
  display: flex;
  align-items: center;
  gap: 0.65rem;
}

.btn-replace-file {
  padding: 0.45rem 0.85rem;
  background: #ffffff;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  font-size: 0.8rem;
  font-weight: 600;
  color: #103C78;
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-replace-file:hover {
  background: #eef3fa;
  border-color: var(--btn-primary-hover, #0D3163);
}

.btn-remove-file {
  padding: 0.45rem 0.85rem;
  background: #ffffff;
  border: 1px solid #fecaca;
  border-radius: 6px;
  font-size: 0.8rem;
  font-weight: 600;
  color: #dc2626;
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-remove-file:hover {
  background: #fef2f2;
  border-color: #dc2626;
}

/* Wizard Navigation Footer */
.wizard-footer-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 1.5rem 2.25rem;
  background: #f8fafc;
  border-top: 1px solid #e2e8f0;
}

.wizard-right-btns {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.btn-publish-success {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  background: #16a34a;
  color: #ffffff;
  border: none;
  padding: 0.65rem 1.35rem;
  border-radius: 8px;
  font-weight: 600;
  font-size: 0.875rem;
  cursor: pointer;
  transition: all 0.15s ease;
  box-shadow: 0 1px 2px rgba(22, 163, 74, 0.2);
}

.btn-publish-success:hover:not(:disabled) {
  background: #15803d;
  box-shadow: 0 4px 12px rgba(22, 163, 74, 0.3);
}

.btn-publish-success:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}

/* Loading & Empty States */
.state-container {
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 5rem 2rem;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  text-align: center;
  box-sizing: border-box;
}

.state-icon-circle {
  width: 52px;
  height: 52px;
  border-radius: 50%;
  background: #eef3fa;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #103C78;
  margin-bottom: 1rem;
}

.animate-spin {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

.state-title {
  font-size: 1.1rem;
  font-weight: 600;
  color: #092440;
  margin: 0 0 0.35rem;
}

.empty-graphic-wrapper {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background: #eef3fa;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 1.25rem;
}

.empty-title {
  font-size: 1.125rem;
  font-weight: 600;
  color: #092440;
  margin: 0 0 0.35rem;
}

.empty-desc {
  font-size: 0.875rem;
  color: #64748b;
  margin: 0;
  max-width: 440px;
}

/* Read-only Learning Strand Code Box */
.field-input-box.is-readonly {
  background-color: #f8fafc;
  color: #1e293b;
  cursor: default;
  font-weight: 600;
  border-color: #cbd5e1;
}

.field-helper-text {
  font-size: 0.8rem;
  color: #64748b;
  margin: -0.15rem 0 0.45rem 0;
  line-height: 1.4;
}

.field-helper-warning {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.775rem;
  color: #d97706;
  margin-top: 0.35rem;
}

.field-helper-warning svg {
  flex-shrink: 0;
}

@media (max-width: 768px) {
  .wizard-stepper-header {
    flex-wrap: wrap;
    gap: 0.75rem 1rem;
    padding: 0.9rem 1.15rem;
  }
  .wizard-step-node {
    flex: 1 1 45%;
    min-width: 140px;
  }
  .step-divider {
    display: none;
  }
  .feed-card-item {
    padding: 1.15rem 1.25rem;
    gap: 1.15rem;
  }
}

@media (max-width: 580px) {
  .feed-card-item {
    flex-wrap: wrap;
    align-items: flex-start;
  }
  .feed-card-actions {
    margin-left: 0;
    width: 100%;
    justify-content: flex-end;
  }
}

@media (max-width: 480px) {
  .feed-info-content {
    min-height: 94px;
  }
}

.wizard-submit-error {
  display: flex;
  align-items: flex-start;
  gap: 0.65rem;
  margin-top: 1.25rem;
  padding: 0.85rem 1rem;
  border-radius: 10px;
  background-color: #fef2f2;
  border: 1px solid #fecaca;
  color: #c62828;
  font-size: 0.9rem;
  font-weight: 500;
  line-height: 1.45;
}

.wizard-submit-error svg {
  flex-shrink: 0;
  margin-top: 2px;
}
</style>
