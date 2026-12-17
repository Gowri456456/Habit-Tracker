import type { Habit, HabitFrequency, HabitStreakStats } from '../types/habit';

export const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
export const WEEKDAY_LETTER = ['S', 'M', 'T', 'W', 'T', 'F', 'S'] as const;

export function toDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0, 0);
}

export function addDays(dateKey: string, delta: number): string {
  const dt = parseDateKey(dateKey);
  dt.setDate(dt.getDate() + delta);
  return toDateKey(dt);
}

export function getDayOfWeek(dateKey: string): number {
  return parseDateKey(dateKey).getDay();
}

export function formatReadableDate(dateKey: string): string {
  const dt = parseDateKey(dateKey);
  return dt.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function formatTime12h(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${mStr} ${period}`;
}

export function getCurrentHHMM(now = new Date()): string {
  const h = String(now.getHours()).padStart(2, '0');
  const m = String(now.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

export function getTargetDaysForFrequency(frequency: HabitFrequency, customDays?: number[]): number[] {
  switch (frequency) {
    case 'daily':
      return [0, 1, 2, 3, 4, 5, 6];
    case 'weekdays':
      return [1, 2, 3, 4, 5];
    case 'weekends':
      return [0, 6];
    case 'custom': {
      const cleaned = Array.from(new Set((customDays ?? [1, 3, 5]).filter((d) => d >= 0 && d <= 6))).sort(
        (a, b) => a - b,
      );
      return cleaned.length > 0 ? cleaned : [1, 3, 5];
    }
  }
}

export function formatScheduleLabel(frequency: HabitFrequency, targetDays: number[]): string {
  if (frequency === 'daily' || targetDays.length === 7) return 'Daily';
  if (frequency === 'weekdays') return 'Weekdays';
  if (frequency === 'weekends') return 'Weekends';
  return targetDays
    .slice()
    .sort((a, b) => a - b)
    .map((d) => WEEKDAY_SHORT[d])
    .join(', ');
}

export function isHabitScheduledOnDate(habit: Pick<Habit, 'targetDays'>, dateKey: string): boolean {
  const dow = getDayOfWeek(dateKey);
  return habit.targetDays.includes(dow);
}

export function getRollingDaysKeys(count: number, endDateKey: string): string[] {
  const keys: string[] = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    keys.push(addDays(endDateKey, -i));
  }
  return keys;
}

export function getWeekMondayToSunday(anchorDateKey: string): string[] {
  const anchor = parseDateKey(anchorDateKey);
  const dow = anchor.getDay();
  const diffToMonday = dow === 0 ? -6 : 1 - dow;
  const mondayKey = addDays(anchorDateKey, diffToMonday);
  return Array.from({ length: 7 }, (_, i) => addDays(mondayKey, i));
}

export function calculateHabitStats(
  habit: Habit,
  checkedDateKeys: Set<string>,
  todayKey: string,
): HabitStreakStats {
  const totalCheckins = checkedDateKeys.size;

  // Current streak: walk backwards from todayKey (up to 365 days).
  // If today is scheduled and not checked in yet, start from yesterday so active streaks stay alive during the day.
  let currentStreak = 0;
  let cursor = todayKey;
  const todayScheduled = isHabitScheduledOnDate(habit, todayKey);
  if (todayScheduled && !checkedDateKeys.has(todayKey)) {
    cursor = addDays(todayKey, -1);
  }

  for (let i = 0; i < 365; i += 1) {
    const scheduled = isHabitScheduledOnDate(habit, cursor);
    const checked = checkedDateKeys.has(cursor);
    if (scheduled) {
      if (checked) {
        currentStreak += 1;
      } else {
        break;
      }
    } else if (checked) {
      // Bonus check-in on an off-day counts toward streak
      currentStreak += 1;
    }
    cursor = addDays(cursor, -1);
  }

  // Best streak over the past 180 days (or since earliest check-in)
  const sortedDates = Array.from(checkedDateKeys).sort();
  let startScan = addDays(todayKey, -179);
  if (sortedDates.length > 0 && sortedDates[0] < startScan) {
    startScan = sortedDates[0];
  }

  let bestStreak = 0;
  let running = 0;
  let scan = startScan;
  for (let i = 0; i < 730; i += 1) {
    if (scan > todayKey) break;
    const scheduled = isHabitScheduledOnDate(habit, scan);
    const checked = checkedDateKeys.has(scan);
    if (scheduled) {
      if (checked) {
        running += 1;
        if (running > bestStreak) bestStreak = running;
      } else {
        running = 0;
      }
    } else if (checked) {
      running += 1;
      if (running > bestStreak) bestStreak = running;
    }
    scan = addDays(scan, 1);
  }

  // 30-day completion rate on scheduled days
  const last30 = getRollingDaysKeys(30, todayKey);
  let scheduled30 = 0;
  let completed30 = 0;
  for (const key of last30) {
    if (isHabitScheduledOnDate(habit, key)) {
      scheduled30 += 1;
      if (checkedDateKeys.has(key)) completed30 += 1;
    }
  }
  const rate30d = scheduled30 > 0 ? Math.round((completed30 / scheduled30) * 100) : 0;

  return {
    currentStreak,
    bestStreak: Math.max(bestStreak, currentStreak),
    totalCheckins,
    rate30d,
  };
}

export function isTimeInQuietHours(hhmm: string, quietStart: string, quietEnd: string): boolean {
  if (quietStart === quietEnd) return false;
  if (quietStart < quietEnd) {
    return hhmm >= quietStart && hhmm < quietEnd;
  }
  // Overnight quiet hours (e.g., 22:00 -> 07:00)
  return hhmm >= quietStart || hhmm < quietEnd;
}
