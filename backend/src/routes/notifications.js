import { Router } from 'express';
import prisma from '../config/prisma.js';
import { verifyToken } from '../config/jwt.js';
import {
  runReminderChecks,
  createNotification,
  formatRelativeTime,
  isMidnightUtc,
  cleanupLegacyNotificationDuplicates,
  formatScheduleDateTimeSpan,
} from '../services/notificationService.js';
import { readAf2Records } from '../utils/af2RecordStore.js';

const router = Router();

export async function resolveUserContext(req) {
  const rawUserId = req.query?.userId ?? req.body?.userId;
  const rawLearnerId = req.query?.learnerId ?? req.body?.learnerId;
  const rawTeacherId = req.query?.teacherId ?? req.body?.teacherId;
  const rawRole = String(req.query?.role ?? req.body?.role ?? '').trim().toUpperCase();

  // 1. Bearer Token Verification (Enforced when Authorization header is sent)
  const authHeader = req.headers?.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split(' ')[1];
    if (token) {
      try {
        const decoded = verifyToken(token);
        if (decoded?.userId) {
          const user = await prisma.user.findUnique({
            where: { id: Number(decoded.userId) },
            include: {
              adminProfile: true,
              teacherProfile: true,
              learnerProfile: true,
            },
          });
          if (user && user.status === 'ACTIVE') {
            // Verify authenticated user is not requesting another user's notifications
            if (rawUserId && !isNaN(Number(rawUserId)) && Number(rawUserId) !== user.id) {
              return { forbidden: true, error: 'You are not authorized to access another user\'s notifications.' };
            }
            if (user.role === 'TEACHER' && rawTeacherId && !isNaN(Number(rawTeacherId))) {
              if (!user.teacherProfile || user.teacherProfile.id !== Number(rawTeacherId)) {
                return { forbidden: true, error: 'You are not authorized to access another teacher\'s notifications.' };
              }
            }
            if (user.role === 'LEARNER' && rawLearnerId && !isNaN(Number(rawLearnerId))) {
              if (!user.learnerProfile || user.learnerProfile.id !== Number(rawLearnerId)) {
                return { forbidden: true, error: 'You are not authorized to access another learner\'s notifications.' };
              }
            }
            return user;
          }
        }
      } catch (_err) {
        // Token was provided but invalid/expired -> strictly reject, do not fall back to query spoofing
        return null;
      }
    }
    return null;
  }

  // 2. Already attached by authMiddleware
  if (req.user?.id) {
    const user = await prisma.user.findUnique({
      where: { id: Number(req.user.id) },
      include: {
        adminProfile: true,
        teacherProfile: true,
        learnerProfile: true,
      },
    });
    if (user && user.status === 'ACTIVE') return user;
  }

  // 3. Fallback for client requests providing user identity (with strict existence & relationship validation)
  if (rawUserId && !isNaN(Number(rawUserId))) {
    const user = await prisma.user.findUnique({
      where: { id: Number(rawUserId) },
      include: {
        adminProfile: true,
        teacherProfile: true,
        learnerProfile: true,
      },
    });
    if (user && user.status === 'ACTIVE' && (!rawRole || user.role === rawRole)) {
      if (rawRole === 'TEACHER' && rawTeacherId && !isNaN(Number(rawTeacherId))) {
        if (user.teacherProfile && user.teacherProfile.id === Number(rawTeacherId)) {
          return user;
        }
        return null;
      }
      return user;
    }

    // Fallback: if caller passed learner profile ID in userId parameter
    if (!rawLearnerId && rawRole === 'LEARNER') {
      const learner = await prisma.learner.findUnique({
        where: { id: Number(rawUserId) },
        include: { user: true },
      });
      if (learner?.user && learner.user.status === 'ACTIVE') {
        return {
          ...learner.user,
          learnerProfile: learner,
        };
      }
    }
  }

  if (rawTeacherId && !isNaN(Number(rawTeacherId))) {
    const teacher = await prisma.teacher.findUnique({
      where: { id: Number(rawTeacherId) },
      include: { user: true },
    });
    if (teacher?.user && teacher.user.status === 'ACTIVE') {
      return {
        ...teacher.user,
        teacherProfile: teacher,
      };
    }
  }

  if (rawLearnerId && !isNaN(Number(rawLearnerId))) {
    const learner = await prisma.learner.findUnique({
      where: { id: Number(rawLearnerId) },
      include: { user: true },
    });
    if (learner?.user && learner.user.status === 'ACTIVE') {
      return {
        ...learner.user,
        learnerProfile: learner,
      };
    }
  }

  if (rawRole === 'ADMIN') {
    const adminUser = await prisma.user.findFirst({
      where: { role: 'ADMIN', status: 'ACTIVE' },
      include: { adminProfile: true },
    });
    if (adminUser) return adminUser;
  }

  return null;
}

/**
 * Build recipient-specific notifications for the authenticated user (Read-Only query)
 */
export async function buildUserNotifications(user) {
  const userId = Number(user?.id);
  const role = user?.role;
  if (!userId || !role) {
    return {
      userId: null,
      role: null,
      unreadCount: 0,
      eligibleUnreadCount: 0,
      shouldAnimateBell: false,
      notifications: [],
    };
  }

  // 1. Fetch read statuses and dismissal tombstones for this recipient
  let reads = [];
  try {
    reads = await prisma.notificationRead.findMany({
      where: { userId },
      select: { notificationKey: true, readAt: true },
    });
  } catch (err) {
    console.warn('[Notifications] Could not fetch notification reads:', err.message);
  }
  const readMap = new Map();
  const deletedKeys = new Set();
  for (const r of reads) {
    if (typeof r.notificationKey === 'string' && r.notificationKey.startsWith('deleted:')) {
      deletedKeys.add(r.notificationKey.slice('deleted:'.length));
    } else {
      readMap.set(r.notificationKey, r.readAt);
    }
  }

  // 2. Query role-based and recipient-specific notifications from MySQL
  let rawNotifications = [];
  try {
    rawNotifications = await prisma.notification.findMany({
      where: {
        targetUserId: userId,
        targetRole: role,
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  } catch (err) {
    console.warn('[Notifications] Could not fetch notifications:', err.message);
    return {
      userId,
      role,
      unreadCount: 0,
      eligibleUnreadCount: 0,
      shouldAnimateBell: false,
      notifications: [],
    };
  }

  // 3. Deduplicate and filter out stale legacy placeholder records
  const seenSources = new Set();
  const seenKeys = new Set();
  const uniqueNotifications = [];

  for (const n of rawNotifications) {
    if (!n.title || !n.message) continue;

    // Skip notifications deleted/dismissed by this user
    if (n.notificationKey && deletedKeys.has(n.notificationKey.slice(0, 112))) {
      continue;
    }
    if (deletedKeys.has(`id:${n.id}`)) {
      continue;
    }
    if (n.sourceType && n.sourceId && deletedKeys.has(`src:${n.sourceType}:${n.sourceId}`)) {
      continue;
    }

    // Filter out old fake placeholder records that have no source announcement
    const isLegacyPlaceholder =
      (n.title === 'New Announcement' && n.message.includes('The District Coordinator posted a new announcement')) ||
      (n.title === 'Message from Your Teacher' && n.message.includes('Your teacher posted a new announcement'));
    if (isLegacyPlaceholder && !n.sourceId) {
      continue;
    }

    // Deduplicate by source event (e.g. announcement:5, module:2)
    if (n.sourceType && n.sourceId) {
      const srcKey = `${n.sourceType}:${n.sourceId}`;
      if (seenSources.has(srcKey)) continue;
      seenSources.add(srcKey);
    }

    // Deduplicate by notificationKey
    if (n.notificationKey) {
      if (seenKeys.has(n.notificationKey)) continue;
      seenKeys.add(n.notificationKey);
    }

    uniqueNotifications.push(n);
  }

  // 4. Batch fetch real records to validate existence and sync details
  const announcementIds = uniqueNotifications
    .filter((n) => n.sourceType === 'announcement' && n.sourceId)
    .map((n) => Number(n.sourceId));

  const scheduleIds = uniqueNotifications
    .filter((n) => n.sourceType === 'schedule' || n.type === 'SCHEDULE' || (n.notificationKey && n.notificationKey.includes('schedule_')))
    .map((n) => {
      if (n.sourceId) return Number(n.sourceId);
      const m = n.notificationKey?.match(/schedule_[^:]+:(\d+):/);
      return m ? Number(m[1]) : null;
    })
    .filter(Boolean);

  const moduleIds = uniqueNotifications
    .filter((n) => n.sourceType === 'module' && n.sourceId)
    .map((n) => Number(n.sourceId));

  const submissionIds = uniqueNotifications
    .filter((n) => n.sourceType === 'submission' && n.sourceId)
    .map((n) => Number(n.sourceId));

  const announcementMap = new Map();
  if (announcementIds.length > 0) {
    try {
      const anns = await prisma.announcement.findMany({
        where: { id: { in: announcementIds } },
        include: {
          author: {
            include: { adminProfile: true, teacherProfile: true },
          },
        },
      });
      for (const a of anns) {
        announcementMap.set(a.id, a);
      }
    } catch (_err) {
      // ignore
    }
  }

  const scheduleMap = new Map();
  if (scheduleIds.length > 0) {
    try {
      const scheds = await prisma.schedule.findMany({
        where: { id: { in: scheduleIds } },
        include: {
          learningCenter: true,
          teacher: true,
        },
      });
      for (const s of scheds) {
        scheduleMap.set(s.id, s);
      }
    } catch (_err) {
      // ignore
    }
  }

  const moduleMap = new Map();
  if (moduleIds.length > 0) {
    try {
      const mods = await prisma.module.findMany({
        where: { id: { in: moduleIds } },
        select: { id: true, title: true, status: true },
      });
      for (const m of mods) {
        moduleMap.set(m.id, m);
      }
    } catch (_err) {
      // ignore
    }
  }

  const submissionMap = new Map();
  if (submissionIds.length > 0) {
    try {
      const subs = await prisma.submission.findMany({
        where: { id: { in: submissionIds } },
        select: { id: true },
      });
      for (const s of subs) {
        submissionMap.set(s.id, s);
      }
    } catch (_err) {
      // ignore
    }
  }

  // 5. Format notification records with actual metadata
  const formatted = [];
  const staleNotificationIds = [];
  const now = new Date();
  let cachedAf2Records = null;

  for (const n of uniqueNotifications) {
    let title = n.title;
    let message = n.message;
    let sender = n.createdByName;
    let isImportant = Boolean(n.isImportant);
    let type = n.type || 'ANNOUNCEMENT';
    let actionUrl = n.linkUrl;
    let scheduleTime = null;
    let ann = null;

    // A0. CANCELLED / DELETED LEARNING SESSION NOTIFICATIONS (keep understandable without redirecting)
    if (n.sourceType === 'schedule_cancelled' || n.sourceType === 'schedule_deleted') {
      type = 'SCHEDULE';
      actionUrl = role === 'LEARNER' ? '/notifications' : n.linkUrl;
    }

    // A. SCHEDULE VALIDATION & SYNC
    else if (n.sourceType === 'schedule' || n.type === 'SCHEDULE' || (n.notificationKey && n.notificationKey.includes('schedule_'))) {
      let sId = n.sourceId ? Number(n.sourceId) : null;
      if (!sId && n.notificationKey) {
        const m = n.notificationKey.match(/(?:schedule_[^:]+|learning_session[^:]*):(\d+):/);
        if (m) sId = Number(m[1]);
      }

      if (!sId || !scheduleMap.has(sId)) {
        staleNotificationIds.push(n.id);
        continue;
      }

      const sched = scheduleMap.get(sId);
      if (sched.status === 'Cancelled') {
        staleNotificationIds.push(n.id);
        continue;
      }

      if (role === 'ADMIN') {
        const isAdminRelevant =
          (sched.createdByRole === 'ADMIN' && !sched.teacherId) ||
          (!sched.teacherId && !sched.createdByUserId) ||
          (sched.createdByUserId === userId && sched.createdByRole === 'ADMIN');
        if (!isAdminRelevant) {
          staleNotificationIds.push(n.id);
          continue;
        }
      } else if (role === 'TEACHER') {
        const isTeacherRelevant =
          sched.teacherId === user.teacherProfile?.id ||
          sched.createdByUserId === userId;
        if (!isTeacherRelevant) {
          staleNotificationIds.push(n.id);
          continue;
        }
      } else if (role === 'LEARNER') {
        if (sched.activityType !== 'Learning Session') {
          staleNotificationIds.push(n.id);
          continue;
        }
      }

      type = 'SCHEDULE';
      if (role === 'LEARNER') {
        title = n.title || (sched.title || 'Learning Session').trim();
        message = n.message || (sched.description ? sched.description.trim() : '');
        scheduleTime = formatScheduleDateTimeSpan(sched.date, sched.startTime, sched.endTime);
        actionUrl = `/schedule?id=${sched.id}`;
        sender = sched.teacher?.fullName || 'ALS Teacher';
      } else {
        title = (sched.title || 'Schedule').trim();
        message = sched.description ? sched.description.trim() : '';
        scheduleTime = formatScheduleDateTimeSpan(sched.date, sched.startTime, sched.endTime);
        actionUrl = `/dashboard/schedule?id=${sched.id}`;
        sender = sched.teacher?.fullName || (sched.createdByRole === 'ADMIN' ? 'District Coordinator' : 'System');
      }
    }

    // B. ANNOUNCEMENT VALIDATION & SYNC
    else if (n.sourceType === 'announcement' || (n.notificationKey && n.notificationKey.includes('announcement:'))) {
      let aId = n.sourceId ? Number(n.sourceId) : null;
      if (!aId && n.notificationKey) {
        const m = n.notificationKey.match(/announcement:(\d+):/);
        if (m) aId = Number(m[1]);
      }

      if (!aId || !announcementMap.has(aId)) {
        staleNotificationIds.push(n.id);
        continue;
      }

      ann = announcementMap.get(aId);
      if (ann.status !== 'PUBLISHED') {
        staleNotificationIds.push(n.id);
        continue;
      }
      if (ann.scheduledAt && new Date(ann.scheduledAt) > now) continue;

      type = 'ANNOUNCEMENT';
      title = ann.title ? ann.title.trim() : title;
      message = ann.content ? ann.content.trim() : message;
      isImportant = Boolean(ann.isImportant || ann.isPinned);
      sender =
        ann.creatorRole === 'TEACHER'
          ? (ann.author?.teacherProfile?.fullName || 'Assigned Teacher')
          : (ann.author?.adminProfile?.fullName || 'District Coordinator');
      actionUrl = role === 'LEARNER' ? '/notifications' : `/dashboard/announcements?id=${ann.id}`;
    }

    // C. MODULE VALIDATION
    else if (n.sourceType === 'module') {
      const mId = Number(n.sourceId);
      if (!mId || !moduleMap.has(mId) || moduleMap.get(mId).status === 'ARCHIVED') {
        staleNotificationIds.push(n.id);
        continue;
      }
    }

    // D. SUBMISSION VALIDATION
    else if (n.sourceType === 'submission') {
      const subId = Number(n.sourceId);
      if (!subId || !submissionMap.has(subId)) {
        staleNotificationIds.push(n.id);
        continue;
      }
    }

    // E. RECORD NOTIFICATION HANDLING & DESTINATION URL
    else if (n.type === 'RECORD' || n.sourceType === 'record' || n.title === 'New Learner Record') {
      type = 'RECORD';
      let recId = null;
      if (n.notificationKey) {
        const m = n.notificationKey.match(/record_added:([^:]+):/);
        if (m) recId = m[1];
      }
      if (!recId && n.sourceId) {
        recId = String(n.sourceId);
      }

      if (cachedAf2Records === null) {
        cachedAf2Records = await readAf2Records();
      }
      const allAf2 = cachedAf2Records;
      let matchedRecord = null;
      if (recId) {
        matchedRecord = allAf2.find((r) => String(r.id) === String(recId));
      }
      if (!matchedRecord && n.targetLearnerId) {
        matchedRecord = allAf2.find((r) => Number(r.learnerId) === Number(n.targetLearnerId));
      }
      if (!matchedRecord && n.message) {
        matchedRecord = allAf2.find((r) => {
          const lMatch = r.learnerName && n.message.includes(r.learnerName);
          const mMatch = r.moduleTitle && n.message.includes(r.moduleTitle);
          return lMatch && mMatch;
        }) || allAf2.find((r) => r.learnerName && n.message.includes(r.learnerName));
      }

      const targetLearnerId = matchedRecord?.learnerId || n.targetLearnerId || null;
      const targetRecordId = matchedRecord?.id || recId || null;
      const targetModuleId = matchedRecord?.moduleId || null;

      if (targetLearnerId) {
        const qParams = new URLSearchParams();
        qParams.set('learnerId', String(targetLearnerId));
        if (targetRecordId) qParams.set('recordId', String(targetRecordId));
        if (targetModuleId) qParams.set('moduleId', String(targetModuleId));
        actionUrl = `/dashboard/reports/module-progress?${qParams.toString()}`;
      } else if (n.linkUrl && n.linkUrl.includes('learnerId=')) {
        try {
          const dummyUrl = new URL(n.linkUrl, 'http://localhost');
          actionUrl = `/dashboard/reports/module-progress${dummyUrl.search}`;
        } catch {
          actionUrl = '/dashboard/reports/module-progress';
        }
      } else {
        actionUrl = '/dashboard/reports/module-progress';
      }
    }

    // Never return generic placeholder notifications
    if (
      title === 'New Announcement' ||
      title === 'Message from Your Teacher' ||
      message.includes('The District Coordinator posted a new announcement') ||
      message.includes('Your teacher posted a new announcement')
    ) {
      continue;
    }

    // Determine the notification's true creation timestamp:
    // 1. n.createdAt (if not midnight UTC)
    // 2. n.updatedAt (if not midnight UTC, handles existing rows where createdAt was corrupted)
    // 3. ann.updatedAt / ann.createdAt (if not midnight UTC)
    // 4. fallback to n.createdAt || n.updatedAt || now
    let resolvedTimestamp = n.createdAt;
    if (isMidnightUtc(resolvedTimestamp)) {
      if (n.updatedAt && !isMidnightUtc(n.updatedAt)) {
        resolvedTimestamp = n.updatedAt;
      } else if (ann?.updatedAt && !isMidnightUtc(ann.updatedAt)) {
        resolvedTimestamp = ann.updatedAt;
      } else if (ann?.createdAt && !isMidnightUtc(ann.createdAt)) {
        resolvedTimestamp = ann.createdAt;
      }
    }

    const parsedDate = resolvedTimestamp instanceof Date
      ? resolvedTimestamp
      : (resolvedTimestamp ? new Date(resolvedTimestamp) : new Date());
    const resolvedIso = !isNaN(parsedDate.getTime())
      ? parsedDate.toISOString()
      : new Date().toISOString();

    const key = n.notificationKey || `notif:${n.id}`;
    const isRead = readMap.has(key);

    formatted.push({
      id: n.id,
      notificationKey: key,
      title,
      message,
      scheduleTime: scheduleTime || null,
      type,
      priority: n.priority || 'NORMAL',
      isImportant,
      sender: sender || (role === 'LEARNER' ? 'ALS System' : 'System'),
      actionUrl: actionUrl || (role === 'LEARNER' ? '/notifications' : '/dashboard/announcements'),
      deadlineAt: n.deadlineAt,
      isRead,
      readAt: readMap.get(key) || null,
      relativeTime: formatRelativeTime(resolvedTimestamp, n.updatedAt || ann?.updatedAt),
      createdAt: resolvedIso,
    });
  }

  // Batch clean up stale notifications in the background without blocking or throwing
  if (staleNotificationIds.length > 0) {
    prisma.notification
      .deleteMany({ where: { id: { in: staleNotificationIds } } })
      .catch(() => {});
  }

  // 6. For learners, include any published announcements matching their audience not yet in notifications
  if (role === 'LEARNER') {
    try {
      const learner = await prisma.learner.findFirst({
        where: { userId },
        select: { id: true, learningCenterId: true, assignedTeacherId: true, level: true },
      });

      if (learner) {
        const publishedAnnouncements = await prisma.announcement.findMany({
          where: {
            status: 'PUBLISHED',
            OR: [
              // Admin announcement for all learners
              {
                creatorRole: 'ADMIN',
                audience: 'ALL_LEARNERS',
                targetLearnerId: null,
                OR: [
                  { learningCenterId: null },
                  { learningCenterId: learner.learningCenterId },
                ],
              },
              // Individual learner announcement targeted to this learner
              {
                audience: 'INDIVIDUAL_LEARNER',
                targetLearnerId: learner.id,
              },
              // Teacher announcement for assigned learners
              ...(learner.assignedTeacherId
                ? [
                    {
                      creatorRole: 'TEACHER',
                      teacherId: learner.assignedTeacherId,
                      audience: 'ALL_LEARNERS',
                      targetLearnerId: null,
                      OR: [
                        { learningCenterId: null },
                        { learningCenterId: learner.learningCenterId },
                      ],
                    },
                  ]
                : []),
            ],
          },
          include: {
            author: {
              include: { adminProfile: true, teacherProfile: true },
            },
          },
          orderBy: { createdAt: 'desc' },
          take: 20,
        });

        for (const ann of publishedAnnouncements) {
          if (ann.scheduledAt && new Date(ann.scheduledAt) > now) continue;
          const srcKey = `announcement:${ann.id}`;
          if (!seenSources.has(srcKey)) {
            seenSources.add(srcKey);
            const key = `announcement:${ann.id}:user:${userId}`;
            if (deletedKeys.has(key.slice(0, 112)) || deletedKeys.has(`src:announcement:${ann.id}`)) {
              continue;
            }
            const isRead = readMap.has(key);
            const sender =
              ann.creatorRole === 'TEACHER'
                ? (ann.author?.teacherProfile?.fullName || 'Assigned Teacher')
                : (ann.author?.adminProfile?.fullName || 'District Coordinator');

            const annTimestamp = (ann.createdAt && !isMidnightUtc(ann.createdAt))
              ? ann.createdAt
              : ((ann.updatedAt && !isMidnightUtc(ann.updatedAt)) ? ann.updatedAt : (ann.createdAt || new Date()));

            const annIso = annTimestamp instanceof Date
              ? annTimestamp.toISOString()
              : new Date(annTimestamp).toISOString();

            formatted.push({
              id: ann.id,
              notificationKey: key,
              title: (ann.title || 'Announcement').trim(),
              message: (ann.content || '').trim(),
              type: 'ANNOUNCEMENT',
              priority: ann.priority || 'NORMAL',
              isImportant: Boolean(ann.isImportant || ann.isPinned),
              sender,
              actionUrl: '/notifications',
              deadlineAt: ann.deadlineAt || null,
              isRead,
              readAt: readMap.get(key) || null,
              relativeTime: formatRelativeTime(annTimestamp, ann.updatedAt),
              createdAt: annIso,
            });
          }
        }
      }
    } catch (_err) {
      // ignore
    }
  }

  // 7. Sort by createdAt desc
  formatted.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const unreadCount = formatted.filter((n) => !n.isRead).length;
  const shouldAnimateBell = unreadCount > 0 && formatted.some((n) => !n.isRead && n.isImportant);

  return {
    userId,
    role,
    unreadCount,
    eligibleUnreadCount: unreadCount,
    shouldAnimateBell,
    notifications: formatted,
  };
}

// ---------------------
// GET /api/notifications
// Retrieve recipient-scoped notifications
// ---------------------
router.get('/', async (req, res, next) => {
  try {
    const user = await resolveUserContext(req);
    if (user?.forbidden) {
      return res.status(403).json({ error: user.error || 'Access denied.' });
    }
    if (!user) {
      return res.json({
        userId: null,
        role: null,
        unreadCount: 0,
        eligibleUnreadCount: 0,
        shouldAnimateBell: false,
        notifications: [],
      });
    }

    const result = await buildUserNotifications(user);
    res.json(result);
  } catch (err) {
    console.error('[Notifications] GET /api/notifications error:', err);
    return res.json({
      userId: null,
      role: null,
      unreadCount: 0,
      eligibleUnreadCount: 0,
      shouldAnimateBell: false,
      notifications: [],
    });
  }
});

// ---------------------
// POST /api/notifications/read
// Mark specific notification(s) as read for the logged-in recipient
// ---------------------
router.post('/read', async (req, res, next) => {
  try {
    const user = await resolveUserContext(req);
    if (!user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const { notificationKey, notificationKeys } = req.body || {};
    const keysToMark = [];

    if (notificationKey) keysToMark.push(String(notificationKey));
    if (Array.isArray(notificationKeys)) {
      for (const k of notificationKeys) {
        if (k) keysToMark.push(String(k));
      }
    }

    if (keysToMark.length === 0) {
      return res.status(400).json({ error: 'notificationKey is required' });
    }

    for (const key of keysToMark) {
      await prisma.notificationRead.upsert({
        where: {
          userId_notificationKey: {
            userId: Number(user.id),
            notificationKey: key,
          },
        },
        create: {
          userId: Number(user.id),
          notificationKey: key,
          readAt: new Date(),
        },
        update: {
          readAt: new Date(),
        },
      });
    }

    const updated = await buildUserNotifications(user);
    res.json({
      success: true,
      markedKeys: keysToMark,
      ...updated,
    });
  } catch (err) {
    next(err);
  }
});

// ---------------------
// POST /api/notifications/read-all
// Mark all notifications as read for the logged-in recipient
// ---------------------
router.post('/read-all', async (req, res, next) => {
  try {
    const user = await resolveUserContext(req);
    if (!user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const currentState = await buildUserNotifications(user);
    const unreadKeys = currentState.notifications
      .filter((n) => !n.isRead)
      .map((n) => n.notificationKey);

    for (const key of unreadKeys) {
      await prisma.notificationRead.upsert({
        where: {
          userId_notificationKey: {
            userId: Number(user.id),
            notificationKey: key,
          },
        },
        create: {
          userId: Number(user.id),
          notificationKey: key,
          readAt: new Date(),
        },
        update: {
          readAt: new Date(),
        },
      });
    }

    const updated = await buildUserNotifications(user);
    res.json({
      success: true,
      markedCount: unreadKeys.length,
      ...updated,
    });
  } catch (err) {
    next(err);
  }
});

// ---------------------
// DELETE /api/notifications/clear
// Clear all notifications for the logged-in recipient only
// ---------------------
router.delete('/clear', async (req, res, next) => {
  try {
    const user = await resolveUserContext(req);
    if (user?.forbidden) {
      return res.status(403).json({ error: user.error || 'Access denied.' });
    }
    if (!user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const userId = Number(user.id);
    const role = user.role;

    const [currentState, dbRows] = await Promise.all([
      buildUserNotifications(user),
      prisma.notification.findMany({
        where: { targetUserId: userId, targetRole: role },
        select: { id: true, notificationKey: true, sourceType: true, sourceId: true },
      }),
    ]);

    const tombstoneSet = new Set();
    for (const n of currentState.notifications) {
      if (n.notificationKey) {
        tombstoneSet.add(`deleted:${String(n.notificationKey).slice(0, 112)}`);
      } else if (n.id) {
        tombstoneSet.add(`deleted:id:${n.id}`);
      }
      if (n.sourceType === 'announcement' && n.sourceId) {
        tombstoneSet.add(`deleted:src:announcement:${n.sourceId}`);
      }
      if (String(n.notificationKey || '').startsWith('announcement:')) {
        const m = String(n.notificationKey).match(/^announcement:(\d+):/);
        if (m) tombstoneSet.add(`deleted:src:announcement:${m[1]}`);
      }
    }
    for (const row of dbRows) {
      if (row.notificationKey) {
        tombstoneSet.add(`deleted:${String(row.notificationKey).slice(0, 112)}`);
      } else {
        tombstoneSet.add(`deleted:id:${row.id}`);
      }
      if (row.sourceType && row.sourceId) {
        tombstoneSet.add(`deleted:src:${row.sourceType}:${row.sourceId}`);
      }
    }

    await prisma.$transaction(async (tx) => {
      await tx.notification.deleteMany({
        where: { targetUserId: userId, targetRole: role },
      });
      await tx.notificationRead.deleteMany({
        where: {
          userId,
          NOT: { notificationKey: { startsWith: 'deleted:' } },
        },
      });
      if (tombstoneSet.size > 0) {
        await tx.notificationRead.createMany({
          data: Array.from(tombstoneSet).map((key) => ({
            userId,
            notificationKey: key,
            readAt: new Date(),
          })),
          skipDuplicates: true,
        });
      }
    });

    const updated = await buildUserNotifications(user);
    res.json({
      success: true,
      deletedCount: Math.max(currentState.notifications.length, dbRows.length),
      ...updated,
    });
  } catch (err) {
    next(err);
  }
});

// ---------------------
// DELETE /api/notifications/:id
// Delete a single notification for the logged-in recipient only
// ---------------------
router.delete('/:id', async (req, res, next) => {
  try {
    const user = await resolveUserContext(req);
    if (user?.forbidden) {
      return res.status(403).json({ error: user.error || 'Access denied.' });
    }
    if (!user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const userId = Number(user.id);
    const role = user.role;
    const rawId = req.params.id;
    const numericId = /^\d+$/.test(String(rawId)) ? Number(rawId) : null;
    const requestedKey = req.query?.notificationKey ?? req.body?.notificationKey ?? null;

    const currentState = await buildUserNotifications(user);
    const visibleMatch = currentState.notifications.find((n) => {
      if (requestedKey && n.notificationKey === String(requestedKey)) return true;
      if (numericId !== null && Number(n.id) === numericId) return true;
      return false;
    });

    const dbWhereOr = [];
    if (numericId !== null) dbWhereOr.push({ id: numericId });
    if (requestedKey) dbWhereOr.push({ notificationKey: String(requestedKey) });
    if (visibleMatch?.notificationKey && visibleMatch.notificationKey !== requestedKey) {
      dbWhereOr.push({ notificationKey: visibleMatch.notificationKey });
    }

    const matchingDbRows = dbWhereOr.length > 0
      ? await prisma.notification.findMany({
          where: {
            targetUserId: userId,
            targetRole: role,
            OR: dbWhereOr,
          },
          select: { id: true, notificationKey: true, sourceType: true, sourceId: true },
        })
      : [];

    if (!visibleMatch && matchingDbRows.length === 0) {
      return res.status(404).json({ error: 'Notification not found.' });
    }

    const tombstoneSet = new Set();
    const keyToDismiss = requestedKey || visibleMatch?.notificationKey;
    if (keyToDismiss) {
      tombstoneSet.add(`deleted:${String(keyToDismiss).slice(0, 112)}`);
      const m = String(keyToDismiss).match(/^announcement:(\d+):/);
      if (m) tombstoneSet.add(`deleted:src:announcement:${m[1]}`);
    } else if (numericId !== null) {
      tombstoneSet.add(`deleted:id:${numericId}`);
    }

    for (const row of matchingDbRows) {
      if (row.notificationKey) {
        tombstoneSet.add(`deleted:${String(row.notificationKey).slice(0, 112)}`);
      } else {
        tombstoneSet.add(`deleted:id:${row.id}`);
      }
      if (row.sourceType && row.sourceId) {
        tombstoneSet.add(`deleted:src:${row.sourceType}:${row.sourceId}`);
      }
    }

    await prisma.$transaction(async (tx) => {
      if (matchingDbRows.length > 0) {
        await tx.notification.deleteMany({
          where: {
            id: { in: matchingDbRows.map((r) => r.id) },
            targetUserId: userId,
            targetRole: role,
          },
        });
      }
      if (keyToDismiss) {
        await tx.notificationRead.deleteMany({
          where: { userId, notificationKey: String(keyToDismiss) },
        });
      }
      if (tombstoneSet.size > 0) {
        await tx.notificationRead.createMany({
          data: Array.from(tombstoneSet).map((key) => ({
            userId,
            notificationKey: key,
            readAt: new Date(),
          })),
          skipDuplicates: true,
        });
      }
    });

    const updated = await buildUserNotifications(user);
    res.json({
      success: true,
      ...updated,
    });
  } catch (err) {
    next(err);
  }
});

// ---------------------
// POST /api/notifications
// Create a custom notification
// ---------------------
router.post('/', async (req, res, next) => {
  try {
    const authUser = await resolveUserContext(req);
    const {
      title,
      message,
      type = 'REMINDER',
      priority = 'NORMAL',
      isImportant = false,
      targetRole = 'LEARNER',
      targetUserId = null,
      targetLearnerId = null,
      targetTeacherId = null,
      learningCenterId = null,
      programLevel = null,
      actionUrl = null,
      deadlineAt = null,
      notificationKey = null,
    } = req.body || {};

    if (!title || !String(title).trim()) {
      return res.status(400).json({ error: 'Title is required' });
    }
    if (!message || !String(message).trim()) {
      return res.status(400).json({ error: 'Message is required' });
    }

    const created = await createNotification({
      notificationKey: notificationKey || `custom:${Date.now()}:${Math.random().toString(36).slice(2, 6)}`,
      title,
      message,
      type,
      priority,
      isImportant,
      targetRole,
      targetUserId,
      targetTeacherId,
      targetLearnerId,
      learningCenterId,
      programLevel,
      linkUrl: actionUrl,
      deadlineAt,
      createdByRole: authUser?.role || null,
      createdByName: authUser?.teacherProfile?.fullName || authUser?.adminProfile?.fullName || null,
    });

    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

export default router;
