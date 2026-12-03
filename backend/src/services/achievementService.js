import prisma from '../config/prisma.js';
import { getActiveSchoolYear } from '../utils/schoolYearHelper.js';

/**
 * Authoritative catalog of ALS LMS Learner Portal Achievement Badges.
 * Soft pastel colors follow the UCD guidelines (never neon, never overly saturated).
 */
export const ACHIEVEMENT_CATALOG = [
  {
    code: 'FIRST_STEP',
    name: 'First Step',
    description: 'Nice! Nakasugod na ka.',
    requirement: 'Complete your first Pre-Test.',
    icon: 'footprints',
    colorKey: 'blue',
    bgColor: '#EAF2FF',
    textColor: '#1D4ED8',
    borderColor: '#BFDBFE',
    scopeType: 'LIFETIME',
  },
  {
    code: 'MODULE_FINISHER',
    name: 'Module Finisher',
    description: 'First module completed!',
    requirement: 'Successfully complete your first learning module.',
    icon: 'trophy',
    colorKey: 'yellow',
    bgColor: '#FFF7E0',
    textColor: '#B45309',
    borderColor: '#FDE68A',
    scopeType: 'LIFETIME',
  },
  {
    code: 'LEVEL_UP',
    name: 'Level Up',
    description: 'Nag-improve imong score!',
    requirement: 'Get a higher Post-Test percentage than your Pre-Test percentage in the same module.',
    icon: 'trending-up',
    colorKey: 'green',
    bgColor: '#EAF6EE',
    textColor: '#15803D',
    borderColor: '#BBF7D0',
    scopeType: 'LIFETIME',
  },
  {
    code: 'TASK_DONE',
    name: 'Task Done',
    description: 'First activity submitted!',
    requirement: 'Successfully submit your first written learning activity.',
    icon: 'clipboard-check',
    colorKey: 'teal',
    bgColor: '#E8F5F4',
    textColor: '#0F766E',
    borderColor: '#99F6E4',
    scopeType: 'LIFETIME',
  },
  {
    code: 'KEEP_GOING',
    name: 'Keep Going',
    description: '5 modules completed!',
    requirement: 'Successfully complete 5 different learning modules.',
    icon: 'flame',
    colorKey: 'orange',
    bgColor: '#FFF1E6',
    textColor: '#C2410C',
    borderColor: '#FED7AA',
    scopeType: 'LIFETIME',
  },
  {
    code: 'GREAT_ACHIEVER',
    name: 'Great Achiever',
    description: 'All assigned modules completed!',
    requirement: 'Successfully complete all assigned modules in the active school year.',
    icon: 'medal',
    colorKey: 'purple',
    bgColor: '#F2ECFA',
    textColor: '#6D28D9',
    borderColor: '#DDD6FE',
    scopeType: 'SCHOOL_YEAR',
  },
];

export const ACHIEVEMENT_MAP = new Map(ACHIEVEMENT_CATALOG.map((item) => [item.code, item]));

function formatAchievementItem(catalogItem, row) {
  return {
    code: catalogItem.code,
    name: catalogItem.name,
    description: catalogItem.description,
    requirement: catalogItem.requirement,
    icon: catalogItem.icon,
    colorKey: catalogItem.colorKey,
    bgColor: catalogItem.bgColor,
    textColor: catalogItem.textColor,
    borderColor: catalogItem.borderColor,
    scopeType: catalogItem.scopeType,
    unlocked: Boolean(row),
    earnedAt: row?.earnedAt ? new Date(row.earnedAt).toISOString() : null,
    schoolYearId: row?.schoolYearId ?? null,
    moduleId: row?.moduleId ?? null,
  };
}

/**
 * Safely inserts a LearnerAchievement row.
 * Returns the newly created row if inserted, or null if it already existed (prevents duplicates under concurrency).
 */
async function awardOnce({ learnerId, achievementCode, scopeKey, schoolYearId = null, moduleId = null, earnedAt = null }) {
  try {
    const created = await prisma.learnerAchievement.create({
      data: {
        learnerId: Number(learnerId),
        achievementCode,
        scopeKey,
        schoolYearId: schoolYearId ? Number(schoolYearId) : null,
        moduleId: moduleId ? Number(moduleId) : null,
        earnedAt: earnedAt ? new Date(earnedAt) : new Date(),
      },
    });
    return created;
  } catch (err) {
    // P2002 = Unique constraint failed (already awarded, including concurrent requests)
    if (err?.code === 'P2002') {
      return null;
    }
    throw err;
  }
}

/**
 * Retrieves active-school-year assigned PUBLISHED modules for a learner,
 * matching the exact assignment rules in GET /api/modules (excluding archived-only history).
 */
async function getActiveSchoolYearAssignedModules(learner, activeSy) {
  if (!learner || !learner.learningCenterId || !activeSy) {
    return [];
  }

  return prisma.module.findMany({
    where: {
      status: 'PUBLISHED',
      code: { not: 'LS2-MOCK-001' },
      OR: [
        {
          schoolYearId: activeSy.id,
          learningCenterId: learner.learningCenterId,
          targetLevel: learner.level,
          OR: [
            { assignments: { none: {} } },
            { assignments: { some: { learnerId: learner.id, schoolYearId: activeSy.id } } },
          ],
        },
        {
          assignments: {
            some: {
              learnerId: learner.id,
              schoolYearId: activeSy.id,
              approvalStatus: 'APPROVED',
            },
          },
        },
      ],
    },
    select: {
      id: true,
      title: true,
      schoolYearId: true,
    },
  });
}

/**
 * Evaluates all 6 achievement criteria strictly server-side from MySQL records
 * and awards any newly satisfied achievements atomically (once per scope).
 *
 * Returns { newlyEarned, achievements, earnedCount, totalCount }.
 */
export async function evaluateAndAwardAchievements(learnerId, options = {}) {
  const parsedLearnerId = Number(learnerId);
  if (!parsedLearnerId || isNaN(parsedLearnerId)) {
    return {
      newlyEarned: [],
      achievements: ACHIEVEMENT_CATALOG.map((c) => formatAchievementItem(c, null)),
      recentEarned: [],
      earnedCount: 0,
      totalCount: ACHIEVEMENT_CATALOG.length,
    };
  }

  const [learner, activeSy, existingRows, submittedAttempts, progressRows, submissions] = await Promise.all([
    prisma.learner.findUnique({
      where: { id: parsedLearnerId },
      select: { id: true, level: true, learningCenterId: true },
    }),
    getActiveSchoolYear(),
    prisma.learnerAchievement.findMany({
      where: { learnerId: parsedLearnerId },
      orderBy: { earnedAt: 'desc' },
    }),
    prisma.assessmentAttempt.findMany({
      where: {
        learnerId: parsedLearnerId,
        status: 'SUBMITTED',
      },
      include: {
        assessment: {
          select: { id: true, moduleId: true, type: true },
        },
      },
      orderBy: { submittedAt: 'asc' },
    }),
    prisma.learnerProgress.findMany({
      where: { learnerId: parsedLearnerId },
      orderBy: { completedAt: 'asc' },
    }),
    prisma.submission.findMany({
      where: {
        learnerId: parsedLearnerId,
        status: { not: 'DRAFT' },
      },
      select: {
        id: true,
        moduleId: true,
        schoolYearId: true,
        submittedAt: true,
        status: true,
      },
      orderBy: { submittedAt: 'asc' },
    }),
  ]);

  if (!learner) {
    return {
      newlyEarned: [],
      achievements: ACHIEVEMENT_CATALOG.map((c) => formatAchievementItem(c, null)),
      recentEarned: [],
      earnedCount: 0,
      totalCount: ACHIEVEMENT_CATALOG.length,
    };
  }

  const existingByKey = new Map(existingRows.map((r) => [`${r.achievementCode}::${r.scopeKey}`, r]));
  const newlyEarnedRows = [];

  async function tryAward(code, scopeKey, meta = {}) {
    const key = `${code}::${scopeKey}`;
    if (existingByKey.has(key)) return;
    const created = await awardOnce({
      learnerId: parsedLearnerId,
      achievementCode: code,
      scopeKey,
      schoolYearId: meta.schoolYearId ?? activeSy?.id ?? null,
      moduleId: meta.moduleId ?? options.moduleId ?? null,
      earnedAt: meta.earnedAt ?? new Date(),
    });
    if (created) {
      existingByKey.set(key, created);
      newlyEarnedRows.push(created);
    }
  }

  // 1. FIRST_STEP — Complete the first Pre-Test
  const preTestAttempts = submittedAttempts.filter((a) => a.assessment?.type === 'PRE_TEST');
  const firstPreProgress = progressRows.find((p) => p.preTestScore != null);
  if (preTestAttempts.length > 0 || firstPreProgress) {
    const earliestPre = preTestAttempts[0];
    await tryAward('FIRST_STEP', 'LIFETIME', {
      schoolYearId: earliestPre?.schoolYearId ?? firstPreProgress?.schoolYearId ?? activeSy?.id ?? null,
      moduleId: earliestPre?.assessment?.moduleId ?? firstPreProgress?.moduleId ?? null,
      earnedAt: earliestPre?.submittedAt ?? firstPreProgress?.createdAt ?? new Date(),
    });
  }

  // 2. TASK_DONE — Submit the first written learning activity
  if (submissions.length > 0) {
    const earliestSub = submissions[0];
    await tryAward('TASK_DONE', 'LIFETIME', {
      schoolYearId: earliestSub.schoolYearId ?? activeSy?.id ?? null,
      moduleId: earliestSub.moduleId ?? null,
      earnedAt: earliestSub.submittedAt ?? new Date(),
    });
  }

  // 3. LEVEL_UP — Higher Post-Test percentage than Pre-Test percentage within the same module
  const prePctByModule = new Map();
  for (const att of preTestAttempts) {
    const mId = att.assessment?.moduleId;
    if (!mId) continue;
    const pct = Number(att.percentage ?? 0);
    if (!prePctByModule.has(mId)) {
      prePctByModule.set(mId, pct);
    }
  }
  const postTestAttempts = submittedAttempts.filter((a) => a.assessment?.type === 'POST_TEST');
  const levelUpMatch = postTestAttempts.find((att) => {
    const mId = att.assessment?.moduleId;
    if (!mId || !prePctByModule.has(mId)) return false;
    return Number(att.percentage ?? 0) > Number(prePctByModule.get(mId));
  });
  if (levelUpMatch) {
    await tryAward('LEVEL_UP', 'LIFETIME', {
      schoolYearId: levelUpMatch.schoolYearId ?? activeSy?.id ?? null,
      moduleId: levelUpMatch.assessment?.moduleId ?? null,
      earnedAt: levelUpMatch.submittedAt ?? new Date(),
    });
  }

  // Completed distinct modules (across valid learner progress records)
  const completedModulesMap = new Map();
  for (const prog of progressRows) {
    if (prog.status === 'COMPLETED' || prog.completedAt != null) {
      if (!completedModulesMap.has(prog.moduleId)) {
        completedModulesMap.set(prog.moduleId, prog);
      }
    }
  }
  const completedModules = Array.from(completedModulesMap.values()).sort((a, b) => {
    const ta = new Date(a.completedAt || a.updatedAt || a.createdAt).getTime();
    const tb = new Date(b.completedAt || b.updatedAt || b.createdAt).getTime();
    return ta - tb;
  });

  // 4. MODULE_FINISHER — Complete first learning module
  if (completedModules.length >= 1) {
    const firstCompleted = completedModules[0];
    await tryAward('MODULE_FINISHER', 'LIFETIME', {
      schoolYearId: firstCompleted.completedSchoolYearId ?? firstCompleted.schoolYearId ?? activeSy?.id ?? null,
      moduleId: firstCompleted.moduleId,
      earnedAt: firstCompleted.completedAt ?? firstCompleted.updatedAt ?? new Date(),
    });
  }

  // 5. KEEP_GOING — Complete 5 different learning modules
  if (completedModules.length >= 5) {
    const fifthCompleted = completedModules[4];
    await tryAward('KEEP_GOING', 'LIFETIME', {
      schoolYearId: fifthCompleted.completedSchoolYearId ?? fifthCompleted.schoolYearId ?? activeSy?.id ?? null,
      moduleId: fifthCompleted.moduleId,
      earnedAt: fifthCompleted.completedAt ?? fifthCompleted.updatedAt ?? new Date(),
    });
  }

  // 6. GREAT_ACHIEVER — Complete ALL assigned modules within the active school year (at least 1 assigned module)
  if (activeSy) {
    const activeAssignedModules = await getActiveSchoolYearAssignedModules(learner, activeSy);
    if (activeAssignedModules.length >= 1) {
      const allCompleted = activeAssignedModules.every((m) => completedModulesMap.has(m.id));
      if (allCompleted) {
        let latestCompletion = null;
        for (const m of activeAssignedModules) {
          const p = completedModulesMap.get(m.id);
          const dt = new Date(p?.completedAt || p?.updatedAt || Date.now());
          if (!latestCompletion || dt.getTime() > latestCompletion.getTime()) {
            latestCompletion = dt;
          }
        }
        await tryAward('GREAT_ACHIEVER', `SY_${activeSy.id}`, {
          schoolYearId: activeSy.id,
          moduleId: options.moduleId ?? activeAssignedModules[activeAssignedModules.length - 1]?.id ?? null,
          earnedAt: latestCompletion ?? new Date(),
        });
      }
    }
  }

  // Assemble the 6-badge response for the learner
  const activeSyScopeKey = activeSy ? `SY_${activeSy.id}` : null;
  const achievements = ACHIEVEMENT_CATALOG.map((catalogItem) => {
    let matchedRow = null;
    if (catalogItem.scopeType === 'SCHOOL_YEAR') {
      if (activeSyScopeKey) {
        matchedRow = existingByKey.get(`${catalogItem.code}::${activeSyScopeKey}`) || null;
      }
    } else {
      matchedRow = existingByKey.get(`${catalogItem.code}::LIFETIME`) || null;
    }
    return formatAchievementItem(catalogItem, matchedRow);
  });

  const recentEarned = achievements
    .filter((a) => a.unlocked)
    .sort((a, b) => new Date(b.earnedAt || 0).getTime() - new Date(a.earnedAt || 0).getTime());

  const newlyEarned = newlyEarnedRows
    .map((row) => {
      const cat = ACHIEVEMENT_MAP.get(row.achievementCode);
      return cat ? formatAchievementItem(cat, row) : null;
    })
    .filter(Boolean);

  return {
    newlyEarned,
    achievements,
    recentEarned,
    earnedCount: recentEarned.length,
    totalCount: ACHIEVEMENT_CATALOG.length,
    activeSchoolYear: activeSy ? { id: activeSy.id, name: activeSy.name } : null,
  };
}
