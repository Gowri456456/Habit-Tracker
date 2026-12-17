import React, { useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Flame, Minus } from 'lucide-react';
import type { Checkin, Habit, HabitStreakStats } from '../types/habit';
import {
  addDays,
  formatReadableDate,
  getWeekMondayToSunday,
  isHabitScheduledOnDate,
  parseDateKey,
  WEEKDAY_SHORT,
} from '../utils/streaks';

interface WeeklyGridViewProps {
  habits: Habit[];
  checkinMap: Map<string, Checkin>;
  statsByHabit: Map<string, HabitStreakStats>;
  todayKey: string;
  onToggleCheckin: (habitId: string, dateKey: string) => Promise<void>;
  onOpenNewHabit: () => void;
}

export function WeeklyGridView({
  habits,
  checkinMap,
  statsByHabit,
  todayKey,
  onToggleCheckin,
  onOpenNewHabit,
}: WeeklyGridViewProps) {
  const [weekOffset, setWeekOffset] = useState(0);

  const weekDays = useMemo(() => {
    const anchor = addDays(todayKey, weekOffset * 7);
    return getWeekMondayToSunday(anchor);
  }, [todayKey, weekOffset]);

  const weekRangeLabel = `${formatReadableDate(weekDays[0])} – ${formatReadableDate(weekDays[6])}`;

  if (habits.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
        <h3 className="text-base font-semibold text-slate-900">No habits to display yet</h3>
        <p className="text-sm text-slate-600 mt-1.5">
          Create your first habit to inspect weekly completion consistency across Monday through Sunday.
        </p>
        <button
          type="button"
          onClick={onOpenNewHabit}
          className="mt-5 px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 transition-colors"
        >
          Create Habit
        </button>
      </div>
    );
  }

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="px-4 sm:px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Weekly Check-In Matrix</h2>
          <p className="text-xs font-mono tabular-nums text-slate-500 mt-0.5">{weekRangeLabel}</p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setWeekOffset((w) => w - 1)}
            aria-label="Previous week"
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setWeekOffset(0)}
            disabled={weekOffset === 0}
            className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-40 transition-colors whitespace-nowrap"
          >
            This Week
          </button>
          <button
            type="button"
            onClick={() => setWeekOffset((w) => Math.min(0, w + 1))}
            disabled={weekOffset >= 0}
            aria-label="Next week"
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-40 transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[680px]">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/70">
              <th className="py-3 px-4 sm:px-6 text-xs font-medium text-slate-500">Habit</th>
              {weekDays.map((dateKey) => {
                const dt = parseDateKey(dateKey);
                const isToday = dateKey === todayKey;
                return (
                  <th key={dateKey} className="py-3 px-2 text-center w-14">
                    <div className={`text-[11px] font-medium ${isToday ? 'text-red-700' : 'text-slate-500'}`}>
                      {WEEKDAY_SHORT[dt.getDay()]}
                    </div>
                    <div
                      className={`text-xs font-mono tabular-nums mt-0.5 ${
                        isToday ? 'font-bold text-red-700' : 'text-slate-700'
                      }`}
                    >
                      {dt.getDate()}
                    </div>
                  </th>
                );
              })}
              <th className="py-3 px-4 text-right text-xs font-medium text-slate-500 w-24">Streak</th>
              <th className="py-3 px-4 sm:pr-6 text-right text-xs font-medium text-slate-500 w-20">Week</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {habits.map((habit) => {
              const stats = statsByHabit.get(habit.id);
              let scheduledThisWeek = 0;
              let doneThisWeek = 0;

              for (const dk of weekDays) {
                if (dk <= todayKey && isHabitScheduledOnDate(habit, dk)) {
                  scheduledThisWeek += 1;
                  if (checkinMap.has(`${habit.id}_${dk}`)) doneThisWeek += 1;
                }
              }
              const weekPct =
                scheduledThisWeek > 0 ? Math.round((doneThisWeek / scheduledThisWeek) * 100) : 0;

              return (
                <tr key={habit.id} className="hover:bg-slate-50/60 transition-colors">
                  <td className="py-3 px-4 sm:px-6">
                    <div className="text-sm font-medium text-slate-900 truncate max-w-[220px]">
                      {habit.title}
                    </div>
                    <div className="text-xs text-slate-500">{habit.category}</div>
                  </td>

                  {weekDays.map((dateKey) => {
                    const scheduled = isHabitScheduledOnDate(habit, dateKey);
                    const checked = checkinMap.has(`${habit.id}_${dateKey}`);
                    const isFuture = dateKey > todayKey;

                    return (
                      <td key={dateKey} className="py-2 px-1 text-center">
                        <button
                          type="button"
                          disabled={isFuture}
                          onClick={() => void onToggleCheckin(habit.id, dateKey)}
                          aria-label={`${habit.title} on ${dateKey}: ${checked ? 'Done' : scheduled ? 'Not done' : 'Rest day'}`}
                          className={`w-9 h-9 mx-auto rounded-lg border flex items-center justify-center transition-colors disabled:opacity-30 ${
                            checked
                              ? 'bg-red-600 border-red-600 text-white'
                              : scheduled
                                ? 'bg-white border-slate-300 text-slate-300 hover:border-red-600'
                                : 'bg-slate-50 border-slate-200/80 text-slate-300 hover:border-slate-300'
                          }`}
                        >
                          {checked ? (
                            <Check className="w-4 h-4 stroke-[2.5]" />
                          ) : !scheduled ? (
                            <Minus className="w-3.5 h-3.5" />
                          ) : null}
                        </button>
                      </td>
                    );
                  })}

                  <td className="py-3 px-4 text-right">
                    <span className="inline-flex items-center justify-end gap-1 text-sm font-mono font-semibold tabular-nums text-slate-900">
                      <Flame
                        className={`w-3.5 h-3.5 ${
                          (stats?.currentStreak ?? 0) > 0 ? 'text-amber-600' : 'text-slate-300'
                        }`}
                      />
                      {stats?.currentStreak ?? 0}d
                    </span>
                  </td>

                  <td className="py-3 px-4 sm:pr-6 text-right text-sm font-mono tabular-nums text-slate-700">
                    {weekPct}%
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
