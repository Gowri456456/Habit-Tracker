import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  HABIT_ACCENTS,
  HABIT_CATEGORIES,
  HABIT_FREQUENCIES,
  MAX_TITLE_LENGTH,
  type Habit,
  type HabitAccent,
  type HabitCategory,
  type HabitFormInput,
  type HabitFrequency,
} from '../types/habit';
import { getTargetDaysForFrequency, WEEKDAY_SHORT } from '../utils/streaks';

interface HabitModalProps {
  open: boolean;
  initialHabit?: Habit | null;
  onClose: () => void;
  onSave: (input: HabitFormInput) => Promise<void>;
}

const ACCENT_SWATCHES: Record<HabitAccent, { label: string; bg: string; ring: string }> = {
  teal: { label: 'Teal', bg: 'bg-teal-600', ring: 'ring-teal-600' },
  blue: { label: 'Blue', bg: 'bg-blue-600', ring: 'ring-blue-600' },
  amber: { label: 'Amber', bg: 'bg-amber-600', ring: 'ring-amber-600' },
  rose: { label: 'Red', bg: 'bg-red-600', ring: 'ring-red-600' },
  violet: { label: 'Violet', bg: 'bg-violet-600', ring: 'ring-violet-600' },
  slate: { label: 'Slate', bg: 'bg-slate-700', ring: 'ring-slate-700' },
};

const FREQUENCY_LABELS: Record<HabitFrequency, string> = {
  daily: 'Every day',
  weekdays: 'Weekdays',
  weekends: 'Weekends',
  custom: 'Custom days',
};

export function HabitModal({ open, initialHabit, onClose, onSave }: HabitModalProps) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<HabitCategory>('Health');
  const [frequency, setFrequency] = useState<HabitFrequency>('daily');
  const [targetDays, setTargetDays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const [reminderEnabled, setReminderEnabled] = useState(true);
  const [reminderTime, setReminderTime] = useState('08:00');
  const [accentColor, setAccentColor] = useState<HabitAccent>('rose');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (initialHabit) {
      setTitle(initialHabit.title);
      setCategory(
        HABIT_CATEGORIES.includes(initialHabit.category) ? initialHabit.category : 'Health',
      );
      setFrequency(initialHabit.frequency);
      setTargetDays(initialHabit.targetDays);
      setReminderEnabled(initialHabit.reminderEnabled);
      setReminderTime(initialHabit.reminderTime);
      setAccentColor(initialHabit.accentColor);
    } else {
      setTitle('');
      setCategory('Health');
      setFrequency('daily');
      setTargetDays([0, 1, 2, 3, 4, 5, 6]);
      setReminderEnabled(true);
      setReminderTime('08:00');
      setAccentColor('rose');
    }
    setError(null);
  }, [open, initialHabit]);

  if (!open) return null;

  const handleFrequencyChange = (nextFreq: HabitFrequency) => {
    setFrequency(nextFreq);
    setTargetDays(getTargetDaysForFrequency(nextFreq, targetDays));
  };

  const toggleDay = (dayIndex: number) => {
    setFrequency('custom');
    setTargetDays((prev) => {
      if (prev.includes(dayIndex)) {
        if (prev.length === 1) return prev; // Keep at least 1 scheduled day
        return prev.filter((d) => d !== dayIndex);
      }
      return [...prev, dayIndex].sort((a, b) => a - b);
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setError('Enter a clear habit name.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave({
        title: trimmed.slice(0, MAX_TITLE_LENGTH),
        category,
        frequency,
        targetDays: getTargetDaysForFrequency(frequency, targetDays),
        reminderEnabled,
        reminderTime,
        accentColor,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save habit.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/40 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="habit-modal-title"
    >
      <div className="w-full sm:max-w-lg bg-white border border-slate-200 rounded-t-2xl sm:rounded-xl overflow-hidden max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <h2 id="habit-modal-title" className="text-lg font-semibold text-slate-900">
            {initialHabit ? 'Edit Habit' : 'New Habit'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto">
          {error && (
            <p className="text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3.5 py-2.5">
              {error}
            </p>
          )}

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="habit-title-input" className="text-sm font-medium text-slate-800">
                Habit name
              </label>
              <span className="text-xs font-mono tabular-nums text-slate-400">
                {title.length}/{MAX_TITLE_LENGTH}
              </span>
            </div>
            <input
              id="habit-title-input"
              type="text"
              value={title}
              maxLength={MAX_TITLE_LENGTH}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Read 20 pages before bed"
              className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-600 focus:border-red-600"
              autoFocus
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="habit-category" className="block text-sm font-medium text-slate-800 mb-1.5">
                Category
              </label>
              <select
                id="habit-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as HabitCategory)}
                className="w-full px-3 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-600"
              >
                {HABIT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="block text-sm font-medium text-slate-800 mb-1.5">Accent color</span>
              <div className="flex items-center gap-2 pt-1.5">
                {HABIT_ACCENTS.map((accent) => {
                  const swatch = ACCENT_SWATCHES[accent];
                  const selected = accentColor === accent;
                  return (
                    <button
                      key={accent}
                      type="button"
                      onClick={() => setAccentColor(accent)}
                      aria-label={swatch.label}
                      aria-pressed={selected}
                      className={`w-7 h-7 rounded-md ${swatch.bg} transition-transform ${
                        selected ? `ring-2 ring-offset-2 ${swatch.ring} scale-105` : 'opacity-75 hover:opacity-100'
                      }`}
                    />
                  );
                })}
              </div>
            </div>
          </div>

          <div>
            <span className="block text-sm font-medium text-slate-800 mb-2">Check-in schedule</span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-slate-100 rounded-lg mb-3">
              {HABIT_FREQUENCIES.map((freq) => (
                <button
                  key={freq}
                  type="button"
                  onClick={() => handleFrequencyChange(freq)}
                  className={`px-2.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    frequency === freq
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {FREQUENCY_LABELS[freq]}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {WEEKDAY_SHORT.map((dayName, idx) => {
                const active = targetDays.includes(idx);
                return (
                  <button
                    key={dayName}
                    type="button"
                    onClick={() => toggleDay(idx)}
                    aria-pressed={active}
                    className={`min-h-[40px] text-xs font-medium rounded-lg border transition-colors ${
                      active
                        ? 'bg-red-600 text-white border-red-600'
                        : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    {dayName}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-2 border-t border-slate-200">
            <div className="flex items-center justify-between gap-4">
              <div>
                <label htmlFor="habit-reminder-toggle" className="text-sm font-medium text-slate-800 block">
                  Daily reminder notification
                </label>
                <span className="text-xs text-slate-500">
                  Notifies you at the scheduled time if not yet checked in
                </span>
              </div>
              <button
                id="habit-reminder-toggle"
                type="button"
                role="switch"
                aria-checked={reminderEnabled}
                onClick={() => setReminderEnabled((prev) => !prev)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 ${
                  reminderEnabled ? 'bg-red-600' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
                    reminderEnabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {reminderEnabled && (
              <div className="mt-3 flex items-center gap-3">
                <label htmlFor="habit-reminder-time" className="text-sm text-slate-700">
                  Reminder time
                </label>
                <input
                  id="habit-reminder-time"
                  type="time"
                  value={reminderTime}
                  onChange={(e) => setReminderTime(e.target.value)}
                  className="px-3 py-2 text-sm font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-600"
                />
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              {saving ? 'Saving...' : initialHabit ? 'Save Changes' : 'Create Habit'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
