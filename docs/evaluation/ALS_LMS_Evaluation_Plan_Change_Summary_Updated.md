# ALS LMS Evaluation Plan — Change Summary (Updated)

This document summarizes all changes made in [ALS_LMS_System_Functionality_Evaluation_Plan_Updated.docx](file:///c:/Users/HP/Documents/als-learningms/docs/evaluation/ALS_LMS_System_Functionality_Evaluation_Plan_Updated.docx) compared against the previous evaluation plan ([ALS_LMS_System_Functionality_Evaluation_Plan_v2.docx](file:///c:/Users/HP/Documents/als-learningms/docs/evaluation/ALS_LMS_System_Functionality_Evaluation_Plan_v2.docx)) and the latest codebase as of December 3, 2026.

---

## 1. Scenario Counts Summary

- **Admin Portal Evaluation:** **49** scenarios (9 subsections)
- **Teacher Portal Evaluation:** **34** scenarios (7 subsections)
- **Learner Portal Evaluation:** **30** scenarios (8 subsections)
- **Cross-Portal Integration Evaluation:** **11** scenarios (1 subsection)
- **Overall Total Test Scenarios:** **124** scenarios

*(Consolidated multi-part repetitive scenarios into cohesive, non-redundant test scenarios while adding all newly implemented features and removing obsolete ones.)*

---

## 2. Newly Added Test Scenarios

- **Admin Portal:**
  - Dashboard blue table header styling (`Learning Center Overview` and `Module Use and Learner's Progress`).
  - `Teachers` page title update, removal of `Position` column, `Assigned ALS Level` column placement after `Learning Center`, strict `Active`/`Inactive` teacher status enforcement, and read-only historical teacher assignments under Archived School Years.
  - School Year Management deletion rules for eligible future archived school years (removing teacher reassignment rows without deleting teacher accounts or affecting other years, while blocking Active and previous historical years).
  - Learner statuses in School Year Details (`Active`/`Inactive` for Active SY; `Continuing`/`Program Completer`/`Inactive` for Archived SY).
  - Upper-right floating toast notifications across Admin CRUD operations (Add, Edit, Delete, Restore, Archive).
- **Teacher Portal:**
  - Dashboard blue table header styling on `Module Use and Learner's Progress`.
  - Archived School Year preservation on individual Learner Records (school year selected on main `Records` page, no SY dropdown on individual page, historical CLC/ALS level/assigned teacher, view-only `View` action with `Add Record`/`Edit`/`Delete` hidden, SY preserved on `Back to Records`).
  - `Add Record` / `Edit Record` date picker validation (`Date Started >= Active SY startDate`, `Date Finished >= Date Started`, same-day allowed, future dates within active SY allowed, SY end-date bounds enforced).
  - `Take Attendance` read-only `School Year`, `Learning Center` (single center), and `ALS Level` hover tooltips (`Automatically set... Cannot be edited.`) and duplicate attendance prevention.
  - Upper-right floating toast notifications across Teacher CRUD operations.
- **Learner Portal:**
  - Verification of `My Achievements` removal (page, Home section, cards, and navigation links removed with no blank space).
  - PDF Viewer updates: removal of top-toolbar page counter, removal of Zoom In/Out from `Dugang Opsyon`, mobile pinch-to-zoom (`0.8`–`2.5`) stability in both `I-scroll Pababa` and `I-swipe Pakilid` modes, `Mga Pahina` thumbnails in `I-swipe Pakilid` mode, and Android Chrome compatibility.
  - **Word Meaning & Text-to-Speech** (`3.5`): tapping PDF words, displaying meaning/Bisaya meaning/example, speaker icons for word and meaning pronunciation, closing panel, unavailable meaning/TTS handling, and Android Chrome non-interference.
  - **Activity Submission & Draft Saving** (`3.7`): IndexedDB auto-save (`Draft saved` indicator), restoring drafts across navigation/refresh/browser reopen, learner/module/SY draft isolation, `X` draft removal, `I-submit` clearing draft, failed submission retaining draft, and the updated leaving modal (`Wala pa na-submit ang imong files` / `Naka-save na ang imong files as draft, pero wala pa kini na-submit sa teacher. Gusto ka nga mo-leave sa page?` / `Cancel` & `Leave`).
- **Cross-Portal Integration:**
  - Learner saving an activity draft without sending it to the teacher (`Submissions` stays clean until `I-submit`).
  - Eligible future archived school year deletion without affecting teacher accounts or unrelated school years.

---

## 3. Modified Test Scenarios

- **Format & Table Design:** Converted all tables to plain academic black-and-white formatting (black text, white backgrounds, simple black borders) and added a dedicated **Evaluation Instructions** section.
- **Actual Result Statements:** Replaced generic Fail statements with **two functionality-specific Pass and Fail statements** under `Actual Result (Select after testing):` for every scenario.
- **Teacher Module Creation Step 1 Label:** Updated `Module Introduction` reference to the actual implemented step label `Module Information` (while retaining `Instructions`).
- **Toast Feedback:** Updated CRUD scenarios across Admin, Teacher, and Learner Portals to verify floating upper-right toast notifications instead of full-width inline banners.

---

## 4. Removed Test Scenarios

- **Obsolete Learner Achievement Scenarios:** Removed all scenarios referencing `My Achievements` page, Home achievement section, achievement cards, and achievement navigation links.
- **Obsolete PDF Toolbar Controls:** Removed scenarios testing Zoom In/Out buttons inside `Dugang Opsyon` and the page counter in the PDF top toolbar.
- **Obsolete Learner Continuation Statuses:** Removed scenarios referencing `Transferred` or `Dropped` learner continuation statuses in School Year Details.

---

## 5. Identified System Issues (From Codebase Inspection)

1. **`TeachersView.vue` `v-if`/`v-else` Bug (`admin-portal/src/views/TeachersView.vue:85-135`):** When `teachersWithBothLevel.length > 0`, the `v-else` on `<div class="table-card">` hides the entire Teachers table beneath the warning banner.
2. **Broken Admin Dashboard Quick Actions (`admin-portal/src/views/DashboardView.vue`):** `Register Learner`, `Add Teacher`, `Add Learning Center`, and `Create Schedule` pass `?action=create`, which those target views ignore.
3. **Broken `AddLearnerView.vue` Redirect (`admin-portal/src/views/AddLearnerView.vue:17`):** Redirects to `/learners?add=1` (invalid route), logging the Admin out.
4. **`ModulesView.vue` `handleReuseArchivedModule` Crash (`teacher-portal/src/views/ModulesView.vue:2634`):** Calls `api.get(...)` without importing `api`, throwing a `ReferenceError` when reusing an archived module.
5. **Missing SY Date Bounds in `ModuleDetailsView.vue` (`teacher-portal/src/views/ModuleDetailsView.vue:2005`):** Renders `AddLearnerRecordModal` without `:school-year-start-date` or `:school-year-end-date` props.
6. **`AttendanceView.vue` Multi-Center Filter Gap (`teacher-portal/src/views/AttendanceView.vue`):** `loadLearners()` does not filter by `selectedCenterId` when a teacher has multiple centers.
7. **`submissions.js` Stale Unique Key (`backend/src/routes/submissions.js:585-587`):** Queries `moduleId_learnerId` instead of `moduleId_learnerId_schoolYearId`, silently returning `null` for per-learner `dueDate` overrides in `learner-progress`.
8. **`records.js` `prog_` Branch Skips Date Validation (`backend/src/routes/records.js:1435-1567`):** Does not call `validateLearningRecordDates` when editing `prog_` records.
9. **`af2.js` Missing SY/Auth/Date Protections (`backend/src/routes/af2.js:287-366`):** `POST /api/af2` lacks `authenticate`, `schoolYearId`, date validation, and archived SY protection.
10. **Learner `LoginView.vue` LRN Error Copy (`learner-portal/src/views/LoginView.vue:345`):** Failed LRN verification displays the name-spelling error message instead of an LRN mismatch message.
11. **Teacher Step 3 Client-Side 50MB Check Missing (`teacher-portal/src/views/ModulesView.vue`):** Client-side `processSelectedFile` does not enforce the 50MB limit or extension check on drag-and-drop (relies on backend).

---

## 6. Unverified Functionalities (Static Inspection Only)

- **Live Runtime Execution:** End-to-end execution against a live MySQL database, Android Chrome physical device pinch-to-zoom/TTS/Word Meaning interactions, and live NLLB-200/cloud Bisaya translation responses were verified by source-code inspection rather than live browser execution in this documentation-only pass.
