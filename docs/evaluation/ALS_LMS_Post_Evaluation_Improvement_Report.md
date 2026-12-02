# ALS Learning Management System — Post-Evaluation Improvement & Retesting Report

**Source Evaluation Document (Preserved Unchanged):** `ALS LMS Functionality Testing.docx.pdf` (Evaluated December 1, 2026 by Mr. Ron Rhasdy Ilupa – IT Expert)  
**Implementation & Verification Date:** December 2, 2026  
**Note:** Developer verification results below are for retesting readiness and do not replace official evaluator approval.

---

## 1. Evaluation Summary

| Metric | Count |
| --- | --- |
| Total Test Scenarios Evaluated | **146** (65 Admin, 39 Teacher, 31 Learner, 11 Cross-Portal) |
| Passed Without Improvements | **137** |
| Passed – Needs Improvement (Remarks) | **7** (`1.2 #7`, `1.3 #4`, `1.4 #6`, `1.5 #6`, `1.11 #3`, `2.6 #5`, `2.7 #2`) |
| Failed – Bug to Fix | **2** (`1.5 #2` Add Learner, `1.7 #8` Archive & Activate School Year) |
| Overall Comments / Suggestions (p. 48) | **3** (1 positive summary + 2 actionable: UI Enhancement, Improve validations / notifications) |

---

## 2. Post-Evaluation Improvement Backlog

| Task ID | PDF Page | Section & Scenario | Portal | Evaluator Remark | Classification | Priority | Root Cause | Solution Implemented | Status | Retesting Result |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **BUG-01** | p. 11 | `1.5 #2` Add Learner | Admin / Backend | `Bug fix / Cannot add` | Failed – Bug to Fix | **P1** | `POST /api/learners` (`backend/src/routes/learners.js:941`) referenced undefined `prismaLevel` instead of `alsLevel` when creating `LearnerSchoolYearAssignment` while an `ACTIVE` school year exists, aborting the transaction. | Replaced `level: prismaLevel` with `level: alsLevel`. | Completed | **Passed** — `POST /api/learners` returned HTTP `201` with active SY `2026–2027` (`id: 67`), then cleaned up (`DELETE` HTTP `200`). |
| **BUG-02** | p. 16 | `1.7 #8` Archive & Activate School Year | Admin / Backend | `Fix bug` | Failed – Bug to Fix | **P1** | `transition-preview` returned `newLearningCenterId` on teachers and `confirmActivate()` sent it unchanged, while `POST /api/school-years/:id/activate` only checked `ta.learningCenterId`, causing HTTP `400` on every activation. Default 5s transaction timeout also risked timeouts on larger datasets. | Normalized `ta.learningCenterId ?? ta.newLearningCenterId` and `ld.newLevel \|\| ld.currentLevel` in `schoolYears.js`, raised transaction timeout to `30000 ms`, and mapped `learningCenterId: t.newLearningCenterId` in `SchoolYearManagementView.vue`. | Completed | **Passed (API & Validation)** — `transition-preview` (`2` teachers, `4` learners), unassigned teacher rejected (`400`), `newLearningCenterId` passed teacher validation, invalid status `DROPPED` rejected (`400`). Full destructive switch of live Active SY was not executed to protect real records. |
| **IMP-01** | p. 8 | `1.2 #7` Global Search | Admin | `Add filters for search` | Passed – Needs Improvement | **P2** | `GlobalSearchBar.vue` rendered grouped search results without category filter controls. | Added interactive category filter chips (`All` + dynamic result categories with counts) inside the dropdown, wired to `filteredCategories`, `filteredFlatResults`, and keyboard navigation. | Completed | **Verified via Build** (`admin-portal` built cleanly); live interactive UI check pending browser retest. |
| **IMP-02** | pp. 9, 10, 12 | `1.3 #4` Learning Centers Edit, `1.4 #6` Teachers Update/Delete, `1.5 #6` Learners Edit | Admin | `Add notification on edit` / `Add notification on update` / `Notification` | Passed – Needs Improvement | **P2** | All three views rendered `<div class="toast-container">` and called `showToast(...)`, but lacked global `.toast-container` / `.toast` CSS (which only existed in scoped styles of `LearningAreasView`, `ScheduleView`, and `SettingsView`). | Added global floating `.toast-container`, `.toast`, `.toast-success`, `.toast-error`, `.toast-info`, and `.toast-exit` styles (`z-index: 9999`) to `admin-portal/src/assets/main.css`. | Completed | **Verified via Build** (`admin-portal` built cleanly); live interactive UI check pending browser retest. |
| **IMP-03** | p. 21 | `1.11 #3` Change Password | Admin | `Needs to logout and re enter new password` | Passed – Needs Improvement | **P2** | `SettingsView.vue` displayed a success message after `POST /api/auth/change-password` but kept the Admin signed in with the old session. | Updated `SettingsView.vue` to notify the Admin, clear `als_admin_token` / `als_admin_authenticated` / `als_admin_user`, and redirect to `/` (`Admin Login`) after `1800 ms`. | Completed | **Verified via Build** (`admin-portal` built cleanly); live interactive UI check pending browser retest. |
| **IMP-04** | pp. 30–31 | `2.6 #5` Delete Learner Record | Teacher | `Add notification and confirmation Card` | Passed – Needs Improvement | **P2** | `RecordsView.vue` used native `window.confirm(...)` instead of `DeleteConfirmModal.vue` and displayed no success notification after deletion. | Replaced `window.confirm(...)` with `DeleteConfirmModal.vue` (`Delete Learner Record` confirmation card) and added a floating `<Teleport>` toast notification (`Learner record deleted successfully.`). | Completed | **Verified via Build** (`teacher-portal` built cleanly); live interactive UI check pending browser retest. |
| **IMP-05** | p. 31 | `2.7 #2` Save Attendance | Teacher | `Add notification or improve the notification` | Passed – Needs Improvement | **P3** | `AttendanceView.vue` only rendered an inline banner at the top of the page, which was off-screen when clicking **Save Attendance** at the bottom of the learner list. | Added a fixed top-right `<Teleport>` floating toast notification (success & error states with icon and dismiss button) alongside the inline alert. | Completed | **Verified via Build** (`teacher-portal` built cleanly); live interactive UI check pending browser retest. |
| **OVR-01** | p. 48 | Overall Comments | Admin & Teacher | `Need UI Enhancement` & `Improve validations / notifications` | Overall Comment / Suggestion | **P3** | Inconsistent floating toast visibility across CRUD pages, native `window.confirm` in Records, and missing search filter pills. | Standardized floating toast notifications across Admin and Teacher portals, upgraded Delete Record to a styled confirmation card, added search category filter pills, and hardened backend validation on School Year activation. | Completed | **Verified via Builds** across all three portals. |

---

## 3. Technical Summary & Build Verification

- **Modified Backend Files:**
  - `backend/src/routes/learners.js`
  - `backend/src/routes/schoolYears.js`
- **Modified Frontend Files:**
  - `admin-portal/src/views/SchoolYearManagementView.vue`
  - `admin-portal/src/components/GlobalSearchBar.vue`
  - `admin-portal/src/views/SettingsView.vue`
  - `admin-portal/src/assets/main.css`
  - `teacher-portal/src/views/RecordsView.vue`
  - `teacher-portal/src/views/AttendanceView.vue`
  - `teacher-portal/src/assets/main.css`
- **Database Schema / Migration Changes:** None required.
- **New Dependencies:** None.
- **Build & Syntax Verification Results:**
  - `node --check backend/src/routes/learners.js` & `schoolYears.js`: **Passed** (exit code `0`)
  - `admin-portal` (`npm run build`): **Passed** (`161` modules transformed, `41.06s`, exit code `0`)
  - `teacher-portal` (`npm run build`): **Passed** (`246` modules transformed, `1m 39s`, exit code `0`)
  - `learner-portal` (`npm run build`): **Passed** (`129` modules transformed, `22.86s`, PWA generated, exit code `0`)
- **Testing Limitations:** Live browser UI walkthroughs and physical Android Chrome responsive verification were not executed in this pass (marked pending evaluator retest); no real database records were modified or deleted.
