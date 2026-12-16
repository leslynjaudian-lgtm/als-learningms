import { Router } from 'express';
import prisma from '../config/prisma.js';
import { optionalAuth } from '../middleware/authMiddleware.js';
import { formatLearnerName } from './learners.js';
import { logTeacherActivity } from '../utils/teacherActivityLogger.js';
import { normalizeYmd, parseCalendarDate } from '../utils/dateUtils.js';
import {
  resolveSchoolYear,
  validateSchoolYearParam,
  getActiveSchoolYear,
  isArchivedSchoolYear,
  getTeacherLearnerIdsForSchoolYear,
  getTeacherSchoolYearAssignment,
  isTeacherAssignmentActive,
} from '../utils/schoolYearHelper.js';

const router = Router();

// Helper to format attendance item
function formatAttendance(att) {
  let displayLevel = att.learner?.level || '';
  if (displayLevel === 'ELEMENTARY' || String(displayLevel).toUpperCase().includes('ELEM')) {
    displayLevel = 'A&E Elementary';
  } else if (displayLevel === 'JUNIOR' || String(displayLevel).toUpperCase().includes('JUNIOR') || String(displayLevel).toUpperCase().includes('JHS')) {
    displayLevel = 'A&E Junior High';
  }

  const isScheduled = Boolean(att.scheduleId) || att.attendanceType === 'SCHEDULED';

  return {
    id: att.id,
    learnerId: att.learnerId,
    learnerName: formatLearnerName(att.learner) || '—',
    firstName: att.learner?.firstName || '',
    middleName: att.learner?.middleName || '',
    lastName: att.learner?.lastName || '',
    gender: att.learner?.gender || 'Male',
    learner: att.learner || null,
    lrn: att.learner?.lrn || '',
    level: displayLevel || 'A&E Elementary',
    learningCenterId: att.learningCenterId,
    learningCenter: att.learningCenter?.name || '—',
    recordedById: att.recordedById,
    teacherName: att.recordedBy?.fullName || '—',
    teacher: att.recordedBy?.fullName || '—',
    scheduleId: att.scheduleId ?? null,
    attendanceType: isScheduled ? 'SCHEDULED' : 'MANUAL',
    sessionTitle: att.schedule?.title || (isScheduled ? 'Learning Session' : 'Manual Attendance'),
    sessionStartTime: att.schedule?.startTime || '',
    sessionEndTime: att.schedule?.endTime || '',
    venue: att.schedule?.venue || '',
    sessionDate: att.sessionDate ? att.sessionDate.toISOString().split('T')[0] : '',
    date: att.sessionDate ? att.sessionDate.toISOString().split('T')[0] : '',
    status: att.status, // PRESENT, ABSENT, LATE, EXCUSED
    remarks: att.remarks || '',
    createdAt: att.createdAt,
    updatedAt: att.updatedAt,
  };
}

function parseScheduleTimeToMinutes(timeStr) {
  if (!timeStr) return null;
  const match = String(timeStr).trim().match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*([AaPp][Mm])?$/);
  if (!match) return null;
  let h = parseInt(match[1], 10);
  const min = parseInt(match[2], 10);
  const meridiem = match[3]?.toUpperCase();
  if (meridiem) {
    if (h < 1 || h > 12) return null;
    if (meridiem === 'AM' && h === 12) h = 0;
    if (meridiem === 'PM' && h !== 12) h += 12;
  }
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
}

function hasScheduleStartedInManila(schedule) {
  const dateStr =
    schedule.date instanceof Date
      ? schedule.date.toISOString().split('T')[0]
      : String(schedule.date).split('T')[0];
  const startMins = parseScheduleTimeToMinutes(schedule.startTime);
  if (!dateStr || startMins === null) return false;
  const [sy, sm, sd] = dateStr.split('-').map((n) => parseInt(n, 10));
  const sHour = Math.floor(startMins / 60);
  const sMin = startMins % 60;
  const startMs = Date.UTC(sy, sm - 1, sd, sHour - 8, sMin, 0);
  return Date.now() >= startMs;
}

// ---------------------
// GET /api/attendance
// List attendance records with filtering and teacher data isolation
// ---------------------
router.get('/', optionalAuth, async (req, res, next) => {
  try {
    const { learningCenterId, teacherId, level, learnerId, fromDate, toDate, status, portal, schoolYearId, scheduleId, attendanceType } = req.query;
    const where = {};

    if (req.user && req.user.role === 'LEARNER') {
      return res.status(403).json({ error: 'Access denied. Learners cannot access attendance records here.' });
    }

    const { schoolYear: resolvedSy, error: syErr, status: sySt } = await validateSchoolYearParam(schoolYearId);
    if (syErr) return res.status(sySt).json({ error: syErr });
    if (resolvedSy) {
      where.schoolYearId = resolvedSy.id;
    }

    // 1. Strict Teacher Scoping:
    // Scope attendance to learners assigned to the teacher for the selected school year
    // (records follow the learner; original recordedBy attribution is preserved on each record)
    if (req.user && req.user.role === 'TEACHER') {
      const currentTid = req.user.profileId;
      if (teacherId && parseInt(teacherId, 10) !== currentTid) {
        return res.status(403).json({
          error: 'Access denied. You cannot view attendance records of another teacher.',
        });
      }
      const syLearnerIds = resolvedSy
        ? await getTeacherLearnerIdsForSchoolYear(currentTid, resolvedSy)
        : [];
      if (resolvedSy) {
        if (syLearnerIds.length === 0) return res.json([]);
        where.learnerId = { in: syLearnerIds };
      } else {
        where.learner = { assignedTeacherId: currentTid };
      }
    } else if (teacherId) {
      const tid = parseInt(teacherId, 10);
      if (!isNaN(tid)) {
        const syLearnerIds = resolvedSy
          ? await getTeacherLearnerIdsForSchoolYear(tid, resolvedSy)
          : [];
        if (resolvedSy) {
          if (syLearnerIds.length === 0) return res.json([]);
          where.learnerId = { in: syLearnerIds };
        } else {
          where.learner = { assignedTeacherId: tid };
        }
      }
    } else if (portal === 'teacher') {
      // Unauthenticated teacher portal request without teacher ID must not leak all records
      return res.json([]);
    }

    if (learningCenterId) {
      const cid = parseInt(learningCenterId, 10);
      if (!isNaN(cid)) where.learningCenterId = cid;
    }

    if (learnerId) {
      const lid = parseInt(learnerId, 10);
      if (!isNaN(lid)) {
        const effectiveTid =
          req.user && req.user.role === 'TEACHER'
            ? req.user.profileId
            : teacherId
              ? parseInt(teacherId, 10)
              : null;
        if (effectiveTid && !isNaN(effectiveTid)) {
          if (resolvedSy && isArchivedSchoolYear(resolvedSy)) {
            const histAssign = await prisma.learnerSchoolYearAssignment.findFirst({
              where: { learnerId: lid, schoolYearId: resolvedSy.id, teacherId: effectiveTid },
              select: { id: true },
            });
            if (!histAssign) return res.json([]);
          } else {
            const targetLearner = await prisma.learner.findUnique({
              where: { id: lid },
              select: { assignedTeacherId: true },
            });
            if (!targetLearner || targetLearner.assignedTeacherId !== effectiveTid) {
              return res.json([]);
            }
          }
        }
        where.learnerId = lid;
      }
    }

    if (status) {
      where.status = status.toUpperCase();
    }

    if (fromDate || toDate) {
      where.sessionDate = {};
      if (fromDate) {
        const fromParsed = parseCalendarDate(fromDate);
        if (fromParsed) where.sessionDate.gte = fromParsed;
      }
      if (toDate) {
        const toYmd = normalizeYmd(toDate);
        if (toYmd) where.sessionDate.lte = new Date(`${toYmd}T23:59:59.999Z`);
      }
    }

    if (level) {
      let prismaLevel = level.toUpperCase();
      if (prismaLevel.includes('ELEM')) prismaLevel = 'ELEMENTARY';
      else if (prismaLevel.includes('JUNIOR') || prismaLevel.includes('JHS')) prismaLevel = 'JUNIOR';

      where.learner = {
        ...(where.learner || {}),
        level: prismaLevel,
      };
    }

    // Attendance records follow the learner's current/school-year assignment
    // (do not filter out assigned learners based on teacher.specialization)

    if (scheduleId) {
      const sid = parseInt(scheduleId, 10);
      if (!isNaN(sid)) where.scheduleId = sid;
    }
    if (attendanceType) {
      const normType = String(attendanceType).trim().toUpperCase();
      if (normType === 'SCHEDULED') {
        where.OR = where.OR ? [...where.OR] : undefined;
        where.scheduleId = { not: null };
      } else if (normType === 'MANUAL') {
        where.scheduleId = null;
      }
    }

    const records = await prisma.attendance.findMany({
      where,
      include: {
        learner: true,
        recordedBy: true,
        learningCenter: true,
        schedule: {
          select: {
            id: true,
            title: true,
            startTime: true,
            endTime: true,
            venue: true,
            activityType: true,
            status: true,
          },
        },
      },
      orderBy: [
        { sessionDate: 'desc' },
        { id: 'desc' },
      ],
    });

    res.json(records.map(formatAttendance));
  } catch (err) {
    next(err);
  }
});

// ---------------------
// POST /api/attendance/batch
// Record attendance session with multiple learners
// ---------------------
router.post('/batch', optionalAuth, async (req, res, next) => {
  try {
    if (req.user && req.user.role === 'LEARNER') {
      return res.status(403).json({ error: 'Access denied. Learners cannot record or modify attendance.' });
    }

    let { learningCenterId, teacherId, sessionDate, records, schoolYearId, scheduleId, attendanceType } = req.body;

    if (schoolYearId !== undefined && schoolYearId !== null && String(schoolYearId).trim() !== '') {
      const { schoolYear: reqSy, error: syErr, status: sySt } = await validateSchoolYearParam(schoolYearId);
      if (syErr) return res.status(sySt).json({ error: syErr });
      if (reqSy && reqSy.status !== 'ACTIVE') {
        return res.status(403).json({
          error: 'Archived school years are view-only. Attendance cannot be recorded for an archived school year.',
        });
      }
    }
    const activeSy = await getActiveSchoolYear();
    if (!activeSy) {
      return res.status(400).json({
        error: 'No active school year found. Attendance can only be recorded during an active school year.',
      });
    }

    // If authenticated as TEACHER, enforce their own teacher ID and active SY assignment
    if (req.user && req.user.role === 'TEACHER') {
      teacherId = req.user.profileId;
      const tAssign = await getTeacherSchoolYearAssignment(teacherId, activeSy);
      if (!isTeacherAssignmentActive(tAssign)) {
        return res.status(403).json({
          error: 'You do not have an active Learning Center or ALS Level assignment for the current school year.',
        });
      }
    }

    const parsedScheduleId =
      scheduleId !== undefined && scheduleId !== null && String(scheduleId).trim() !== ''
        ? parseInt(scheduleId, 10)
        : null;
    const requestedType = String(attendanceType || (parsedScheduleId ? 'SCHEDULED' : 'MANUAL')).trim().toUpperCase();
    const isScheduledMode = requestedType === 'SCHEDULED' || parsedScheduleId !== null;

    let linkedSchedule = null;
    if (isScheduledMode) {
      if (!parsedScheduleId || isNaN(parsedScheduleId)) {
        return res.status(400).json({ error: 'Please select a valid Learning Session.' });
      }
      linkedSchedule = await prisma.schedule.findUnique({
        where: { id: parsedScheduleId },
      });
      if (!linkedSchedule) {
        return res.status(404).json({ error: 'Selected Learning Session was not found.' });
      }
      if (linkedSchedule.activityType !== 'Learning Session') {
        return res.status(400).json({ error: 'General Schedules cannot be used for Attendance Recording.' });
      }
      if (linkedSchedule.status === 'Cancelled') {
        return res.status(400).json({ error: 'Attendance cannot be recorded for a cancelled Learning Session.' });
      }
      if (req.user && req.user.role === 'TEACHER' && linkedSchedule.teacherId !== req.user.profileId) {
        return res.status(403).json({ error: 'Access denied. You can only record attendance for your own Learning Sessions.' });
      }
      if (linkedSchedule.schoolYearId && linkedSchedule.schoolYearId !== activeSy.id) {
        return res.status(400).json({ error: 'Selected Learning Session does not belong to the active school year.' });
      }
      if (!hasScheduleStartedInManila(linkedSchedule)) {
        return res.status(400).json({
          error: 'Attendance cannot be recorded for a future Learning Session that has not yet started.',
        });
      }
      // Derive sessionDate and learningCenterId from the Learning Session
      sessionDate = linkedSchedule.date instanceof Date
        ? linkedSchedule.date.toISOString().split('T')[0]
        : String(linkedSchedule.date).split('T')[0];
      if (!learningCenterId && linkedSchedule.learningCenterId) {
        learningCenterId = linkedSchedule.learningCenterId;
      }
    }

    if (!sessionDate || typeof sessionDate !== 'string' || !sessionDate.trim()) {
      return res.status(400).json({ error: 'A valid session date is required.' });
    }

    const trimmedDate = sessionDate.trim();
    const reqYmd = normalizeYmd(trimmedDate);
    const dateObj = reqYmd ? parseCalendarDate(reqYmd) : new Date(trimmedDate);

    if (!dateObj || isNaN(dateObj.getTime())) {
      return res.status(400).json({ error: 'Invalid session date format.' });
    }

    const startStr = new Date(activeSy.startDate).toISOString().slice(0, 10);
    const endStr = new Date(activeSy.endDate).toISOString().slice(0, 10);
    const reqDateStr = reqYmd || dateObj.toISOString().slice(0, 10);
    if (reqDateStr < startStr || reqDateStr > endStr) {
      return res.status(400).json({
        error: `Attendance date (${reqDateStr}) must be within the active School Year ${activeSy.name} (${startStr} to ${endStr}).`,
      });
    }

    if (!records || !Array.isArray(records) || records.length === 0) {
      return res.status(400).json({ error: 'Invalid attendance batch payload. records array is required.' });
    }

    const validStatuses = new Set(['PRESENT', 'ABSENT', 'LATE', 'EXCUSED']);
    const normalizedRecords = [];
    const seenLearnerIds = new Set();

    for (const item of records) {
      const lid = parseInt(item?.learnerId, 10);
      if (isNaN(lid) || lid <= 0) {
        return res.status(400).json({ error: 'Each attendance record must include a valid learnerId.' });
      }
      if (seenLearnerIds.has(lid)) {
        return res.status(400).json({ error: 'Duplicate learner entries are not allowed in the same session.' });
      }
      seenLearnerIds.add(lid);

      const status = String(item?.status || '').trim().toUpperCase();
      if (!validStatuses.has(status)) {
        return res.status(400).json({ error: 'Each learner must have a valid attendance status (Present or Absent).' });
      }

      normalizedRecords.push({
        learnerId: lid,
        status,
        remarks: item?.remarks || (status === 'PRESENT' ? 'Present' : 'Absent'),
      });
    }

    const learnerIds = normalizedRecords.map((r) => r.learnerId);
    const dbLearners = await prisma.learner.findMany({
      where: { id: { in: learnerIds } },
      select: { id: true, assignedTeacherId: true, learningCenterId: true },
    });
    const learnerById = new Map(dbLearners.map((l) => [l.id, l]));

    const effectiveTeacherId =
      req.user && req.user.role === 'TEACHER'
        ? Number(req.user.profileId)
        : !isNaN(parseInt(teacherId, 10))
          ? parseInt(teacherId, 10)
          : null;

    for (const rec of normalizedRecords) {
      const dbLearner = learnerById.get(rec.learnerId);
      if (!dbLearner) {
        return res.status(404).json({ error: `Learner (ID ${rec.learnerId}) was not found.` });
      }
      if (effectiveTeacherId && dbLearner.assignedTeacherId !== effectiveTeacherId) {
        return res.status(403).json({
          error: 'Access denied. You can only record attendance for learners assigned to you.',
        });
      }
    }

    const existingRecords = isScheduledMode
      ? await prisma.attendance.findMany({
          where: {
            learnerId: { in: learnerIds },
            scheduleId: linkedSchedule.id,
          },
          select: { id: true, learnerId: true },
        })
      : await prisma.attendance.findMany({
          where: {
            learnerId: { in: learnerIds },
            sessionDate: dateObj,
            scheduleId: null,
          },
          select: { id: true, learnerId: true },
        });

    const existingByLearnerId = new Map(existingRecords.map((r) => [r.learnerId, r]));
    const existingLearnerIdSet = new Set(existingRecords.map((r) => r.learnerId));

    // In Scheduled Learning Session mode, allow updating existing records + creating missing ones (no duplicates)
    // In Manual mode, preserve existing manual records and prevent overwriting on the same date
    const recordsToProcess = isScheduledMode
      ? normalizedRecords
      : normalizedRecords.filter((r) => !existingLearnerIdSet.has(r.learnerId));

    if (recordsToProcess.length === 0) {
      return res.status(409).json({
        error: `Attendance has already been recorded for the selected learner(s) on ${trimmedDate}. Duplicate records or overwriting existing attendance is not allowed.`,
        existingCount: existingRecords.length,
      });
    }

    const results = [];
    let createdCount = 0;
    let updatedCount = 0;

    await prisma.$transaction(async (tx) => {
      for (const item of recordsToProcess) {
        const dbLearner = learnerById.get(item.learnerId);
        let centerId = parseInt(learningCenterId, 10);
        let teacherIdInt = effectiveTeacherId || parseInt(teacherId, 10);

        if (isNaN(centerId) && dbLearner?.learningCenterId) {
          centerId = dbLearner.learningCenterId;
        }
        if (isNaN(teacherIdInt) && dbLearner?.assignedTeacherId) {
          teacherIdInt = dbLearner.assignedTeacherId;
        }
        if (isNaN(centerId)) {
          const firstCenter = await tx.learningCenter.findFirst();
          if (firstCenter) centerId = firstCenter.id;
        }

        if (isNaN(centerId) || isNaN(teacherIdInt)) {
          continue;
        }

        const existingRow = existingByLearnerId.get(item.learnerId);
        if (isScheduledMode && existingRow) {
          const updatedRow = await tx.attendance.update({
            where: { id: existingRow.id },
            data: {
              status: item.status,
              remarks: item.remarks,
              recordedById: teacherIdInt,
              learningCenterId: centerId,
            },
          });
          results.push(updatedRow);
          updatedCount += 1;
        } else {
          const saved = await tx.attendance.create({
            data: {
              learnerId: item.learnerId,
              learningCenterId: centerId,
              recordedById: teacherIdInt,
              schoolYearId: activeSy?.id || null,
              scheduleId: isScheduledMode ? linkedSchedule.id : null,
              attendanceType: isScheduledMode ? 'SCHEDULED' : 'MANUAL',
              sessionDate: dateObj,
              status: item.status,
              remarks: item.remarks,
            },
          });
          results.push(saved);
          createdCount += 1;
        }
      }
    });

    const recordedByTeacherId = results[0]?.recordedById || parseInt(teacherId, 10) || req.user?.profileId;
    if (recordedByTeacherId && results.length > 0) {
      const presentCount = results.filter((r) => r.status === 'PRESENT' || r.status === 'LATE').length;
      const sessionDateLabel = dateObj.toISOString().split('T')[0];
      const sessionLabel = linkedSchedule ? `"${linkedSchedule.title}" on ${sessionDateLabel}` : `Session on ${sessionDateLabel}`;
      logTeacherActivity({
        teacherId: recordedByTeacherId,
        type: 'ATTENDANCE_RECORDED',
        activityTypeLabel: 'Recorded Attendance',
        relatedEntity: `${sessionLabel} (${results.length} learner${results.length === 1 ? '' : 's'})`,
        description: `Recorded attendance for ${results.length} learner${results.length === 1 ? '' : 's'} for ${sessionLabel} (${presentCount} present).`,
        linkUrl: '/dashboard/attendance'
      });
    }

    res.status(201).json({
      message: updatedCount > 0 && createdCount === 0
        ? 'Attendance updated successfully'
        : 'Attendance recorded successfully',
      count: results.length,
      createdCount,
      updatedCount,
      skippedDuplicates: isScheduledMode ? 0 : existingLearnerIdSet.size,
    });
  } catch (err) {
    next(err);
  }
});

// ---------------------
// GET /api/attendance/summary
// Aggregated attendance metrics for Admin Portal & Reports
// ---------------------
router.get('/summary', optionalAuth, async (req, res, next) => {
  try {
    const { learningCenterId, teacherId, level, fromDate, toDate, schoolYearId } = req.query;
    const where = {};

    const { schoolYear: resolvedSy, error: syErr, status: sySt } = await validateSchoolYearParam(schoolYearId);
    if (syErr) return res.status(sySt).json({ error: syErr });
    if (resolvedSy) {
      where.schoolYearId = resolvedSy.id;
    }

    if (req.user && req.user.role === 'TEACHER') {
      where.learner = { ...(where.learner || {}), assignedTeacherId: req.user.profileId };
    } else if (teacherId) {
      const tid = parseInt(teacherId, 10);
      if (!isNaN(tid)) {
        where.learner = { ...(where.learner || {}), assignedTeacherId: tid };
      }
    }

    if (learningCenterId) {
      const cid = parseInt(learningCenterId, 10);
      if (!isNaN(cid)) where.learningCenterId = cid;
    }

    if (fromDate || toDate) {
      where.sessionDate = {};
      if (fromDate) {
        const fromParsed = parseCalendarDate(fromDate);
        if (fromParsed) where.sessionDate.gte = fromParsed;
      }
      if (toDate) {
        const toYmd = normalizeYmd(toDate);
        if (toYmd) where.sessionDate.lte = new Date(`${toYmd}T23:59:59.999Z`);
      }
    }

    if (level) {
      let prismaLevel = level.toUpperCase();
      if (prismaLevel.includes('ELEM')) prismaLevel = 'ELEMENTARY';
      else if (prismaLevel.includes('JUNIOR') || prismaLevel.includes('JHS')) prismaLevel = 'JUNIOR';
      where.learner = { ...(where.learner || {}), level: prismaLevel };
    }

    if (scheduleId) {
      const sid = parseInt(scheduleId, 10);
      if (!isNaN(sid)) where.scheduleId = sid;
    }
    if (attendanceType) {
      const normType = String(attendanceType).trim().toUpperCase();
      if (normType === 'SCHEDULED') {
        where.OR = where.OR ? [...where.OR] : undefined;
        where.scheduleId = { not: null };
      } else if (normType === 'MANUAL') {
        where.scheduleId = null;
      }
    }

    const records = await prisma.attendance.findMany({
      where,
      include: {
        learner: true,
        recordedBy: true,
        learningCenter: true,
        schedule: {
          select: {
            id: true,
            title: true,
            startTime: true,
            endTime: true,
            venue: true,
            activityType: true,
            status: true,
          },
        },
      },
    });

    const totalRecords = records.length;
    const presentRecords = records.filter(
      (r) => r.status === 'PRESENT' || r.status === 'LATE'
    ).length;
    const absentRecords = records.filter((r) => r.status === 'ABSENT').length;

    // Distinct session dates = number of attendance sessions
    const sessionDates = new Set(
      records.map((r) => r.sessionDate.toISOString().split('T')[0])
    );
    const totalSessions = sessionDates.size;

    // Distinct learners
    const learnerIds = new Set(records.map((r) => r.learnerId));
    const totalLearnersWithAttendance = learnerIds.size;

    const clcAttendanceRate =
      totalRecords > 0 ? Math.round((presentRecords / totalRecords) * 100) : 0;

    res.json({
      totalAttendanceRecords: totalRecords,
      totalSessions,
      totalLearners: totalLearnersWithAttendance,
      presentRecords,
      absentRecords,
      clcAttendanceRate,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
