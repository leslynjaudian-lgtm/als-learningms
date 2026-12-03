# ALS LMS — Functionality Verification Report (Updated)

**Project:** A Web-Based Learning Management System for the Alternative Learning System (ALS) in Naawan District  
**Verification Date:** December 3, 2026  
**Scope:** Complete source-code verification of `admin-portal`, `teacher-portal`, `learner-portal`, and `backend` (including commit `77416b7` and uncommitted working-tree changes) against [ALS_LMS_System_Functionality_Evaluation_Plan_Updated.docx](file:///c:/Users/HP/Documents/als-learningms/docs/evaluation/ALS_LMS_System_Functionality_Evaluation_Plan_Updated.docx).

---

## 1. Admin Portal Verification Mapping

- **Authentication & Routing:**
  - Files: `admin-portal/src/views/LoginView.vue`, `admin-portal/src/layouts/DefaultLayout.vue`, `admin-portal/src/router/index.js`, `admin-portal/src/components/SignoutConfirmationModal.vue`
  - Endpoints: `POST /api/auth/login`, `GET /api/auth/me`
  - Verified Rules: `localStorage` session persistence, `Forgot Password?` coordinator modal, `Signout` confirmation modal, unauthenticated redirect to `/`.
- **Dashboard, Charts, Table Headers & Global Search:**
  - Files: `admin-portal/src/views/DashboardView.vue`, `admin-portal/src/assets/main.css` (L111–114, `--table-header-bg: #103C78`), `admin-portal/src/components/GlobalSearchBar.vue`, `admin-portal/src/components/DashboardSchoolYearIndicator.vue`
  - Endpoints: `GET /api/dashboard/admin`, `GET /api/search/admin?q=...`
  - Verified Rules: Blue table headers on `Learning Center Overview` and `Module Use and Learner's Progress`, 2+ character Global Search threshold, 6 Quick Actions (noting `?action=create` mismatch bug on 4 links).
- **Teacher Management:**
  - Files: `admin-portal/src/views/TeachersView.vue`, `admin-portal/src/api/teachers.js`, `backend/src/routes/teachers.js`
  - Endpoints: `GET/POST /api/teachers`, `PUT/DELETE /api/teachers/:id`, `GET /api/teachers/next-username`, `GET /api/teachers/check-username`
  - Verified Rules: Page title `"Teachers"`, `Position` column removed from table, `Assigned ALS Level` (`A&E Elementary` / `A&E Junior High`) after `Learning Center`, strict `Active`/`Inactive` statuses (`normalizeTeacherStatus`), archived SY view-only mode (Add/Edit/Delete hidden, historical assignments preserved).
- **School Year Management & Archiving:**
  - Files: `admin-portal/src/views/SchoolYearManagementView.vue`, `admin-portal/src/api/schoolYears.js`, `backend/src/routes/schoolYears.js`, `backend/prisma/schema.prisma`
  - Endpoints: `GET /api/school-years`, `POST /api/school-years`, `PUT/DELETE /api/school-years/:id`, `GET /api/school-years/:id/details`, `GET /api/school-years/:id/transition-preview`, `POST /api/school-years/:id/activate`, `POST /api/school-years/:id/restore`
  - Verified Rules: 5-step wizard (`School Year Information`, `Teacher Assignments`, `Learner Continuation`, `Review & Confirm`, `Archive & Activate`); single `ACTIVE` SY constraint; auto-archiving previous SY; `ARCHIVED` SYs blocked from edit (`403`); `Restore` restores assignments; `Delete` (`evaluateSchoolYearDeletion`) allows only `UPCOMING` or future `ARCHIVED` (`startDate > activeSy.startDate`) with zero protected learner/academic records (cleaning `TeacherSchoolYearAssignment` rows without deleting `Teacher` accounts); Active SY details show `Active`/`Inactive`, Archived SY details show `Continuing`/`Program Completer`/`Inactive`.
- **Learning Centers, Learners, Learning Areas, Schedule, Announcements, Notifications, Reports, Settings, & Toasts:**
  - Files: `LearningCentersView.vue`, `LearnersView.vue`, `LearningAreasView.vue`, `ScheduleView.vue`, `AnnouncementsView.vue`, `NotificationsView.vue`, `Reports*.vue`, `SettingsView.vue`, `composables/useToast.js`, `components/ToastContainer.vue`
  - Verified Rules: Upper-right floating toasts for CRUD operations, 12–128 char password policy, 2MB profile photo limit, `Print Report` on Module Progress and Attendance Summary.

---

## 2. Teacher Portal Verification Mapping

- **Authentication, ALS Level Restrictions & Shell:**
  - Files: `teacher-portal/src/views/LoginView.vue`, `teacher-portal/src/router/index.js`, `teacher-portal/src/composables/useTeacherSession.js`, `teacher-portal/src/layouts/DefaultLayout.vue`
  - Verified Rules: `A&E Elementary` / `A&E Junior High` route `beforeEnter` guards, `Forgot Password?` modal, `Signout` confirmation modal, upper-right floating `ToastContainer.vue`.
- **Dashboard, Table Headers, Global Search, Learning Centers & My Learners:**
  - Files: `DashboardView.vue`, `teacher-portal/src/assets/main.css` (L110–114, `--table-header-bg: #103C78`), `GlobalSearchBar.vue`, `LearningCentersView.vue`, `LearningCenterDetailView.vue`, `MyLearnersView.vue`, `LearnerProfileView.vue`
  - Endpoints: `GET /api/dashboard/teacher`, `GET /api/search/teacher`, `GET /api/learning-centers/:id`, `GET /api/learners`, `GET /api/learners/:id`
- **Module Management & Review:**
  - Files: `ModulesView.vue`, `ModuleDetailsView.vue`, `AssignModuleToDropdown.vue`, `InstructionsRichEditor.vue`, `backend/src/routes/modules.js`, `backend/src/routes/submissions.js`
  - Endpoints: `GET/POST /api/modules`, `POST /api/modules/upload`, `PUT/DELETE /api/modules/:id`, `GET /api/submissions`, `GET /api/submissions/learner-progress`, `GET /api/records/context`
  - Verified Rules: 4-step wizard (`Module Information`, `Pre-Test`, `Learning Materials`, `Post-Test`), locked `Target ALS Level` and auto-populated locked `Learning Strand Code` from `LearningArea.code`, MCQ-only questions with required `Correct Answer Feedback` and `Incorrect Answer Feedback` (no upper question limit), `Add to Records` integration.
- **Learner Records, Archived School Years & Date Validation:**
  - Files: `RecordsView.vue`, `AddLearnerRecordModal.vue`, `CustomDatePicker.vue`, `backend/src/routes/records.js`, `backend/src/utils/dateUtils.js` (`validateLearningRecordDates`)
  - Endpoints: `GET/POST /api/records`, `PUT/DELETE /api/records/:id`
  - Verified Rules: School year selected on main `Records` page, preserved on individual page (no SY dropdown) and on `Back to Records`; archived records view-only (`Add Record`/`Edit`/`Delete` hidden, only `View` shown, backend returns `403` on modification); `Date Started` and `Date Finished` constrained to `[activeSy.startDate, activeSy.endDate]`, `Date Finished >= Date Started`, same-day allowed, future dates within active SY allowed.
- **Take Attendance & Attendance History:**
  - Files: `AttendanceView.vue`, `AttendanceHistoryView.vue`, `LockedFieldTooltip.vue`, `backend/src/routes/attendance.js`
  - Endpoints: `GET /api/attendance`, `POST /api/attendance/batch`, `GET /api/attendance/summary`
  - Verified Rules: Read-only `School Year`, `Learning Center` (when single center), and `ALS Level` with hover tooltips; `Attendance Date` constrained to active SY; `Mark All Present` / `Mark All Absent`; duplicate `(learnerId, sessionDate)` prevention (`409`); archived SY read-only (`Take Attendance` hidden).
- **Schedule, Announcements, Notifications, Archive, Reports & Settings:**
  - Files: `ScheduleView.vue`, `AnnouncementsView.vue`, `NotificationsView.vue`, `ArchiveView.vue`, `AlsAf2ReportView.vue`, `ModuleProgressReportView.vue`, `AttendanceSummaryReportView.vue`, `ProfileView.vue`

---

## 3. Learner Portal Verification Mapping

- **Sign-In, Home, Achievements Removal & Navigation:**
  - Files: `learner-portal/src/views/LoginView.vue`, `DashboardView.vue`, `DefaultLayout.vue`, `router/index.js`, `HelpView.vue`
  - Verified Rules: Registered First/Last Name matching, duplicate-name Step 2 LRN verification, 3-attempt Help modal, `My Achievements` page/section/cards/links completely removed with no blank space, 3-tab bottom nav (`Home`, `Modules`, `More`), 14-step `Help / Guide`.
- **Module Workflow, Pre-Test, Post-Test & Progress Persistence:**
  - Files: `MyModulesView.vue`, `MockModuleStudyView.vue`, `AssessmentResultsReview.vue`, `utils/moduleProgress.js`, `backend/src/utils/progressCalculator.js`
  - Endpoints: `GET /api/modules`, `GET /api/modules/:id`, `POST /api/modules/:id/attempt`, `POST /api/modules/:id/progress`
  - Verified Rules: Sequential unlocking (`Pre-Test -> Read the Module -> Post-Test -> Submit Your Activity`), immediate `Sakto!` / `Sayop` feedback, duplicate attempt prevention, progress persistence.
- **PDF Viewer, Word Meaning & Text-to-Speech:**
  - Files: `MockPdfViewer.vue`, `WordDefinitionPopup.vue`, `composables/useWordSpeech.js`
  - Endpoints: `GET /api/modules/:id/download`, `POST /api/dictionary/lookup`
  - Verified Rules: `I-scroll Pababa` and `I-swipe Pakilid` modes, `requestAnimationFrame` pinch-to-zoom (`0.8`–`2.5`) with double-buffered canvas swap, no page counter in top toolbar, no Zoom In/Out in `Dugang Opsyon`, `Mga Pahina` thumbnails in `I-swipe Pakilid` mode, `Word Meaning` popup with `English Meaning` / `Filipino Meaning` / `Bisaya Meaning` / `Example` + `window.speechSynthesis` speaker icons, Android Chrome `user-select: none` in word-tap mode.
- **Bisaya Translation:**
  - Files: `TranslateBisayaButton.vue`, `composables/useBisayaTranslation.js`, `backend/src/routes/translations.js`
  - Endpoint: `POST /api/translations/bisaya`
  - Verified Rules: `Translate to Bisaya` -> `"Translating..."` -> `Show Original`, session cache, error `Retry` without losing answers/progress.
- **Activity Submission, Draft Saving & Leaving Modal:**
  - Files: `MockModuleStudyView.vue`, `utils/activityDraftDb.js`, `components/ConfirmModal.vue`, `backend/src/routes/submissions.js`, `backend/src/middleware/uploadMiddleware.js`
  - Endpoints: `POST /api/submissions/upload`, `POST /api/submissions`, `POST /api/submissions/unsubmit`, `DELETE /api/submissions/:id`
  - Verified Rules: `JPG`/`JPEG`/`PNG` up to `15MB`, IndexedDB (`als_learner_activity_drafts_v1`) auto-save (`Draft saved` badge) keyed by `learner::sy::module`, draft restoration across navigate/refresh/reopen, `I-submit` clearing draft, deadline restrictions, and leaving modal (`Wala pa na-submit ang imong files` / `Naka-save na ang imong files as draft, pero wala pa kini na-submit sa teacher. Gusto ka nga mo-leave sa page?` / `Cancel` & `Leave`).
- **Toast Notifications:**
  - Files: `learner-portal/src/composables/useToast.js`, `learner-portal/src/components/ToastContainer.vue`, `DefaultLayout.vue`
