import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Bell,
  CalendarDays,
  Check,
  CheckSquare,
  Clock,
  Plus,
  X,
} from 'lucide-react';
import { AnalyticsView } from './components/AnalyticsView';
import { HabitModal } from './components/HabitModal';
import { RemindersView } from './components/RemindersView';
import { RightRail } from './components/RightRail';
import { SignedOutLanding } from './components/SignedOutLanding';
import { TodayCheckinsView } from './components/TodayCheckinsView';
import { WeeklyGridView } from './components/WeeklyGridView';
import { useHabitStore } from './hooks/useHabitStore';
import { useReminderEngine } from './hooks/useReminderEngine';
import type { AppView, Habit, HabitFormInput } from './types/habit';
import {
  formatTime12h,
  getCurrentHHMM,
  getRollingDaysKeys,
  isHabitScheduledOnDate,
} from './utils/streaks';

const NAV_ITEMS: Array<{ id: AppView; label: string; mobileLabel: string }> = [
  { id: 'today', label: 'Today', mobileLabel: 'Today' },
  { id: 'weekly', label: 'Weekly Grid', mobileLabel: 'Grid' },
  { id: 'reminders', label: 'Reminders', mobileLabel: 'Reminders' },
  { id: 'analytics', label: 'Analytics', mobileLabel: 'Stats' },
];

export default function App() {
  const store = useHabitStore();
  const reminderEngine = useReminderEngine({
    habits: store.activeHabits,
    checkinMap: store.checkinMap,
    profile: store.profile,
  });

  const [activeView, setActiveView] = useState<AppView>('today');
  const [selectedDateKey, setSelectedDateKey] = useState<string>(store.todayKey);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);

  const openNewHabitModal = () => {
    setEditingHabit(null);
    setModalOpen(true);
  };

  const openEditHabitModal = (habit: Habit) => {
    setEditingHabit(habit);
    setModalOpen(true);
  };

  const handleSaveHabit = async (input: HabitFormInput) => {
    if (editingHabit) {
      await store.updateHabitDetails(editingHabit.id, input);
    } else {
      await store.createHabit(input);
    }
  };

  // Top-level KPI calculations
  const kpis = useMemo(() => {
    const { activeHabits, checkinMap, statsByHabit, todayKey } = store;

    const scheduledToday = activeHabits.filter((h) => isHabitScheduledOnDate(h, todayKey));
    const completedToday = scheduledToday.filter((h) => checkinMap.has(`${h.id}_${todayKey}`));
    const todayPct =
      scheduledToday.length > 0
        ? Math.round((completedToday.length / scheduledToday.length) * 100)
        : 0;

    let topCurrentStreak = 0;
    let topHabitName = 'No active streak yet';
    let allTimeBest = 0;
    for (const h of activeHabits) {
      const s = statsByHabit.get(h.id);
      if (!s) continue;
      if (s.bestStreak > allTimeBest) allTimeBest = s.bestStreak;
      if (s.currentStreak > topCurrentStreak) {
        topCurrentStreak = s.currentStreak;
        topHabitName = h.title;
      }
    }

    const last7Keys = getRollingDaysKeys(7, todayKey);
    let scheduled7 = 0;
    let done7 = 0;
    for (const dk of last7Keys) {
      for (const h of activeHabits) {
        if (isHabitScheduledOnDate(h, dk)) {
          scheduled7 += 1;
          if (checkinMap.has(`${h.id}_${dk}`)) done7 += 1;
        }
      }
    }
    const consistency7d = scheduled7 > 0 ? Math.round((done7 / scheduled7) * 100) : 0;

    const activeReminders = activeHabits.filter((h) => h.reminderEnabled);
    const nowHHMM = getCurrentHHMM();
    const nextDue = scheduledToday
      .filter((h) => h.reminderEnabled && !checkinMap.has(`${h.id}_${todayKey}`) && h.reminderTime >= nowHHMM)
      .sort((a, b) => a.reminderTime.localeCompare(b.reminderTime))[0];

    return {
      completedTodayCount: completedToday.length,
      scheduledTodayCount: scheduledToday.length,
      todayPct,
      topCurrentStreak,
      topHabitName,
      allTimeBest,
      consistency7d,
      done7,
      scheduled7,
      activeReminderCount: activeReminders.length,
      nextReminderLabel: nextDue
        ? `Next at ${formatTime12h(nextDue.reminderTime)}`
        : activeReminders.length > 0
          ? 'No more due today'
          : 'None scheduled',
    };
  }, [store]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="bg-white border-b border-slate-200 md:sticky md:top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveView('today');
            }}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 font-display"
          >
            Habit Tracker
          </a>

          {/* Zone 2: Clean single-line navigation links */}
          {store.user ? (
            <nav
              aria-label="Primary navigation"
              className="hidden md:flex items-center gap-6 h-full"
            >
              {NAV_ITEMS.map((item) => {
                const isActive = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveView(item.id)}
                    className={`h-full inline-flex items-center text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'border-red-600 text-slate-900'
                        : 'border-transparent text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>
          ) : (
            <div className="hidden md:block" />
          )}

          {/* Zone 3: Single primary action */}
          <div className="shrink-0">
            {store.user ? (
              <button
                type="button"
                onClick={openNewHabitModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                New Habit
              </button>
            ) : (
              <button
                type="button"
                disabled={!store.authReady || store.authPending}
                onClick={() => void store.signInWithGoogle()}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
              >
                {store.authPending ? 'Signing in...' : 'Sign in with Google'}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      {!store.authReady ? (
        <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <div className="h-24 bg-white border border-slate-200 rounded-xl animate-pulse" />
            <div className="h-24 bg-white border border-slate-200 rounded-xl animate-pulse" />
            <div className="h-24 bg-white border border-slate-200 rounded-xl animate-pulse" />
            <div className="h-24 bg-white border border-slate-200 rounded-xl animate-pulse" />
          </div>
          <div className="h-72 bg-white border border-slate-200 rounded-xl animate-pulse" />
        </main>
      ) : !store.user ? (
        <SignedOutLanding
          authPending={store.authPending}
          authError={store.authError}
          onSignIn={store.signInWithGoogle}
        />
      ) : (
        <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 md:pb-12 flex-1 space-y-6">
          {/* Live Due Reminder Notifications Banner */}
          {reminderEngine.alerts.length > 0 && (
            <section aria-label="Active habit reminders" className="space-y-2.5">
              {reminderEngine.alerts.map((alert) => (
                <div
                  key={alert.id}
                  className="bg-amber-50 border border-amber-200 rounded-xl px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start sm:items-center gap-3 min-w-0">
                    <Bell className="w-5 h-5 text-amber-700 shrink-0 mt-0.5 sm:mt-0" />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900">
                        {alert.isTest ? `Test Reminder: ${alert.title}` : `Time for ${alert.title}`}
                      </div>
                      <div className="text-xs text-slate-600 mt-0.5">
                        {alert.category} · Scheduled for {formatTime12h(alert.reminderTime)}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {!alert.isTest && (
                      <button
                        type="button"
                        onClick={() => {
                          void store.ensureCheckinCompleted(alert.habitId, store.todayKey);
                          reminderEngine.dismissAlert(alert.id);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 transition-colors whitespace-nowrap"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Check In Now
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => reminderEngine.snoozeAlert(alert.id, alert.habitId, 15)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-amber-300 rounded-lg hover:bg-amber-100/60 transition-colors whitespace-nowrap"
                    >
                      <Clock className="w-3.5 h-3.5" />
                      Snooze 15m
                    </button>
                    <button
                      type="button"
                      onClick={() => reminderEngine.dismissAlert(alert.id)}
                      aria-label="Dismiss reminder"
                      className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-amber-100/60 transition-colors"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </section>
          )}

          {/* 4-Column Full-Width KPI Strip */}
          <section
            aria-label="Habit summary metrics"
            className="bg-white border border-slate-200 rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200"
          >
            <div className="p-4 sm:p-5">
              <div className="text-xs font-medium text-slate-500">Today’s Check-Ins</div>
              <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900">
                {kpis.completedTodayCount} / {kpis.scheduledTodayCount}
              </div>
              <div className="mt-1 text-xs font-mono tabular-nums text-red-700">
                {kpis.todayPct}% completed
              </div>
            </div>

            <div className="p-4 sm:p-5 border-l border-slate-200 lg:border-l-0">
              <div className="text-xs font-medium text-slate-500">Active Top Streak</div>
              <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900">
                {kpis.topCurrentStreak} days
              </div>
              <div className="mt-1 text-xs text-slate-500 truncate">
                {kpis.topCurrentStreak > 0 ? kpis.topHabitName : `All-time best ${kpis.allTimeBest}d`}
              </div>
            </div>

            <div className="p-4 sm:p-5">
              <div className="text-xs font-medium text-slate-500">7-Day Consistency</div>
              <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900">
                {kpis.consistency7d}%
              </div>
              <div className="mt-1 text-xs font-mono tabular-nums text-slate-500">
                {kpis.done7} of {kpis.scheduled7} check-ins
              </div>
            </div>

            <div className="p-4 sm:p-5 border-l border-slate-200 lg:border-l-0">
              <div className="text-xs font-medium text-slate-500">Reminder Alerts</div>
              <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900">
                {kpis.activeReminderCount} active
              </div>
              <div className="mt-1 text-xs text-slate-500 truncate">{kpis.nextReminderLabel}</div>
            </div>
          </section>

          {/* 2-Column Workspace */}
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-6 items-start">
            <div className="min-w-0">
              {activeView === 'today' && (
                <TodayCheckinsView
                  habits={store.activeHabits}
                  archivedHabits={store.archivedHabits}
                  checkinMap={store.checkinMap}
                  statsByHabit={store.statsByHabit}
                  todayKey={store.todayKey}
                  selectedDateKey={selectedDateKey}
                  onSelectDateKey={setSelectedDateKey}
                  dataLoading={store.dataLoading}
                  seeding={store.seeding}
                  onToggleCheckin={store.toggleCheckin}
                  onUpdateCheckinNote={store.updateCheckinNote}
                  onOpenNewHabit={openNewHabitModal}
                  onEditHabit={openEditHabitModal}
                  onToggleArchive={store.setHabitArchived}
                  onDeleteHabit={store.deleteHabit}
                  onSeedStarterHabits={store.seedStarterHabits}
                />
              )}

              {activeView === 'weekly' && (
                <WeeklyGridView
                  habits={store.activeHabits}
                  checkinMap={store.checkinMap}
                  statsByHabit={store.statsByHabit}
                  todayKey={store.todayKey}
                  onToggleCheckin={store.toggleCheckin}
                  onOpenNewHabit={openNewHabitModal}
                />
              )}

              {activeView === 'reminders' && (
                <RemindersView
                  habits={store.activeHabits}
                  checkinMap={store.checkinMap}
                  todayKey={store.todayKey}
                  profile={store.profile}
                  permission={reminderEngine.permission}
                  onRequestPermission={reminderEngine.requestPermission}
                  onSendTestReminder={reminderEngine.sendTestReminder}
                  onUpdateHabitReminder={store.updateHabitReminder}
                  onUpdateProfileReminders={store.updateProfileReminders}
                  onToggleCheckin={store.toggleCheckin}
                />
              )}

              {activeView === 'analytics' && (
                <AnalyticsView
                  habits={store.activeHabits}
                  checkins={store.checkins}
                  checkinMap={store.checkinMap}
                  statsByHabit={store.statsByHabit}
                  todayKey={store.todayKey}
                />
              )}
            </div>

            <RightRail
              user={store.user}
              habits={store.activeHabits}
              checkinMap={store.checkinMap}
              todayKey={store.todayKey}
              onLogout={store.logout}
              onToggleCheckin={store.toggleCheckin}
              onNavigateReminders={() => setActiveView('reminders')}
            />
          </div>
        </main>
      )}

      {/* Mobile Bottom Tab Navigation (<= 56px height, well under 15% mobile sticky cap) */}
      {store.user && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-4"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            const Icon =
              item.id === 'today'
                ? CheckSquare
                : item.id === 'weekly'
                  ? CalendarDays
                  : item.id === 'reminders'
                    ? Bell
                    : BarChart3;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                className={`flex flex-col items-center justify-center min-h-[44px] transition-colors ${
                  isActive ? 'text-red-700 font-semibold' : 'text-slate-500'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] mt-0.5 leading-none">{item.mobileLabel}</span>
              </button>
            );
          })}
        </nav>
      )}

      <HabitModal
        open={modalOpen}
        initialHabit={editingHabit}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveHabit}
      />
    </div>
  );
}
