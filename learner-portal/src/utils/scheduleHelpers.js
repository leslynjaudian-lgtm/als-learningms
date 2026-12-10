const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sept', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function getManilaTodayKey(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const y = parts.find((p) => p.type === 'year')?.value;
  const m = parts.find((p) => p.type === 'month')?.value;
  const d = parts.find((p) => p.type === 'day')?.value;
  return `${y}-${m}-${d}`;
}

export function toDateKey(val) {
  if (!val) return '';
  return String(val).trim().split('T')[0];
}

export function formatDateShort(dateVal) {
  const key = toDateKey(dateVal);
  if (!key) return '—';
  const parts = key.split('-');
  if (parts.length !== 3) return key;
  const [y, m, d] = parts;
  const monthName = MONTHS_SHORT[parseInt(m, 10) - 1] || m;
  return `${monthName} ${parseInt(d, 10)}, ${y}`;
}

export function formatMonthYearLabel(year, monthIndex) {
  return `${MONTHS_LONG[monthIndex] || ''} ${year}`.trim();
}

export function formatSessionDateRange(s) {
  if (!s) return '—';
  const start = toDateKey(s.startDate || s.date);
  const end = toDateKey(s.endDate || start);
  if (!start) return '—';
  if (!end || end === start) return formatDateShort(start);
  return `${formatDateShort(start)} – ${formatDateShort(end)}`;
}

export function formatTime12h(timeStr) {
  if (!timeStr) return '';
  const match = String(timeStr).trim().match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*([AaPp][Mm])?$/);
  if (!match) return timeStr;
  let h = parseInt(match[1], 10);
  const m = match[2];
  let ampm = match[3]?.toUpperCase();
  if (!ampm) {
    ampm = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
  }
  return `${h}:${m} ${ampm}`;
}

export function formatSessionTime(startTime, endTime) {
  const s = formatTime12h(startTime);
  const e = formatTime12h(endTime);
  if (s && e) return `${s} – ${e}`;
  return s || e || '—';
}

export function isModuleCompleted(mod) {
  if (!mod) return false;
  const pct = Number(mod.progress ?? 0);
  const hasSavedCompleted =
    Array.isArray(mod.learnerProgress) &&
    mod.learnerProgress.some((lp) => lp && (lp.status === 'COMPLETED' || Boolean(lp.completedAt)));
  return Boolean(
    mod.completed === true ||
      mod.progressStatus === 'COMPLETED' ||
      Boolean(mod.completedAt) ||
      hasSavedCompleted ||
      pct >= 100
  );
}

function diffDaysYmd(fromYmd, toYmd) {
  const [y1, m1, d1] = fromYmd.split('-').map(Number);
  const [y2, m2, d2] = toYmd.split('-').map(Number);
  const ms1 = Date.UTC(y1, m1 - 1, d1);
  const ms2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((ms2 - ms1) / 86400000);
}

export function buildModuleScheduleInfo(mod, todayKey = getManilaTodayKey()) {
  const startDate = toDateKey(mod?.dateStarted) || null;
  const deadline = toDateKey(mod?.effectiveDeadline || mod?.dueDate || mod?.dateEnded) || null;
  const completed = isModuleCompleted(mod);
  const progress = Math.min(100, Math.max(0, Math.round(Number(mod?.progress || 0))));

  let durationDays = null;
  let durationLabel = 'Walay naka-set nga duration';
  if (startDate && deadline && deadline >= startDate) {
    durationDays = diffDaysYmd(startDate, deadline) + 1;
    durationLabel = `${durationDays} ${durationDays === 1 ? 'day' : 'days'}`;
  }

  let remainingLabel = 'Walay naka-set nga deadline';
  let remainingTone = 'none';
  if (completed) {
    remainingLabel = 'Completed';
    remainingTone = 'completed';
  } else if (deadline) {
    const diff = diffDaysYmd(todayKey, deadline);
    if (diff < 0) {
      const overdueDays = Math.abs(diff);
      remainingLabel = `Overdue (${overdueDays} ${overdueDays === 1 ? 'day' : 'days'})`;
      remainingTone = 'overdue';
    } else if (diff === 0) {
      remainingLabel = 'Due today';
      remainingTone = 'urgent';
    } else if (diff === 1) {
      remainingLabel = '1 day left';
      remainingTone = 'soon';
    } else {
      remainingLabel = `${diff} days left`;
      remainingTone = diff <= 3 ? 'soon' : 'normal';
    }
  }

  const completionStatus = completed
    ? 'Completed'
    : progress > 0 || mod?.progressStatus === 'IN_PROGRESS'
      ? 'In Progress'
      : 'Not Started';

  return {
    id: mod.id,
    title: mod.title || 'Learning Module',
    strand: mod.learningArea?.name || mod.strand?.name || mod.strand || 'General Curriculum',
    strandCode: mod.learningArea?.code || mod.code || '',
    startDate,
    deadline,
    hasSchedule: Boolean(startDate || deadline),
    durationDays,
    durationLabel,
    remainingLabel,
    remainingTone,
    progress,
    completed,
    completionStatus,
    raw: mod,
  };
}

export function getUpcomingScheduleItems(sessions = [], modules = [], todayKey = getManilaTodayKey()) {
  const items = [];

  for (const s of sessions) {
    if (!s || s.activityType !== 'Learning Session') continue;
    if (s.status !== 'Upcoming' && s.status !== 'Ongoing') continue;
    const startDate = toDateKey(s.startDate || s.date);
    items.push({
      key: `session-${s.id}`,
      category: 'session',
      badgeLabel: s.status === 'Ongoing' ? 'Ongoing Session' : 'Learning Session',
      isOngoing: s.status === 'Ongoing',
      title: s.title,
      date: startDate,
      formattedDate: formatSessionDateRange(s),
      timeText: formatSessionTime(s.startTime, s.endTime),
      venue: s.venue || '',
      sortTime: String(s.startTime || '00:00'),
      to: `/schedule?id=${s.id}`,
    });
  }

  for (const mod of modules) {
    if (!mod || mod.code === 'LS2-MOCK-001') continue;
    if (mod.status && String(mod.status).toUpperCase() !== 'PUBLISHED') continue;
    const info = buildModuleScheduleInfo(mod, todayKey);
    if (info.completed) continue;

    if (info.startDate && info.startDate >= todayKey) {
      items.push({
        key: `mod-start-${mod.id}`,
        category: 'module',
        badgeLabel: 'Module Start',
        isOngoing: false,
        title: info.title,
        date: info.startDate,
        formattedDate: formatDateShort(info.startDate),
        timeText: info.deadline ? `Deadline: ${formatDateShort(info.deadline)}` : info.durationLabel,
        venue: '',
        sortTime: '08:00',
        to: `/modules/${mod.id}`,
      });
    }

    if (info.deadline && info.deadline >= todayKey) {
      items.push({
        key: `mod-due-${mod.id}`,
        category: 'module',
        badgeLabel: info.deadline === todayKey ? 'Due Today' : 'Module Deadline',
        isOngoing: false,
        title: info.title,
        date: info.deadline,
        formattedDate: formatDateShort(info.deadline),
        timeText: info.remainingLabel,
        venue: '',
        sortTime: '23:59',
        to: `/modules/${mod.id}`,
      });
    }
  }

  return items.sort((a, b) => {
    if (a.isOngoing && !b.isOngoing) return -1;
    if (b.isOngoing && !a.isOngoing) return 1;
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return a.sortTime.localeCompare(b.sortTime);
  });
}
