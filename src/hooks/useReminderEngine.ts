import { useCallback, useEffect, useRef, useState } from 'react';
import type { Checkin, Habit, UserProfile } from '../types/habit';
import {
  formatTime12h,
  getCurrentHHMM,
  isHabitScheduledOnDate,
  isTimeInQuietHours,
  toDateKey,
} from '../utils/streaks';

export type NotificationPermissionState = 'default' | 'granted' | 'denied' | 'unsupported';

export interface ActiveReminderAlert {
  id: string;
  habitId: string;
  title: string;
  category: string;
  reminderTime: string;
  isTest?: boolean;
}

function playGentleChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.14);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.08, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.4);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.42);
  } catch {
    // Ignore audio context restrictions
  }
}

export function useReminderEngine(params: {
  habits: Habit[];
  checkinMap: Map<string, Checkin>;
  profile: UserProfile | null;
}) {
  const { habits, checkinMap, profile } = params;

  const [permission, setPermission] = useState<NotificationPermissionState>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission;
  });

  const [alerts, setAlerts] = useState<ActiveReminderAlert[]>([]);
  const snoozedUntilRef = useRef<Map<string, number>>(new Map());
  const firedTodayRef = useRef<Set<string>>(new Set());
  const lastDateRef = useRef<string>(toDateKey(new Date()));

  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setPermission(Notification.permission);
    }
  }, []);

  const requestPermission = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setPermission('unsupported');
      return 'unsupported' as const;
    }
    try {
      const res = await Notification.requestPermission();
      setPermission(res);
      return res;
    } catch {
      return permission;
    }
  }, [permission]);

  const dispatchReminder = useCallback(
    (alert: ActiveReminderAlert) => {
      setAlerts((prev) => {
        if (prev.some((a) => a.id === alert.id)) return prev;
        return [alert, ...prev].slice(0, 4);
      });
      playGentleChime();

      if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
        try {
          new Notification(
            alert.isTest ? 'Habit Tracker — Test Reminder' : `Habit Reminder: ${alert.title}`,
            {
              body: `${alert.category} · Scheduled for ${formatTime12h(alert.reminderTime)}. Tap to log your daily check-in.`,
              tag: alert.habitId,
            },
          );
        } catch {
          // Notification constructor may be blocked in restricted iframe contexts; in-app alert remains visible
        }
      }
    },
    [],
  );

  const sendTestReminder = useCallback(
    (habit?: Habit) => {
      const sample = habit ?? habits.find((h) => !h.archived);
      const nowHHMM = getCurrentHHMM();
      dispatchReminder({
        id: `test_${Date.now()}`,
        habitId: sample?.id ?? 'test_habit',
        title: sample?.title ?? 'Drink 500ml water after waking',
        category: sample?.category ?? 'Health',
        reminderTime: sample?.reminderTime ?? nowHHMM,
        isTest: true,
      });
    },
    [habits, dispatchReminder],
  );

  const dismissAlert = useCallback((alertId: string) => {
    setAlerts((prev) => prev.filter((a) => a.id !== alertId));
  }, []);

  const snoozeAlert = useCallback((alertId: string, habitId: string, minutes = 15) => {
    snoozedUntilRef.current.set(habitId, Date.now() + minutes * 60_000);
    setAlerts((prev) => prev.filter((a) => a.id !== alertId));
  }, []);

  // Poll local clock every 15 seconds to trigger due habit reminders
  useEffect(() => {
    const globalEnabled = profile?.remindersEnabled ?? true;
    if (!globalEnabled) return;

    const checkSchedule = () => {
      const now = new Date();
      const todayKey = toDateKey(now);
      if (lastDateRef.current !== todayKey) {
        firedTodayRef.current.clear();
        snoozedUntilRef.current.clear();
        lastDateRef.current = todayKey;
      }

      const currentHHMM = getCurrentHHMM(now);
      const quietStart = profile?.quietHoursStart ?? '22:00';
      const quietEnd = profile?.quietHoursEnd ?? '07:00';
      if (isTimeInQuietHours(currentHHMM, quietStart, quietEnd)) {
        return;
      }

      for (const habit of habits) {
        if (habit.archived || !habit.reminderEnabled) continue;
        if (!isHabitScheduledOnDate(habit, todayKey)) continue;

        const checkinId = `${habit.id}_${todayKey}`;
        if (checkinMap.has(checkinId)) continue;

        const snoozeUntil = snoozedUntilRef.current.get(habit.id);
        if (snoozeUntil && Date.now() < snoozeUntil) continue;

        // Trigger when the current minute matches the scheduled reminder time
        // or when a snooze has just expired after the scheduled time
        const fireKey = `${habit.id}_${todayKey}_${habit.reminderTime}`;
        const snoozeExpired = Boolean(snoozeUntil && Date.now() >= snoozeUntil);

        if ((habit.reminderTime === currentHHMM && !firedTodayRef.current.has(fireKey)) || snoozeExpired) {
          firedTodayRef.current.add(fireKey);
          snoozedUntilRef.current.delete(habit.id);
          dispatchReminder({
            id: `${habit.id}_${Date.now()}`,
            habitId: habit.id,
            title: habit.title,
            category: habit.category,
            reminderTime: habit.reminderTime,
          });
        }
      }
    };

    checkSchedule();
    const timer = window.setInterval(checkSchedule, 15_000);
    return () => window.clearInterval(timer);
  }, [habits, checkinMap, profile, dispatchReminder]);

  return {
    permission,
    alerts,
    requestPermission,
    sendTestReminder,
    dismissAlert,
    snoozeAlert,
  };
}
