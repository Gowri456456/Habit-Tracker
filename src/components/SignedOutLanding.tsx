import React from 'react';
import { Bell, Check, Flame, LogIn } from 'lucide-react';

interface SignedOutLandingProps {
  authPending: boolean;
  authError: string | null;
  onSignIn: () => Promise<void>;
}

const SAMPLE_PREVIEW = [
  { title: 'Drink 500ml water after waking', meta: 'Health · Daily · 7:30 AM', streak: '14d', done: true },
  { title: '45-minute distraction-free deep work', meta: 'Focus · Weekdays · 9:30 AM', streak: '9d', done: true },
  { title: '20-minute outdoor walk', meta: 'Fitness · Daily · 1:00 PM', streak: '21d', done: false },
  { title: 'Read 15 pages before sleep', meta: 'Learning · Daily · 9:00 PM', streak: '6d', done: false },
];

export function SignedOutLanding({ authPending, authError, onSignIn }: SignedOutLandingProps) {
  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-20">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-center">
          <p className="text-xs font-medium text-red-700 mb-3">
            Daily Check-Ins · Streak Counters · Reminder Notifications
          </p>
          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-slate-900 leading-[1.12] [text-wrap:balance]">
            Build daily momentum without the clutter.
          </h1>
          <p className="mt-5 text-base text-slate-600 leading-relaxed max-w-xl">
            Check off daily routines in one tap, track consecutive streak counters across custom weekly schedules, and stay on track with timely browser and in-app reminders synced to your account.
          </p>

          {authError && (
            <p className="mt-4 text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-4 py-2.5">
              {authError}
            </p>
          )}

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <button
              type="button"
              disabled={authPending}
              onClick={() => void onSignIn()}
              className="inline-flex items-center gap-2.5 px-5 py-3 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 disabled:opacity-60 transition-colors whitespace-nowrap"
            >
              <LogIn className="w-4 h-4" />
              {authPending ? 'Signing in...' : 'Sign in with Google'}
            </button>
            <span className="text-xs text-slate-500">
              Private cloud sync across sessions
            </span>
          </div>

          <div className="mt-10 pt-8 border-t border-slate-200 grid grid-cols-3 gap-6">
            <div>
              <div className="text-sm font-semibold text-slate-900">One-Tap Check-Ins</div>
              <p className="text-xs text-slate-500 mt-1">
                Log completions for today or backfill the past week with optional notes.
              </p>
            </div>
            <div>
              <div className="text-sm font-semibold text-slate-900">Smart Streaks</div>
              <p className="text-xs text-slate-500 mt-1">
                Schedule-aware current and best streak counters that respect rest days.
              </p>
            </div>
            <div>
              <div className="text-sm font-semibold text-slate-900">Timely Reminders</div>
              <p className="text-xs text-slate-500 mt-1">
                Per-habit alert times, snooze controls, and quiet hours protection.
              </p>
            </div>
          </div>
        </div>

        {/* Right: Clean Interactive-Style Preview of Today's Board */}
        <div className="lg:col-span-6 flex">
          <div className="w-full bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <div className="text-sm font-semibold text-slate-900">Today’s Check-Ins</div>
                <div className="text-xs text-slate-500 mt-0.5">2 of 4 habits completed</div>
              </div>
              <div className="text-sm font-mono font-semibold tabular-nums text-red-700">
                50%
              </div>
            </div>

            <ul className="divide-y divide-slate-100 flex-1">
              {SAMPLE_PREVIEW.map((item) => (
                <li key={item.title} className="px-6 py-4 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl border-2 flex items-center justify-center shrink-0 ${
                        item.done
                          ? 'bg-red-600 border-red-600 text-white'
                          : 'bg-white border-slate-300 text-slate-400'
                      }`}
                    >
                      {item.done ? (
                        <Check className="w-4 h-4 stroke-[2.5]" />
                      ) : (
                        <Bell className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div
                        className={`text-sm font-medium truncate ${
                          item.done ? 'text-slate-500 line-through' : 'text-slate-900'
                        }`}
                      >
                        {item.title}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">{item.meta}</div>
                    </div>
                  </div>
                  <div className="inline-flex items-center gap-1 text-sm font-mono font-semibold tabular-nums text-slate-900 shrink-0">
                    <Flame className="w-4 h-4 text-amber-600" />
                    <span>{item.streak}</span>
                  </div>
                </li>
              ))}
            </ul>

            <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
              <span>Next reminder: 20-minute outdoor walk · 1:00 PM</span>
              <span className="font-mono tabular-nums text-slate-700">21d best</span>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
