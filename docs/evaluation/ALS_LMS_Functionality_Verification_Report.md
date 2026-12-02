# ALS LMS — Functionality Verification Report

**Project:** A Web-Based Learning Management System for the Alternative Learning System (ALS) in Naawan District  
**Inspection Date:** December 1, 2026  
**Scope:** Static source-code inspection across `admin-portal`, `teacher-portal`, `learner-portal`, and `backend` (including recent commits and uncommitted local changes).  
**Status Note:** Live browser execution against a running MySQL/Supabase database was not performed in this documentation-only pass; all findings below are verified directly from the current source files.

---

## 1. Critical Bugs Identified

1. **Creating a Learner Fails When an Active School Year Exists (`backend/src/routes/learners.js:941`)**
   - **Finding:** `POST /api/learners` creates a `LearnerSchoolYearAssignment` using `level: prismaLevel`, but `prismaLevel` is undefined (the variable defined at line 811 is `alsLevel`).
   - **Impact:** Registering a new learner in Admin Portal while an `ACTIVE` school year exists throws a `ReferenceError` and aborts the transaction.

2. **Broken "Add Learner" Redirect Logs Admin Out (`admin-portal/src/views/AddLearnerView.vue:17`)**
   - **Finding:** Navigating to `/dashboard/learners/add` redirects to `/learners?add=1`, which is not a defined route (valid route is `/dashboard/learners`). The router catch-all redirects to `/`, clearing `localStorage` and logging the Admin out.

3. **Admin Dashboard Quick Actions Do Not Open Creation Modals (`admin-portal/src/views/DashboardView.vue`)**
   - **Finding:** `Register Learner`, `Add Teacher`, `Add Learning Center`, and `Create Schedule` pass `?action=create`, whereas `LearnersView.vue`, `TeachersView.vue`, and `LearningCentersView.vue` check `?add=1` / `?add=true`, and `ScheduleView.vue` ignores both. Only `Create Announcement` works as intended.

4. **Per-Learner Module Deadline Overrides Ignored in Progress Breakdown (`backend/src/routes/submissions.js:575-576`)**
   - **Finding:** `GET /api/submissions/learner-progress` queries `prisma.moduleAssignment.findUnique({ where: { moduleId_learnerId: ... } })`, but `schema.prisma` changed the unique key to `@@unique([moduleId, learnerId, schoolYearId])`. The `.catch(() => null)` silently swallows the error and returns `null`.

5. **Teacher Portal `ReferenceError` Crashes on Specific Actions**
   - `teacher-portal/src/views/ModulesView.vue:2585` (`handleReuseArchivedModule`): Calls `api.get(...)` without importing `api`. Reusing an archived module from `Archive` throws a `ReferenceError`.
   - `teacher-portal/src/views/MyLearnersView.vue:286-288`: Assigns `selectedCenter.value` when `?center=...` is present, but `selectedCenter` is not defined.
   - `teacher-portal/src/views/RecordsView.vue:1115` (`onSchoolYearChange`): Calls `loadLearnerRecords()`, which does not exist (actual function is `fetchRecordsForSelectedLearner()`).

6. **Learner Portal LRN Mismatch Displays Wrong Error Message (`learner-portal/src/views/LoginView.vue:345`)**
   - **Finding:** When Step 2 LRN verification fails, `handleLrnVerification()` calls `recordFailedLoginAttempt()`, which displays the *name* error (`Please i-enter ang imong registered First Name ug Last Name.`) instead of an LRN mismatch error.

7. **Learner Portal Checkbox Questions Break in Results Review (`learner-portal/src/components/AssessmentResultsReview.vue:253-270`)**
   - **Finding:** `isAnswerCorrect`, `isUserOption`, and `isCorrectOption` use string comparison instead of array comparison for multi-select (`CHECKBOX`) questions.

---

## 2. Incomplete Features & Unwired Controls

1. **Admin Report PDF Download Button Unwired (`admin-portal/src/views/ReportsModuleProgressView.vue`)**
   - `GeneratePDFButton.vue` is unused in Admin Portal; `ReportsModuleProgressView.vue` defines `generateAndDownloadPdf` but only renders a `Print Report` button (`window.print()`).

2. **Learner Portal "Add More Files" After Submission Unwired (`learner-portal/src/views/MockModuleStudyView.vue:1856, 3024-3144`)**
   - `addMoreFileInputRef` and `onAddMoreFilesSelected` are implemented in script but not bound to any button in the template (learners instead use `I-Unsubmit` to modify files).

3. **Bisaya Translation Skips Answer Choices (`learner-portal/src/composables/useBisayaTranslation.js:143-186`)**
   - `toggleQuestionTranslation` translates `questionText` only and resets `optionsMap = {}`, leaving answer options in their original language.

4. **Missing Client-Side 50MB / File-Type Validation in Teacher Module Upload (`teacher-portal/src/views/ModulesView.vue:2368`)**
   - Dropzone text states `PDF, DOCX, JPG, JPEG, PNG (up to 50MB)`, but `processSelectedFile` (including drag-and-drop) does not enforce the 50MB limit or extension check in JavaScript (relies on backend `uploadMiddleware.js`).

5. **Backend School-Year Scoping Gaps**
   - `backend/src/routes/schedules.js` (`POST /`) does not set `schoolYearId` on newly created schedules.
   - `backend/src/routes/af2.js` (`POST /api/af2`) does not set `schoolYearId` on new AF2 JSON records.
   - `backend/src/routes/modules.js` (`PUT /api/modules/:id` line 1808) creates `ModuleAssignment` without `schoolYearId`.
   - `backend/src/routes/records.js` (`GET /api/records`) does not filter `af2_records.json` by `schoolYearId`, and `POST /api/records` (uncommitted line 1017) references non-existent `learner.schoolYearId`.

---

## 3. Security & Authorization Gaps

1. **Unauthenticated Backend Endpoints:**
   - `DELETE /api/learners/:id` (`learners.js`), `POST/PUT/DELETE` and `/publish`/`/schedule` in `announcements.js`, `POST /api/af2` and `GET /api/af2/summary` (`af2.js`), `GET /api/dashboard/admin` (`dashboard.js`), `POST/DELETE /api/learning-centers` (`learningCenters.js`), and `GET/POST/PUT/DELETE` in `teachers.js` lack `authenticate` / `requireRole` middleware.
   - `POST/PUT /api/learners`, `POST /api/attendance/batch`, `POST /api/submissions`, `PUT /api/submissions/:id`, and `POST /api/modules/upload` use `optionalAuth` instead of `authenticate`.

2. **Server-Side Sequential Unlocking Not Enforced:**
   - Sequential step locking (`Pre-Test -> Read Module -> Post-Test -> Submit Activity`) is enforced in the Learner Portal UI (`MockModuleStudyView.vue`), whereas `POST /api/modules/:id/attempt` and `POST /api/modules/:id/progress` do not block out-of-order requests.

3. **Admin Router Role Check Missing:**
   - `admin-portal/src/router/index.js` checks `als_admin_authenticated === 'true'` without verifying `user.role === 'ADMIN'` in `router.beforeEach`.

---

## 4. UI / Copy Inconsistencies

1. **Learner Step 4 Wording vs. Validation (`learner-portal/src/views/MockModuleStudyView.vue:477`)**
   - Step 4 card description reads `"I-upload ang picture sa imong answers or PDF file."`, but the dropzone and `addFiles()` strictly reject PDFs (`Picture ra ang pwede i-upload (JPG, JPEG, PNG).`).
2. **Tagalog Word in Bisaya Login Hint (`learner-portal/src/views/LoginView.vue:72`)**
   - Uses Tagalog `"at"` (`"First Name" at "Last Name"`) instead of Bisaya `"ug"`.
3. **Hardcoded `29` Pages on Learner Activity Submission (`learner-portal/src/views/MockModuleStudyView.vue:2914-2915`)**
   - `submitRealActivities()` sends `completedPages: 29, totalPages: 29` instead of `progress.value.pdfTotalPages`.
4. **Teacher `AddLearnerRecordModal.vue` vs `Edit Learner Record`:**
   - `AddLearnerRecordModal.vue` leaves auto-populated fields editable even in `submission` mode from `Review Learner Activity`, whereas `RecordsView.vue`'s `Edit Learner Record` modal locks those 7 system fields as read-only.
5. **Unrouted / Legacy Views Present on Disk:**
   - `admin-portal`: `UserManagementView.vue`, `ReportsAttendanceView.vue`, `ReportsLearnerRecordsView.vue`
   - `teacher-portal`: `PerformanceView.vue`, `MyClcView.vue`, `ClcStrandsView.vue`, `ClcModuleSubmissionView.vue`, `StrandModulesView.vue`, `StrandModuleDetailView.vue`, `StrandUploadModuleView.vue`, `ReportsView.vue`
   - `learner-portal`: `AssessmentsView.vue`, `ActivitiesView.vue`
