import React, { useMemo } from 'react';
import { Flame } from 'lucide-react';
import type { Checkin, Habit, HabitStreakStats } from '../types/habit';
import {
  formatReadableDate,
  getRollingDaysKeys,
  isHabitScheduledOnDate,
} from '../utils/streaks';

interface AnalyticsViewProps {
  habits: Habit[];
  checkins: Checkin[];
  checkinMap: Map<string, Checkin>;
  statsByHabit: Map<string, HabitStreakStats>;
  todayKey: string;
}

export function AnalyticsView({
  habits,
  checkins,
  checkinMap,
  statsByHabit,
  todayKey,
}: AnalyticsViewProps) {
  // 12 weeks (84 days) ending today
  const last84Days = useMemo(() => getRollingDaysKeys(84, todayKey), [todayKey]);

  const heatmapWeeks = useMemo(() => {
    const weeks: string[][] = [];
    for (let i = 0; i < last84Days.length; i += 7) {
      weeks.push(last84Days.slice(i, i + 7));
    }
    return weeks;
  }, [last84Days]);

  const habitTitleMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const h of habits) m.set(h.id, h.title);
    return m;
  }, [habits]);

  const recentNotes = useMemo(() => {
    return checkins
      .filter((c) => c.note && c.note.trim().length > 0)
      .slice()
      .sort((a, b) => b.dateKey.localeCompare(a.dateKey))
      .slice(0, 8);
  }, [checkins]);

  const sortedByStreak = useMemo(() => {
    return habits.slice().sort((a, b) => {
      const sa = statsByHabit.get(a.id)?.currentStreak ?? 0;
      const sb = statsByHabit.get(b.id)?.currentStreak ?? 0;
      return sb - sa;
    });
  }, [habits, statsByHabit]);

  return (
    <div className="space-y-5">
      {/* 12-Week Activity Heatmap */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">12-Week Consistency Heatmap</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Daily completion intensity across your active habits over the past 84 days
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
            <span>Less</span>
            <span className="w-3 h-3 rounded-[3px] bg-slate-100 border border-slate-200" />
            <span className="w-3 h-3 rounded-[3px] bg-red-200" />
            <span className="w-3 h-3 rounded-[3px] bg-red-400" />
            <span className="w-3 h-3 rounded-[3px] bg-red-600" />
            <span className="w-3 h-3 rounded-[3px] bg-red-800" />
            <span>More</span>
          </div>
        </div>

        <div className="overflow-x-auto pb-1">
          <div className="inline-grid grid-flow-col gap-1.5">
            {heatmapWeeks.map((week, wIdx) => (
              <div key={wIdx} className="grid grid-rows-7 gap-1.5">
                {week.map((dateKey) => {
                  const scheduled = habits.filter((h) => isHabitScheduledOnDate(h, dateKey)).length;
                  const completed = habits.filter((h) => checkinMap.has(`${h.id}_${dateKey}`)).length;
                  const ratio = scheduled > 0 ? completed / scheduled : completed > 0 ? 1 : 0;

                  let cellClass = 'bg-slate-100 border border-slate-200/60';
                  if (completed > 0) {
                    if (ratio >= 0.99) cellClass = 'bg-red-800';
                    else if (ratio >= 0.66) cellClass = 'bg-red-600';
                    else if (ratio >= 0.33) cellClass = 'bg-red-400';
                    else cellClass = 'bg-red-200';
                  }

                  return (
                    <div
                      key={dateKey}
                      title={`${formatReadableDate(dateKey)}: ${completed} of ${scheduled} completed`}
                      className={`w-4 h-4 sm:w-5 sm:h-5 rounded-[4px] ${cellClass} transition-colors`}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Streak Counters Breakdown Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h3 className="text-base font-semibold text-slate-900">Streak Counters &amp; 30-Day Rates</h3>
        </div>

        {sortedByStreak.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-slate-500">
            Create habits and log check-ins to see your streak analytics.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70">
                  <th className="py-3 px-6 text-xs font-medium text-slate-500">Habit</th>
                  <th className="py-3 px-4 text-right text-xs font-medium text-slate-500">Current Streak</th>
                  <th className="py-3 px-4 text-right text-xs font-medium text-slate-500">Best Streak</th>
                  <th className="py-3 px-4 text-right text-xs font-medium text-slate-500">30-Day Rate</th>
                  <th className="py-3 px-6 text-right text-xs font-medium text-slate-500">Total Check-Ins</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sortedByStreak.map((habit) => {
                  const s = statsByHabit.get(habit.id) ?? {
                    currentStreak: 0,
                    bestStreak: 0,
                    totalCheckins: 0,
                    rate30d: 0,
                  };
                  return (
                    <tr key={habit.id} className="hover:bg-slate-50/60">
                      <td className="py-3.5 px-6">
                        <div className="text-sm font-medium text-slate-900">{habit.title}</div>
                        <div className="text-xs text-slate-500">{habit.category}</div>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <span className="inline-flex items-center justify-end gap-1 text-sm font-mono font-semibold tabular-nums text-slate-900">
                          <Flame
                            className={`w-3.5 h-3.5 ${
                              s.currentStreak > 0 ? 'text-amber-600' : 'text-slate-300'
                            }`}
                          />
                          {s.currentStreak}d
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right text-sm font-mono tabular-nums text-slate-700">
                        {s.bestStreak}d
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-2 justify-end">
                          <div className="w-16 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-red-600 rounded-full"
                              style={{ width: `${s.rate30d}%` }}
                            />
                          </div>
                          <span className="text-xs font-mono tabular-nums text-slate-700 w-9 text-right">
                            {s.rate30d}%
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-6 text-right text-sm font-mono tabular-nums text-slate-700">
                        {s.totalCheckins}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Recent Reflection Notes */}
      {recentNotes.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h3 className="text-base font-semibold text-slate-900">Recent Check-In Notes</h3>
          </div>
          <ul className="divide-y divide-slate-100">
            {recentNotes.map((c) => (
              <li key={c.id} className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span className="text-sm font-medium text-slate-900">
                    {habitTitleMap.get(c.habitId) ?? 'Habit'}
                  </span>
                  <p className="text-sm text-slate-600 mt-0.5">&ldquo;{c.note}&rdquo;</p>
                </div>
                <span className="text-xs font-mono tabular-nums text-slate-400 shrink-0">
                  {formatReadableDate(c.dateKey)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
