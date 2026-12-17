import type { Timestamp } from 'firebase/firestore';

export const HABIT_CATEGORIES = [
  'Health',
  'Focus',
  'Fitness',
  'Learning',
  'Routine',
] as const;

export type HabitCategory = (typeof HABIT_CATEGORIES)[number];

export const HABIT_FREQUENCIES = ['daily', 'weekdays', 'weekends', 'custom'] as const;
export type HabitFrequency = (typeof HABIT_FREQUENCIES)[number];

export const HABIT_ACCENTS = ['teal', 'blue', 'amber', 'rose', 'violet', 'slate'] as const;
export type HabitAccent = (typeof HABIT_ACCENTS)[number];

// Blueprint validation constants (synchronized verbatim with firebase-blueprint.json & firestore.rules)
export const MAX_DISPLAY_NAME_LENGTH = 80;
export const MAX_EMAIL_LENGTH = 120;
export const MAX_TITLE_LENGTH = 80;
export const MAX_NOTE_LENGTH = 240;
export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
export const TIME_HHMM_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
export const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  remindersEnabled: boolean;
  quietHoursStart: string;
  quietHoursEnd: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Habit {
  id: string;
  ownerId: string;
  title: string;
  category: HabitCategory;
  frequency: HabitFrequency;
  targetDays: number[];
  reminderEnabled: boolean;
  reminderTime: string;
  accentColor: HabitAccent;
  archived: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Checkin {
  id: string;
  ownerId: string;
  habitId: string;
  dateKey: string;
  note: string;
  completedAt?: Timestamp;
}

export interface HabitFormInput {
  title: string;
  category: HabitCategory;
  frequency: HabitFrequency;
  targetDays: number[];
  reminderEnabled: boolean;
  reminderTime: string;
  accentColor: HabitAccent;
}

export interface HabitStreakStats {
  currentStreak: number;
  bestStreak: number;
  totalCheckins: number;
  rate30d: number;
}

export type AppView = 'today' | 'weekly' | 'reminders' | 'analytics';
