import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.join(__dirname, 'data');
const AF2_FILE = path.join(DATA_DIR, 'af2_records.json');
const READING_PAGES_FILE = path.join(DATA_DIR, 'reading_pages.json');
const MANIFEST_FILE = path.join(DATA_DIR, 'seed_sy2025_2026_manifest.json');

const prisma = new PrismaClient();

function assertLocalDevDatabase() {
  const dbUrl = process.env.DATABASE_URL || '';
  if (!dbUrl) {
    throw new Error('DATABASE_URL is not set. Aborting.');
  }
  const lower = dbUrl.toLowerCase();
  if (
    lower.includes('railway') ||
    lower.includes('rlwy.net') ||
    lower.includes('amazonaws') ||
    (!lower.includes('localhost') && !lower.includes('127.0.0.1'))
  ) {
    throw new Error(`Refusing to run against non-local database: ${dbUrl}`);
  }
}

function readJsonArray(filePath) {
  if (!fs.existsSync(filePath)) return [];
  const raw = fs.readFileSync(filePath, 'utf-8');
  const parsed = raw ? JSON.parse(raw) : [];
  return Array.isArray(parsed) ? parsed : [];
}

function readJsonObject(filePath) {
  if (!fs.existsSync(filePath)) return {};
  const raw = fs.readFileSync(filePath, 'utf-8');
  const parsed = raw ? JSON.parse(raw) : {};
  return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
}

function writeJson(filePath, data) {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
}

async function createModuleWithQuestions(tx, {
  code,
  title,
  description,
  learningAreaId,
  teacherId,
  learningCenterId,
  schoolYearId,
  targetLevel,
  fileUrl,
  dateStarted,
  dateEnded,
  preTestQuestions,
  postTestQuestions,
}) {
  const mod = await tx.module.create({
    data: {
      code,
      title,
      description,
      instructions: description,
      activitiesRelated: 'Module Worksheets & Written Activity Output',
      learningAreaId,
      teacherId,
      learningCenterId,
      schoolYearId,
      targetLevel,
      fileUrl,
      dateStarted: new Date(dateStarted),
      dateEnded: new Date(dateEnded),
      status: 'ARCHIVED',
      createdAt: new Date(dateStarted),
    },
  });

  // Create 5 module pages so page counts are realistic and consistent
  for (let p = 1; p <= 5; p++) {
    await tx.modulePage.create({
      data: {
        moduleId: mod.id,
        pageNumber: p,
        title: `${title} - Lesson Part ${p}`,
        content: `Archived learning content for ${title} (Part ${p}).`,
        mediaUrl: fileUrl,
      },
    });
  }

  const createAssessment = async (type, assTitle, questions) => {
    const ass = await tx.assessment.create({
      data: {
        moduleId: mod.id,
        teacherId,
        title: assTitle,
        description: `${type === 'PRE_TEST' ? 'Pre-Test' : 'Post-Test'} for ${title}`,
        type,
        passingScorePct: 75.0,
      },
    });

    const createdQuestions = [];
    for (let i = 0; i < questions.length; i++) {
      const qData = questions[i];
      const q = await tx.question.create({
        data: {
          assessmentId: ass.id,
          questionText: qData.text,
          questionType: 'MULTIPLE_CHOICE',
          points: 1,
          sortOrder: i + 1,
        },
      });
      const options = [];
      for (let j = 0; j < qData.options.length; j++) {
        const opt = await tx.answerOption.create({
          data: {
            questionId: q.id,
            optionText: qData.options[j],
            isCorrect: j === qData.correctIndex,
            sortOrder: j + 1,
          },
        });
        options.push(opt);
      }
      createdQuestions.push({ question: q, options, correctIndex: qData.correctIndex });
    }
    return { assessment: ass, questions: createdQuestions };
  };

  const preTest = await createAssessment('PRE_TEST', `${title} - Pre-Test`, preTestQuestions);
  const postTest = await createAssessment('POST_TEST', `${title} - Post-Test`, postTestQuestions);

  return { module: mod, preTest, postTest, totalPages: 5 };
}

async function createAttempt(tx, { assessmentData, learnerId, schoolYearId, correctCount, startedAt, submittedAt }) {
  const totalQ = assessmentData.questions.length;
  const clampedCorrect = Math.max(0, Math.min(correctCount, totalQ));
  const pct = totalQ > 0 ? Math.round((clampedCorrect / totalQ) * 10000) / 100 : 0;
  const isPassed = pct >= 75;

  const attempt = await tx.assessmentAttempt.create({
    data: {
      assessmentId: assessmentData.assessment.id,
      learnerId,
      schoolYearId,
      score: clampedCorrect,
      maxScore: totalQ,
      percentage: pct,
      isPassed,
      status: 'SUBMITTED',
      startedAt: new Date(startedAt),
      submittedAt: new Date(submittedAt),
    },
  });

  for (let i = 0; i < totalQ; i++) {
    const qItem = assessmentData.questions[i];
    const shouldBeCorrect = i < clampedCorrect;
    const chosenIndex = shouldBeCorrect
      ? qItem.correctIndex
      : (qItem.correctIndex + 1) % qItem.options.length;
    const chosenOpt = qItem.options[chosenIndex];

    await tx.learnerAnswer.create({
      data: {
        attemptId: attempt.id,
        questionId: qItem.question.id,
        selectedOptionId: chosenOpt.id,
        isCorrect: shouldBeCorrect,
        scoreAwarded: shouldBeCorrect ? 1 : 0,
      },
    });
  }

  return attempt;
}

function makeSampleQuestions(topic) {
  return [
    {
      text: `Which statement best describes a key concept in ${topic}?`,
      options: ['Core concept A', 'Unrelated option B', 'Unrelated option C', 'Unrelated option D'],
      correctIndex: 0,
    },
    {
      text: `What is the recommended practice taught in ${topic}?`,
      options: ['Distractor 1', 'Recommended practice B', 'Distractor 2', 'Distractor 3'],
      correctIndex: 1,
    },
    {
      text: `Why is ${topic} important in daily community life?`,
      options: ['Distractor 1', 'Distractor 2', 'Improves daily skills and safety', 'Distractor 3'],
      correctIndex: 2,
    },
    {
      text: `How can an ALS learner apply ${topic} effectively?`,
      options: ['Distractor 1', 'Distractor 2', 'Distractor 3', 'By practicing the module steps'],
      correctIndex: 3,
    },
    {
      text: `Which action demonstrates mastery of ${topic}?`,
      options: ['Consistent application in real tasks', 'Ignoring instructions', 'Guessing answers', 'Skipping practice'],
      correctIndex: 0,
    },
  ];
}

async function main() {
  assertLocalDevDatabase();
  console.log('Verified local development MySQL database.');

  if (fs.existsSync(MANIFEST_FILE)) {
    const existingManifest = readJsonObject(MANIFEST_FILE);
    if (existingManifest.schoolYearId) {
      const syExists = await prisma.schoolYear.findUnique({ where: { id: existingManifest.schoolYearId } });
      if (syExists) {
        console.log(`Seed data for School Year "${syExists.name}" (id=${syExists.id}) is already present. Skipping duplicate insert (idempotent).`);
        return;
      }
    }
  }

  const existingSy = await prisma.schoolYear.findFirst({
    where: {
      OR: [{ name: '2025–2026' }, { name: '2025-2026' }],
    },
  });
  if (existingSy) {
    throw new Error(
      `Existing School Year "${existingSy.name}" (id=${existingSy.id}) found without seed manifest. Aborting to avoid overwriting existing historical records.`
    );
  }

  // Verify existing teachers, learning centers, learning areas, and continuing learners
  const [abella, josephine, poblacionClc, mapulogClc, areas, kingking, maria] = await Promise.all([
    prisma.teacher.findFirst({ where: { fullName: { contains: 'Abella' } } }),
    prisma.teacher.findFirst({ where: { fullName: { contains: 'Josephine' } } }),
    prisma.learningCenter.findFirst({ where: { name: { contains: 'Poblacion' } } }),
    prisma.learningCenter.findFirst({ where: { name: { contains: 'Mapulog' } } }),
    prisma.learningArea.findMany(),
    prisma.learner.findFirst({ where: { lrn: '131273120039' } }),
    prisma.learner.findFirst({ where: { lrn: '10894930211' } }),
  ]);

  if (!abella || !josephine || !poblacionClc || !mapulogClc || !kingking || !maria) {
    throw new Error('Required existing teachers, learning centers, or continuing learners were not found.');
  }

  const activeSy = await prisma.schoolYear.findFirst({ where: { status: 'ACTIVE' } });
  if (!activeSy) {
    throw new Error('No active school year found.');
  }

  const areaByCodeAndName = (code, keyword) =>
    areas.find((a) => a.code === code && a.name.toLowerCase().includes(keyword.toLowerCase())) ||
    areas.find((a) => a.code === code);

  const ls1Eng = areaByCodeAndName('LS1', 'English');
  const ls2Sci = areaByCodeAndName('LS2', 'Scientific');
  const ls3Math = areaByCodeAndName('LS3', 'Math');
  const ls5Self = areaByCodeAndName('LS5', 'Self');

  // Verify required PDF & submission files exist
  const requiredFiles = [
    'uploads/modules/Hello_May_I_Help_You-1795680473272-875999705.pdf',
    'uploads/modules/Keep_Those_Germs_Away-1794317990701-1392577.pdf',
    'uploads/modules/Measuring_Volume-1794304965070-95810152.pdf',
    'uploads/modules/Animals_Love_Them_and_Care_for_Them-1794104215691-406335066.pdf',
    'uploads/modules/First_Aid_A_Necessity-1794129370918-786949291.pdf',
    'uploads/modules/Who_Am_I_removed-1794114333538-158842400.pdf',
    'uploads/submissions/activity_output_kingking.jpg',
  ];
  for (const rel of requiredFiles) {
    if (!fs.existsSync(path.join(__dirname, rel))) {
      throw new Error(`Required file missing: ${rel}`);
    }
  }

  const devPasswordHash = await bcrypt.hash('AlsHist2025!', 10);

  const manifest = {
    seededAt: new Date().toISOString(),
    schoolYearId: null,
    teacherAssignmentIds: [],
    learnerUserIds: [],
    learnerIds: [],
    learnerAssignmentIds: [],
    moduleIds: [],
    moduleAssignmentIds: [],
    learnerProgressIds: [],
    submissionIds: [],
    attemptIds: [],
    attendanceIds: [],
    af2RecordIds: [],
    readingPageKeys: [],
  };

  const newAf2Records = [];
  const newReadingPages = {};

  await prisma.$transaction(async (tx) => {
    // 1. Create Archived School Year 2025–2026
    const sy2025 = await tx.schoolYear.create({
      data: {
        name: '2025–2026',
        startDate: new Date('2025-06-16T00:00:00.000Z'),
        endDate: new Date('2026-03-31T00:00:00.000Z'),
        status: 'ARCHIVED',
        activatedAt: new Date('2025-06-16T08:00:00.000Z'),
        archivedAt: new Date('2026-04-01T08:00:00.000Z'),
      },
    });
    manifest.schoolYearId = sy2025.id;

    // 2. Historical Teacher Assignments
    const taAbella = await tx.teacherSchoolYearAssignment.create({
      data: {
        teacherId: abella.id,
        schoolYearId: sy2025.id,
        learningCenterId: poblacionClc.id,
        alsLevel: 'A&E Elementary',
        assignmentStartDate: new Date('2025-06-16T00:00:00.000Z'),
        assignmentEndDate: new Date('2026-03-31T00:00:00.000Z'),
        assignmentStatus: 'Completed',
      },
    });
    const taJosephine = await tx.teacherSchoolYearAssignment.create({
      data: {
        teacherId: josephine.id,
        schoolYearId: sy2025.id,
        learningCenterId: mapulogClc.id,
        alsLevel: 'A&E Junior High',
        assignmentStartDate: new Date('2025-06-16T00:00:00.000Z'),
        assignmentEndDate: new Date('2026-03-31T00:00:00.000Z'),
        assignmentStatus: 'Completed',
      },
    });
    manifest.teacherAssignmentIds.push(taAbella.id, taJosephine.id);

    // 3. Create 6 Fictional Historical Learners (non-continuing)
    const createHistLearner = async (spec) => {
      const user = await tx.user.create({
        data: {
          username: spec.username,
          email: spec.email,
          passwordHash: devPasswordHash,
          role: 'LEARNER',
          status: 'INACTIVE',
        },
      });
      manifest.learnerUserIds.push(user.id);

      const learner = await tx.learner.create({
        data: {
          userId: user.id,
          lrn: spec.lrn,
          fullName: `${spec.lastName}, ${spec.firstName} ${spec.middleName}`.trim(),
          firstName: spec.firstName,
          middleName: spec.middleName,
          lastName: spec.lastName,
          birthDate: new Date(spec.birthDate),
          gender: spec.gender,
          address: spec.address,
          contactNo: spec.contactNo,
          level: spec.level,
          learningCenterId: null,
          assignedTeacherId: null,
          status: spec.currentStatus,
          dateRegistered: new Date(spec.dateRegistered),
        },
      });
      manifest.learnerIds.push(learner.id);
      return learner;
    };

    const carlo = await createHistLearner({
      username: 'hist_mendoza_carlo',
      email: 'hist.mendoza.carlo@als-dev.local',
      lrn: '902520260001',
      firstName: 'Carlo',
      middleName: 'Villanueva',
      lastName: 'Mendoza',
      birthDate: '2007-05-14',
      gender: 'Male',
      address: 'Poblacion, Naawan, Misamis Oriental',
      contactNo: '09171230001',
      level: 'ELEMENTARY',
      currentStatus: 'Completed',
      dateRegistered: '2025-06-18',
    });

    const angelica = await createHistLearner({
      username: 'hist_ramos_angelica',
      email: 'hist.ramos.angelica@als-dev.local',
      lrn: '902520260002',
      firstName: 'Angelica',
      middleName: 'Torres',
      lastName: 'Ramos',
      birthDate: '2008-09-22',
      gender: 'Female',
      address: 'Poblacion, Naawan, Misamis Oriental',
      contactNo: '09171230002',
      level: 'ELEMENTARY',
      currentStatus: 'Inactive',
      dateRegistered: '2025-06-20',
    });

    const joshua = await createHistLearner({
      username: 'hist_navarro_joshua',
      email: 'hist.navarro.joshua@als-dev.local',
      lrn: '902520260003',
      firstName: 'Joshua',
      middleName: 'Bautista',
      lastName: 'Navarro',
      birthDate: '2005-11-03',
      gender: 'Male',
      address: 'Mapulog, Naawan, Misamis Oriental',
      contactNo: '09171230003',
      level: 'JUNIOR',
      currentStatus: 'Completed',
      dateRegistered: '2025-06-17',
    });

    const bea = await createHistLearner({
      username: 'hist_aquino_bea',
      email: 'hist.aquino.bea@als-dev.local',
      lrn: '902520260004',
      firstName: 'Bea Marie',
      middleName: 'Santos',
      lastName: 'Aquino',
      birthDate: '2006-03-19',
      gender: 'Female',
      address: 'Mapulog, Naawan, Misamis Oriental',
      contactNo: '09171230004',
      level: 'JUNIOR',
      currentStatus: 'Inactive',
      dateRegistered: '2025-06-19',
    });

    const mark = await createHistLearner({
      username: 'hist_castillo_mark',
      email: 'hist.castillo.mark@als-dev.local',
      lrn: '902520260005',
      firstName: 'Mark Anthony',
      middleName: 'Reyes',
      lastName: 'Castillo',
      birthDate: '2005-08-12',
      gender: 'Male',
      address: 'Mapulog, Naawan, Misamis Oriental',
      contactNo: '09171230005',
      level: 'JUNIOR',
      currentStatus: 'Inactive',
      dateRegistered: '2025-06-21',
    });

    const camille = await createHistLearner({
      username: 'hist_villanueva_camille',
      email: 'hist.villanueva.camille@als-dev.local',
      lrn: '902520260006',
      firstName: 'Camille Joy',
      middleName: 'Perez',
      lastName: 'Villanueva',
      birthDate: '2006-07-28',
      gender: 'Female',
      address: 'Mapulog, Naawan, Misamis Oriental',
      contactNo: '09171230006',
      level: 'JUNIOR',
      currentStatus: 'Completed',
      dateRegistered: '2025-06-23',
    });

    // 4. Create 8 LearnerSchoolYearAssignment rows for SY 2025–2026
    const histLearnerAssignmentsSpec = [
      // Abella @ Poblacion CLC (4 learners)
      { learner: kingking, lc: poblacionClc, teacher: abella, ta: taAbella, level: 'ELEMENTARY', status: 'CONTINUING', remarks: 'Continued to SY 2026–2027 at Mapulog CLC' },
      { learner: maria, lc: poblacionClc, teacher: abella, ta: taAbella, level: 'ELEMENTARY', status: 'CONTINUING', remarks: 'Continued to SY 2026–2027 at Mapulog CLC' },
      { learner: carlo, lc: poblacionClc, teacher: abella, ta: taAbella, level: 'ELEMENTARY', status: 'PROGRAM_COMPLETER', remarks: 'Passed A&E Elementary Accreditation' },
      { learner: angelica, lc: poblacionClc, teacher: abella, ta: taAbella, level: 'ELEMENTARY', status: 'INACTIVE_DROPPED', remarks: 'Stopped attending due to employment' },
      // Josephine @ Mapulog CLC (4 learners)
      { learner: joshua, lc: mapulogClc, teacher: josephine, ta: taJosephine, level: 'JUNIOR', status: 'PROGRAM_COMPLETER', remarks: 'Completed A&E Junior High requirements' },
      { learner: bea, lc: mapulogClc, teacher: josephine, ta: taJosephine, level: 'JUNIOR', status: 'TRANSFERRED', remarks: 'Transferred to another district CLC' },
      { learner: mark, lc: mapulogClc, teacher: josephine, ta: taJosephine, level: 'JUNIOR', status: 'INACTIVE_DROPPED', remarks: 'Relocated outside municipality' },
      { learner: camille, lc: mapulogClc, teacher: josephine, ta: taJosephine, level: 'JUNIOR', status: 'PROGRAM_COMPLETER', remarks: 'Completed all Junior High modules' },
    ];

    for (const item of histLearnerAssignmentsSpec) {
      const la = await tx.learnerSchoolYearAssignment.create({
        data: {
          learnerId: item.learner.id,
          schoolYearId: sy2025.id,
          learningCenterId: item.lc.id,
          teacherId: item.teacher.id,
          teacherAssignmentId: item.ta.id,
          level: item.level,
          continuationStatus: item.status,
          remarks: item.remarks,
        },
      });
      manifest.learnerAssignmentIds.push(la.id);
    }

    // 5. Create 6 Archived Learning Modules (3 per teacher) using actual PDFs
    const modHello = await createModuleWithQuestions(tx, {
      code: 'LS1',
      title: 'Hello! May I Help You?',
      description: 'Archived SY 2025–2026 module on polite communication and customer service in English.',
      learningAreaId: ls1Eng.id,
      teacherId: abella.id,
      learningCenterId: poblacionClc.id,
      schoolYearId: sy2025.id,
      targetLevel: 'ELEMENTARY',
      fileUrl: '/uploads/modules/Hello_May_I_Help_You-1795680473272-875999705.pdf',
      dateStarted: '2025-07-07T00:00:00.000Z',
      dateEnded: '2025-08-15T00:00:00.000Z',
      preTestQuestions: makeSampleQuestions('Polite Communication in English'),
      postTestQuestions: makeSampleQuestions('Polite Communication in English'),
    });

    const modGerms = await createModuleWithQuestions(tx, {
      code: 'LS2',
      title: 'Keep Those Germs Away',
      description: 'Archived SY 2025–2026 module on microbes, hygiene, and disease prevention.',
      learningAreaId: ls2Sci.id,
      teacherId: abella.id,
      learningCenterId: poblacionClc.id,
      schoolYearId: sy2025.id,
      targetLevel: 'ELEMENTARY',
      fileUrl: '/uploads/modules/Keep_Those_Germs_Away-1794317990701-1392577.pdf',
      dateStarted: '2025-09-01T00:00:00.000Z',
      dateEnded: '2025-10-15T00:00:00.000Z',
      preTestQuestions: makeSampleQuestions('Hygiene and Disease Prevention'),
      postTestQuestions: makeSampleQuestions('Hygiene and Disease Prevention'),
    });

    const modVolume = await createModuleWithQuestions(tx, {
      code: 'LS3',
      title: 'Measuring Volume',
      description: 'Archived SY 2025–2026 module on units of volume and practical measurement.',
      learningAreaId: ls3Math.id,
      teacherId: abella.id,
      learningCenterId: poblacionClc.id,
      schoolYearId: sy2025.id,
      targetLevel: 'ELEMENTARY',
      fileUrl: '/uploads/modules/Measuring_Volume-1794304965070-95810152.pdf',
      dateStarted: '2025-11-03T00:00:00.000Z',
      dateEnded: '2025-12-12T00:00:00.000Z',
      preTestQuestions: makeSampleQuestions('Measuring Volume'),
      postTestQuestions: makeSampleQuestions('Measuring Volume'),
    });

    const modAnimals = await createModuleWithQuestions(tx, {
      code: 'LS2',
      title: 'Animals: Love Them and Care for Them',
      description: 'Archived SY 2025–2026 module on animal care, habitats, and conservation.',
      learningAreaId: ls2Sci.id,
      teacherId: josephine.id,
      learningCenterId: mapulogClc.id,
      schoolYearId: sy2025.id,
      targetLevel: 'JUNIOR',
      fileUrl: '/uploads/modules/Animals_Love_Them_and_Care_for_Them-1794104215691-406335066.pdf',
      dateStarted: '2025-07-14T00:00:00.000Z',
      dateEnded: '2025-08-22T00:00:00.000Z',
      preTestQuestions: makeSampleQuestions('Animal Care and Conservation'),
      postTestQuestions: makeSampleQuestions('Animal Care and Conservation'),
    });

    const modFirstAid = await createModuleWithQuestions(tx, {
      code: 'LS2',
      title: 'First Aid: A Necessity',
      description: 'Archived SY 2025–2026 module on emergency first aid procedures and safety.',
      learningAreaId: ls2Sci.id,
      teacherId: josephine.id,
      learningCenterId: mapulogClc.id,
      schoolYearId: sy2025.id,
      targetLevel: 'JUNIOR',
      fileUrl: '/uploads/modules/First_Aid_A_Necessity-1794129370918-786949291.pdf',
      dateStarted: '2025-09-08T00:00:00.000Z',
      dateEnded: '2025-10-20T00:00:00.000Z',
      preTestQuestions: makeSampleQuestions('First Aid and Emergency Response'),
      postTestQuestions: makeSampleQuestions('First Aid and Emergency Response'),
    });

    const modWhoAmI = await createModuleWithQuestions(tx, {
      code: 'LS5',
      title: 'Who Am I?',
      description: 'Archived SY 2025–2026 module on self-awareness, identity, and personal development.',
      learningAreaId: ls5Self.id,
      teacherId: josephine.id,
      learningCenterId: mapulogClc.id,
      schoolYearId: sy2025.id,
      targetLevel: 'JUNIOR',
      fileUrl: '/uploads/modules/Who_Am_I_removed-1794114333538-158842400.pdf',
      dateStarted: '2025-11-10T00:00:00.000Z',
      dateEnded: '2025-12-19T00:00:00.000Z',
      preTestQuestions: makeSampleQuestions('Self-Awareness and Identity'),
      postTestQuestions: makeSampleQuestions('Self-Awareness and Identity'),
    });

    manifest.moduleIds.push(
      modHello.module.id,
      modGerms.module.id,
      modVolume.module.id,
      modAnimals.module.id,
      modFirstAid.module.id,
      modWhoAmI.module.id
    );

    // Helper to seed a learner-module lifecycle cleanly
    const seedLearnerModule = async ({
      learner,
      modData,
      lc,
      teacher,
      strandName,
      levelLabel,
      state, // 'COMPLETED_MASTERED' | 'COMPLETED_NOT_MASTERED' | 'IN_PROGRESS' | 'NOT_STARTED'
      preScore,
      postScore,
      dateStarted,
      dateCompleted,
      otherActivities,
      remarks,
      carryForwardToActive = false,
    }) => {
      const ma = await tx.moduleAssignment.create({
        data: {
          moduleId: modData.module.id,
          learnerId: learner.id,
          schoolYearId: sy2025.id,
          assignedAt: new Date(dateStarted),
          dueDate: modData.module.dateEnded,
        },
      });
      manifest.moduleAssignmentIds.push(ma.id);

      if (carryForwardToActive) {
        const cf = await tx.moduleAssignment.create({
          data: {
            moduleId: modData.module.id,
            learnerId: learner.id,
            schoolYearId: activeSy.id,
            carriedFromAssignmentId: ma.id,
            isCarriedForward: true,
            assignedAt: activeSy.startDate,
            dueDate: new Date('2026-09-30T00:00:00.000Z'),
          },
        });
        manifest.moduleAssignmentIds.push(cf.id);
      }

      if (state === 'NOT_STARTED') {
        const lp = await tx.learnerProgress.create({
          data: {
            learnerId: learner.id,
            moduleId: modData.module.id,
            schoolYearId: sy2025.id,
            status: 'NOT_STARTED',
            completedPages: 0,
            totalPages: modData.totalPages,
            masteryStatus: 'NOT_EVALUATED',
          },
        });
        manifest.learnerProgressIds.push(lp.id);
        return;
      }

      // Pre-Test submitted
      const preAtt = await createAttempt(tx, {
        assessmentData: modData.preTest,
        learnerId: learner.id,
        schoolYearId: sy2025.id,
        correctCount: preScore,
        startedAt: dateStarted,
        submittedAt: dateStarted,
      });
      manifest.attemptIds.push(preAtt.id);

      if (state === 'IN_PROGRESS') {
        // Partial reading (3 of 5 pages), no post-test or submission yet
        const lp = await tx.learnerProgress.create({
          data: {
            learnerId: learner.id,
            moduleId: modData.module.id,
            schoolYearId: sy2025.id,
            status: 'IN_PROGRESS',
            completedPages: 3,
            totalPages: modData.totalPages,
            preTestScore: preScore,
            masteryStatus: 'NOT_EVALUATED',
          },
        });
        manifest.learnerProgressIds.push(lp.id);
        const rpKey = `${learner.id}_${modData.module.id}`;
        newReadingPages[rpKey] = {
          currentPage: 3,
          pagesRead: [1, 2, 3],
          highestPageReached: 3,
          viewMode: 'long',
        };
        manifest.readingPageKeys.push(rpKey);
        return;
      }

      // COMPLETED (all 4 steps satisfied: Pre-Test, all pages read, Post-Test, Activity Submission)
      const rpKey = `${learner.id}_${modData.module.id}`;
      newReadingPages[rpKey] = {
        currentPage: modData.totalPages,
        pagesRead: [1, 2, 3, 4, 5],
        highestPageReached: modData.totalPages,
        viewMode: 'long',
      };
      manifest.readingPageKeys.push(rpKey);

      const postAtt = await createAttempt(tx, {
        assessmentData: modData.postTest,
        learnerId: learner.id,
        schoolYearId: sy2025.id,
        correctCount: postScore,
        startedAt: dateCompleted,
        submittedAt: dateCompleted,
      });
      manifest.attemptIds.push(postAtt.id);

      const isMastered = state === 'COMPLETED_MASTERED';
      const sub = await tx.submission.create({
        data: {
          moduleId: modData.module.id,
          learnerId: learner.id,
          schoolYearId: sy2025.id,
          title: `${modData.module.title} - Written Activity Output`,
          fileUrl: '/uploads/submissions/activity_output_kingking.jpg',
          fileName: 'activity_output_sample.jpg',
          content: JSON.stringify({
            notes: `Completed module worksheets for ${modData.module.title}.`,
            files: ['/uploads/submissions/activity_output_kingking.jpg'],
          }),
          grade: isMastered ? 90.0 : 65.0,
          feedback: remarks,
          status: 'GRADED',
          submittedAt: new Date(dateCompleted),
        },
      });
      manifest.submissionIds.push(sub.id);

      const lp = await tx.learnerProgress.create({
        data: {
          learnerId: learner.id,
          moduleId: modData.module.id,
          schoolYearId: sy2025.id,
          completedSchoolYearId: sy2025.id,
          status: 'COMPLETED',
          completedPages: modData.totalPages,
          totalPages: modData.totalPages,
          preTestScore: preScore,
          postTestScore: postScore,
          masteryStatus: isMastered ? 'MASTERED' : 'NOT_MASTERED',
          completedAt: new Date(dateCompleted),
        },
      });
      manifest.learnerProgressIds.push(lp.id);

      const af2Id = `rec_sy2025_${learner.id}_${modData.module.id}`;
      manifest.af2RecordIds.push(af2Id);
      newAf2Records.push({
        id: af2Id,
        mode: 'submission',
        submissionId: sub.id,
        teacherId: teacher.id,
        learnerId: learner.id,
        learnerName: learner.fullName,
        lrn: learner.lrn,
        level: levelLabel,
        learningCenterId: lc.id,
        learningCenter: lc.name,
        centerName: lc.name,
        moduleId: modData.module.id,
        moduleCode: modData.module.code,
        moduleTitle: modData.module.title,
        strandName,
        dateStarted: dateStarted.slice(0, 10),
        dateFinished: dateCompleted.slice(0, 10),
        dateCompleted: dateCompleted.slice(0, 10),
        preTestScore: String(preScore),
        preTestTotal: 5,
        postTestScore: String(postScore),
        postTestTotal: 5,
        otherActivities,
        selfAssessment: 'Completed all module activities and post-test.',
        assessment: isMastered ? 'Mastered' : 'Not Mastered',
        moduleStatus: isMastered ? 'Mastered' : 'Not Mastered',
        remarks,
        createdAt: dateCompleted,
        updatedAt: dateCompleted,
        schoolYearId: sy2025.id,
        schoolYearName: sy2025.name,
      });
    };

    // 6. Seed Module Progress, Assessments, Submissions & AF2 Records across the 8 learners
    // Abella's learners (Poblacion CLC, A&E Elementary)
    await seedLearnerModule({
      learner: kingking, modData: modHello, lc: poblacionClc, teacher: abella,
      strandName: ls1Eng.name, levelLabel: 'A&E Elementary',
      state: 'COMPLETED_MASTERED', preScore: 2, postScore: 5,
      dateStarted: '2025-07-10T09:00:00.000Z', dateCompleted: '2025-08-10T14:00:00.000Z',
      otherActivities: 'Dialogue role-play and polite expressions worksheet',
      remarks: 'Demonstrated strong mastery of polite expressions.',
    });
    await seedLearnerModule({
      learner: kingking, modData: modGerms, lc: poblacionClc, teacher: abella,
      strandName: ls2Sci.name, levelLabel: 'A&E Elementary',
      state: 'COMPLETED_NOT_MASTERED', preScore: 2, postScore: 3,
      dateStarted: '2025-09-05T09:00:00.000Z', dateCompleted: '2025-10-12T15:00:00.000Z',
      otherActivities: 'Handwashing checklist and hygiene poster',
      remarks: 'Needs follow-up review on microbe transmission.',
    });
    await seedLearnerModule({
      learner: kingking, modData: modVolume, lc: poblacionClc, teacher: abella,
      strandName: ls3Math.name, levelLabel: 'A&E Elementary',
      state: 'IN_PROGRESS', preScore: 2, postScore: null,
      dateStarted: '2025-11-10T09:00:00.000Z', dateCompleted: null,
      otherActivities: '', remarks: '', carryForwardToActive: true,
    });

    await seedLearnerModule({
      learner: maria, modData: modHello, lc: poblacionClc, teacher: abella,
      strandName: ls1Eng.name, levelLabel: 'A&E Elementary',
      state: 'COMPLETED_MASTERED', preScore: 3, postScore: 5,
      dateStarted: '2025-07-12T09:00:00.000Z', dateCompleted: '2025-08-12T11:00:00.000Z',
      otherActivities: 'Oral reading and conversation practice',
      remarks: 'Excellent oral and written communication.',
    });
    await seedLearnerModule({
      learner: maria, modData: modVolume, lc: poblacionClc, teacher: abella,
      strandName: ls3Math.name, levelLabel: 'A&E Elementary',
      state: 'NOT_STARTED', preScore: null, postScore: null,
      dateStarted: '2025-11-12T09:00:00.000Z', dateCompleted: null,
      otherActivities: '', remarks: '', carryForwardToActive: true,
    });

    await seedLearnerModule({
      learner: carlo, modData: modHello, lc: poblacionClc, teacher: abella,
      strandName: ls1Eng.name, levelLabel: 'A&E Elementary',
      state: 'COMPLETED_MASTERED', preScore: 3, postScore: 4,
      dateStarted: '2025-07-14T09:00:00.000Z', dateCompleted: '2025-08-14T15:00:00.000Z',
      otherActivities: 'Written comprehension exercises',
      remarks: 'Mastered all communication competencies.',
    });
    await seedLearnerModule({
      learner: carlo, modData: modGerms, lc: poblacionClc, teacher: abella,
      strandName: ls2Sci.name, levelLabel: 'A&E Elementary',
      state: 'COMPLETED_MASTERED', preScore: 2, postScore: 5,
      dateStarted: '2025-09-08T09:00:00.000Z', dateCompleted: '2025-10-10T16:00:00.000Z',
      otherActivities: 'Sanitation reflection journal',
      remarks: 'Completed with high post-test score.',
    });
    await seedLearnerModule({
      learner: carlo, modData: modVolume, lc: poblacionClc, teacher: abella,
      strandName: ls3Math.name, levelLabel: 'A&E Elementary',
      state: 'COMPLETED_MASTERED', preScore: 3, postScore: 4,
      dateStarted: '2025-11-06T09:00:00.000Z', dateCompleted: '2025-12-09T14:00:00.000Z',
      otherActivities: 'Liquid measurement lab worksheet',
      remarks: 'Passed A&E Elementary numeracy competencies.',
    });

    await seedLearnerModule({
      learner: angelica, modData: modHello, lc: poblacionClc, teacher: abella,
      strandName: ls1Eng.name, levelLabel: 'A&E Elementary',
      state: 'IN_PROGRESS', preScore: 1, postScore: null,
      dateStarted: '2025-07-15T09:00:00.000Z', dateCompleted: null,
      otherActivities: '', remarks: '',
    });

    // Josephine's learners (Mapulog CLC, A&E Junior High)
    await seedLearnerModule({
      learner: joshua, modData: modAnimals, lc: mapulogClc, teacher: josephine,
      strandName: ls2Sci.name, levelLabel: 'A&E Junior High',
      state: 'COMPLETED_MASTERED', preScore: 3, postScore: 5,
      dateStarted: '2025-07-16T09:00:00.000Z', dateCompleted: '2025-08-18T14:00:00.000Z',
      otherActivities: 'Habitat conservation essay',
      remarks: 'Thorough understanding of biodiversity.',
    });
    await seedLearnerModule({
      learner: joshua, modData: modFirstAid, lc: mapulogClc, teacher: josephine,
      strandName: ls2Sci.name, levelLabel: 'A&E Junior High',
      state: 'COMPLETED_MASTERED', preScore: 2, postScore: 4,
      dateStarted: '2025-09-10T09:00:00.000Z', dateCompleted: '2025-10-16T15:00:00.000Z',
      otherActivities: 'First aid kit checklist and bandaging demo',
      remarks: 'Demonstrated proper emergency response.',
    });
    await seedLearnerModule({
      learner: joshua, modData: modWhoAmI, lc: mapulogClc, teacher: josephine,
      strandName: ls5Self.name, levelLabel: 'A&E Junior High',
      state: 'COMPLETED_MASTERED', preScore: 3, postScore: 5,
      dateStarted: '2025-11-12T09:00:00.000Z', dateCompleted: '2025-12-15T14:00:00.000Z',
      otherActivities: 'Personal goal-setting portfolio',
      remarks: 'Ready for Junior High accreditation.',
    });

    await seedLearnerModule({
      learner: bea, modData: modAnimals, lc: mapulogClc, teacher: josephine,
      strandName: ls2Sci.name, levelLabel: 'A&E Junior High',
      state: 'COMPLETED_NOT_MASTERED', preScore: 2, postScore: 3,
      dateStarted: '2025-07-18T09:00:00.000Z', dateCompleted: '2025-08-20T14:00:00.000Z',
      otherActivities: 'Animal classification worksheet',
      remarks: 'Needs reinforcement before transfer.',
    });
    await seedLearnerModule({
      learner: bea, modData: modFirstAid, lc: mapulogClc, teacher: josephine,
      strandName: ls2Sci.name, levelLabel: 'A&E Junior High',
      state: 'IN_PROGRESS', preScore: 2, postScore: null,
      dateStarted: '2025-09-14T09:00:00.000Z', dateCompleted: null,
      otherActivities: '', remarks: '',
    });

    await seedLearnerModule({
      learner: mark, modData: modAnimals, lc: mapulogClc, teacher: josephine,
      strandName: ls2Sci.name, levelLabel: 'A&E Junior High',
      state: 'NOT_STARTED', preScore: null, postScore: null,
      dateStarted: '2025-07-20T09:00:00.000Z', dateCompleted: null,
      otherActivities: '', remarks: '',
    });

    await seedLearnerModule({
      learner: camille, modData: modFirstAid, lc: mapulogClc, teacher: josephine,
      strandName: ls2Sci.name, levelLabel: 'A&E Junior High',
      state: 'COMPLETED_MASTERED', preScore: 3, postScore: 5,
      dateStarted: '2025-09-12T09:00:00.000Z', dateCompleted: '2025-10-18T14:00:00.000Z',
      otherActivities: 'Community safety action plan',
      remarks: 'Excellent performance in first aid.',
    });
    await seedLearnerModule({
      learner: camille, modData: modWhoAmI, lc: mapulogClc, teacher: josephine,
      strandName: ls5Self.name, levelLabel: 'A&E Junior High',
      state: 'COMPLETED_MASTERED', preScore: 4, postScore: 5,
      dateStarted: '2025-11-14T09:00:00.000Z', dateCompleted: '2025-12-17T14:00:00.000Z',
      otherActivities: 'Self-reflection essay',
      remarks: 'Completed all Junior High competencies.',
    });

    // 7. Seed Historical Attendance Records (SY 2025–2026)
    const sessionDates = [
      '2025-07-15',
      '2025-08-19',
      '2025-09-16',
      '2025-10-21',
      '2025-11-18',
      '2026-01-20',
    ];
    const statusPatterns = [
      ['PRESENT', 'PRESENT', 'LATE', 'PRESENT', 'PRESENT', 'PRESENT'],
      ['PRESENT', 'LATE', 'PRESENT', 'PRESENT', 'ABSENT', 'PRESENT'],
      ['PRESENT', 'PRESENT', 'PRESENT', 'PRESENT', 'PRESENT', 'PRESENT'],
      ['PRESENT', 'ABSENT', 'ABSENT', 'EXCUSED', 'ABSENT', 'ABSENT'],
      ['PRESENT', 'PRESENT', 'PRESENT', 'LATE', 'PRESENT', 'PRESENT'],
      ['PRESENT', 'PRESENT', 'EXCUSED', 'PRESENT', 'ABSENT', 'ABSENT'],
      ['LATE', 'ABSENT', 'ABSENT', 'ABSENT', 'ABSENT', 'ABSENT'],
      ['PRESENT', 'PRESENT', 'PRESENT', 'PRESENT', 'LATE', 'PRESENT'],
    ];

    for (let li = 0; li < histLearnerAssignmentsSpec.length; li++) {
      const item = histLearnerAssignmentsSpec[li];
      const pattern = statusPatterns[li];
      for (let si = 0; si < sessionDates.length; si++) {
        const st = pattern[si];
        const att = await tx.attendance.create({
          data: {
            learnerId: item.learner.id,
            recordedById: item.teacher.id,
            learningCenterId: item.lc.id,
            schoolYearId: sy2025.id,
            sessionDate: new Date(`${sessionDates[si]}T00:00:00.000Z`),
            status: st,
            remarks: st === 'ABSENT' ? 'Absent during CLC session' : st === 'EXCUSED' ? 'Excused absence' : 'Attended CLC learning session',
          },
        });
        manifest.attendanceIds.push(att.id);
      }
    }
  });

  // Update JSON stores after DB transaction succeeds
  const currentAf2 = readJsonArray(AF2_FILE);
  const existingAf2Ids = new Set(currentAf2.map((r) => r.id));
  const mergedAf2 = [...currentAf2, ...newAf2Records.filter((r) => !existingAf2Ids.has(r.id))];
  writeJson(AF2_FILE, mergedAf2);

  const currentReading = readJsonObject(READING_PAGES_FILE);
  Object.assign(currentReading, newReadingPages);
  writeJson(READING_PAGES_FILE, currentReading);

  writeJson(MANIFEST_FILE, manifest);

  console.log('✅ Seeded School Year 2025–2026 archived test data successfully!');
  console.log({
    schoolYearId: manifest.schoolYearId,
    teacherAssignments: manifest.teacherAssignmentIds.length,
    newHistoricalLearners: manifest.learnerIds.length,
    learnerYearAssignments: manifest.learnerAssignmentIds.length,
    archivedModules: manifest.moduleIds.length,
    moduleAssignments: manifest.moduleAssignmentIds.length,
    learnerProgress: manifest.learnerProgressIds.length,
    submissions: manifest.submissionIds.length,
    assessmentAttempts: manifest.attemptIds.length,
    attendanceRecords: manifest.attendanceIds.length,
    af2Records: manifest.af2RecordIds.length,
  });
}

main()
  .catch((err) => {
    console.error('❌ Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
