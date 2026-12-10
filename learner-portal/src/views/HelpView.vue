<template>
  <div class="help-page">
    <div class="help-header">
      <button type="button" class="help-back-btn" @click="$router.back()" aria-label="Balik">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <line x1="19" y1="12" x2="5" y2="12"/>
          <polyline points="12 19 5 12 12 5"/>
        </svg>
      </button>
      <div>
        <h1 class="help-title">Help / Guide</h1>
        <p class="help-subtitle">Unsaon paggamit sa ALS LMS Learner Portal</p>
      </div>
    </div>

    <div class="help-steps-list">
      <div class="help-card">
        <div class="help-step-num">1</div>
        <div class="help-step-body">
          <h2 class="help-step-title">Pilia ang Module</h2>
          <p class="help-step-desc">
            Adto sa <strong>New Learning Modules</strong> sa <strong>Home</strong>. Pindota ang <strong>Start</strong> o <strong>Continue</strong> kung gusto nimo sugdan o ipadayon ang module, o pindota ang <strong>View All</strong>. Pwede pud ka moadto sa <strong>Modules</strong> sa ubos sa screen o sa <strong>My Learning Modules</strong> sa <strong>Home</strong> para makita ang imong mga module.
          </p>
        </div>
      </div>

      <div class="help-card">
        <div class="help-step-num">2</div>
        <div class="help-step-body">
          <h2 class="help-step-title">Gamita ang Module Filters</h2>
          <p class="help-step-desc">
            Sa <strong>My Learning Modules</strong>, pwede nimo gamiton ang mga filters:<br />
            &bull; <strong>All</strong> – Tanan nimong modules.<br />
            &bull; <strong>Not Started</strong> – Wala pa nimo nasugdan.<br />
            &bull; <strong>In Progress</strong> – Wala pa nimo nahuman.<br />
            &bull; <strong>Completed</strong> – Nahuman na nimo.
          </p>
        </div>
      </div>

      <div class="help-card">
        <div class="help-step-num">3</div>
        <div class="help-step-body">
          <h2 class="help-step-title">Basaha ang Instructions</h2>
          <p class="help-step-desc">
            Pindota ang module nga gusto nimong tun-an. Basaha ang instructions ug tan-awa ang <strong>Start Date</strong> ug <strong>Deadline</strong>. Kung gusto nimo nga Bisaya ang instructions, pindota ang <strong>Translate to Bisaya</strong>. Makita pud nimo sa <strong>Your Progress</strong> kung pila na ka percent ang imong nahuman.
          </p>
        </div>
      </div>

      <div class="help-card">
        <div class="help-step-num">4</div>
        <div class="help-step-body">
          <h2 class="help-step-title">Answer ang Pre-Test</h2>
          <p class="help-step-desc">
            Sa <strong>Your Learning Activities</strong>, adto sa <strong>Step 1: Pre-Test (Let's See What You Already Know)</strong> ug pindota ang <strong>Start Pre-Test</strong>. Pilia ang imong tubag ug pindota ang <strong>Ipasa ang Tubag</strong>, dayon pindota ang <strong>Sunod nga Pangutana</strong> o <strong>Tan-awa ang Resulta</strong>.
          </p>
          <p class="help-step-desc" style="margin-top: 0.4rem;">
            Kinahanglan nimo mahuman ang Pre-Test bago ma-open ang module. Kung <strong>Completed</strong> na kini, pindota ang <strong>View Results</strong> para makita ang imong score ug answers (pwede pud nimo pindoton ang <strong>View Answers</strong> ug <strong>Translate to Bisaya</strong>).
          </p>
        </div>
      </div>

      <div class="help-card">
        <div class="help-step-num">5</div>
        <div class="help-step-body">
          <h2 class="help-step-title">Basaha ang Module</h2>
          <p class="help-step-desc">
            Adto sa <strong>Step 2: Read the Module</strong> ug pindota ang <strong>Read Module</strong> (o <strong>Continue Reading</strong>). Basaha ug sabta ang lesson gamit ang <strong>I-scroll Pababa</strong> o <strong>I-swipe Pakilid</strong>. Pwede pud nimo gamiton ang zoom controls (sa mobile naa sa <strong>Dugang nga Opsyon</strong>) ug ang <strong>Full Screen</strong> button, o i-tap ang screen aron matago o makita ang mga controls.
          </p>
          <p class="help-step-desc" style="margin-top: 0.4rem;">
            Kung gusto nimo basahon pag-usab ang module nga <strong>Completed</strong> na nimo, pindota ang <strong>Read Again</strong>.
          </p>
        </div>
      </div>

      <div class="help-card">
        <div class="help-step-num">6</div>
        <div class="help-step-body">
          <h2 class="help-step-title">I-download ang Module</h2>
          <p class="help-step-desc">
            Kung gusto nimo basahon ang module bisan walay internet, pindota ang download icon nga naay <strong>I-download ang Module</strong> sa taas nga tuo sa PDF viewer. Kinahanglan og internet sa pag-download. Human ma-download, pwede na nimo basahon ang PDF sa imong cellphone bisan walay data.
          </p>
        </div>
      </div>

      <div class="help-card">
        <div class="help-step-num">7</div>
        <div class="help-step-body">
          <h2 class="help-step-title">Answer ang Post-Test</h2>
          <p class="help-step-desc">
            Human nimo mabasa ang module, pindota ang <strong>Padayon sa Post-Test</strong> sa ubos sa PDF viewer o adto sa <strong>Step 3: Post-Test (What Have You Learned?)</strong> ug pindota ang <strong>Start Post-Test</strong>. Basaha ang mga questions, pilia ang imong tubag, ug pindota ang <strong>Ipasa ang Tubag</strong> hangtod mahuman.
          </p>
          <p class="help-step-desc" style="margin-top: 0.4rem;">
            Kung <strong>Completed</strong> na ang Post-Test, pindota ang <strong>View Results</strong> para makita ang imong score ug answers.
          </p>
        </div>
      </div>

      <div class="help-card">
        <div class="help-step-num">8</div>
        <div class="help-step-body">
          <h2 class="help-step-title">Submit ang Activity</h2>
          <p class="help-step-desc">
            Adto sa <strong>Step 4: Submit Your Activity</strong> ug pindota ang <strong>Submit Activity</strong>. Pindota ang <strong>Upload File</strong> nga kahon aron mopili og klaro nga picture sa imong answers (JPG, JPEG, o PNG, hangtod 15MB matag file).
          </p>
          <p class="help-step-desc" style="margin-top: 0.4rem;">
            Siguroha nga klaro ug sakto ang file nga imong i-submit, dayon pindota ang <strong>I-submit</strong> ug kumpirmaha pinaagi sa pagpindot og balik sa <strong>I-submit</strong>.
          </p>
        </div>
      </div>

      <div class="help-card">
        <div class="help-step-num">9</div>
        <div class="help-step-body">
          <h2 class="help-step-title">Tan-awa o Ilisi ang Submitted File</h2>
          <p class="help-step-desc">
            Pwede nimo tan-awon ang imong submitted activity pinaagi sa pagpindot sa <strong>View Submission</strong> ug pag-tap sa file ubos sa <strong>Submitted Files</strong>.
          </p>
          <p class="help-step-desc" style="margin-top: 0.4rem;">
            Kung sayop o kulang ang file (ug wala pa ma-check sa teacher o wala pa molapas ang deadline), pindota ang <strong>I-Unsubmit</strong> ug kumpirmaha. Human niini, pwede nimo tangtangon ang file pinaagi sa pula nga <strong>X</strong> ug <strong>Delete</strong>, magdugang og bag-ong file sa <strong>Upload File</strong>, dayon pindota og balik ang <strong>I-submit</strong>.
          </p>
        </div>
      </div>

      <div class="help-card">
        <div class="help-step-num">10</div>
        <div class="help-step-body">
          <h2 class="help-step-title help-step-title-with-icon">
            <span>Bantayi ang Deadline</span>
            <svg class="help-deadline-icon" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="10"/>
              <line x1="12" y1="8" x2="12" y2="12"/>
              <line x1="12" y1="16" x2="12.01" y2="16"/>
            </svg>
          </h2>
          <p class="help-step-desc">
            Tan-awa kanunay ang <strong>Deadline</strong> sa imong module ug sa <strong>Step 4: Submit Your Activity</strong>. Siguroha nga ma-submit nimo ang imong activity sa dili pa matapos ang deadline.
          </p>
          <p class="help-step-desc" style="margin-top: 0.4rem;">
            Kung <strong>Submission Closed</strong> na (lapas sa deadline) o <strong>Reviewed by Teacher</strong> na, dili na ka maka-upload, maka-<strong>I-Unsubmit</strong>, o maka-<strong>Delete</strong> og file, gawas na lang kung gihatagan ka og extension sa imong teacher. Ang mga file nga napasa na pwede gihapon nimo tan-awon.
          </p>
        </div>
      </div>

      <div class="help-card">
        <div class="help-step-num">11</div>
        <div class="help-step-body">
          <h2 class="help-step-title">Tan-awa ang Notifications</h2>
          <p class="help-step-desc">
            Pindota ang bell icon sa taas sa screen o ang <strong>Notifications</strong> sa <strong>Home</strong> (under sa <strong>Options</strong>) para makita ang mga bag-ong updates ug announcements gikan sa imong teacher o admin. I-tap ang notification para mabasa ang detalye.
          </p>
        </div>
      </div>

      <div class="help-card">
        <div class="help-step-num">12</div>
        <div class="help-step-body">
          <h2 class="help-step-title">Tan-awa ang My Profile</h2>
          <p class="help-step-desc">
            Pindota ang imong profile picture sa taas sa screen, dayon pilia ang <strong>My Profile</strong>. Pwede pud nimo kini makita pinaagi sa <strong>More</strong> sa ubos sa screen. Dinhi nimo makita ang imong Full Name, LRN, Learning Center, Teacher, ALS Level, ug Learning Strand, ug pwede ka mag-<strong>Add Photo</strong> o <strong>Change Photo</strong> dayon <strong>Save Photo</strong>.
          </p>
        </div>
      </div>

      <div class="help-card">
        <div class="help-step-num">13</div>
        <div class="help-step-body">
          <h2 class="help-step-title">Gamita ang More</h2>
          <p class="help-step-desc">
            Pindota ang <strong>More</strong> sa ubos sa screen para makita ang ubang options:<br />
            &bull; <strong>Home</strong><br />
            &bull; <strong>My Learning Modules</strong><br />
            &bull; <strong>My Schedule</strong> – Makita dinhi ang imong mga learning session ug schedule sa imong learning modules.<br />
            &bull; <strong>Notifications</strong><br />
            &bull; <strong>My Profile</strong><br />
            &bull; <strong>Help / Guide</strong><br />
            &bull; <strong>Logout</strong>
          </p>
        </div>
      </div>

      <div class="help-card">
        <div class="help-step-num">14</div>
        <div class="help-step-body">
          <h2 class="help-step-title">Pag-logout</h2>
          <p class="help-step-desc">
            Kung human na ka sa paggamit sa ALS LMS, pindota ang imong profile picture sa taas o ang <strong>More</strong> sa ubos. Dayon, pindota ang <strong>Logout</strong> ug pindota ang <strong>Oo, mag-logout ko</strong> aron makagawas sa imong account.
          </p>
        </div>
      </div>

      <div class="help-card help-card-teacher">
        <div class="help-teacher-icon" aria-hidden="true">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="10"/>
            <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/>
            <line x1="12" y1="17" x2="12.01" y2="17"/>
          </svg>
        </div>
        <div class="help-step-body">
          <h2 class="help-step-title">Need Help?</h2>
          <p class="help-step-desc">
            Kung naa kay questions o naglisod ka sa paggamit sa ALS LMS, pwede ka mangayo og tabang sa imong <strong>ALS Teacher</strong>.
          </p>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.help-page {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  padding-bottom: 2.5rem;
}

.help-header {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.help-back-btn {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  background: #ffffff;
  border: 1px solid #cbd5e1;
  color: #0b1e36;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.help-back-btn:hover {
  background: #f8fafc;
}

.help-title {
  font-size: 1.35rem;
  font-weight: 800;
  color: #0b1e36;
  line-height: 1.2;
  margin: 0;
}

.help-subtitle {
  font-size: 0.9rem;
  color: #475569;
  margin: 0.2rem 0 0;
}

.help-steps-list {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.help-card {
  display: flex;
  align-items: flex-start;
  gap: 0.85rem;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  padding: 1rem;
}

.help-card-teacher {
  background: #eff6ff;
  border-color: #bfdbfe;
}

.help-step-num {
  width: 34px;
  height: 34px;
  border-radius: 10px;
  background: #165dfc;
  color: #ffffff;
  font-size: 1rem;
  font-weight: 800;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.help-teacher-icon {
  width: 34px;
  height: 34px;
  border-radius: 10px;
  background: #dbeafe;
  color: #165dfc;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.help-step-body {
  flex: 1;
  min-width: 0;
}

.help-step-title {
  font-size: 1rem;
  font-weight: 700;
  color: #0b1e36;
  margin: 0 0 0.25rem;
  line-height: 1.3;
}

.help-step-title-with-icon {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
}

.help-deadline-icon {
  color: #d97706;
  flex-shrink: 0;
}

.help-step-desc {
  font-size: 0.9rem;
  color: #334155;
  line-height: 1.45;
  margin: 0;
}
</style>
