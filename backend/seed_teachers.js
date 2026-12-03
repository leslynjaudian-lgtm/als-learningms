import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const TARGET_SCHOOL_YEAR_START = new Date('2026-06-01T00:00:00.000Z');
const TARGET_SCHOOL_YEAR_END = new Date('2027-03-31T00:00:00.000Z');

const TEACHER_SEED_DATA = [
  {
    learningCenterName: 'Linangkayan CLC',
    firstName: 'Marielle',
    lastName: 'Villanueva',
    assignedAlsLevel: 'A&E Elementary',
    contactNumber: '09000000001',
    email: 'marielle.villanueva@example.com',
  },
  {
    learningCenterName: 'Linangkayan CLC',
    firstName: 'Adrian',
    lastName: 'Salcedo',
    assignedAlsLevel: 'A&E Junior High',
    contactNumber: '09000000002',
    email: 'adrian.salcedo@example.com',
  },
  {
    learningCenterName: 'Lubilan CLC',
    firstName: 'Christine',
    lastName: 'Mendoza',
    assignedAlsLevel: 'A&E Elementary',
    contactNumber: '09000000003',
    email: 'christine.mendoza@example.com',
  },
  {
    learningCenterName: 'Lubilan CLC',
    firstName: 'Mark Anthony',
    lastName: 'Valdez',
    assignedAlsLevel: 'A&E Junior High',
    contactNumber: '09000000004',
    email: 'mark.valdez@example.com',
  },
  {
    learningCenterName: 'Mapulog CLC',
    firstName: 'Janice',
    lastName: 'Navarro',
    assignedAlsLevel: 'A&E Elementary',
    contactNumber: '09000000005',
    email: 'janice.navarro@example.com',
  },
  {
    learningCenterName: 'Mapulog CLC',
    firstName: 'Kenneth',
    lastName: 'Bautista',
    assignedAlsLevel: 'A&E Junior High',
    contactNumber: '09000000006',
    email: 'kenneth.bautista@example.com',
  },
  {
    learningCenterName: 'Maputi CLC',
    firstName: 'Angelica',
    lastName: 'Mercado',
    assignedAlsLevel: 'A&E Elementary',
    contactNumber: '09000000007',
    email: 'angelica.mercado@example.com',
  },
  {
    learningCenterName: 'Maputi CLC',
    firstName: 'Joshua',
    lastName: 'Fernandez',
    assignedAlsLevel: 'A&E Junior High',
    contactNumber: '09000000008',
    email: 'joshua.fernandez@example.com',
  },
  {
    learningCenterName: 'Poblacion CLC',
    firstName: 'Patricia',
    lastName: 'Soriano',
    assignedAlsLevel: 'A&E Elementary',
    contactNumber: '09000000009',
    email: 'patricia.soriano@example.com',
  },
  {
    learningCenterName: 'Poblacion CLC',
    firstName: 'Michael',
    lastName: 'Del Rosario',
    assignedAlsLevel: 'A&E Junior High',
    contactNumber: '09000000010',
    email: 'michael.delrosario@example.com',
  },
  {
    learningCenterName: 'Tagbalogo CLC',
    firstName: 'Rochelle',
    lastName: 'Manalo',
    assignedAlsLevel: 'A&E Elementary',
    contactNumber: '09000000011',
    email: 'rochelle.manalo@example.com',
  },
  {
    learningCenterName: 'Tagbalogo CLC',
    firstName: 'Christian',
    lastName: 'Aguilar',
    assignedAlsLevel: 'A&E Junior High',
    contactNumber: '09000000012',
    email: 'christian.aguilar@example.com',
  },
  {
    learningCenterName: 'Tuburan Center',
    firstName: 'Stephanie',
    lastName: 'Ramos',
    assignedAlsLevel: 'A&E Elementary',
    contactNumber: '09000000013',
    email: 'stephanie.ramos@example.com',
  },
  {
    learningCenterName: 'Tuburan Center',
    firstName: 'Daniel',
    lastName: 'Castillo',
    assignedAlsLevel: 'A&E Junior High',
    contactNumber: '09000000014',
    email: 'daniel.castillo@example.com',
  },
];

function normalizeText(value) {
  return String(value || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

function normalizeAlsLevelKey(val) {
  if (!val) return null;
  const s = String(val).trim().toLowerCase();
  if (!s) return null;
  if (s === 'both' || (s.includes('elem') && (s.includes('jun') || s.includes('high') || s.includes('sec')))) {
    return 'BOTH';
  }
  if (s.includes('elem')) return 'ELEMENTARY';
  if (s.includes('jun') || s.includes('sec') || s.includes('high')) return 'JUNIOR';
  return null;
}

function normalizeSchoolYearLabel(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/^sy\s*/i, '')
    .replace(/[–—]/g, '-')
    .replace(/\s+/g, '');
}

/**
 * Matches the existing GET /api/teachers/next-username generator (als-t1001, als-t1002, ...).
 */
async function generateNextTeacherUsername() {
  const teacherUsers = await prisma.user.findMany({
    where: {
      role: 'TEACHER',
      username: { startsWith: 'als-t' },
    },
    select: { username: true },
  });

  let maxNum = 1000;
  for (const u of teacherUsers) {
    const match = u.username.match(/^als-t(\d+)$/);
    if (match) {
      const num = parseInt(match[1], 10);
      if (!isNaN(num) && num > maxNum) {
        maxNum = num;
      }
    }
  }

  let nextNum = maxNum + 1;
  let candidate = `als-t${nextNum}`;
  while (await prisma.user.findUnique({ where: { username: candidate } })) {
    nextNum++;
    candidate = `als-t${nextNum}`;
  }
  return candidate;
}

async function resolveTargetSchoolYear() {
  const schoolYears = await prisma.schoolYear.findMany({
    orderBy: { startDate: 'desc' },
  });

  // 1. Exact match for 2026-2027 / 2026–2027
  const byName = schoolYears.find((sy) => normalizeSchoolYearLabel(sy.name) === '2026-2027');
  if (byName) return byName;

  // 2. Match by start/end year (June 2026 – March 2027)
  const byDates = schoolYears.find((sy) => {
    const startY = sy.startDate ? new Date(sy.startDate).getUTCFullYear() : null;
    const endY = sy.endDate ? new Date(sy.endDate).getUTCFullYear() : null;
    return startY === 2026 && endY === 2027;
  });
  if (byDates) return byDates;

  throw new Error(
    'School Year 2026–2027 was not found in the database. Please ensure the 2026–2027 School Year exists before running this seeder (no duplicate School Year will be created).'
  );
}

async function resolveLearningCenters() {
  const centers = await prisma.learningCenter.findMany({
    orderBy: { name: 'asc' },
  });

  const centerMap = new Map();
  for (const c of centers) {
    centerMap.set(normalizeText(c.name), c);
  }

  const missing = [];
  const resolved = new Map();
  for (const row of TEACHER_SEED_DATA) {
    const key = normalizeText(row.learningCenterName);
    let match = centerMap.get(key);
    if (!match) {
      // Fallback: match by base name if suffix differs slightly (e.g. "Tuburan Center" vs "Tuburan CLC")
      const base = key.replace(/\b(clc|center)\b/g, '').trim();
      match = centers.find((c) => normalizeText(c.name).replace(/\b(clc|center)\b/g, '').trim() === base);
    }
    if (!match) {
      if (!missing.includes(row.learningCenterName)) missing.push(row.learningCenterName);
    } else {
      resolved.set(row.learningCenterName, match);
    }
  }

  if (missing.length > 0) {
    throw new Error(
      `Missing existing Learning Center record(s): ${missing.join(', ')}. Existing centers: ${centers.map((c) => c.name).join(', ')}`
    );
  }

  return resolved;
}

async function runVerification() {
  console.log('Running ALS Teachers Seeder Verification...');
  const targetSy = await resolveTargetSchoolYear();
  const centerByName = await resolveLearningCenters();
  const uniqueCenters = Array.from(centerByName.values());

  const activeTeachers = await prisma.teacher.findMany({
    where: { isArchived: false, status: 'Active' },
    include: {
      user: { select: { id: true, username: true, email: true, passwordHash: true, status: true, role: true } },
      learningCenter: { select: { id: true, name: true } },
      yearAssignments: { where: { schoolYearId: targetSy.id } },
    },
    orderBy: { id: 'asc' },
  });

  const elemCount = activeTeachers.filter((t) => normalizeAlsLevelKey(t.yearAssignments[0]?.alsLevel ?? t.specialization) === 'ELEMENTARY').length;
  const junCount = activeTeachers.filter((t) => normalizeAlsLevelKey(t.yearAssignments[0]?.alsLevel ?? t.specialization) === 'JUNIOR').length;

  let failures = 0;
  const check = (cond, label, detail = '') => {
    if (cond) {
      console.log(`PASS: ${label}`);
    } else {
      console.error(`FAIL: ${label}${detail ? ' -> ' + detail : ''}`);
      failures++;
    }
  };

  check(uniqueCenters.length === 7, 'All 7 Learning Centers resolved', String(uniqueCenters.length));
  check(activeTeachers.length === 14, '14 total active non-archived teachers in SY 2026–2027', String(activeTeachers.length));
  check(elemCount === 7, '7 active A&E Elementary teachers', String(elemCount));
  check(junCount === 7, '7 active A&E Junior High teachers', String(junCount));

  // Verify 1-to-1 Automatic Teacher Assignment coverage across all 7 CLCs x 2 ALS Levels
  let autoAssignExactMatches = 0;
  for (const center of uniqueCenters) {
    for (const level of ['A&E Elementary', 'A&E Junior High']) {
      const levelKey = normalizeAlsLevelKey(level);
      const eligible = activeTeachers.filter((t) => {
        const syA = t.yearAssignments[0];
        const effCenterId = syA?.learningCenterId ?? t.learningCenterId;
        const effLevelKey = normalizeAlsLevelKey(syA?.alsLevel ?? t.specialization);
        return Number(effCenterId) === Number(center.id) && (effLevelKey === 'BOTH' || effLevelKey === levelKey);
      });
      if (eligible.length === 1) autoAssignExactMatches++;
      else console.error(`  Slot mismatch: ${center.name} / ${level} -> ${eligible.length} eligible`);
    }
  }
  check(autoAssignExactMatches === 14, 'Automatic Teacher Assignment resolves exactly 1 active teacher for all 14 (CLC, ALS Level) slots', `${autoAssignExactMatches}/14`);

  // Verify seeded accounts have valid bcrypt password hashes & preserved leading-zero contact numbers
  const seededEmails = new Set(TEACHER_SEED_DATA.map((d) => d.email.toLowerCase()));
  const seededTeachers = activeTeachers.filter((t) => t.user?.email && seededEmails.has(t.user.email.toLowerCase()));
  let authPassed = 0;
  let phonePassed = 0;
  for (const t of seededTeachers) {
    const pwOk = await bcrypt.compare(t.user.username, t.user.passwordHash);
    if (pwOk) authPassed++;
    if (typeof t.contactNo === 'string' && /^09\d{9}$/.test(t.contactNo)) phonePassed++;
  }
  check(authPassed === seededTeachers.length && seededTeachers.length > 0, `All ${seededTeachers.length} seeded teachers authenticate with generated username/default password`, `${authPassed}/${seededTeachers.length}`);
  check(phonePassed === seededTeachers.length && seededTeachers.length > 0, `All ${seededTeachers.length} seeded teachers preserve leading-zero contact numbers`, `${phonePassed}/${seededTeachers.length}`);

  // Also test live POST /api/teachers/login & GET /api/teachers?schoolYearId via Express router
  const { default: express } = await import('express');
  const http = await import('http');
  const { default: teachersRouter } = await import('./src/routes/teachers.js');
  const app = express();
  app.use(express.json());
  app.use('/api/teachers', teachersRouter);

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  try {
    const listRes = await fetch(`http://127.0.0.1:${port}/api/teachers?schoolYearId=${targetSy.id}`);
    const listData = await listRes.json();
    check(listRes.status === 200 && Array.isArray(listData) && listData.length === 14, `GET /api/teachers?schoolYearId=${targetSy.id} returns all 14 active teachers`, `status=${listRes.status}, count=${listData?.length}`);

    const sampleTeacher = seededTeachers[0];
    const loginRes = await fetch(`http://127.0.0.1:${port}/api/teachers/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: sampleTeacher.user.username, password: sampleTeacher.user.username }),
    });
    const loginData = await loginRes.json();
    check(loginRes.status === 200 && Boolean(loginData.token), `POST /api/teachers/login succeeds for seeded teacher (${sampleTeacher.user.username})`, `status=${loginRes.status}`);
  } finally {
    server.close();
  }

  console.log(`\nVerification Summary: ${failures === 0 ? 'ALL CHECKS PASSED' : `${failures} FAILED`}`);
  if (failures > 0) process.exitCode = 1;
}

async function main() {
  if (process.argv.includes('--verify')) {
    await runVerification();
    return;
  }
  const isCheckOnly = process.argv.includes('--check');
  console.log(isCheckOnly ? 'Running ALS Teachers Seeder in CHECK-ONLY mode...' : 'Starting ALS Teachers Seeder...');

  const targetSy = await resolveTargetSchoolYear();
  console.log(
    `Resolved School Year: "${targetSy.name}" (id=${targetSy.id}, status=${targetSy.status}, ${targetSy.startDate?.toISOString().slice(0, 10)} to ${targetSy.endDate?.toISOString().slice(0, 10)})`
  );

  const centerByName = await resolveLearningCenters();
  console.log(`Resolved ${centerByName.size} existing Learning Centers.`);

  // Load all existing teachers + their assignments for the target school year
  const existingTeachers = await prisma.teacher.findMany({
    include: {
      user: { select: { id: true, username: true, email: true, status: true } },
      learningCenter: { select: { id: true, name: true } },
      yearAssignments: {
        where: { schoolYearId: targetSy.id },
      },
    },
    orderBy: { id: 'asc' },
  });

  const created = [];
  const skippedExisting = [];
  const skippedArchived = [];
  const conflicts = [];

  for (const entry of TEACHER_SEED_DATA) {
    const fullName = `${entry.firstName.trim()} ${entry.lastName.trim()}`;
    const email = entry.email.trim().toLowerCase();
    const contactNo = String(entry.contactNumber).trim();
    const center = centerByName.get(entry.learningCenterName);
    const targetLevelKey = normalizeAlsLevelKey(entry.assignedAlsLevel);

    // 1. Idempotency check: does this seeded teacher already exist (by email or exact name)?
    const existingSelf = existingTeachers.find(
      (t) =>
        (t.user?.email && t.user.email.toLowerCase() === email) ||
        normalizeText(t.fullName) === normalizeText(fullName)
    );

    if (existingSelf) {
      if (existingSelf.isArchived) {
        skippedArchived.push({
          fullName,
          email,
          learningCenter: center.name,
          assignedAlsLevel: entry.assignedAlsLevel,
          existingUsername: existingSelf.user?.username || '—',
          reason: 'Previously archived/soft-deleted; not automatically restored.',
        });
      } else {
        skippedExisting.push({
          fullName,
          email,
          learningCenter: center.name,
          assignedAlsLevel: entry.assignedAlsLevel,
          existingUsername: existingSelf.user?.username || '—',
          reason: 'Already exists in database.',
        });
      }
      continue;
    }

    // 2. Conflict check: is any OTHER non-archived teacher already assigned to this (Learning Center, ALS Level, School Year)?
    const occupyingTeachers = existingTeachers.filter((t) => {
      if (t.isArchived) return false;
      const syAssign = t.yearAssignments[0] || null;
      const effectiveCenterId = syAssign?.learningCenterId ?? t.learningCenterId;
      const effectiveLevelKey = normalizeAlsLevelKey(syAssign?.alsLevel ?? t.specialization);
      if (Number(effectiveCenterId) !== Number(center.id)) return false;
      return effectiveLevelKey === 'BOTH' || effectiveLevelKey === targetLevelKey;
    });

    if (occupyingTeachers.length > 0) {
      conflicts.push({
        intendedTeacher: fullName,
        learningCenter: center.name,
        assignedAlsLevel: entry.assignedAlsLevel,
        schoolYear: targetSy.name,
        occupiedBy: occupyingTeachers.map((t) => ({
          id: t.id,
          fullName: t.fullName,
          username: t.user?.username || '—',
          status: t.status,
          level: t.yearAssignments[0]?.alsLevel ?? t.specialization,
        })),
      });
      continue;
    }

    if (isCheckOnly) {
      created.push({
        fullName,
        email,
        contactNo,
        learningCenter: center.name,
        assignedAlsLevel: entry.assignedAlsLevel,
        username: '(would generate)',
      });
      continue;
    }

    // 3. Create User + Teacher + TeacherSchoolYearAssignment atomically
    const username = await generateNextTeacherUsername();
    // Follow existing POST /api/teachers default password mechanism (defaults to username, bcryptjs 10 rounds)
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(username, salt);

    const newTeacher = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          username,
          email,
          passwordHash,
          role: 'TEACHER',
          status: 'ACTIVE',
          profilePhoto: null,
        },
      });

      const teacher = await tx.teacher.create({
        data: {
          userId: user.id,
          fullName,
          position: 'ALS Teacher',
          contactNo,
          learningCenterId: center.id,
          specialization: entry.assignedAlsLevel,
          status: 'Active',
          isArchived: false,
        },
        include: {
          user: { select: { id: true, username: true, email: true, status: true } },
          learningCenter: { select: { id: true, name: true } },
        },
      });

      const assignment = await tx.teacherSchoolYearAssignment.create({
        data: {
          teacherId: teacher.id,
          schoolYearId: targetSy.id,
          learningCenterId: center.id,
          alsLevel: entry.assignedAlsLevel,
          assignmentStartDate: targetSy.startDate || TARGET_SCHOOL_YEAR_START,
          assignmentEndDate: targetSy.endDate || TARGET_SCHOOL_YEAR_END,
          assignmentStatus: 'Active',
        },
      });

      return { ...teacher, yearAssignments: [assignment] };
    });

    existingTeachers.push(newTeacher);
    created.push({
      id: newTeacher.id,
      fullName,
      email,
      contactNo,
      learningCenter: center.name,
      assignedAlsLevel: entry.assignedAlsLevel,
      username,
    });
  }

  console.log('\n=== ALS TEACHERS SEEDER SUMMARY ===');
  console.log(`Mode: ${isCheckOnly ? 'CHECK-ONLY (no changes written)' : 'EXECUTE'}`);
  console.log(`Target School Year: ${targetSy.name}`);
  console.log(`Created: ${created.length}`);
  console.log(`Skipped (already exists): ${skippedExisting.length}`);
  console.log(`Skipped (archived, not restored): ${skippedArchived.length}`);
  console.log(`Conflicts (slot already occupied): ${conflicts.length}`);

  if (created.length > 0) {
    console.log('\nCreated Teachers:');
    for (const c of created) {
      console.log(`  - ${c.fullName} | ${c.username} | ${c.learningCenter} | ${c.assignedAlsLevel} | ${c.contactNo} | ${c.email}`);
    }
  }

  if (skippedExisting.length > 0) {
    console.log('\nSkipped (Already Existing):');
    for (const s of skippedExisting) {
      console.log(`  - ${s.fullName} (${s.existingUsername}) | ${s.learningCenter} | ${s.assignedAlsLevel}`);
    }
  }

  if (skippedArchived.length > 0) {
    console.log('\nSkipped (Previously Archived - Not Restored):');
    for (const s of skippedArchived) {
      console.log(`  - ${s.fullName} (${s.existingUsername}) | ${s.learningCenter} | ${s.assignedAlsLevel}`);
    }
  }

  if (conflicts.length > 0) {
    console.log('\nAssignment Conflicts (NOT inserted):');
    for (const cf of conflicts) {
      const occupants = cf.occupiedBy
        .map((o) => `${o.fullName} [${o.username}, status=${o.status}, level=${o.level}]`)
        .join(', ');
      console.log(`  - Intended: ${cf.intendedTeacher} (${cf.learningCenter} / ${cf.assignedAlsLevel} / ${cf.schoolYear}) -> Occupied by: ${occupants}`);
    }
  }
}

main()
  .catch((err) => {
    console.error('Seeder failed:', err.message || err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
