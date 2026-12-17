import React from 'react';
import type { User } from 'firebase/auth';
import { Bell, Check, LogOut } from 'lucide-react';
import type { Checkin, Habit } from '../types/habit';
import {
  formatTime12h,
  getCurrentHHMM,
  isHabitScheduledOnDate,
} from '../utils/streaks';

interface RightRailProps {
  user: User;
  habits: Habit[];
  checkinMap: Map<string, Checkin>;
  todayKey: string;
  onLogout: () => Promise<void>;
  onToggleCheckin: (habitId: string, dateKey: string) => Promise<void>;
  onNavigateReminders: () => void;
}

export function RightRail({
  user,
  habits,
  checkinMap,
  todayKey,
  onLogout,
  onToggleCheckin,
  onNavigateReminders,
}: RightRailProps) {
  const scheduledToday = habits.filter((h) => isHabitScheduledOnDate(h, todayKey));
  const completedToday = scheduledToday.filter((h) => checkinMap.has(`${h.id}_${todayKey}`));
  const pct =
    scheduledToday.length > 0
      ? Math.round((completedToday.length / scheduledToday.length) * 100)
      : 0;

  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (pct / 100) * circumference;

  const nowHHMM = getCurrentHHMM();
  const upcomingReminders = scheduledToday
    .filter((h) => h.reminderEnabled && !checkinMap.has(`${h.id}_${todayKey}`))
    .slice()
    .sort((a, b) => a.reminderTime.localeCompare(b.reminderTime))
    .slice(0, 5);

  return (
    <aside className="space-y-5">
      {/* Today's Progress Ring */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Today’s Progress</h2>
            <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
              {completedToday.length} / {scheduledToday.length}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {scheduledToday.length === 0
                ? 'No habits scheduled today'
                : completedToday.length === scheduledToday.length
                  ? 'All scheduled habits complete'
                  : `${scheduledToday.length - completedToday.length} remaining today`}
            </p>
          </div>

          <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
            <svg className="w-24 h-24 -rotate-90" viewBox="0 0 96 96" aria-hidden="true">
              <circle
                cx="48"
                cy="48"
                r={radius}
                fill="none"
                stroke="#e2e8f0"
                strokeWidth="8"
              />
              <circle
                cx="48"
                cy="48"
                r={radius}
                fill="none"
                stroke="#dc2626"
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                className="transition-all duration-300"
              />
            </svg>
            <span className="absolute text-sm font-bold font-mono tabular-nums text-slate-900">
              {pct}%
            </span>
          </div>
        </div>
      </div>

      {/* Upcoming Reminders Today */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">Pending Reminders</h3>
          <button
            type="button"
            onClick={onNavigateReminders}
            className="text-xs font-medium text-red-700 hover:text-red-800 whitespace-nowrap"
          >
            Manage
          </button>
        </div>

        {upcomingReminders.length === 0 ? (
          <div className="px-5 py-6 text-xs text-slate-500">
            {scheduledToday.length > 0 && completedToday.length === scheduledToday.length
              ? 'You are all caught up on today’s reminders.'
              : 'No pending habit reminders left for today.'}
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {upcomingReminders.map((habit) => {
              const isPastDue = habit.reminderTime <= nowHHMM;
              return (
                <li key={habit.id} className="px-5 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 truncate">
                      {habit.title}
                    </div>
                    <div className="flex items-center gap-1.5 text-xs font-mono tabular-nums mt-0.5">
                      <Bell className={`w-3 h-3 ${isPastDue ? 'text-amber-600' : 'text-slate-400'}`} />
                      <span className={isPastDue ? 'text-amber-700 font-medium' : 'text-slate-500'}>
                        {formatTime12h(habit.reminderTime)}
                        {isPastDue ? ' · Due' : ''}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void onToggleCheckin(habit.id, todayKey)}
                    aria-label={`Complete ${habit.title}`}
                    className="min-h-[36px] min-w-[36px] rounded-lg border border-slate-200 text-slate-600 hover:border-red-600 hover:text-red-700 flex items-center justify-center shrink-0 transition-colors"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Account Summary */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-sm font-medium text-slate-900 truncate">
            {user.displayName || 'Account'}
          </div>
          <div className="text-xs text-slate-500 truncate">{user.email}</div>
        </div>
        <button
          type="button"
          onClick={() => void onLogout()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign out
        </button>
      </div>
    </aside>
  );
}
