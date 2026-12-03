<template>
  <div class="page-container sy-page">
    <PageHeader
      title="School Year"
      description="Manage school years, teacher assignments, learner continuation, and historical records."
      :breadcrumbs="[
        { label: 'Dashboard', to: '/dashboard' },
        { label: 'School Year' },
      ]"
    >
      <template #actions>
        <button v-if="!wizardMode" type="button" class="btn btn-primary" @click="openAddModal()">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <line x1="12" y1="5" x2="12" y2="19"/>
            <line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
          <span>Add School Year</span>
        </button>
        <button v-else type="button" class="btn btn-outline" @click="exitWizard">
          <span>Back to School Year</span>
        </button>
      </template>
    </PageHeader>

    <!-- ====================================================== -->
    <!-- OVERVIEW MODE                                          -->
    <!-- ====================================================== -->
    <template v-if="!wizardMode">
      <!-- Current Active School Year Card -->
      <div class="sy-card sy-active-card">
        <div class="sy-active-header">
          <div>
            <span class="sy-section-label">CURRENT SCHOOL YEAR</span>
            <div class="sy-active-title-row">
              <h2 class="sy-active-name">{{ activeSchoolYear?.name || 'No Active School Year' }}</h2>
              <span v-if="activeSchoolYear" class="badge badge-success">Active</span>
            </div>
            <p class="sy-active-dates" v-if="activeSchoolYear">
              {{ formatDisplayDate(activeSchoolYear.startDate) }} – {{ formatDisplayDate(activeSchoolYear.endDate) }}
            </p>
          </div>
          <div class="sy-active-actions" v-if="activeSchoolYear">
            <button type="button" class="btn btn-outline btn-sm" @click="openDetailsModal(activeSchoolYear)">
              View Details
            </button>
            <button type="button" class="btn btn-outline btn-sm" @click="openEditModal(activeSchoolYear)">
              Edit
            </button>
          </div>
        </div>

        <div class="sy-stats-grid" v-if="activeSchoolYear">
          <div class="sy-stat-item">
            <span class="sy-stat-label">Assigned Teachers</span>
            <strong class="sy-stat-val">{{ activeSchoolYear.teacherCount ?? 0 }}</strong>
          </div>
          <div class="sy-stat-item">
            <span class="sy-stat-label">Total Active Learners</span>
            <strong class="sy-stat-val">{{ activeSchoolYear.learnerCount ?? 0 }}</strong>
          </div>
          <div class="sy-stat-item">
            <span class="sy-stat-label">Activated On</span>
            <strong class="sy-stat-val">{{ formatDisplayDate(activeSchoolYear.activatedAt) }}</strong>
          </div>
        </div>
      </div>

      <!-- School Year Records Card -->
      <div class="sy-card">
        <div class="sy-records-top">
          <div>
            <h3 class="sy-card-title">School Year Records</h3>
            <p class="sy-card-subtitle">View active, upcoming, and archived school years.</p>
          </div>

          <!-- Category Filter Buttons (Matches Notifications & Announcements) -->
          <div class="sy-filter-tabs" role="tablist" aria-label="Filter school years by status">
            <button
              type="button"
              class="sy-filter-tab"
              :class="{ active: statusFilter === 'ALL' }"
              @click="statusFilter = 'ALL'"
            >
              <span>All</span>
              <span class="sy-tab-count">{{ schoolYears.length }}</span>
            </button>
            <button
              type="button"
              class="sy-filter-tab"
              :class="{ active: statusFilter === 'ACTIVE' }"
              @click="statusFilter = 'ACTIVE'"
            >
              <span>Active</span>
              <span class="sy-tab-count">{{ activeCount }}</span>
            </button>
            <button
              type="button"
              class="sy-filter-tab"
              :class="{ active: statusFilter === 'UPCOMING' }"
              @click="statusFilter = 'UPCOMING'"
            >
              <span>Upcoming</span>
              <span class="sy-tab-count">{{ upcomingCount }}</span>
            </button>
            <button
              type="button"
              class="sy-filter-tab"
              :class="{ active: statusFilter === 'ARCHIVED' }"
              @click="statusFilter = 'ARCHIVED'"
            >
              <span>Archived</span>
              <span class="sy-tab-count">{{ archivedCount }}</span>
            </button>
          </div>
        </div>

        <div v-if="loading" class="sy-empty-box">Loading school years...</div>
        <div v-else-if="filteredSchoolYears.length === 0" class="sy-empty-box">
          No school year records found for the selected category.
        </div>
        <div v-else class="table-wrapper">
          <table class="data-table sy-table">
            <thead>
              <tr>
                <th>School Year</th>
                <th>Start Date</th>
                <th>End Date</th>
                <th>Status</th>
                <th class="text-center">Teachers</th>
                <th class="text-center">Learners</th>
                <th class="th-actions text-center">Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="sy in filteredSchoolYears" :key="sy.id">
                <td class="font-semibold">{{ sy.name }}</td>
                <td>{{ formatDisplayDate(sy.startDate) }}</td>
                <td>{{ formatDisplayDate(sy.endDate) }}</td>
                <td>
                  <span
                    class="badge"
                    :class="{
                      'badge-success': sy.status === 'ACTIVE',
                      'badge-info': sy.status === 'UPCOMING',
                      'badge-muted': sy.status === 'ARCHIVED',
                    }"
                  >
                    {{ sy.statusLabel }}
                  </span>
                </td>
                <td class="text-center">{{ sy.teacherCount ?? 0 }}</td>
                <td class="text-center">{{ sy.learnerCount ?? 0 }}</td>
                <td class="td-actions text-center">
                  <div class="cell-actions sy-cell-actions">
                    <button
                      type="button"
                      class="btn-icon btn-icon-view"
                      title="View Details"
                      aria-label="View Details"
                      @click="openDetailsModal(sy)"
                    >
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                        <circle cx="12" cy="12" r="3"/>
                      </svg>
                    </button>

                    <button
                      v-if="sy.status !== 'ARCHIVED'"
                      type="button"
                      class="btn-icon btn-icon-edit"
                      title="Edit"
                      aria-label="Edit School Year"
                      @click="openEditModal(sy)"
                    >
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/>
                      </svg>
                    </button>

                    <button
                      v-if="sy.status === 'UPCOMING' && sy.canDelete"
                      type="button"
                      class="btn-icon btn-icon-danger"
                      title="Delete School Year"
                      aria-label="Delete School Year"
                      @click="openDeleteModal(sy)"
                    >
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <polyline points="3 6 5 6 21 6"/>
                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                        <line x1="10" y1="11" x2="10" y2="17"/>
                        <line x1="14" y1="11" x2="14" y2="17"/>
                      </svg>
                    </button>

                    <button
                      v-if="sy.status === 'ARCHIVED'"
                      type="button"
                      class="btn-sy-restore"
                      title="Restore School Year"
                      aria-label="Restore School Year"
                      @click="openRestoreModal(sy)"
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <polyline points="1 4 1 10 7 10" />
                        <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
                      </svg>
                      <span>Restore</span>
                    </button>

                    <button
                      v-if="sy.status === 'ARCHIVED' && sy.canDelete"
                      type="button"
                      class="btn-icon btn-icon-danger"
                      title="Delete School Year"
                      aria-label="Delete School Year"
                      @click="openDeleteModal(sy)"
                    >
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <polyline points="3 6 5 6 21 6"/>
                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                        <line x1="10" y1="11" x2="10" y2="17"/>
                        <line x1="14" y1="11" x2="14" y2="17"/>
                      </svg>
                    </button>

                    <button
                      v-if="sy.status === 'UPCOMING'"
                      type="button"
                      class="btn btn-primary btn-xs"
                      title="Prepare & Activate School Year"
                      @click="startTransitionWizard(sy)"
                    >
                      Prepare
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </template>

    <!-- ====================================================== -->
    <!-- TRANSITION STEPPER MODE                                -->
    <!-- ====================================================== -->
    <template v-else>
      <div class="creation-wizard-card" ref="stepperTopRef">
        <div class="wizard-stepper-header">
          <div
            v-for="(s, idx) in wizardSteps"
            :key="s.num"
            class="wizard-step-node"
            :class="{
              active: wizardStep === s.num,
              completed: wizardStep > s.num,
              clickable: s.num < wizardStep,
              'is-last': idx === wizardSteps.length - 1,
            }"
            :role="s.num < wizardStep ? 'button' : undefined"
            :tabindex="s.num < wizardStep ? 0 : undefined"
            @click="s.num < wizardStep ? goToStep(s.num) : null"
            @keydown.enter="s.num < wizardStep ? goToStep(s.num) : null"
          >
            <div class="step-badge">{{ s.num }}</div>
            <div class="step-text">
              <span class="step-label">STEP {{ s.num }}</span>
              <span class="step-title">{{ s.label }}</span>
            </div>
            <div v-if="idx < wizardSteps.length - 1" class="step-divider"></div>
          </div>
        </div>

        <div class="wizard-body-content" ref="wizardContentRef">
        <!-- STEP 1: School Year Information -->
        <div v-if="wizardStep === 1" class="wizard-step-pane">
          <h3 class="step-heading">Step 1: School Year Information</h3>
          <p class="step-desc">
            {{ archiveFlowNotice || `Select an existing Upcoming school year or enter details for the next school year. The current active school year (${activeSchoolYear?.name || 'None'}) remains active until final Step 5 confirmation.` }}
          </p>

          <div v-if="upcomingSchoolYears.length > 0" class="sy-form-group">
            <label class="sy-label">Select Upcoming School Year</label>
            <select v-model="selectedUpcomingId" class="sy-input" @change="onSelectExistingUpcoming">
              <option value="">-- Create New Upcoming School Year --</option>
              <option v-for="u in upcomingSchoolYears" :key="u.id" :value="String(u.id)">
                {{ u.name }} ({{ formatDisplayDate(u.startDate) }} – {{ formatDisplayDate(u.endDate) }})
              </option>
            </select>
          </div>

          <div class="sy-form-grid">
            <div class="sy-form-group">
              <label class="sy-label">School Year <span class="req">*</span></label>
              <input
                ref="step1NameRef"
                v-model="step1Form.name"
                type="text"
                class="sy-input"
                :class="{ 'input-error': step1Errors.name }"
                placeholder="e.g., 2027–2028"
              />
              <span v-if="step1Errors.name" class="field-error">{{ step1Errors.name }}</span>
            </div>

            <div class="sy-form-group">
              <label class="sy-label">Start Date <span class="req">*</span></label>
              <input
                ref="step1StartRef"
                v-model="step1Form.startDate"
                type="date"
                class="sy-input"
                :class="{ 'input-error': step1Errors.startDate }"
              />
              <span v-if="step1Errors.startDate" class="field-error">{{ step1Errors.startDate }}</span>
            </div>

            <div class="sy-form-group">
              <label class="sy-label">End Date <span class="req">*</span></label>
              <input
                ref="step1EndRef"
                v-model="step1Form.endDate"
                type="date"
                class="sy-input"
                :class="{ 'input-error': step1Errors.endDate }"
              />
              <span v-if="step1Errors.endDate" class="field-error">{{ step1Errors.endDate }}</span>
            </div>
          </div>

          <div v-if="step1ServerError" class="sy-alert-error">{{ step1ServerError }}</div>

          <div class="wizard-footer">
            <button type="button" class="btn btn-outline" @click="exitWizard">Cancel</button>
            <button type="button" class="btn btn-primary" :disabled="wizardBusy" @click="submitStep1">
              {{ wizardBusy ? 'Saving...' : 'Next: Teacher Assignments' }}
            </button>
          </div>
        </div>

        <!-- STEP 2: Teacher Assignments -->
        <div v-if="wizardStep === 2" class="wizard-step-pane">
          <h3 class="step-heading">Step 2: Teacher Assignments</h3>
          <p class="step-desc">
            Retain or reassign each teacher's Learning Center for <strong>{{ step1Form.name }}</strong>. Previous school year assignments are preserved intact.
          </p>

          <div class="table-wrapper">
            <table class="data-table sy-table">
              <thead>
                <tr>
                  <th>Teacher Name</th>
                  <th>Handled ALS Level</th>
                  <th>Previous Learning Center</th>
                  <th>New Learning Center Assignment</th>
                  <th>Assignment Status</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="t in teacherAssignments" :key="t.teacherId">
                  <td class="font-semibold">{{ t.teacherName }}</td>
                  <td class="sy-readonly-level">{{ formatAlsLevelLabel(t.alsLevel) }}</td>
                  <td>{{ t.previousLearningCenterName }}</td>
                  <td>
                    <select
                      v-model="t.newLearningCenterId"
                      class="sy-input sy-input-sm"
                      @change="updateTeacherAssignmentStatus(t)"
                    >
                      <option :value="null">-- Select Learning Center --</option>
                      <option v-for="c in learningCenters" :key="c.id" :value="c.id">
                        {{ c.name }}
                      </option>
                    </select>
                  </td>
                  <td>
                    <span
                      class="badge"
                      :class="{
                        'badge-success': t.assignmentStatus === 'Retained',
                        'badge-info': t.assignmentStatus === 'Reassigned',
                        'badge-danger': t.assignmentStatus === 'Unassigned',
                      }"
                    >
                      {{ t.assignmentStatus }}
                    </span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div v-if="step2Error" class="sy-alert-error">{{ step2Error }}</div>

          <div class="wizard-footer">
            <button type="button" class="btn btn-outline" @click="goToStep(1)">Back</button>
            <button type="button" class="btn btn-primary" @click="submitStep2">
              Next: Learner Continuation
            </button>
          </div>
        </div>

        <!-- STEP 3: Learner Continuation -->
        <div v-if="wizardStep === 3" class="wizard-step-pane">
          <h3 class="step-heading">Step 3: Learner Continuation</h3>
          <p class="step-desc">
            Review existing learners and assign their status, learning center, and teacher for <strong>{{ step1Form.name }}</strong>. Existing ALS levels are preserved.
          </p>

          <div class="step3-filters">
            <input
              v-model="learnerSearch"
              type="text"
              class="sy-input sy-input-sm step3-filter-search"
              placeholder="Search Learner Name or LRN"
            />
            <select v-model="learnerFilterCenter" class="sy-input sy-input-sm step3-filter-select">
              <option value="">All Previous CLCs</option>
              <option v-for="c in learningCenters" :key="c.id" :value="String(c.id)">{{ c.name }}</option>
            </select>
            <select v-model="learnerFilterLevel" class="sy-input sy-input-sm step3-filter-select">
              <option value="">All ALS Levels</option>
              <option value="A&E Elementary">A&amp;E Elementary</option>
              <option value="A&E Junior High">A&amp;E Junior High</option>
            </select>
            <select v-model="learnerFilterTeacher" class="sy-input sy-input-sm step3-filter-select">
              <option value="">All Previous Teachers</option>
              <option v-for="t in teacherAssignments" :key="t.teacherId" :value="String(t.teacherId)">
                {{ t.teacherName }}
              </option>
            </select>
            <select v-model="learnerFilterStatus" class="sy-input sy-input-sm step3-filter-select">
              <option value="">All Statuses</option>
              <option v-for="opt in continuationOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
            </select>
            <ClearFiltersButton @click="clearStep3Filters" />
          </div>

          <div class="bulk-actions-bar" v-if="selectedLearnerIds.length > 0">
            <span class="bulk-count">{{ selectedLearnerIds.length }} learner(s) selected</span>
            <select v-model="bulkContinuationStatus" class="sy-input sy-input-xs">
              <option value="">Set Status...</option>
              <option v-for="opt in continuationOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
            </select>
            <select v-model="bulkCenterId" class="sy-input sy-input-xs">
              <option value="">Set New CLC...</option>
              <option v-for="c in learningCenters" :key="c.id" :value="String(c.id)">{{ c.name }}</option>
            </select>
            <select v-model="bulkTeacherId" class="sy-input sy-input-xs">
              <option value="">Set New Teacher...</option>
              <option v-for="t in teacherAssignments" :key="t.teacherId" :value="String(t.teacherId)">
                {{ t.teacherName }}
              </option>
            </select>
            <button type="button" class="btn btn-primary btn-xs" @click="applyBulkAction">Apply to Selected</button>
          </div>

          <div class="table-wrapper">
            <table class="data-table sy-table sy-table-compact step3-learners-table">
              <thead>
                <tr>
                  <th class="th-check text-center">
                    <input type="checkbox" :checked="allFilteredSelected" @change="toggleSelectAllLearners" />
                  </th>
                  <th class="col-learner-lrn">Learner / LRN</th>
                  <th class="col-als-level">ALS Level</th>
                  <th class="col-prev-clc">Previous CLC &amp; Teacher</th>
                  <th class="col-status-select">Status</th>
                  <th class="col-new-clc">New Learning Center</th>
                  <th class="col-new-teacher">New Assigned Teacher</th>
                  <th class="col-unfinished text-center">Unfinished Modules</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="l in filteredStep3Learners" :key="l.learnerId">
                  <td class="th-check text-center">
                    <input type="checkbox" :value="l.learnerId" v-model="selectedLearnerIds" />
                  </td>
                  <td class="col-learner-lrn">
                    <div class="font-semibold">{{ l.learnerName }}</div>
                    <div class="text-muted-xs">LRN: {{ l.lrn }}</div>
                  </td>
                  <td class="col-als-level sy-readonly-level">
                    {{ formatAlsLevelLabel(l.currentLevel) }}
                  </td>
                  <td class="col-prev-clc">
                    <div>{{ l.previousLearningCenterName }}</div>
                    <div class="text-muted-xs">{{ l.previousTeacherName }}</div>
                  </td>
                  <td class="col-status-select">
                    <select v-model="l.continuationStatus" class="sy-input sy-input-xs">
                      <option v-for="opt in continuationOptions" :key="opt.value" :value="opt.value">
                        {{ opt.label }}
                      </option>
                    </select>
                  </td>
                  <td class="col-new-clc">
                    <select
                      v-model="l.newLearningCenterId"
                      class="sy-input sy-input-xs"
                      :disabled="isExitingStatus(l.continuationStatus)"
                      @change="onLearnerCenterChange(l)"
                    >
                      <option :value="null">-- Select CLC --</option>
                      <option v-for="c in learningCenters" :key="c.id" :value="c.id">{{ c.name }}</option>
                    </select>
                  </td>
                  <td class="col-new-teacher">
                    <select
                      v-model="l.newTeacherId"
                      class="sy-input sy-input-xs"
                      :disabled="isExitingStatus(l.continuationStatus)"
                    >
                      <option :value="null">-- Select Teacher --</option>
                      <option v-for="t in getEligibleTeachersForLearner(l)" :key="t.teacherId" :value="t.teacherId">
                        {{ t.teacherName }}
                      </option>
                    </select>
                  </td>
                  <td class="col-unfinished text-center">
                    <button
                      v-if="l.unfinishedModules.length > 0 && !isExitingStatus(l.continuationStatus)"
                      type="button"
                      class="btn btn-outline btn-xs"
                      @click="openModulesReviewModal(l)"
                    >
                      Review ({{ countCarriedForLearner(l) }}/{{ l.unfinishedModules.length }})
                    </button>
                    <span v-else class="text-muted-xs">—</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div v-if="step3Error" class="sy-alert-error">{{ step3Error }}</div>

          <div class="wizard-footer">
            <button type="button" class="btn btn-outline" @click="goToStep(2)">Back</button>
            <button type="button" class="btn btn-primary" @click="submitStep3">
              Next: Review &amp; Confirm
            </button>
          </div>
        </div>

        <!-- STEP 4: Review and Confirm -->
        <div v-if="wizardStep === 4" class="wizard-step-pane">
          <h3 class="step-heading">Step 4: Review and Confirm</h3>
          <p class="step-desc">
            Review the transition summary before archiving <strong>{{ activeSchoolYear?.name || 'the current school year' }}</strong> and activating <strong>{{ step1Form.name }}</strong>.
          </p>

          <div class="review-summary-grid">
            <div class="review-card">
              <span class="sy-stat-label">Previous School Year</span>
              <strong>{{ activeSchoolYear?.name || 'None' }}</strong>
            </div>
            <div class="review-card">
              <span class="sy-stat-label">Upcoming School Year</span>
              <strong>{{ step1Form.name }}</strong>
            </div>
            <div class="review-card">
              <span class="sy-stat-label">Total Teachers</span>
              <strong>{{ teacherAssignments.length }}</strong>
            </div>
            <div class="review-card">
              <span class="sy-stat-label">Retained Teachers</span>
              <strong>{{ reviewSummary.retainedTeachers }}</strong>
            </div>
            <div class="review-card">
              <span class="sy-stat-label">Reassigned Teachers</span>
              <strong>{{ reviewSummary.reassignedTeachers }}</strong>
            </div>
            <div class="review-card">
              <span class="sy-stat-label">Continuing Learners</span>
              <strong>{{ reviewSummary.continuingLearners }}</strong>
            </div>
            <div class="review-card">
              <span class="sy-stat-label">Program Completers</span>
              <strong>{{ reviewSummary.completerLearners }}</strong>
            </div>
            <div class="review-card">
              <span class="sy-stat-label">Inactive</span>
              <strong>{{ reviewSummary.inactiveLearners }}</strong>
            </div>
            <div class="review-card" :class="{ 'review-card-warn': reviewSummary.unassignedTeachers > 0 }">
              <span class="sy-stat-label">Unassigned Teachers</span>
              <strong>{{ reviewSummary.unassignedTeachers }}</strong>
            </div>
            <div class="review-card" :class="{ 'review-card-warn': reviewSummary.unassignedLearners > 0 }">
              <span class="sy-stat-label">Unassigned Continuing Learners</span>
              <strong>{{ reviewSummary.unassignedLearners }}</strong>
            </div>
            <div class="review-card">
              <span class="sy-stat-label">Carried-Forward Modules</span>
              <strong>{{ reviewSummary.carriedModules }}</strong>
            </div>
          </div>

          <div v-if="reviewSummary.unassignedTeachers > 0 || reviewSummary.unassignedLearners > 0" class="sy-alert-error">
            Activation is blocked until all teachers and all Continuing learners have confirmed assignments.
          </div>

          <div class="wizard-footer">
            <button type="button" class="btn btn-outline" @click="goToStep(3)">Back</button>
            <button
              type="button"
              class="btn btn-primary"
              :disabled="reviewSummary.unassignedTeachers > 0 || reviewSummary.unassignedLearners > 0"
              @click="showActivateModal = true"
            >
              Archive &amp; Activate School Year
            </button>
          </div>
        </div>
        </div>
      </div>
    </template>

    <!-- ====================================================== -->
    <!-- MODAL: ADD / EDIT SCHOOL YEAR                          -->
    <!-- ====================================================== -->
    <div v-if="showEditModal" class="modal-overlay" @click.self="showEditModal = false">
      <div class="modal-card">
        <div class="modal-header">
          <h3>{{ editingSy ? 'Edit School Year' : 'Add School Year' }}</h3>
          <button type="button" class="modal-close" @click="showEditModal = false">&times;</button>
        </div>
        <div class="modal-body">
          <div class="sy-form-group">
            <label class="sy-label">School Year <span class="req">*</span></label>
            <input v-model="modalForm.name" type="text" class="sy-input" placeholder="e.g., 2027–2028" />
          </div>
          <div class="sy-form-group">
            <label class="sy-label">Start Date <span class="req">*</span></label>
            <input v-model="modalForm.startDate" type="date" class="sy-input" />
          </div>
          <div class="sy-form-group">
            <label class="sy-label">End Date <span class="req">*</span></label>
            <input v-model="modalForm.endDate" type="date" class="sy-input" />
          </div>
          <div v-if="modalError" class="sy-alert-error">{{ modalError }}</div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-outline" @click="showEditModal = false">Cancel</button>
          <button type="button" class="btn btn-primary" :disabled="modalSaving" @click="saveSchoolYearModal">
            {{ modalSaving ? 'Saving...' : 'Save School Year' }}
          </button>
        </div>
      </div>
    </div>

    <!-- ====================================================== -->
    <!-- MODAL: VIEW SCHOOL YEAR DETAILS                        -->
    <!-- ====================================================== -->
    <div v-if="showDetailsModal" class="modal-overlay" @click.self="showDetailsModal = false">
      <div class="modal-card modal-card-xl">
        <div class="modal-header">
          <div>
            <h3>School Year Details</h3>
            <p class="modal-subtitle">{{ detailsData?.schoolYear?.name }}</p>
          </div>
          <button type="button" class="modal-close" @click="showDetailsModal = false">&times;</button>
        </div>
        <div class="modal-body" v-if="detailsData">
          <div class="details-meta-grid">
            <div class="details-meta-item">
              <span class="sy-stat-label">School Year</span>
              <strong>{{ detailsData.schoolYear.name }}</strong>
            </div>
            <div class="details-meta-item">
              <span class="sy-stat-label">Status</span>
              <span
                class="badge"
                :class="{
                  'badge-success': detailsData.schoolYear.status === 'ACTIVE',
                  'badge-info': detailsData.schoolYear.status === 'UPCOMING',
                  'badge-muted': detailsData.schoolYear.status === 'ARCHIVED',
                }"
              >
                {{ detailsData.schoolYear.statusLabel }}
              </span>
            </div>
            <div class="details-meta-item">
              <span class="sy-stat-label">Start Date</span>
              <strong>{{ formatDisplayDate(detailsData.schoolYear.startDate) }}</strong>
            </div>
            <div class="details-meta-item">
              <span class="sy-stat-label">End Date</span>
              <strong>{{ formatDisplayDate(detailsData.schoolYear.endDate) }}</strong>
            </div>
            <div class="details-meta-item">
              <span class="sy-stat-label">Assigned Teachers</span>
              <strong>{{ detailsData.teacherAssignments.length }}</strong>
            </div>
            <div class="details-meta-item">
              <span class="sy-stat-label">Total Learners</span>
              <strong>{{ detailsData.learnerAssignments.length }}</strong>
            </div>
            <div class="details-meta-item" v-if="detailsData.schoolYear.activatedAt">
              <span class="sy-stat-label">Activated On</span>
              <strong>{{ formatDisplayDate(detailsData.schoolYear.activatedAt) }}</strong>
            </div>
            <div class="details-meta-item" v-if="detailsData.schoolYear.archivedAt">
              <span class="sy-stat-label">Archived On</span>
              <strong>{{ formatDisplayDate(detailsData.schoolYear.archivedAt) }}</strong>
            </div>
          </div>

          <!-- Two Organized Tabs -->
          <div class="sy-filter-tabs" style="margin-bottom: 1rem;">
            <button
              type="button"
              class="sy-filter-tab"
              :class="{ active: detailsTab === 'teachers' }"
              @click="detailsTab = 'teachers'"
            >
              <span>Assigned Teachers</span>
              <span class="sy-tab-count">{{ detailsData.teacherAssignments.length }}</span>
            </button>
            <button
              type="button"
              class="sy-filter-tab"
              :class="{ active: detailsTab === 'learners' }"
              @click="detailsTab = 'learners'"
            >
              <span>Learners</span>
              <span class="sy-tab-count">{{ detailsData.learnerAssignments.length }}</span>
            </button>
          </div>

          <div v-if="detailsTab === 'teachers'" class="table-wrapper">
            <table class="data-table sy-table sy-table-compact">
              <thead>
                <tr>
                  <th>Teacher Name</th>
                  <th>Assigned Learning Center</th>
                  <th>Handled ALS Level</th>
                  <th class="col-status text-center">Status</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="detailsData.teacherAssignments.length === 0">
                  <td colspan="4" class="text-center text-muted">No teacher assignments recorded for this school year.</td>
                </tr>
                <tr v-for="ta in detailsData.teacherAssignments" :key="ta.id">
                  <td class="font-semibold">{{ ta.teacherName }}</td>
                  <td>{{ ta.learningCenterName }}</td>
                  <td>{{ ta.alsLevel }}</td>
                  <td class="col-status text-center">
                    <span
                      class="sy-cont-badge"
                      :class="formatTeacherDetailsStatus(ta) === 'Active' ? 'sy-cont-active' : 'sy-cont-inactive'"
                    >
                      {{ formatTeacherDetailsStatus(ta) }}
                    </span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div v-else class="table-wrapper">
            <table class="data-table sy-table sy-table-compact sy-details-learner-table">
              <thead>
                <tr>
                  <th class="col-learner">Learner Name</th>
                  <th class="col-lrn">LRN</th>
                  <th class="col-level">ALS Level</th>
                  <th class="col-clc">Learning Center</th>
                  <th class="col-teacher">Assigned Teacher</th>
                  <th class="col-status text-center">STATUS</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="detailsData.learnerAssignments.length === 0">
                  <td colspan="6" class="text-center text-muted">No learner assignments recorded for this school year.</td>
                </tr>
                <tr v-for="la in detailsData.learnerAssignments" :key="la.id">
                  <td class="col-learner font-semibold">{{ la.learnerName }}</td>
                  <td class="col-lrn">{{ la.lrn }}</td>
                  <td class="col-level">{{ la.level }}</td>
                  <td class="col-clc">{{ la.learningCenterName }}</td>
                  <td class="col-teacher">{{ la.teacherName }}</td>
                  <td class="col-status text-center">
                    <span
                      class="sy-cont-badge"
                      :class="getLearnerDetailsBadgeClass(la, detailsData.schoolYear.status)"
                    >
                      {{ formatLearnerDetailsStatus(la, detailsData.schoolYear.status) }}
                    </span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-outline" @click="showDetailsModal = false">Close</button>
        </div>
      </div>
    </div>

    <!-- ====================================================== -->
    <!-- MODAL: UNFINISHED MODULES REVIEW                       -->
    <!-- ====================================================== -->
    <div v-if="reviewingLearner" class="modal-overlay" @click.self="reviewingLearner = null">
      <div class="modal-card modal-card-lg">
        <div class="modal-header">
          <h3>Unfinished Modules: {{ reviewingLearner.learnerName }}</h3>
          <button type="button" class="modal-close" @click="reviewingLearner = null">&times;</button>
        </div>
        <div class="modal-body">
          <p class="step-desc">
            Select unfinished modules to carry forward into <strong>{{ step1Form.name }}</strong>. Existing Pre-Test scores, PDF reading progress, and submitted activities are preserved without resetting.
          </p>
          <div class="table-wrapper">
            <table class="data-table sy-table sy-table-compact">
              <thead>
                <tr>
                  <th>Carry Forward</th>
                  <th>Module</th>
                  <th>Current Status</th>
                  <th>Progress</th>
                  <th>New Deadline</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="m in reviewingLearner.unfinishedModules" :key="m.assignmentId">
                  <td><input type="checkbox" v-model="m.carryForward" /></td>
                  <td>
                    <div class="font-semibold">{{ m.moduleTitle }}</div>
                    <div class="text-muted-xs">{{ m.strandName }}</div>
                  </td>
                  <td>{{ m.progressStatus === 'IN_PROGRESS' ? 'In Progress' : 'Not Started' }}</td>
                  <td>{{ m.completedPages }}/{{ m.totalPages }} pages</td>
                  <td>
                    <input type="date" v-model="m.newDueDate" class="sy-input sy-input-xs" :disabled="!m.carryForward" />
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-primary" @click="reviewingLearner = null">Done</button>
        </div>
      </div>
    </div>

    <!-- ====================================================== -->
    <!-- MODAL: STEP 5 ARCHIVE & ACTIVATE CONFIRMATION          -->
    <!-- ====================================================== -->
    <div v-if="showActivateModal" class="modal-overlay delete-sy-overlay" @click.self="!activating && (showActivateModal = false)">
      <div class="activate-sy-card" role="dialog" aria-modal="true" aria-labelledby="activate-sy-title">
        <button
          type="button"
          class="delete-sy-close"
          :disabled="activating"
          aria-label="Close"
          @click="showActivateModal = false"
        >
          &times;
        </button>

        <div class="activate-sy-icon-badge" aria-hidden="true">
          <svg
            width="26"
            height="26"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.1"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <polyline points="21 8 21 21 3 21 3 8" />
            <rect x="1" y="3" width="22" height="5" />
            <line x1="10" y1="12" x2="14" y2="12" />
          </svg>
        </div>

        <h3 id="activate-sy-title" class="delete-sy-title">Archive &amp; Activate School Year</h3>

        <p class="delete-sy-message">
          Are you sure you want to activate School Year
          <strong class="delete-sy-highlight">{{ step1Form.name }}</strong>?
        </p>

        <div class="activate-sy-comparison-grid">
          <div class="activate-sy-summary-box">
            <div class="activate-sy-box-title">Current School Year</div>
            <div class="activate-sy-row">
              <span>School Year:</span>
              <strong>{{ activeSchoolYear?.name || 'None' }}</strong>
            </div>
            <div class="activate-sy-row">
              <span>Current Status:</span>
              <span class="badge badge-success">Active</span>
            </div>
            <div class="activate-sy-row">
              <span>New Status:</span>
              <span class="badge badge-muted">Archived</span>
            </div>
          </div>

          <div class="activate-sy-summary-box activate-sy-summary-new">
            <div class="activate-sy-box-title">New School Year</div>
            <div class="activate-sy-row">
              <span>School Year:</span>
              <strong>{{ step1Form.name }}</strong>
            </div>
            <div class="activate-sy-row">
              <span>Current Status:</span>
              <span class="badge badge-info">Upcoming</span>
            </div>
            <div class="activate-sy-row">
              <span>New Status:</span>
              <span class="badge badge-success">Active</span>
            </div>
          </div>
        </div>

        <p class="activate-sy-note">
          The current school year will be automatically archived. Previous learner records, teacher assignments, and learning materials will be preserved.
        </p>

        <div v-if="activateError" class="sy-alert-error delete-sy-error">{{ activateError }}</div>

        <div class="delete-sy-actions">
          <button
            type="button"
            class="btn-sy-delete-cancel"
            :disabled="activating"
            @click="showActivateModal = false"
          >
            Cancel
          </button>
          <button
            type="button"
            class="btn-sy-activate-confirm"
            :disabled="activating"
            @click="confirmActivate"
          >
            {{ activating ? 'Activating...' : 'Archive & Activate' }}
          </button>
        </div>
      </div>
    </div>

    <!-- ====================================================== -->
    <!-- MODAL: ACTIVATION SUCCESS CONFIRMATION                 -->
    <!-- ====================================================== -->
    <div v-if="showSuccessModal" class="modal-overlay delete-sy-overlay" @click.self="closeSuccessModal">
      <div class="delete-sy-card" role="dialog" aria-modal="true" aria-labelledby="success-sy-title">
        <div class="success-sy-icon-badge" aria-hidden="true">
          <svg
            width="28"
            height="28"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.4"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
            <polyline points="22 4 12 14.01 9 11.01" />
          </svg>
        </div>

        <h3 id="success-sy-title" class="delete-sy-title">School Year Activated Successfully!</h3>

        <p class="delete-sy-message">
          School Year <strong class="delete-sy-highlight">{{ successActivationInfo.newName }}</strong> is now active.
          <template v-if="successActivationInfo.prevName">
            School Year <strong class="delete-sy-highlight">{{ successActivationInfo.prevName }}</strong> has been successfully archived.
          </template>
        </p>

        <div class="delete-sy-actions">
          <button type="button" class="btn-sy-activate-confirm" @click="closeSuccessModal">
            Done
          </button>
        </div>
      </div>
    </div>

    <!-- ====================================================== -->
    <!-- MODAL: DELETE UPCOMING SCHOOL YEAR                     -->
    <!-- ====================================================== -->
    <div v-if="showDeleteModal" class="modal-overlay delete-sy-overlay" @click.self="!deleting && (showDeleteModal = false)">
      <div class="delete-sy-card" role="dialog" aria-modal="true" aria-labelledby="delete-sy-title">
        <button
          type="button"
          class="delete-sy-close"
          :disabled="deleting"
          aria-label="Close"
          @click="showDeleteModal = false"
        >
          &times;
        </button>

        <div class="delete-sy-icon-badge" aria-hidden="true">
          <svg
            width="26"
            height="26"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M3 6h18" />
            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
            <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
            <line x1="12" y1="11" x2="12" y2="17" />
          </svg>
        </div>

        <h3 id="delete-sy-title" class="delete-sy-title">
          {{ deleteBlocked ? 'Unable to Delete School Year' : 'Delete School Year?' }}
        </h3>

        <p v-if="!deleteBlocked" class="delete-sy-message">
          Are you sure you want to delete school year
          <strong class="delete-sy-highlight">{{ deletingSy?.name }}</strong>?
          This will permanently remove the school year and its associated teacher assignments.
          Teacher accounts and records from other school years will not be affected.
        </p>

        <p v-if="!deleteBlocked" class="delete-sy-warning">
          This action cannot be undone.
        </p>

        <p v-else class="delete-sy-message">
          {{ deleteError || 'Unable to delete this school year because it contains existing records.' }}
        </p>

        <div v-if="deleteError && !deleteBlocked" class="sy-alert-error delete-sy-error">{{ deleteError }}</div>

        <div class="delete-sy-actions">
          <button
            type="button"
            class="btn-sy-delete-cancel"
            :disabled="deleting"
            @click="closeDeleteModal"
          >
            {{ deleteBlocked ? 'Close' : 'Cancel' }}
          </button>
          <button
            v-if="!deleteBlocked"
            type="button"
            class="btn-sy-delete-confirm"
            :disabled="deleting"
            @click="confirmDeleteSchoolYear"
          >
            {{ deleting ? 'Deleting...' : 'Delete School Year' }}
          </button>
        </div>
      </div>
    </div>

    <!-- ====================================================== -->
    <!-- MODAL: RESTORE ARCHIVED SCHOOL YEAR                    -->
    <!-- ====================================================== -->
    <div v-if="showRestoreModal" class="modal-overlay delete-sy-overlay" @click.self="!restoring && (showRestoreModal = false)">
      <div class="delete-sy-card" role="dialog" aria-modal="true" aria-labelledby="restore-sy-title">
        <button
          type="button"
          class="delete-sy-close"
          :disabled="restoring"
          aria-label="Close"
          @click="showRestoreModal = false"
        >
          &times;
        </button>

        <div class="restore-sy-icon-badge" aria-hidden="true">
          <svg
            width="26"
            height="26"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <polyline points="1 4 1 10 7 10" />
            <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
          </svg>
        </div>

        <h3 id="restore-sy-title" class="delete-sy-title">Restore School Year</h3>

        <p class="delete-sy-message">
          Are you sure you want to restore School Year
          <strong class="delete-sy-highlight">{{ restoringSy?.name }}</strong>
          as the active school year?
        </p>

        <div class="restore-sy-warning">
          <template v-if="activeSchoolYear">
            Restoring this school year will set it as the single active school year, archive the currently active School Year (<strong>{{ activeSchoolYear.name }}</strong>) while preserving all historical records, and restore the selected school year's learner statuses and teacher assignments.
          </template>
          <template v-else>
            Restoring this school year will set it as the single active school year and restore its teacher and learner assignments.
          </template>
        </div>

        <div v-if="restoreError" class="sy-alert-error delete-sy-error">{{ restoreError }}</div>

        <div class="delete-sy-actions">
          <button
            type="button"
            class="btn-sy-delete-cancel"
            :disabled="restoring"
            @click="showRestoreModal = false"
          >
            Cancel
          </button>
          <button
            type="button"
            class="btn-sy-restore-confirm"
            :disabled="restoring"
            @click="confirmRestoreSchoolYear"
          >
            {{ restoring ? 'Restoring...' : 'Restore School Year' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted, nextTick } from 'vue';
import PageHeader from '../components/PageHeader.vue';
import ClearFiltersButton from '../components/ClearFiltersButton.vue';
import {
  getSchoolYears,
  createSchoolYear,
  updateSchoolYear,
  getSchoolYearDetails,
  getTransitionPreview,
  activateSchoolYear,
  deleteSchoolYear,
  restoreSchoolYear,
} from '../api/schoolYears.js';
import { useToast } from '../composables/useToast.js';

const loading = ref(false);
const schoolYears = ref([]);
const statusFilter = ref('ALL');
const { showToast } = useToast();

function formatAlsLevelLabel(val) {
  if (!val) return 'A&E Junior High';
  const norm = String(val).toUpperCase();
  if (norm.includes('ELEM')) return 'A&E Elementary';
  return 'A&E Junior High';
}

function formatDisplayDate(val) {
  if (!val) return '—';
  const d = new Date(val);
  if (isNaN(d.getTime())) return String(val);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

const activeSchoolYear = computed(() => schoolYears.value.find((s) => s.status === 'ACTIVE') || null);
const upcomingSchoolYears = computed(() => schoolYears.value.filter((s) => s.status === 'UPCOMING'));
const activeCount = computed(() => schoolYears.value.filter((s) => s.status === 'ACTIVE').length);
const upcomingCount = computed(() => upcomingSchoolYears.value.length);
const archivedCount = computed(() => schoolYears.value.filter((s) => s.status === 'ARCHIVED').length);

const filteredSchoolYears = computed(() => {
  if (statusFilter.value === 'ALL') return schoolYears.value;
  return schoolYears.value.filter((s) => s.status === statusFilter.value);
});

async function loadSchoolYears() {
  loading.value = true;
  try {
    const res = await getSchoolYears();
    schoolYears.value = Array.isArray(res.data) ? res.data : [];
  } catch (err) {
    showToast(err.response?.data?.error || 'Failed to load school years.', 'error');
  } finally {
    loading.value = false;
  }
}

onMounted(loadSchoolYears);

// Add / Edit Modal
const showEditModal = ref(false);
const editingSy = ref(null);
const modalSaving = ref(false);
const modalError = ref('');
const modalForm = reactive({ name: '', startDate: '', endDate: '' });

function openAddModal() {
  editingSy.value = null;
  modalForm.name = '';
  modalForm.startDate = '';
  modalForm.endDate = '';
  modalError.value = '';
  showEditModal.value = true;
}

function openEditModal(sy) {
  editingSy.value = sy;
  modalForm.name = sy.name;
  modalForm.startDate = sy.startDate || '';
  modalForm.endDate = sy.endDate || '';
  modalError.value = '';
  showEditModal.value = true;
}

async function saveSchoolYearModal() {
  modalError.value = '';
  if (!modalForm.name.trim()) {
    modalError.value = 'Please enter a School Year name.';
    return;
  }
  if (!modalForm.startDate || !modalForm.endDate) {
    modalError.value = 'Please select both Start Date and End Date.';
    return;
  }
  if (new Date(modalForm.endDate) <= new Date(modalForm.startDate)) {
    modalError.value = 'End Date must be later than Start Date.';
    return;
  }
  modalSaving.value = true;
  try {
    if (editingSy.value) {
      await updateSchoolYear(editingSy.value.id, { ...modalForm });
      showToast('School year updated successfully.');
    } else {
      await createSchoolYear({ ...modalForm });
      showToast('Upcoming school year created successfully.');
    }
    showEditModal.value = false;
    await loadSchoolYears();
  } catch (err) {
    modalError.value = err.response?.data?.error || 'Failed to save school year.';
  } finally {
    modalSaving.value = false;
  }
}

// View Details Modal
const showDetailsModal = ref(false);
const detailsData = ref(null);
const detailsTab = ref('teachers');

async function openDetailsModal(sy) {
  try {
    const res = await getSchoolYearDetails(sy.id);
    detailsData.value = res.data;
    detailsTab.value = 'teachers';
    showDetailsModal.value = true;
  } catch (err) {
    showToast(err.response?.data?.error || 'Failed to load school year details.', 'error');
  }
}

// Transition Wizard State
const wizardMode = ref(false);
const wizardStep = ref(1);
const wizardBusy = ref(false);
const archiveFlowNotice = ref('');
const stepperTopRef = ref(null);
const wizardContentRef = ref(null);
const wizardSteps = [
  { num: 1, label: 'School Year Information' },
  { num: 2, label: 'Teacher Assignments' },
  { num: 3, label: 'Learner Continuation' },
  { num: 4, label: 'Review & Confirm' },
  { num: 5, label: 'Archive & Activate' },
];

const selectedUpcomingId = ref('');
const targetSchoolYearId = ref(null);
const step1NameRef = ref(null);
const step1StartRef = ref(null);
const step1EndRef = ref(null);
const step1Form = reactive({ name: '', startDate: '', endDate: '' });
const step1Errors = reactive({ name: '', startDate: '', endDate: '' });
const step1ServerError = ref('');

const learningCenters = ref([]);
const teacherAssignments = ref([]);
const continuationOptions = ref([]);
const learnerDecisions = ref([]);

const step2Error = ref('');
const step3Error = ref('');
const reviewingLearner = ref(null);

const learnerSearch = ref('');
const learnerFilterCenter = ref('');
const learnerFilterLevel = ref('');
const learnerFilterTeacher = ref('');
const learnerFilterStatus = ref('');
const selectedLearnerIds = ref([]);
const bulkContinuationStatus = ref('');
const bulkCenterId = ref('');
const bulkTeacherId = ref('');

function scrollToWizardTop() {
  nextTick(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
}

function goToStep(num) {
  wizardStep.value = num;
  scrollToWizardTop();
}

function startArchiveTransition() {
  const firstUpcoming = upcomingSchoolYears.value[0] || null;
  if (firstUpcoming) {
    archiveFlowNotice.value = `To archive ${activeSchoolYear.value?.name || 'the current school year'}, review and activate the upcoming school year (${firstUpcoming.name}).`;
    startTransitionWizard(firstUpcoming);
  } else {
    archiveFlowNotice.value = `To archive ${activeSchoolYear.value?.name || 'the current school year'} without interrupting active learning operations, create and prepare the upcoming school year first.`;
    startTransitionWizard(null);
  }
}

function startTransitionWizard(existingUpcoming = null) {
  wizardMode.value = true;
  wizardStep.value = 1;
  step1ServerError.value = '';
  step1Errors.name = '';
  step1Errors.startDate = '';
  step1Errors.endDate = '';
  teacherAssignments.value = [];
  learnerDecisions.value = [];
  if (existingUpcoming) {
    selectedUpcomingId.value = String(existingUpcoming.id);
    targetSchoolYearId.value = existingUpcoming.id;
    step1Form.name = existingUpcoming.name;
    step1Form.startDate = existingUpcoming.startDate || '';
    step1Form.endDate = existingUpcoming.endDate || '';
  } else {
    selectedUpcomingId.value = '';
    targetSchoolYearId.value = null;
    step1Form.name = '';
    step1Form.startDate = '';
    step1Form.endDate = '';
  }
  scrollToWizardTop();
}

function onSelectExistingUpcoming() {
  const found = upcomingSchoolYears.value.find((u) => String(u.id) === selectedUpcomingId.value);
  if (found) {
    targetSchoolYearId.value = found.id;
    step1Form.name = found.name;
    step1Form.startDate = found.startDate || '';
    step1Form.endDate = found.endDate || '';
  } else {
    targetSchoolYearId.value = null;
    step1Form.name = '';
    step1Form.startDate = '';
    step1Form.endDate = '';
  }
}

function exitWizard() {
  wizardMode.value = false;
  wizardStep.value = 1;
  archiveFlowNotice.value = '';
}

async function submitStep1() {
  step1Errors.name = '';
  step1Errors.startDate = '';
  step1Errors.endDate = '';
  step1ServerError.value = '';

  let firstInvalidRef = null;
  if (!step1Form.name.trim()) {
    step1Errors.name = 'Please enter the upcoming School Year.';
    firstInvalidRef = firstInvalidRef || step1NameRef.value;
  }
  if (!step1Form.startDate) {
    step1Errors.startDate = 'Please select a Start Date.';
    firstInvalidRef = firstInvalidRef || step1StartRef.value;
  }
  if (!step1Form.endDate) {
    step1Errors.endDate = 'Please select an End Date.';
    firstInvalidRef = firstInvalidRef || step1EndRef.value;
  } else if (step1Form.startDate && new Date(step1Form.endDate) <= new Date(step1Form.startDate)) {
    step1Errors.endDate = 'End Date must be later than Start Date.';
    firstInvalidRef = firstInvalidRef || step1EndRef.value;
  }

  if (firstInvalidRef) {
    nextTick(() => {
      firstInvalidRef.scrollIntoView({ behavior: 'smooth', block: 'center' });
      firstInvalidRef.focus();
    });
    return;
  }

  wizardBusy.value = true;
  try {
    if (targetSchoolYearId.value) {
      await updateSchoolYear(targetSchoolYearId.value, { ...step1Form });
    } else {
      const created = await createSchoolYear({ ...step1Form });
      targetSchoolYearId.value = created.data.id;
      selectedUpcomingId.value = String(created.data.id);
      await loadSchoolYears();
    }

    if (teacherAssignments.value.length === 0) {
      const prevRes = await getTransitionPreview(targetSchoolYearId.value);
      learningCenters.value = prevRes.data.learningCenters || [];
      teacherAssignments.value = prevRes.data.teachers || [];
      const allowed = new Set(['CONTINUING', 'PROGRAM_COMPLETER', 'INACTIVE_DROPPED']);
      const rawOpts = Array.isArray(prevRes.data.continuationStatusOptions)
        ? prevRes.data.continuationStatusOptions.filter((o) => allowed.has(o.value))
        : [];
      continuationOptions.value = rawOpts.length
        ? rawOpts.map((o) => ({
            value: o.value,
            label: o.value === 'INACTIVE_DROPPED' ? 'Inactive' : o.label,
          }))
        : [
            { value: 'CONTINUING', label: 'Continuing' },
            { value: 'PROGRAM_COMPLETER', label: 'Program Completer' },
            { value: 'INACTIVE_DROPPED', label: 'Inactive' },
          ];
      learnerDecisions.value = prevRes.data.learners || [];
    }

    goToStep(2);
  } catch (err) {
    step1ServerError.value = err.response?.data?.error || 'Failed to save school year information.';
  } finally {
    wizardBusy.value = false;
  }
}

function updateTeacherAssignmentStatus(t) {
  if (!t.newLearningCenterId) {
    t.assignmentStatus = 'Unassigned';
  } else if (Number(t.newLearningCenterId) === Number(t.previousLearningCenterId)) {
    t.assignmentStatus = 'Retained';
  } else {
    t.assignmentStatus = 'Reassigned';
  }
}

function getEligibleTeachersForLearner(learner) {
  const learnerLevel = formatAlsLevelLabel(learner?.currentLevel);
  return teacherAssignments.value.filter((t) => {
    const matchesLevel = formatAlsLevelLabel(t.alsLevel) === learnerLevel;
    const matchesCenter =
      !learner?.newLearningCenterId || Number(t.newLearningCenterId) === Number(learner.newLearningCenterId);
    return matchesLevel && matchesCenter;
  });
}

function onLearnerCenterChange(learner) {
  const eligible = getEligibleTeachersForLearner(learner);
  const stillValid = eligible.some((t) => Number(t.teacherId) === Number(learner.newTeacherId));
  if (!stillValid) {
    learner.newTeacherId = eligible.length === 1 ? eligible[0].teacherId : null;
  }
}

function clearStep3Filters() {
  learnerSearch.value = '';
  learnerFilterCenter.value = '';
  learnerFilterLevel.value = '';
  learnerFilterTeacher.value = '';
  learnerFilterStatus.value = '';
}

function submitStep2() {
  step2Error.value = '';
  const unassigned = teacherAssignments.value.filter((t) => !t.newLearningCenterId);
  if (unassigned.length > 0) {
    step2Error.value = `Please assign a Learning Center to all teachers (${unassigned.map((t) => t.teacherName).join(', ')}).`;
    return;
  }
  for (const l of learnerDecisions.value) {
    if (!isExitingStatus(l.continuationStatus)) {
      onLearnerCenterChange(l);
    }
  }
  goToStep(3);
}

function isExitingStatus(status) {
  return status === 'PROGRAM_COMPLETER' || status === 'INACTIVE_DROPPED';
}

const filteredStep3Learners = computed(() => {
  const q = learnerSearch.value.trim().toLowerCase();
  return learnerDecisions.value.filter((l) => {
    if (q && !l.learnerName.toLowerCase().includes(q) && !String(l.lrn).toLowerCase().includes(q)) return false;
    if (learnerFilterCenter.value && String(l.previousLearningCenterId) !== learnerFilterCenter.value) return false;
    if (learnerFilterLevel.value && l.currentLevel !== learnerFilterLevel.value) return false;
    if (learnerFilterTeacher.value && String(l.previousTeacherId) !== learnerFilterTeacher.value) return false;
    if (learnerFilterStatus.value && l.continuationStatus !== learnerFilterStatus.value) return false;
    return true;
  });
});

const allFilteredSelected = computed(() => {
  if (filteredStep3Learners.value.length === 0) return false;
  return filteredStep3Learners.value.every((l) => selectedLearnerIds.value.includes(l.learnerId));
});

function toggleSelectAllLearners(e) {
  if (e.target.checked) {
    selectedLearnerIds.value = filteredStep3Learners.value.map((l) => l.learnerId);
  } else {
    selectedLearnerIds.value = [];
  }
}

function applyBulkAction() {
  const selectedSet = new Set(selectedLearnerIds.value);
  for (const l of learnerDecisions.value) {
    if (!selectedSet.has(l.learnerId)) continue;
    if (bulkContinuationStatus.value) l.continuationStatus = bulkContinuationStatus.value;
    if (bulkCenterId.value && !isExitingStatus(l.continuationStatus)) l.newLearningCenterId = Number(bulkCenterId.value);
    if (bulkTeacherId.value && !isExitingStatus(l.continuationStatus)) l.newTeacherId = Number(bulkTeacherId.value);
  }
  bulkContinuationStatus.value = '';
  bulkCenterId.value = '';
  bulkTeacherId.value = '';
  selectedLearnerIds.value = [];
}

function openModulesReviewModal(learner) {
  reviewingLearner.value = learner;
}

function countCarriedForLearner(learner) {
  return (learner.unfinishedModules || []).filter((m) => m.carryForward).length;
}

function formatTeacherDetailsStatus(ta) {
  const raw = String(ta?.status ?? ta?.assignmentStatus ?? 'Active').trim().toLowerCase();
  return raw === 'inactive' ? 'Inactive' : 'Active';
}

function formatLearnerDetailsStatus(la, schoolYearStatus) {
  if (schoolYearStatus === 'ACTIVE') {
    const raw = String(la?.currentStatus || la?.displayStatus || la?.enrollmentStatus || 'Active')
      .trim()
      .toLowerCase();
    return raw === 'active' ? 'Active' : 'Inactive';
  }
  const code = String(la?.continuationStatus || '').toUpperCase();
  if (code === 'CONTINUING') return 'Continuing';
  if (code === 'PROGRAM_COMPLETER') return 'Program Completer';
  return 'Inactive';
}

function getLearnerDetailsBadgeClass(la, schoolYearStatus) {
  const label = formatLearnerDetailsStatus(la, schoolYearStatus);
  if (label === 'Active') return 'sy-cont-active';
  if (label === 'Continuing') return 'sy-cont-continuing';
  if (label === 'Program Completer') return 'sy-cont-completer';
  return 'sy-cont-inactive';
}

function submitStep3() {
  step3Error.value = '';
  const incomplete = learnerDecisions.value.filter(
    (l) => !isExitingStatus(l.continuationStatus) && (!l.newLearningCenterId || !l.newTeacherId || !l.newLevel)
  );
  if (incomplete.length > 0) {
    step3Error.value = `${incomplete.length} continuing learner(s) still require a confirmed Learning Center, ALS Level, and Assigned Teacher.`;
    return;
  }
  goToStep(4);
}

const reviewSummary = computed(() => {
  let retainedTeachers = 0;
  let reassignedTeachers = 0;
  let unassignedTeachers = 0;
  for (const t of teacherAssignments.value) {
    if (!t.newLearningCenterId) unassignedTeachers++;
    else if (t.assignmentStatus === 'Retained') retainedTeachers++;
    else reassignedTeachers++;
  }

  let continuingLearners = 0;
  let completerLearners = 0;
  let inactiveLearners = 0;
  let unassignedLearners = 0;
  let carriedModules = 0;

  for (const l of learnerDecisions.value) {
    if (l.continuationStatus === 'CONTINUING') continuingLearners++;
    else if (l.continuationStatus === 'PROGRAM_COMPLETER') completerLearners++;
    else inactiveLearners++;

    if (!isExitingStatus(l.continuationStatus)) {
      if (!l.newLearningCenterId || !l.newTeacherId || !l.newLevel) unassignedLearners++;
      carriedModules += countCarriedForLearner(l);
    }
  }

  return {
    retainedTeachers,
    reassignedTeachers,
    unassignedTeachers,
    continuingLearners,
    completerLearners,
    inactiveLearners,
    unassignedLearners,
    carriedModules,
  };
});

// Step 5 Activation
const showActivateModal = ref(false);
const activating = ref(false);
const activateError = ref('');
const showSuccessModal = ref(false);
const successActivationInfo = reactive({ newName: '', prevName: '' });

async function confirmActivate() {
  if (activating.value) return;
  activating.value = true;
  activateError.value = '';
  try {
    const res = await activateSchoolYear(targetSchoolYearId.value, {
      teacherAssignments: teacherAssignments.value.map((t) => ({
        ...t,
        learningCenterId: t.newLearningCenterId,
      })),
      learnerDecisions: learnerDecisions.value,
    });
    showActivateModal.value = false;
    wizardStep.value = 5;
    successActivationInfo.newName = res.data?.activatedSchoolYear?.name || step1Form.name;
    successActivationInfo.prevName = res.data?.archivedSchoolYear?.name || activeSchoolYear.value?.name || '';
    showSuccessModal.value = true;
    try {
      localStorage.setItem('als_school_year_updated_at', String(Date.now()));
      window.dispatchEvent(new CustomEvent('als-school-year-changed'));
    } catch {}
  } catch (err) {
    activateError.value = err.response?.data?.error || 'Failed to activate school year.';
  } finally {
    activating.value = false;
  }
}

async function closeSuccessModal() {
  showSuccessModal.value = false;
  wizardMode.value = false;
  wizardStep.value = 1;
  archiveFlowNotice.value = '';
  teacherAssignments.value = [];
  learnerDecisions.value = [];
  await loadSchoolYears();
  showToast(`School Year ${successActivationInfo.newName} activated successfully.`);
}

// Delete Eligible School Year (Upcoming or Archived without historical records)
const showDeleteModal = ref(false);
const deletingSy = ref(null);
const deleting = ref(false);
const deleteError = ref('');
const deleteBlocked = ref(false);

function openDeleteModal(sy) {
  if (!sy || sy.status === 'ACTIVE') return;
  deletingSy.value = sy;
  deleteError.value = '';
  deleteBlocked.value = sy.canDelete === false;
  if (deleteBlocked.value) {
    deleteError.value =
      sy.deleteBlockedReason ||
      'This school year contains existing historical records and cannot be deleted. Keep it archived to preserve its data.';
  }
  showDeleteModal.value = true;
}

function closeDeleteModal() {
  if (deleting.value) return;
  showDeleteModal.value = false;
  deletingSy.value = null;
  deleteError.value = '';
  deleteBlocked.value = false;
}

async function confirmDeleteSchoolYear() {
  if (!deletingSy.value || deleting.value || deleteBlocked.value) return;
  deleting.value = true;
  deleteError.value = '';
  try {
    await deleteSchoolYear(deletingSy.value.id);
    showDeleteModal.value = false;
    deletingSy.value = null;
    deleteBlocked.value = false;
    await loadSchoolYears();
    window.dispatchEvent(new CustomEvent('als-school-years-updated'));
    showToast('School year deleted successfully.', 'success');
  } catch (err) {
    const status = err?.response?.status;
    const code = err?.response?.data?.code;
    const serverMsg = err?.response?.data?.error;

    if (status === 409 || code === 'HAS_HISTORICAL_RECORDS') {
      deleteBlocked.value = true;
      deleteError.value =
        serverMsg ||
        'Unable to delete this school year because it contains existing records.';
      showToast('Unable to delete this school year because it contains existing records.', 'error');
      await loadSchoolYears();
    } else if (
      status === 403 ||
      code === 'ACTIVE_SCHOOL_YEAR' ||
      code === 'PREVIOUS_ARCHIVED_SCHOOL_YEAR' ||
      code === 'NO_ACTIVE_SCHOOL_YEAR'
    ) {
      deleteBlocked.value = true;
      deleteError.value = serverMsg || 'This school year cannot be deleted.';
      showToast(deleteError.value, 'error');
      await loadSchoolYears();
    } else {
      deleteError.value = serverMsg || 'Unable to delete school year. Please try again.';
      showToast('Unable to delete school year. Please try again.', 'error');
    }
  } finally {
    deleting.value = false;
  }
}

// Restore Archived School Year
const showRestoreModal = ref(false);
const restoringSy = ref(null);
const restoring = ref(false);
const restoreError = ref('');

function openRestoreModal(sy) {
  restoringSy.value = sy;
  restoreError.value = '';
  showRestoreModal.value = true;
}

async function confirmRestoreSchoolYear() {
  if (!restoringSy.value || restoring.value) return;
  restoring.value = true;
  restoreError.value = '';
  try {
    await restoreSchoolYear(restoringSy.value.id);
    showRestoreModal.value = false;
    restoringSy.value = null;
    await loadSchoolYears();
    try {
      localStorage.setItem('als_school_year_updated_at', String(Date.now()));
      window.dispatchEvent(new CustomEvent('als-school-year-changed'));
    } catch {}
    showToast('School year restored successfully.');
  } catch (err) {
    restoreError.value = err.response?.data?.error || 'Failed to restore school year.';
  } finally {
    restoring.value = false;
  }
}
</script>

<style scoped>
.sy-page {
  padding-bottom: 2.5rem;
}

.sy-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 1.35rem 1.5rem;
  margin-bottom: 1.25rem;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.04);
}

.sy-active-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 1rem;
  flex-wrap: wrap;
  margin-bottom: 1.15rem;
}

.sy-section-label {
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  color: #64748b;
}

.sy-active-title-row {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  margin-top: 0.25rem;
}

.sy-active-name {
  font-size: 1.45rem;
  font-weight: 700;
  color: #092440;
  margin: 0;
}

.sy-active-dates {
  margin: 0.25rem 0 0;
  color: #475569;
  font-size: 0.88rem;
}

.sy-active-actions {
  display: flex;
  gap: 0.5rem;
}

.sy-stats-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.9rem;
}

@media (max-width: 720px) {
  .sy-stats-grid {
    grid-template-columns: 1fr;
  }
}

.sy-stat-item {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 0.9rem 1rem;
}

.sy-stat-label {
  display: block;
  font-size: 0.76rem;
  color: #64748b;
  font-weight: 600;
  margin-bottom: 0.25rem;
}

.sy-stat-val {
  font-size: 1.15rem;
  color: #092440;
}

.sy-records-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 1rem;
  flex-wrap: wrap;
  margin-bottom: 1rem;
}

.sy-card-title {
  margin: 0;
  font-size: 1.05rem;
  font-weight: 700;
  color: #092440;
}

.sy-card-subtitle {
  margin: 0.25rem 0 0;
  font-size: 0.85rem;
  color: #64748b;
}

/* Category Filter Tabs (Matches Notifications & Announcements) */
.sy-filter-tabs {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.sy-filter-tab {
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
}

.sy-filter-tab:hover {
  background: #e2e8f0;
  color: #092440;
}

.sy-filter-tab.active {
  background: #103C78;
  color: #ffffff;
}

.sy-tab-count {
  font-size: 0.72rem;
  font-weight: 700;
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.08);
  color: inherit;
}

.sy-filter-tab.active .sy-tab-count {
  background: rgba(255, 255, 255, 0.25);
  color: #ffffff;
}

.sy-cell-actions {
  display: inline-flex;
  align-items: center;
  justify-content: flex-end;
  gap: 0.4rem;
}

.sy-empty-box {
  padding: 2rem;
  text-align: center;
  color: #64748b;
}

/* Unified Stepper & Wizard Card (matches Teacher Portal Module Upload) */
.creation-wizard-card {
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
  padding: 1.25rem 1.75rem;
  border-bottom: 1px solid #e2e8f0;
  border-top-left-radius: 16px;
  border-top-right-radius: 16px;
  gap: 0.25rem;
}

.wizard-step-node {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  flex: 1;
  min-width: 0;
}

.wizard-step-node.is-last {
  flex: 0 0 auto;
}

.wizard-step-node.clickable {
  cursor: pointer;
}

.step-badge {
  width: 32px;
  height: 32px;
  flex-shrink: 0;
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
  min-width: 0;
}

.step-label {
  font-size: 0.7rem;
  font-weight: 600;
  text-transform: uppercase;
  color: #94a3b8;
  letter-spacing: 0.04em;
  line-height: 1.15;
}

.step-title {
  font-size: 0.82rem;
  font-weight: 600;
  color: #475569;
  line-height: 1.25;
}

.wizard-step-node.active .step-title {
  color: #092440;
  font-weight: 700;
}

.wizard-step-node.completed .step-title {
  color: #334155;
}

.step-divider {
  flex: 1;
  min-width: 14px;
  height: 2px;
  background: #e2e8f0;
  margin: 0 0.65rem;
}

.wizard-step-node.completed .step-divider {
  background: #86efac;
}

.wizard-body-content {
  padding: 2rem;
}

@media (max-width: 1024px) {
  .wizard-stepper-header {
    overflow-x: auto;
    padding: 1rem 1.25rem;
  }

  .wizard-step-node,
  .wizard-step-node.is-last {
    flex: 0 0 auto;
  }

  .step-divider {
    width: 24px;
    flex: 0 0 24px;
  }

  .wizard-body-content {
    padding: 1.5rem;
  }
}

.step-heading {
  margin: 0 0 0.35rem;
  font-size: 1.15rem;
  color: #092440;
}

.step-desc {
  margin: 0 0 1.25rem;
  color: #475569;
  font-size: 0.88rem;
  line-height: 1.5;
}

.sy-form-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 1rem;
  margin-bottom: 1rem;
}

.sy-form-group {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  margin-bottom: 0.85rem;
}

.sy-label {
  font-size: 0.82rem;
  font-weight: 600;
  color: #334155;
}

.req {
  color: #dc2626;
}

.sy-input {
  padding: 0.55rem 0.75rem;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  font-size: 0.88rem;
  color: #092440;
  background: #ffffff;
}

.sy-input-sm {
  padding: 0.4rem 0.6rem;
  font-size: 0.82rem;
}

.sy-input-xs {
  padding: 0.32rem 0.5rem;
  font-size: 0.78rem;
}

.input-error {
  border-color: #dc2626;
}

.field-error {
  color: #dc2626;
  font-size: 0.78rem;
}

.sy-alert-error {
  margin-top: 0.85rem;
  padding: 0.75rem 1rem;
  background: #fef2f2;
  border: 1px solid #fecaca;
  color: #b91c1c;
  border-radius: 8px;
  font-size: 0.85rem;
}

.step3-filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.65rem;
  margin-bottom: 1rem;
}

.step3-filter-search {
  flex: 1 1 210px;
  min-width: 190px;
  height: 38px;
}

.step3-filter-select {
  flex: 0 1 168px;
  min-width: 145px;
  height: 38px;
}

.step3-filters :deep(.btn-clear-filters) {
  height: 38px;
  min-height: 38px;
  white-space: nowrap;
}

.step3-learners-table th,
.step3-learners-table td {
  vertical-align: middle;
}

.step3-learners-table .col-learner-lrn {
  min-width: 210px;
}

.step3-learners-table .col-als-level {
  min-width: 130px;
  white-space: nowrap;
}

.step3-learners-table .col-prev-clc {
  min-width: 155px;
}

.step3-learners-table .col-status-select {
  min-width: 145px;
}

.step3-learners-table .col-new-clc {
  min-width: 155px;
}

.step3-learners-table .col-new-teacher {
  min-width: 165px;
}

.step3-learners-table .col-unfinished {
  min-width: 120px;
  white-space: nowrap;
}

.bulk-actions-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.5rem;
  padding: 0.65rem 0.9rem;
  background: #eef3fa;
  border: 1px solid #bfd2ec;
  border-radius: 8px;
  margin-bottom: 1rem;
}

.bulk-count {
  font-size: 0.82rem;
  font-weight: 700;
  color: #0D3163;
  margin-right: 0.35rem;
}

.text-muted-xs {
  font-size: 0.75rem;
  color: #64748b;
}

.review-summary-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 0.85rem;
  margin-bottom: 1rem;
}

.review-card {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 0.85rem 1rem;
}

.review-card-warn {
  background: #fef2f2;
  border-color: #fecaca;
}

.wizard-footer {
  display: flex;
  justify-content: flex-end;
  gap: 0.65rem;
  margin-top: 1.5rem;
  padding-top: 1rem;
  border-top: 1px solid #e2e8f0;
}

.details-meta-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 0.75rem;
  margin-bottom: 1.15rem;
}

.details-meta-item {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 0.7rem 0.9rem;
}

.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  padding: 1rem;
}

.modal-card {
  background: #ffffff;
  border-radius: 12px;
  width: 100%;
  max-width: 500px;
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  box-shadow: 0 20px 35px rgba(15, 23, 42, 0.2);
}

.modal-card-lg {
  max-width: 880px;
}

.modal-card-xl {
  max-width: 1040px;
}

.sy-details-learner-table th,
.sy-details-learner-table td {
  vertical-align: middle;
}

.sy-details-learner-table .col-learner {
  min-width: 200px;
}

.sy-details-learner-table .col-lrn {
  width: 125px;
  white-space: nowrap;
}

.sy-details-learner-table .col-level {
  width: 145px;
  white-space: nowrap;
}

.sy-details-learner-table .col-clc {
  min-width: 140px;
}

.sy-details-learner-table .col-teacher {
  min-width: 165px;
  white-space: nowrap;
}

.sy-details-learner-table .col-status {
  width: 155px;
  white-space: nowrap;
}

.sy-cont-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0.22rem 0.65rem;
  border-radius: 9999px;
  font-size: 0.75rem;
  font-weight: 600;
  white-space: nowrap;
}

.sy-cont-active,
.sy-cont-continuing {
  background: #dcfce7;
  color: #166534;
}

.sy-cont-completer {
  background: #dbeafe;
  color: #1e40af;
}

.sy-cont-inactive {
  background: #f1f5f9;
  color: #475569;
}

.delete-sy-overlay {
  padding: 1.25rem;
}

.delete-sy-card {
  position: relative;
  background: #ffffff;
  border-radius: 16px;
  width: 100%;
  max-width: 440px;
  padding: 2rem 2rem 1.75rem;
  box-shadow: 0 20px 30px -10px rgba(15, 23, 42, 0.18), 0 10px 15px -5px rgba(15, 23, 42, 0.06);
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}

.delete-sy-close {
  position: absolute;
  top: 0.9rem;
  right: 1rem;
  background: none;
  border: none;
  font-size: 1.45rem;
  line-height: 1;
  color: #64748b;
  cursor: pointer;
  padding: 0.2rem 0.35rem;
  border-radius: 6px;
  transition: background 0.15s ease, color 0.15s ease;
}

.delete-sy-close:hover:not(:disabled) {
  background: #f1f5f9;
  color: #092440;
}

.delete-sy-icon-badge {
  width: 56px;
  height: 56px;
  border-radius: 9999px;
  background: #fee2e2;
  color: #dc2626;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 1rem;
}

.delete-sy-title {
  margin: 0 0 0.5rem;
  font-size: 1.15rem;
  font-weight: 700;
  color: #092440;
}

.delete-sy-message {
  margin: 0;
  font-size: 0.9rem;
  line-height: 1.5;
  color: #475569;
}

.delete-sy-highlight {
  color: #092440;
  font-weight: 600;
}

.delete-sy-warning {
  margin: 0.65rem 0 0;
  font-size: 0.84rem;
  font-weight: 600;
  color: #dc2626;
  line-height: 1.4;
}

.delete-sy-error {
  width: 100%;
  margin-top: 0.9rem;
  text-align: left;
}

.delete-sy-actions {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.75rem;
  margin-top: 1.4rem;
  width: 100%;
}

.btn-sy-delete-cancel,
.btn-sy-delete-confirm {
  height: 40px;
  min-height: 40px;
  padding: 0 1.15rem;
  border-radius: 8px;
  font-size: 0.875rem;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-sy-delete-cancel {
  background: #ffffff;
  border: 1px solid #cbd5e1;
  color: #334155;
}

.btn-sy-delete-cancel:hover:not(:disabled) {
  background: #f8fafc;
  border-color: #94a3b8;
}

.btn-sy-delete-confirm {
  background: #dc2626;
  border: 1px solid #dc2626;
  color: #ffffff;
}

.btn-sy-delete-confirm:hover:not(:disabled) {
  background: #b91c1c;
  border-color: #b91c1c;
}

.btn-sy-delete-cancel:disabled,
.btn-sy-delete-confirm:disabled,
.btn-sy-restore-confirm:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-sy-restore {
  height: 30px;
  padding: 0 0.65rem;
  border-radius: 6px;
  border: 1px solid #bbf7d0;
  background: #f0fdf4;
  color: #15803d;
  font-size: 0.78rem;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  cursor: pointer;
  transition: background 0.15s ease, border-color 0.15s ease, color 0.15s ease;
}

.btn-sy-restore:hover {
  background: #dcfce7;
  border-color: #86efac;
  color: #166534;
}

.restore-sy-icon-badge {
  width: 56px;
  height: 56px;
  border-radius: 9999px;
  background: #dcfce7;
  color: #16a34a;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 1rem;
}

.restore-sy-warning {
  width: 100%;
  margin-top: 0.9rem;
  padding: 0.75rem 0.9rem;
  border-radius: 8px;
  background: #fffbeb;
  border: 1px solid #fde68a;
  color: #92400e;
  font-size: 0.82rem;
  line-height: 1.45;
  text-align: left;
}

.btn-sy-restore-confirm {
  height: 40px;
  min-height: 40px;
  padding: 0 1.15rem;
  border-radius: 8px;
  font-size: 0.875rem;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  background: #16a34a;
  border: 1px solid #16a34a;
  color: #ffffff;
  transition: all 0.15s ease;
}

.sy-readonly-level {
  white-space: nowrap;
  color: #334155;
}

.btn-sy-restore-confirm:hover:not(:disabled) {
  background: #15803d;
  border-color: #15803d;
}

.sy-cell-actions {
  justify-content: center;
}

.activate-sy-card {
  position: relative;
  background: #ffffff;
  border-radius: 16px;
  width: 100%;
  max-width: 540px;
  padding: 2rem 2rem 1.75rem;
  box-shadow: 0 20px 30px -10px rgba(15, 23, 42, 0.18), 0 10px 15px -5px rgba(15, 23, 42, 0.06);
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}

.activate-sy-icon-badge {
  width: 56px;
  height: 56px;
  border-radius: 9999px;
  background: #eef3fa;
  color: #103C78;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 1rem;
}

.success-sy-icon-badge {
  width: 56px;
  height: 56px;
  border-radius: 9999px;
  background: #dcfce7;
  color: #16a34a;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 1rem;
}

.activate-sy-comparison-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.85rem;
  width: 100%;
  margin-top: 1.1rem;
  text-align: left;
}

.activate-sy-summary-box {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 0.85rem 0.95rem;
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

.activate-sy-summary-new {
  background: #f8fafc;
  border-color: #bfd2ec;
}

.activate-sy-box-title {
  font-size: 0.78rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.03em;
  color: #475569;
  margin-bottom: 0.15rem;
}

.activate-sy-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  font-size: 0.82rem;
  color: #334155;
}

.activate-sy-note {
  margin: 0.95rem 0 0;
  font-size: 0.83rem;
  line-height: 1.45;
  color: #475569;
  text-align: center;
}

.btn-sy-activate-confirm {
  height: 40px;
  min-height: 40px;
  padding: 0 1.15rem;
  border-radius: 8px;
  font-size: 0.875rem;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  background: #103C78;
  border: 1px solid #103C78;
  color: #ffffff;
  transition: all 0.15s ease;
}

.btn-sy-activate-confirm:hover:not(:disabled) {
  background: #103C78;
  border-color: #103C78;
}

.btn-sy-activate-confirm:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

@media (max-width: 560px) {
  .activate-sy-comparison-grid {
    grid-template-columns: 1fr;
  }
}

.modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 1rem 1.25rem;
  border-bottom: 1px solid #e2e8f0;
}

.modal-header h3 {
  margin: 0;
  font-size: 1.05rem;
  color: #092440;
}

.modal-subtitle {
  margin: 0.15rem 0 0;
  font-size: 0.82rem;
  color: #64748b;
}

.modal-close {
  background: none;
  border: none;
  font-size: 1.4rem;
  color: #64748b;
  cursor: pointer;
}

.modal-body {
  padding: 1.25rem;
  overflow-y: auto;
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 0.65rem;
  padding: 0.9rem 1.25rem;
  border-top: 1px solid #e2e8f0;
}

.confirm-intro {
  margin: 0 0 0.75rem;
  font-size: 0.9rem;
  color: #334155;
}

.confirm-list {
  margin: 0;
  padding-left: 1.25rem;
  color: #475569;
  font-size: 0.86rem;
  line-height: 1.6;
}

.btn-xs {
  padding: 0.3rem 0.6rem;
  font-size: 0.76rem;
}

.btn-sm {
  padding: 0.4rem 0.75rem;
  font-size: 0.82rem;
}

.toast-notification {
  position: fixed;
  top: calc(var(--header-height, 64px) + 0.875rem);
  right: 24px;
  padding: 0.8rem 1.2rem;
  border-radius: 8px;
  font-size: 0.875rem;
  font-weight: 600;
  z-index: 10099;
  color: #ffffff;
  box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.15);
}

.toast-notification.success {
  background: #15803d;
}

.toast-notification.error {
  background: #dc2626;
}
</style>
