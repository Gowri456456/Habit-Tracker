import React, { useMemo, useState } from 'react';
import {
  Archive,
  Bell,
  Check,
  Flame,
  MessageSquare,
  Pencil,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  HABIT_CATEGORIES,
  MAX_NOTE_LENGTH,
  type Checkin,
  type Habit,
  type HabitAccent,
  type HabitCategory,
  type HabitStreakStats,
} from '../types/habit';
import {
  formatReadableDate,
  formatScheduleLabel,
  formatTime12h,
  getRollingDaysKeys,
  isHabitScheduledOnDate,
  parseDateKey,
  WEEKDAY_LETTER,
} from '../utils/streaks';

interface TodayCheckinsViewProps {
  habits: Habit[];
  archivedHabits: Habit[];
  checkinMap: Map<string, Checkin>;
  statsByHabit: Map<string, HabitStreakStats>;
  todayKey: string;
  selectedDateKey: string;
  onSelectDateKey: (dateKey: string) => void;
  dataLoading: boolean;
  seeding: boolean;
  onToggleCheckin: (habitId: string, dateKey: string) => Promise<void>;
  onUpdateCheckinNote: (checkinId: string, note: string) => Promise<void>;
  onOpenNewHabit: () => void;
  onEditHabit: (habit: Habit) => void;
  onToggleArchive: (habitId: string, archived: boolean) => Promise<void>;
  onDeleteHabit: (habitId: string) => Promise<void>;
  onSeedStarterHabits: () => Promise<void>;
}

const ACCENT_CHECK_STYLES: Record<HabitAccent, { activeBg: string; border: string; text: string }> = {
  teal: { activeBg: 'bg-red-600 border-red-600 text-white', border: 'border-slate-300 hover:border-red-600', text: 'text-red-700' },
  blue: { activeBg: 'bg-blue-600 border-blue-600 text-white', border: 'border-slate-300 hover:border-blue-600', text: 'text-blue-700' },
  amber: { activeBg: 'bg-amber-600 border-amber-600 text-white', border: 'border-slate-300 hover:border-amber-600', text: 'text-amber-700' },
  rose: { activeBg: 'bg-red-600 border-red-600 text-white', border: 'border-slate-300 hover:border-red-600', text: 'text-red-700' },
  violet: { activeBg: 'bg-violet-600 border-violet-600 text-white', border: 'border-slate-300 hover:border-violet-600', text: 'text-violet-700' },
  slate: { activeBg: 'bg-slate-800 border-slate-800 text-white', border: 'border-slate-300 hover:border-slate-700', text: 'text-slate-700' },
};

export function TodayCheckinsView({
  habits,
  archivedHabits,
  checkinMap,
  statsByHabit,
  todayKey,
  selectedDateKey,
  onSelectDateKey,
  dataLoading,
  seeding,
  onToggleCheckin,
  onUpdateCheckinNote,
  onOpenNewHabit,
  onEditHabit,
  onToggleArchive,
  onDeleteHabit,
  onSeedStarterHabits,
}: TodayCheckinsViewProps) {
  const [scope, setScope] = useState<'scheduled' | 'all' | 'archived'>('scheduled');
  const [categoryFilter, setCategoryFilter] = useState<'All' | HabitCategory>('All');
  const [editingNoteFor, setEditingNoteFor] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const rolling7Days = useMemo(() => getRollingDaysKeys(7, todayKey), [todayKey]);

  const filteredHabits = useMemo(() => {
    const base = scope === 'archived' ? archivedHabits : habits;
    return base.filter((habit) => {
      if (categoryFilter !== 'All' && habit.category !== categoryFilter) return false;
      if (scope === 'scheduled') {
        return isHabitScheduledOnDate(habit, selectedDateKey);
      }
      return true;
    });
  }, [scope, habits, archivedHabits, categoryFilter, selectedDateKey]);

  const openNoteEditor = (checkin: Checkin) => {
    setEditingNoteFor(checkin.id);
    setNoteDraft(checkin.note || '');
  };

  const saveNote = async (checkinId: string) => {
    await onUpdateCheckinNote(checkinId, noteDraft);
    setEditingNoteFor(null);
  };

  if (dataLoading) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="h-14 bg-slate-100 rounded-lg animate-pulse" />
        <div className="h-16 bg-slate-100 rounded-lg animate-pulse" />
        <div className="h-16 bg-slate-100 rounded-lg animate-pulse" />
        <div className="h-16 bg-slate-100 rounded-lg animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* 7-Day Date Selector Strip */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {selectedDateKey === todayKey ? 'Today’s Check-Ins' : `Check-Ins for ${formatReadableDate(selectedDateKey)}`}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Select a day below to record or review daily completions
            </p>
          </div>
          {selectedDateKey !== todayKey && (
            <button
              type="button"
              onClick={() => onSelectDateKey(todayKey)}
              className="text-xs font-medium text-red-700 hover:text-red-800 underline underline-offset-4 whitespace-nowrap"
            >
              Jump to Today
            </button>
          )}
        </div>

        <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
          {rolling7Days.map((dateKey) => {
            const dt = parseDateKey(dateKey);
            const dow = dt.getDay();
            const dayNum = dt.getDate();
            const isSelected = dateKey === selectedDateKey;
            const isToday = dateKey === todayKey;

            const scheduledCount = habits.filter((h) => isHabitScheduledOnDate(h, dateKey)).length;
            const completedCount = habits.filter(
              (h) => isHabitScheduledOnDate(h, dateKey) && checkinMap.has(`${h.id}_${dateKey}`),
            ).length;

            return (
              <button
                key={dateKey}
                type="button"
                onClick={() => onSelectDateKey(dateKey)}
                className={`flex flex-col items-center justify-center py-2.5 px-1 rounded-lg border transition-colors min-h-[68px] ${
                  isSelected
                    ? 'bg-red-600 text-white border-red-600'
                    : 'bg-slate-50/70 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <span className={`text-[11px] font-medium ${isSelected ? 'text-red-100' : 'text-slate-500'}`}>
                  {isToday ? 'Today' : WEEKDAY_LETTER[dow]}
                </span>
                <span className="text-base font-semibold tabular-nums mt-0.5">{dayNum}</span>
                <span
                  className={`text-[11px] font-mono tabular-nums mt-0.5 ${
                    isSelected
                      ? 'text-red-100'
                      : completedCount === scheduledCount && scheduledCount > 0
                        ? 'text-red-700 font-medium'
                        : 'text-slate-400'
                  }`}
                >
                  {completedCount}/{scheduledCount}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Filter Toolbar + Check-In List */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setScope('scheduled')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                scope === 'scheduled' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Scheduled ({habits.filter((h) => isHabitScheduledOnDate(h, selectedDateKey)).length})
            </button>
            <button
              type="button"
              onClick={() => setScope('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                scope === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Active ({habits.length})
            </button>
            {archivedHabits.length > 0 && (
              <button
                type="button"
                onClick={() => setScope('archived')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  scope === 'archived' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Archived ({archivedHabits.length})
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="category-filter" className="text-xs text-slate-500">
              Category
            </label>
            <select
              id="category-filter"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'All' | HabitCategory)}
              className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-600"
            >
              <option value="All">All categories</option>
              {HABIT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Empty State */}
        {habits.length === 0 && scope !== 'archived' ? (
          <div className="px-6 py-14 text-center max-w-md mx-auto">
            <h3 className="text-lg font-semibold text-slate-900">Start your first daily habit</h3>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
              Add a custom routine with a reminder time, or load four balanced starter habits to begin tracking your streaks right away.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onOpenNewHabit}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 transition-colors whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                Create Habit
              </button>
              <button
                type="button"
                onClick={onSeedStarterHabits}
                disabled={seeding}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
              >
                <Sparkles className="w-4 h-4 text-red-700" />
                {seeding ? 'Adding...' : 'Load 4 Starter Habits'}
              </button>
            </div>
          </div>
        ) : filteredHabits.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm text-slate-600">
              No habits match this filter for {formatReadableDate(selectedDateKey)}.
            </p>
            <button
              type="button"
              onClick={() => {
                setScope('all');
                setCategoryFilter('All');
              }}
              className="mt-3 text-xs font-medium text-red-700 hover:text-red-800 underline underline-offset-4"
            >
              Show all active habits
            </button>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {filteredHabits.map((habit) => {
              const checkinId = `${habit.id}_${selectedDateKey}`;
              const checkin = checkinMap.get(checkinId);
              const isCompleted = Boolean(checkin);
              const stats = statsByHabit.get(habit.id) ?? {
                currentStreak: 0,
                bestStreak: 0,
                totalCheckins: 0,
                rate30d: 0,
              };
              const accent = ACCENT_CHECK_STYLES[habit.accentColor] ?? ACCENT_CHECK_STYLES.teal;
              const isNoteOpen = editingNoteFor === checkinId;

              return (
                <li key={habit.id} className="px-4 sm:px-6 py-4 transition-colors hover:bg-slate-50/70">
                  <div className="flex items-start sm:items-center justify-between gap-4">
                    <div className="flex items-start sm:items-center gap-3.5 min-w-0 flex-1">
                      <button
                        type="button"
                        disabled={habit.archived}
                        onClick={() => void onToggleCheckin(habit.id, selectedDateKey)}
                        aria-label={isCompleted ? `Unmark ${habit.title}` : `Check in ${habit.title}`}
                        aria-pressed={isCompleted}
                        className={`min-h-[44px] min-w-[44px] rounded-xl border-2 flex items-center justify-center shrink-0 transition-all active:scale-95 disabled:opacity-40 ${
                          isCompleted ? accent.activeBg : `bg-white ${accent.border}`
                        }`}
                      >
                        {isCompleted ? (
                          <Check className="w-5 h-5 stroke-[2.5]" />
                        ) : (
                          <span className="text-[11px] font-medium text-slate-400">Do</span>
                        )}
                      </button>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                          <span
                            className={`text-[15px] font-medium leading-snug ${
                              isCompleted ? 'text-slate-500 line-through' : 'text-slate-900'
                            }`}
                          >
                            {habit.title}
                          </span>
                          {isCompleted && (
                            <span className={`text-xs font-medium ${accent.text}`}>
                              Done
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 mt-1">
                          <span>{habit.category}</span>
                          <span aria-hidden="true">·</span>
                          <span>{formatScheduleLabel(habit.frequency, habit.targetDays)}</span>
                          {habit.reminderEnabled && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 font-mono tabular-nums text-slate-600">
                                <Bell className="w-3 h-3 text-slate-400" />
                                {formatTime12h(habit.reminderTime)}
                              </span>
                            </>
                          )}
                          {checkin?.note && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-slate-700 italic truncate max-w-xs">
                                &ldquo;{checkin.note}&rdquo;
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Right: Streak counter & row actions */}
                    <div className="flex items-center gap-2 sm:gap-4 shrink-0">
                      <div className="text-right">
                        <div className="inline-flex items-center gap-1 text-sm font-semibold font-mono tabular-nums text-slate-900">
                          <Flame
                            className={`w-4 h-4 ${
                              stats.currentStreak > 0 ? 'text-amber-600' : 'text-slate-300'
                            }`}
                          />
                          <span>{stats.currentStreak}d</span>
                        </div>
                        <div className="text-[11px] font-mono tabular-nums text-slate-500">
                          Best {stats.bestStreak}d
                        </div>
                      </div>

                      <div className="flex items-center gap-1">
                        {isCompleted && checkin && (
                          <button
                            type="button"
                            onClick={() =>
                              isNoteOpen ? setEditingNoteFor(null) : openNoteEditor(checkin)
                            }
                            title="Add reflection note"
                            aria-label="Add or edit reflection note"
                            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition-colors"
                          >
                            <MessageSquare className="w-4 h-4" />
                          </button>
                        )}

                        {!habit.archived ? (
                          <>
                            <button
                              type="button"
                              onClick={() => onEditHabit(habit)}
                              title="Edit habit"
                              aria-label={`Edit ${habit.title}`}
                              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition-colors"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void onToggleArchive(habit.id, true)}
                              title="Archive habit"
                              aria-label={`Archive ${habit.title}`}
                              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition-colors"
                            >
                              <Archive className="w-4 h-4" />
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => void onToggleArchive(habit.id, false)}
                              title="Restore habit"
                              aria-label={`Restore ${habit.title}`}
                              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:text-red-700 hover:bg-slate-100 transition-colors"
                            >
                              <RotateCcw className="w-4 h-4" />
                            </button>
                            {confirmDeleteId === habit.id ? (
                              <button
                                type="button"
                                onClick={() => {
                                  void onDeleteHabit(habit.id);
                                  setConfirmDeleteId(null);
                                }}
                                className="px-2.5 py-1.5 text-xs font-medium text-white bg-rose-600 rounded-md hover:bg-rose-700 transition-colors whitespace-nowrap"
                              >
                                Confirm
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(habit.id)}
                                title="Delete permanently"
                                aria-label={`Delete ${habit.title}`}
                                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-700 hover:bg-rose-50 transition-colors"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Inline check-in reflection note editor */}
                  {isNoteOpen && checkin && (
                    <div className="mt-3 ml-[58px] flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                      <input
                        type="text"
                        value={noteDraft}
                        maxLength={MAX_NOTE_LENGTH}
                        onChange={(e) => setNoteDraft(e.target.value)}
                        placeholder="Quick note (e.g., felt energized after 20 mins)..."
                        className="flex-1 px-3 py-2 text-xs text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-600"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void saveNote(checkin.id)}
                          className="px-3 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap"
                        >
                          Save Note
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingNoteFor(null)}
                          className="px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
