# ALS Learning Management System — UML Use Case Inventory & Section 3.1.3 Description

**Capstone Project:** *Learning Management System for Alternative Learning System (ALS) in Naawan District Using a User-Centered Design Approach*  
**Diagram Files:**
- [ALS_LMS_Use_Case_Diagram.drawio](./ALS_LMS_Use_Case_Diagram.drawio)
- [ALS_LMS_Use_Case_Diagram.svg](./ALS_LMS_Use_Case_Diagram.svg)
- [ALS_LMS_Use_Case_Diagram.png](./ALS_LMS_Use_Case_Diagram.png)
- [ALS_LMS_Use_Case_Diagram.pdf](./ALS_LMS_Use_Case_Diagram.pdf)

---

## 1. Use Case Inventory

### A. Learner Use Cases

| Use Case ID | Use Case Name | Actor | Brief Description | UML Relationship | Implemented System Functionality |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **UC-L01** | View Home | Learner | Displays personalized greeting, active School Year badge, quick access cards, and active module progress summaries. | Association (`Learner`) | `learner-portal/src/views/DashboardView.vue` (`/home`); `GET /api/learners/me`, `GET /api/modules`, `GET /api/school-years/active` |
| **UC-L02** | View Assigned Learning Modules | Learner | Lists assigned published modules with `All`, `Not Started`, `In Progress`, and `Completed` filter tabs. | Association (`Learner`) | `learner-portal/src/views/MyModulesView.vue` (`/modules`); `GET /api/modules` |
| **UC-L03** | View Learning Module | Learner | Opens module details, instructions, 4-step checklist, and interactive PDF reader (Long Scroll / Wide Swipe modes, zoom, page tracking). | Association (`Learner`) | `learner-portal/src/views/ModuleStudyView.vue`, `ModulePdfViewer.vue` (`/modules/:id`); `GET /api/modules/:id`, `POST /api/modules/:id/progress` |
| **UC-L04** | Download Learning Module | Learner | Downloads the module PDF file for offline reading. | `<<extend>>` → `UC-L03` | `ModulePdfViewer.vue` (`I-download ang Module`); `GET /api/modules/:id/download` |
| **UC-L05** | Access Vocabulary Assistance | Learner | Tapping a word in the PDF displays its English, Filipino, and Bisaya meanings and example usage. | `<<extend>>` → `UC-L03` | `WordDefinitionPopup.vue`; `POST /api/dictionary/lookup` |
| **UC-L06** | Use Text-to-Speech | Learner | Reads aloud the selected word and its English, Filipino, or Bisaya meaning using device speech synthesis. | `<<extend>>` → `UC-L05` | `learner-portal/src/composables/useWordSpeech.js` (`window.speechSynthesis`) inside `WordDefinitionPopup.vue` |
| **UC-L07** | Translate Content to Bisaya | Learner | Translates module instructions, assessment questions, choices, and feedback between English and Bisaya. | `<<extend>>` → `UC-L03` | `TranslateBisayaButton.vue`, `useBisayaTranslation.js`; `POST /api/translations/bisaya`, `GET /api/translations/bisaya/module/:moduleId` |
| **UC-L08** | Answer Pre-Test | Learner | Completes the module Pre-Test before unlocking the learning material. | Association (`Learner`), `<<include>>` → `UC-L10` | `ModuleStudyView.vue` (Step 1); `POST /api/modules/:id/attempt` |
| **UC-L09** | Answer Post-Test | Learner | Completes the module Post-Test after reading the learning module. | Association (`Learner`), `<<include>>` → `UC-L10` | `ModuleStudyView.vue` (Step 3); `POST /api/modules/:id/attempt` |
| **UC-L10** | Receive Immediate Corrective Feedback | Learner | Immediately displays whether the submitted answer is correct or incorrect along with question feedback. | Included by `UC-L08`, `UC-L09` | `ModuleStudyView.vue` immediate `Correct!` / `Incorrect!` feedback banner on `Submit Answer` |
| **UC-L11** | View Assessment Results | Learner | Views Pre-Test or Post-Test score breakdown and expandable per-question answer review. | Association (`Learner`) | `learner-portal/src/components/AssessmentResultsReview.vue` inside `ModuleStudyView.vue` |
| **UC-L12** | Submit Learning Activity | Learner | Uploads and submits completed learning activity files for teacher review. | Association (`Learner`), `<<include>>` → `UC-L13` | `ModuleStudyView.vue` (Step 4); `POST /api/submissions` |
| **UC-L13** | Attach Photo or File | Learner | Selects or drags and drops JPG/JPEG/PNG activity files (up to 15 MB) for submission. | Included by `UC-L12` | `ModuleStudyView.vue`; `POST /api/submissions/upload` |
| **UC-L14** | Manage Draft Submission | Learner | Automatically saves, restores, and removes unsubmitted activity files locally in IndexedDB with leave-page warnings. | `<<extend>>` → `UC-L12` | `learner-portal/src/utils/activityDraftDb.js` (`als_learner_activity_drafts_v1`) |
| **UC-L15** | Unsubmit Learning Activity | Learner | Withdraws a submitted activity before the deadline if it has not yet been reviewed by the teacher. | `<<extend>>` → `UC-L12` | `ModuleStudyView.vue` (`I-Unsubmit`); `POST /api/submissions/unsubmit` |
| **UC-L16** | View Submission Status | Learner | Views activity submission status (`Submitted!`, `Reviewed by Teacher`, `Submission Closed`) and teacher remarks. | Association (`Learner`) | `ModuleStudyView.vue` (Step 4); `GET /api/submissions?moduleId=:id` |
| **UC-L17** | View Help and Guide | Learner | Views the 14-step Bisaya/English learner portal user guide. | Association (`Learner`) | `learner-portal/src/views/HelpView.vue` (`/help`) |

---

### B. Teacher Use Cases

| Use Case ID | Use Case Name | Actor | Brief Description | UML Relationship | Implemented System Functionality |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **UC-T01** | View Teacher Dashboard | Teacher | Views summary KPIs, Learners Needing Attention, attendance/sex charts, module progress preview, and upcoming schedules. | Association (`Teacher`) | `teacher-portal/src/views/DashboardView.vue` (`/dashboard`); `GET /api/dashboard/teacher` |
| **UC-T02** | View Assigned Centers & Learners | Teacher | Views assigned Community Learning Centers and filters/searches assigned learners by School Year. | Association (`Teacher`) | `LearningCentersView.vue`, `LearningCenterDetailView.vue`, `MyLearnersView.vue`; `GET /api/school-years/teacher/learning-centers`, `GET /api/learners` |
| **UC-T03** | View Learner Profile | Teacher | Views read-only demographic and enrollment details of an assigned learner. | `<<extend>>` → `UC-T02` | `teacher-portal/src/views/LearnerProfileView.vue` (`/dashboard/learners/:id`); `GET /api/learners/:id` |
| **UC-T04** | Monitor Learner Progress & Performance | Teacher | Tracks learner module step completion, Pre-Test/Post-Test scores, and Learners Needing Attention. | Association (`Teacher`) | `DashboardView.vue`, `ModuleDetailsView.vue`; `GET /api/submissions/learner-progress`, `GET /api/submissions/scores` |
| **UC-T05** | Manage Learning Modules | Teacher | Views and filters level-scoped learning modules (`All`, `Recent`, `Older`, `Archived`). | Association (`Teacher`) | `teacher-portal/src/views/ModulesView.vue` (`/dashboard/modules/elementary`, `/junior-high`); `GET /api/modules` |
| **UC-T06** | Add / Edit Learning Module | Teacher | Creates a new module via the 4-step wizard or edits an existing module's details and instructions. | `<<extend>>` → `UC-T05`, `<<include>>` → `UC-T07`, `UC-T08` | `ModulesView.vue` (`POST /api/modules`), `ModuleDetailsView.vue` (`PUT /api/modules/:id`) |
| **UC-T07** | Manage Pre-Test & Post-Test | Teacher | Creates or edits multiple-choice questions, answer options, and corrective feedback (including duplicating Pre-Test to Post-Test). | Included by `UC-T06` | Steps 2 & 4 of Module Wizard (`ModulesView.vue`) and Edit mode (`ModuleDetailsView.vue`) |
| **UC-T08** | Upload / Replace Module File | Teacher | Uploads or replaces PDF/DOCX/image learning material files (up to 50 MB). | Included by `UC-T06` | Step 3 of Module Wizard (`ModulesView.vue`) and Edit mode (`ModuleDetailsView.vue`); `POST /api/modules/upload` |
| **UC-T09** | Archive / Restore Learning Module | Teacher | Archives active modules, restores archived modules, or permanently deletes archived modules. | `<<extend>>` → `UC-T05` | `ModuleDetailsView.vue`; `POST /api/modules/:id/archive`, `POST /api/modules/:id/restore`, `DELETE /api/modules/:id` |
| **UC-T10** | View Learner Assessment Answers | Teacher | Inspects individual learner Pre-Test and Post-Test scores and question-by-question answers. | Association (`Teacher`) | `ModuleDetailsView.vue` Submissions tab; `GET /api/submissions/scores?includeDetails=1` |
| **UC-T11** | Review Learner Submissions | Teacher | Inspects uploaded learner activity files with built-in PDF/image viewer, assigns review status/grade, and saves remarks. | Association (`Teacher`) | `ModuleDetailsView.vue` Review modal; `GET /api/submissions`, `PUT /api/submissions/:id` |
| **UC-T12** | Add Submission to Records | Teacher | Transfers a reviewed learner activity submission directly into the learner's academic/AF2 record. | `<<extend>>` → `UC-T11` | `ModuleDetailsView.vue` ("Add to Records"); `GET /api/records/context`, `POST /api/records` |
| **UC-T13** | Manage Learner Academic Records | Teacher | Views, adds, edits, and deletes learner academic/module completion records for active School Years. | Association (`Teacher`), `<<include>>` → `UC-T14` | `teacher-portal/src/views/RecordsView.vue`; `GET/POST/PUT/DELETE /api/records` |
| **UC-T14** | Assess Learner Competency | Teacher | Manually determines and records whether a learner has `Mastered` or `Not Mastered` the module competencies with remarks. | Included by `UC-T13` | `AddLearnerRecordModal.vue`, `EditLearnerRecordModal.vue`, `ModuleDetailsView.vue` |
| **UC-T15** | Record Attendance | Teacher | Records batch session attendance (`Present`, `Absent`, `Late`, `Excused`) for assigned learners. | Association (`Teacher`) | `teacher-portal/src/views/AttendanceView.vue` (`/dashboard/attendance`); `POST /api/attendance/batch` |
| **UC-T16** | View Attendance History | Teacher | Views and filters historical learner attendance records by School Year, date range, and learner. | Association (`Teacher`) | `teacher-portal/src/views/AttendanceHistoryView.vue` (`/dashboard/attendance/history`); `GET /api/attendance` |
| **UC-T17** | Generate Reports | Teacher | Generates and prints/exports Module Progress and Attendance Summary reports for assigned learners. | Association (`Teacher`) | `ModuleProgressReportView.vue`, `AttendanceSummaryReportView.vue`; `GET /api/reports/module-progress`, `GET /api/attendance` |
| **UC-T18** | Generate Assessment Form 2 (AF2) | Teacher | Generates, prints, and exports the official A4 Landscape ALS Assessment Form 2 (AF2) per learner and reporting period. | Use Case Generalization → `UC-T17` | `teacher-portal/src/views/AlsAf2ReportView.vue` (`/dashboard/reports/af2`); `GET /api/records`, `GET /api/af2` |
| **UC-T19** | View Archived School Year Records | Teacher | Views read-only learners, academic records, attendance, and downloadable modules from past School Years. | Association (`Teacher`) | `teacher-portal/src/views/ArchiveView.vue` (`/dashboard/archive`); `GET /api/school-years/teacher/archive` |

---

### C. Shared Teacher & Admin Use Cases

| Use Case ID | Use Case Name | Actors | Brief Description | UML Relationship | Implemented System Functionality |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **UC-S01** | Manage Announcements | Teacher, Admin | Creates, edits, publishes, schedules, and deletes announcements for target audiences. | Association (`Teacher`, `Admin`) | `AnnouncementsView.vue` in both portals; `GET/POST/PUT/DELETE /api/announcements`, `/publish`, `/schedule` |
| **UC-S02** | Manage Schedules | Teacher, Admin | Creates, views (List/Calendar), edits, and deletes ALS class or district schedules. | Association (`Teacher`, `Admin`) | `ScheduleView.vue` in both portals; `GET/POST/PUT/DELETE /api/schedules` |
| **UC-S03** | Search Records Globally | Teacher, Admin | Performs debounced global search across permitted entities with category filter chips. | Association (`Teacher`, `Admin`) | `GlobalSearchBar.vue` in both portals; `GET /api/search/teacher`, `GET /api/search/admin` |
| **UC-S04** | Change Password | Teacher, Admin | Updates account password (12–128 chars, strong password validation) and invalidates prior sessions. | Association (`Teacher`, `Admin`) | `ProfileView.vue` (Teacher), `SettingsView.vue` (Admin); `POST /api/auth/change-password` |

---

### D. Admin (ALS District Coordinator) Use Cases

| Use Case ID | Use Case Name | Actor | Brief Description | UML Relationship | Implemented System Functionality |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **UC-A01** | View District Dashboard | Admin | Displays district-wide KPIs, CLC overview, Sex Distribution & Monthly Attendance charts, and recent activities. | Association (`Admin`) | `admin-portal/src/views/DashboardView.vue` (`/dashboard`); `GET /api/dashboard/admin` |
| **UC-A02** | Monitor Centers, Teachers & Learners | Admin | Monitors Learning Centers Needing Attention, module usage, learner progress, and attendance across centers and school years. | Association (`Admin`) | `DashboardView.vue`, `SchoolYearDetailsView.vue`, `Reports*View.vue` |
| **UC-A03** | Manage Teacher Accounts | Admin | Registers, views, and edits ALS teacher accounts, including CLC and ALS level assignments. | Association (`Admin`) | `admin-portal/src/views/TeachersView.vue`; `GET/POST/PUT /api/teachers` |
| **UC-A04** | Archive / Restore Teacher Accounts | Admin | Archives active teachers, restores archived teachers, or permanently deletes archived teacher accounts. | `<<extend>>` → `UC-A03` | `TeachersView.vue`, `ArchivedTeachersView.vue`; `POST /api/teachers/:id/archive`, `/restore`, `DELETE /api/teachers/:id` |
| **UC-A05** | Manage Learner Accounts | Admin | Registers, views, and edits ALS learner accounts, including CLC, teacher, and ALS level assignments. | Association (`Admin`) | `admin-portal/src/views/LearnersView.vue`; `GET/POST/PUT /api/learners` |
| **UC-A06** | Archive / Restore Learner Accounts | Admin | Archives active learners, restores archived learners, or permanently deletes archived learner accounts. | `<<extend>>` → `UC-A05` | `LearnersView.vue`, `ArchivedLearnersView.vue`; `POST /api/learners/:id/archive`, `/restore`, `DELETE /api/learners/:id` |
| **UC-A07** | Manage Community Learning Centers | Admin | Creates, views, edits, and deletes Community Learning Centers across Naawan District. | Association (`Admin`) | `admin-portal/src/views/LearningCentersView.vue`; `GET/POST/PUT/DELETE /api/learning-centers` |
| **UC-A08** | Manage Learning Areas | Admin | Creates, views, edits, and deletes ALS Learning Areas (strands). | Association (`Admin`) | `admin-portal/src/views/LearningAreasView.vue`; `GET/POST/PUT/DELETE /api/learning-areas` |
| **UC-A09** | Manage School Years | Admin | Creates, edits, deletes eligible upcoming/future school years, and restores archived school years. | Association (`Admin`) | `admin-portal/src/views/SchoolYearManagementView.vue`; `GET/POST/PUT/DELETE /api/school-years`, `/restore` |
| **UC-A10** | View School Year Details | Admin | Views school year metadata, assigned teachers, and learners (displaying continuation status for archived/upcoming SYs vs. account status for active SY). | `<<extend>>` → `UC-A09` | `admin-portal/src/views/SchoolYearDetailsView.vue`; `GET /api/school-years/:id/details` |
| **UC-A11** | Restore Eligible Learners | Admin | Restores eligible `Not Continuing` (`INACTIVE_DROPPED`) learners from an archived School Year into the active School Year. | `<<extend>>` → `UC-A10` | `SchoolYearDetailsView.vue`; `POST /api/school-years/:id/learners/:learnerId/restore` |
| **UC-A12** | Manage School Year Transition | Admin | Executes the 4-step School Year Transition Wizard to configure teacher assignments, learner continuation statuses, and activate the new School Year. | `<<extend>>` → `UC-A09` | `SchoolYearManagementView.vue`; `GET /api/school-years/:id/transition-preview`, `POST /api/school-years/:id/activate` |
| **UC-A13** | Generate Administrative Reports | Admin | Generates, filters, drills down, and prints Module Progress, Attendance Summary, and Learning Center Summary reports. | Association (`Admin`) | `ReportsView.vue`, `ReportsModuleProgressView.vue`, `ReportsAttendanceSummaryView.vue`, `ReportsLearningCenterSummaryView.vue` |

---

### E. Common User Use Cases

| Use Case ID | Use Case Name | Actor | Brief Description | UML Relationship | Implemented System Functionality |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **UC-U01** | Log In | User | General authentication goal to access the user's designated ALS LMS portal. | Association (`User`) | `POST /api/auth/login` |
| **UC-U02** | Log In with Full Name | Learner | Authenticates a Learner using their Full Name without a password or PIN. | Association (`Learner`), Generalization → `UC-U01` | `learner-portal/src/views/LoginView.vue`; `POST /api/auth/login` (`{ fullName, role: 'LEARNER' }`) |
| **UC-U03** | Verify Duplicate Name via LRN | Learner | Prompts for and verifies the Learner Reference Number (LRN) when multiple learners share the same Full Name. | `<<extend>>` → `UC-U02` | `learner-portal/src/views/LoginView.vue` Step 2 (`requiresLrn: true`) |
| **UC-U04** | Log In with Username & Password | Teacher, Admin | Authenticates a Teacher or Admin using their username/email/teacher ID and password. | Association (`Teacher`, `Admin`), Generalization → `UC-U01` | `teacher-portal/src/views/LoginView.vue`, `admin-portal/src/views/LoginView.vue`; `POST /api/auth/login` |
| **UC-U05** | Log Out | User | Signs out of the current portal after confirmation and clears local session credentials. | Association (`User`) | `DefaultLayout.vue` in all three portals (`SignoutConfirmationModal.vue` / Logout modal) |
| **UC-U06** | View & Update Profile | User | Views user profile details and updates profile photo (plus contact/email/name for Teacher & Admin). | Association (`User`) | `ProfileView.vue` (Learner/Teacher), `SettingsView.vue` (Admin); `GET /api/auth/me`, `PUT /api/auth/profile` |
| **UC-U07** | View Notifications | User | Views role-scoped notifications via the topbar bell dropdown and Notifications page. | Association (`User`) | `DefaultLayout.vue`, `NotificationsView.vue` / `AnnouncementsView.vue`; `GET /api/notifications` |
| **UC-U08** | Mark Notification as Read | User | Marks an individual notification as read. | `<<extend>>` → `UC-U07` | `useNotifications.js` in all three portals; `POST /api/notifications/read` |
| **UC-U09** | Mark All Notifications as Read | User | Marks all unread notifications as read in one action. | `<<extend>>` → `UC-U07` | `useNotifications.js` in all three portals; `POST /api/notifications/read-all` |
| **UC-U10** | Delete Individual Notification | User | Deletes or dismisses a single notification item. | `<<extend>>` → `UC-U07` | `useNotifications.js` in all three portals; `DELETE /api/notifications/:id` |
| **UC-U11** | Clear All Notifications | User | Clears all notifications for the current user after confirmation. | `<<extend>>` → `UC-U07` | `useNotifications.js` in all three portals; `DELETE /api/notifications/clear` |

---

## 2. Section 3.1.3 Academic Description (Draft for Capstone Paper)

### 3.1.3 Use Case Diagram

Figure X illustrates the Unified Modeling Language (UML) Use Case Diagram of the **ALS Learning Management System (ALS LMS)** for Naawan District. The diagram defines the functional boundaries of the system and maps the interactions between four primary actors—**Learner**, **Teacher**, **Admin (ALS District Coordinator)**, and the generalized **User** actor—and the implemented system functionalities.

The **Learner**, **Teacher**, and **Admin** actors inherit common system behaviors from the generalized **User** actor, including logging out, viewing and updating user profiles, and managing notifications (viewing notifications, marking individual or all notifications as read, deleting individual notifications, and clearing all notifications). Authentication is modeled using use case generalization from the general *Log In* use case to reflect the actual role-specific mechanisms: the **Teacher** and **Admin** authenticate using a username and password, whereas the **Learner** authenticates using their full name, optionally extended by Learner Reference Number (LRN) verification when duplicate names exist.

Within the system boundary, functionalities are organized into four logical sections:
1. **Learner Section:** Covers accessing the home dashboard and assigned learning modules, studying module content with optional extensions for offline PDF download, interactive vocabulary assistance (with text-to-speech), and Bisaya content translation, answering Pre-Tests and Post-Tests with immediate corrective feedback, viewing assessment results, submitting learning activities with file attachments (extended by local draft management and unsubmission), viewing submission status, and viewing the help guide.
2. **Teacher Section:** Encompasses viewing the teacher dashboard, assigned Community Learning Centers, and learner profiles; monitoring learner progress and performance; managing learning modules (adding/editing modules with Pre-Test/Post-Test and file uploads, and archiving/restoring modules); reviewing learner assessment answers and activity submissions (with optional transfer to academic records); managing learner academic records alongside manual teacher competency assessment (*Mastered* or *Not Mastered*); recording and reviewing attendance; generating reports including the specialized ALS Assessment Form 2 (AF2); and viewing archived school year records.
3. **Admin (ALS District Coordinator) Section:** Encompasses viewing the district dashboard; monitoring Community Learning Centers, teachers, and learners; managing teacher and learner accounts (including archiving and restoration); managing Community Learning Centers and Learning Areas; managing School Years, School Year details, School Year transitions, and restoring eligible learners; and generating administrative reports. Shared management utilities—managing announcements, managing schedules, global search, and changing passwords—are associated with both **Teacher** and **Admin**.

---

## 3. Discrepancies Found Between Documentation and Actual Implementation

1. **Learner Portal — No Standalone Progress Page (`View Learning Progress`):** `/progress` in `learner-portal/src/router/index.js` redirects to `/home`, and `ProgressView.vue` does not exist. Module progress is displayed inline on `Home` (`DashboardView.vue`) and inside `ModuleStudyView.vue`.
2. **Learner Portal — No Dedicated Schedule Page (`View Schedule`):** There is no `/schedule` route or calendar/schedule view in `learner-portal`. Schedule items are surfaced only as `schedule`-type notifications in `/notifications`.
3. **Learner Portal — Announcements Merged into Notifications:** `/announcements` is a route alias for `/notifications` (`AnnouncementsView.vue`), so learner announcements are viewed under `View Notifications`.
4. **Learner Portal — No Global Language Settings (`Manage Available Language Settings`):** No global UI language settings page exists; language support is provided via on-demand `Translate to Bisaya` toggles on module/assessment content and multi-language Web Speech API TTS in the dictionary popup.
5. **Learner Portal — Activity Upload File Types:** Earlier documentation (`ALS_LMS_Functionality_Coverage_Matrix.md`) mentioned `.pdf` alongside images for learner activity uploads, whereas the actual `ModuleStudyView.vue` and `Verification_Report_Updated.md` accept `JPG`/`JPEG`/`PNG` images up to 15 MB.
6. **Learner Portal — Achievements Page Removed, Backend/Popups Retained:** While the `Achievements` page and `My Achievements` Home section were removed from `learner-portal`, `backend/src/routes/achievements.js` and in-app celebration popups (`ModuleCelebrationModal.vue`, `AchievementToast.vue`) remain active.
7. **Teacher Portal — Unlinked Mock Views:** `/dashboard/progress` (`LearningProgressView.vue`), `/dashboard/assessments` (`AssessmentsView.vue`), and `/dashboard/assessments/record` (`RecordScoreView.vue`) exist in `teacher-portal/src/router/index.js` but are unlinked from the sidebar and use hardcoded mock data; real monitoring and assessment review occur in `DashboardView.vue`, `ModuleDetailsView.vue`, `RecordsView.vue`, and `ModuleProgressReportView.vue`.
8. **Admin Portal — Unused User Management View & Broken Add-Learner Redirect:** `admin-portal/src/views/UserManagementView.vue` and `ReportsAttendanceView.vue` exist on disk but are unrouted. Admin manages Teacher and Learner accounts separately rather than a unified User Management page. Additionally, `/dashboard/learners/add` (`AddLearnerView.vue`) redirects to `/learners?add=1` (which falls back to `/`), and 4 Dashboard Quick Actions pass `?action=create` which target views ignore.
