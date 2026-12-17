import React, { useState } from 'react';
import { Bell, BellOff, Check, Clock, Send } from 'lucide-react';
import type { NotificationPermissionState } from '../hooks/useReminderEngine';
import type { Checkin, Habit, UserProfile } from '../types/habit';
import {
  formatScheduleLabel,
  formatTime12h,
  isHabitScheduledOnDate,
} from '../utils/streaks';

interface RemindersViewProps {
  habits: Habit[];
  checkinMap: Map<string, Checkin>;
  todayKey: string;
  profile: UserProfile | null;
  permission: NotificationPermissionState;
  onRequestPermission: () => Promise<NotificationPermissionState>;
  onSendTestReminder: (habit?: Habit) => void;
  onUpdateHabitReminder: (habitId: string, enabled: boolean, time: string) => Promise<void>;
  onUpdateProfileReminders: (enabled: boolean, quietStart: string, quietEnd: string) => Promise<void>;
  onToggleCheckin: (habitId: string, dateKey: string) => Promise<void>;
}

export function RemindersView({
  habits,
  checkinMap,
  todayKey,
  profile,
  permission,
  onRequestPermission,
  onSendTestReminder,
  onUpdateHabitReminder,
  onUpdateProfileReminders,
  onToggleCheckin,
}: RemindersViewProps) {
  const [quietStart, setQuietStart] = useState(profile?.quietHoursStart ?? '22:00');
  const [quietEnd, setQuietEnd] = useState(profile?.quietHoursEnd ?? '07:00');
  const [savingGlobal, setSavingGlobal] = useState(false);

  const globalEnabled = profile?.remindersEnabled ?? true;

  const sortedHabits = habits
    .slice()
    .sort((a, b) => a.reminderTime.localeCompare(b.reminderTime));

  const handleGlobalToggle = async () => {
    setSavingGlobal(true);
    try {
      await onUpdateProfileReminders(!globalEnabled, quietStart, quietEnd);
    } finally {
      setSavingGlobal(false);
    }
  };

  const handleSaveQuietHours = async () => {
    setSavingGlobal(true);
    try {
      await onUpdateProfileReminders(globalEnabled, quietStart, quietEnd);
    } finally {
      setSavingGlobal(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Browser Permission & Test Reminder Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Reminder Notifications</h2>
            <p className="text-sm text-slate-600 mt-1">
              {permission === 'granted'
                ? 'Browser notifications are enabled. You will receive desktop and in-app alerts at each habit’s scheduled time.'
                : permission === 'denied'
                  ? 'Browser notifications are blocked in browser settings. In-app reminder banners remain active while this tab is open.'
                  : permission === 'unsupported'
                    ? 'This browser does not support desktop notifications. In-app reminder alerts remain active.'
                    : 'Enable browser notifications to receive timely desktop alerts when a habit check-in is due.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {permission === 'default' && (
              <button
                type="button"
                onClick={() => void onRequestPermission()}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 transition-colors whitespace-nowrap"
              >
                <Bell className="w-4 h-4" />
                Enable Browser Alerts
              </button>
            )}
            <button
              type="button"
              onClick={() => onSendTestReminder()}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-800 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap"
            >
              <Send className="w-4 h-4" />
              Send Test Reminder
            </button>
          </div>
        </div>

        <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              role="switch"
              aria-checked={globalEnabled}
              disabled={savingGlobal}
              onClick={() => void handleGlobalToggle()}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                globalEnabled ? 'bg-red-600' : 'bg-slate-300'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
                  globalEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
            <span className="text-sm font-medium text-slate-800">
              {globalEnabled ? 'Reminders active' : 'All reminders paused'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
            <span>Quiet hours</span>
            <input
              type="time"
              aria-label="Quiet hours start"
              value={quietStart}
              onChange={(e) => setQuietStart(e.target.value)}
              className="px-2.5 py-1.5 font-mono tabular-nums text-slate-900 border border-slate-300 rounded-md"
            />
            <span>to</span>
            <input
              type="time"
              aria-label="Quiet hours end"
              value={quietEnd}
              onChange={(e) => setQuietEnd(e.target.value)}
              className="px-2.5 py-1.5 font-mono tabular-nums text-slate-900 border border-slate-300 rounded-md"
            />
            <button
              type="button"
              disabled={savingGlobal}
              onClick={() => void handleSaveQuietHours()}
              className="px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              Save Quiet Hours
            </button>
          </div>
        </div>
      </div>

      {/* Per-Habit Reminder Schedule List */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">
            Habit Reminder Schedule ({sortedHabits.filter((h) => h.reminderEnabled).length} active)
          </h3>
          <span className="text-xs text-slate-500">Ordered by time of day</span>
        </div>

        {sortedHabits.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-slate-500">
            Add a habit to configure its daily reminder schedule.
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {sortedHabits.map((habit) => {
              const scheduledToday = isHabitScheduledOnDate(habit, todayKey);
              const doneToday = checkinMap.has(`${habit.id}_${todayKey}`);

              return (
                <li
                  key={habit.id}
                  className="px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2.5">
                      {habit.reminderEnabled ? (
                        <Bell className="w-4 h-4 text-red-700 shrink-0" />
                      ) : (
                        <BellOff className="w-4 h-4 text-slate-400 shrink-0" />
                      )}
                      <span className="text-sm font-medium text-slate-900 truncate">
                        {habit.title}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 mt-1 ml-6.5 flex flex-wrap items-center gap-2">
                      <span>{habit.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatScheduleLabel(habit.frequency, habit.targetDays)}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {doneToday
                          ? 'Completed today'
                          : scheduledToday
                            ? 'Pending today'
                            : 'Not scheduled today'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 ml-6.5 sm:ml-0 shrink-0">
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      <input
                        type="time"
                        aria-label={`Reminder time for ${habit.title}`}
                        value={habit.reminderTime}
                        onChange={(e) => {
                          if (e.target.value) {
                            void onUpdateHabitReminder(habit.id, habit.reminderEnabled, e.target.value);
                          }
                        }}
                        className="px-2.5 py-1.5 text-xs font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-600"
                      />
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-label={`Toggle reminder for ${habit.title}`}
                      aria-checked={habit.reminderEnabled}
                      onClick={() =>
                        void onUpdateHabitReminder(habit.id, !habit.reminderEnabled, habit.reminderTime)
                      }
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                        habit.reminderEnabled ? 'bg-red-600' : 'bg-slate-300'
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
                          habit.reminderEnabled ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>

                    {scheduledToday && !doneToday ? (
                      <button
                        type="button"
                        onClick={() => void onToggleCheckin(habit.id, todayKey)}
                        className="px-3 py-1.5 text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 transition-colors whitespace-nowrap"
                      >
                        Check in
                      </button>
                    ) : doneToday ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-red-700 w-[72px] justify-end">
                        <Check className="w-3.5 h-3.5" />
                        Done
                      </span>
                    ) : (
                      <span className="text-xs text-slate-400 w-[72px] text-right font-mono tabular-nums">
                        {formatTime12h(habit.reminderTime)}
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
