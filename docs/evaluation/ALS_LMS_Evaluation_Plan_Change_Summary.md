# ALS LMS Evaluation Plan — Change Summary (v1.0 to v2.0)

This document summarizes all **added**, **removed**, **corrected**, and **updated** test scenarios between the previous evaluation plan ([ALS_LMS_System_Functionality_Evaluation_Plan.docx](file:///c:/Users/HP/Documents/als-learningms/docs/evaluation/ALS_LMS_System_Functionality_Evaluation_Plan.docx), 127 scenarios) and the revised evaluation plan ([ALS_LMS_System_Functionality_Evaluation_Plan_v2.docx](file:///c:/Users/HP/Documents/als-learningms/docs/evaluation/ALS_LMS_System_Functionality_Evaluation_Plan_v2.docx), 143 scenarios: 61 Admin, 39 Teacher, 32 Learner, 11 Cross-Portal).

---

## 1. Added Test Scenarios

### Admin Portal
- **1.1 Sign-In, Sign-Out, and Access Control:** Added scenario for the `Forgot Password?` modal displaying coordinator contact details.
- **1.2 Admin Dashboard and Global Search:** Added scenarios for `Refresh Data`, `Learning Center Overview` table, `Sex Distribution by ALS Level`, `Monthly Attendance Trend`, `Upcoming Schedule`, `Announcements`, and the six `Quick Actions` cards.
- **1.5 Learners Management:** Added scenario for registering two learners with identical First Name and Last Name but different unique LRNs.
- **1.7 School Year Management and Archiving (New Section — 6 scenarios):** Added full coverage for `School Year Management` (`Current School Year` card, `All`/`Active`/`Upcoming`/`Archived` tabs, creating/editing/deleting `Upcoming` school years, the 5-Step Transition Wizard with Teacher/Learner assignment and unfinished module carry-forward, viewing historical `Assigned Teachers` and `Learners` tabs on archived school years, and `Restore`).

### Teacher Portal
- **2.1 Sign-In, Sign-Out, and ALS Level Restrictions:** Added scenario for the `Forgot Password?` modal.
- **2.8 Schedule, Announcements, Notifications, and Archive:** Added scenario for `System > Archive` (viewing archived school years, switching between `Learners` and `Learning Materials` tabs, searching archived learners, and reusing archived learning materials).

### Learner Portal
- **3.1 Learner Sign-In, Duplicate Name Verification, and Sign Out:** Added scenario for the 3-failed-attempt `Having Trouble Logging In?` help modal.
- **3.2 Home Page, Navigation, and My Modules:** Separated `Bottom Navigation` (`Home`, `Modules`, `More`), `Side Drawer`, and `Help / Guide` (14-step guide) into explicit scenarios.
- **3.6 Activity Submission, File Preview, and Restrictions:** Added explicit scenario for the `File Preview` modal (`I-download`, `Close`, and `×` icon) and for `I-Unsubmit` (`Unsubmit Activity?` modal).
- **3.7 Bisaya Translation, Notifications, Profile, and Mobile Responsiveness:** Added dedicated scenario for desktop vs. mobile (`320px–480px`) layout responsiveness.

### Cross-Portal Functionality
- **4.1 End-to-End Multi-Portal Workflows:** Added scenarios for:
  - Admin registering a Teacher and Teacher signing in.
  - Admin registering duplicate-name Learners with unique LRNs and Learner Portal LRN disambiguation.
  - School Year activation/archiving reflecting across Admin/Teacher School Year filters, Teacher `Archive`, and Learner carried-forward modules.

---

## 2. Removed Test Scenarios

- **Admin Portal — Removed Nonexistent Dashboard Filters & "Learning Centers Needing Attention":** Removed the v1.0 scenario testing Dashboard-level School Year/Level/CLC dropdown filters and "Learning Centers Needing Attention" tabs, because `admin-portal/src/views/DashboardView.vue` displays an `Active` school year indicator and `Learning Center Overview` table without those dashboard-level filter controls.
- **Learner Portal — Removed PDF Upload Acceptance in Step 4:** Removed `.pdf` as an accepted upload type in Learner Activity Submission scenarios (`Submit Activity` strictly accepts `JPG`, `JPEG`, and `PNG` up to `15MB` per file).
- **Learner Portal — Removed "Dugang og File" Post-Submission Add Button:** Removed reference to `Dugang og File` (the underlying input/handler in `MockModuleStudyView.vue` is currently unwired in the template); replaced with the actual `I-Unsubmit` workflow.

---

## 3. Corrected & Updated Test Scenarios

- **Non-Programmer Language & Removal of Technical Identifiers:** Removed all source code file names, component names, API endpoints, and HTTP status codes (`403`, `409`) from scenario text and expected results; replaced with exact visible page, button, and field labels.
- **Actual Results Left Blank:** Updated the `Actual Result (select after testing):` block under every scenario to provide blank `☐ Pass – Observed: ___` and `☐ Fail – Observed: ___` lines for the evaluator to complete, rather than pre-filling expected text.
- **Exact ALS Level Names:** Standardized all references across Admin, Teacher, Learner, and Cross-Portal scenarios to `A&E Elementary` and `A&E Junior High` (removed `"Both"` from Admin Teacher assignment test expectations, as the current form only offers `A&E Elementary` and `A&E Junior High`).
- **Connection Between Review Learner Activity and Records:** Updated Teacher scenarios `2.5` and `2.6` to accurately distinguish between `Add Learner Record` (where auto-populated fields from `Review Learner Activity` remain editable) and `Edit Learner Record` (where `Learner Name`, `Module Title`, `Learning Strand`, `Date Started`, `Date Finished`, `Pre-Test Score`, and `Post-Test Score` are locked read-only, while `Other Related Activities Accomplished`, `ALS Teacher's Assessment` (`Mastered` / `Not Mastered`), and `Teacher Remarks` are editable).
- **Module Code Generation Clarified:** Clarified in Teacher scenario `2.4` that `Learning Strand Code` is auto-populated and locked based on the selected `Learning Strand` rather than generated as a random module code.
- **Teacher Reports PDF Export:** Updated Teacher scenario `2.9` to include both `Generate PDF` and `Print Report` (whereas Admin Reports only render `Print Report`).
- **Exact Learner Portal Bisaya/English Labels:** Updated Section 3 scenarios with exact current labels (`Unang Pangutana`, `Kataposang Pangutana`, `Ipasa ang Tubag`, `Sakto!`, `Sayop`, `Sunod nga Pangutana`, `Tan-awa ang Resulta`, `I-scroll Pababa`, `I-swipe Pakilid`, `Dugang nga Opsyon`, `Mga Pahina`, `Padayon sa Post-Test`, `Nahuman na ka og basa?`, `I-download ang Module`, `I-submit`, `I-Unsubmit`, `Submission Closed`, `Nahuman na ang Pag-check`, `Oo, mag-logout ko`, `Dili, Balik Lang`).
