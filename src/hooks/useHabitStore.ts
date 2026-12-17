import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import {
  DATE_KEY_PATTERN,
  ID_PATTERN,
  MAX_DISPLAY_NAME_LENGTH,
  MAX_EMAIL_LENGTH,
  MAX_NOTE_LENGTH,
  MAX_TITLE_LENGTH,
  TIME_HHMM_PATTERN,
  type Checkin,
  type Habit,
  type HabitFormInput,
  type HabitStreakStats,
  type UserProfile,
} from '../types/habit';
import {
  calculateHabitStats,
  getTargetDaysForFrequency,
  toDateKey,
} from '../utils/streaks';

function sanitizeString(input: string, maxLength: number): string {
  return input.trim().slice(0, maxLength);
}

function generateHabitId(): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `hab_${Date.now()}_${rand}`;
}

export function useHabitStore() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authPending, setAuthPending] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [checkins, setCheckins] = useState<Checkin[]>([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [seeding, setSeeding] = useState(false);

  // Auth listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setProfile(null);
        setHabits([]);
        setCheckins([]);
        setDataLoading(false);
      }
    });
    return unsubscribe;
  }, []);

  // Hydrate or initialize UserProfile once per sign-in
  const uid = user?.uid ?? null;
  useEffect(() => {
    if (!authReady || !uid || !user) return;
    const activeUid: string = uid;
    const activeUser = user;
    let cancelled = false;
    const profilePath = `users/${activeUid}`;

    async function ensureProfile() {
      try {
        const ref = doc(db, 'users', activeUid);
        const snap = await getDoc(ref);
        if (cancelled) return;
        if (snap.exists()) {
          setProfile(snap.data() as UserProfile);
        } else {
          const safeName =
            sanitizeString(activeUser.displayName || 'Habit Builder', MAX_DISPLAY_NAME_LENGTH) ||
            'Habit Builder';
          const safeEmail = sanitizeString(activeUser.email || 'user@example.com', MAX_EMAIL_LENGTH);
          const payload = {
            uid: activeUid,
            displayName: safeName,
            email: safeEmail,
            remindersEnabled: true,
            quietHoursStart: '22:00',
            quietHoursEnd: '07:00',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          await setDoc(ref, payload);
          if (!cancelled) {
            setProfile({
              uid: activeUid,
              displayName: safeName,
              email: safeEmail,
              remindersEnabled: true,
              quietHoursStart: '22:00',
              quietHoursEnd: '07:00',
            });
          }
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, profilePath);
      }
    }

    void ensureProfile();
    return () => {
      cancelled = true;
    };
  }, [authReady, uid, user]);

  // Live sync for habits and check-ins (strictly gated on authReady && uid)
  useEffect(() => {
    if (!authReady || !uid) return;
    setDataLoading(true);

    let habitsLoaded = false;
    let checkinsLoaded = false;
    const markReady = () => {
      if (habitsLoaded && checkinsLoaded) {
        setDataLoading(false);
      }
    };

    const habitsPath = `users/${uid}/habits`;
    const habitsQuery = query(
      collection(db, 'users', uid, 'habits'),
      where('ownerId', '==', uid),
      limit(100),
    );

    const unsubHabits = onSnapshot(
      habitsQuery,
      (snapshot) => {
        const list: Habit[] = snapshot.docs.map((d) => d.data() as Habit);
        list.sort((a, b) => a.reminderTime.localeCompare(b.reminderTime) || a.title.localeCompare(b.title));
        setHabits(list);
        habitsLoaded = true;
        markReady();
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, habitsPath);
      },
    );

    const checkinsPath = `users/${uid}/checkins`;
    const checkinsQuery = query(
      collection(db, 'users', uid, 'checkins'),
      where('ownerId', '==', uid),
      limit(1000),
    );

    const unsubCheckins = onSnapshot(
      checkinsQuery,
      (snapshot) => {
        const list: Checkin[] = snapshot.docs.map((d) => d.data() as Checkin);
        setCheckins(list);
        checkinsLoaded = true;
        markReady();
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, checkinsPath);
      },
    );

    return () => {
      unsubHabits();
      unsubCheckins();
    };
  }, [authReady, uid]);

  const signInWithGoogle = useCallback(async () => {
    setAuthPending(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to sign in right now.';
      setAuthError(msg);
    } finally {
      setAuthPending(false);
    }
  }, []);

  const logout = useCallback(async () => {
    setAuthError(null);
    await signOut(auth);
  }, []);

  const createHabit = useCallback(
    async (input: HabitFormInput) => {
      if (!uid) return;
      const habitId = generateHabitId();
      const title = sanitizeString(input.title, MAX_TITLE_LENGTH);
      if (!title || !ID_PATTERN.test(habitId)) {
        throw new Error('Please enter a valid habit title.');
      }
      const reminderTime = TIME_HHMM_PATTERN.test(input.reminderTime)
        ? input.reminderTime
        : '08:00';
      const targetDays = getTargetDaysForFrequency(input.frequency, input.targetDays);
      const path = `users/${uid}/habits/${habitId}`;

      try {
        await setDoc(doc(db, 'users', uid, 'habits', habitId), {
          id: habitId,
          ownerId: uid,
          title,
          category: input.category,
          frequency: input.frequency,
          targetDays,
          reminderEnabled: Boolean(input.reminderEnabled),
          reminderTime,
          accentColor: input.accentColor,
          archived: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [uid],
  );

  const updateHabitDetails = useCallback(
    async (habitId: string, input: HabitFormInput) => {
      if (!uid) return;
      const title = sanitizeString(input.title, MAX_TITLE_LENGTH);
      if (!title) throw new Error('Please enter a valid habit title.');
      const reminderTime = TIME_HHMM_PATTERN.test(input.reminderTime)
        ? input.reminderTime
        : '08:00';
      const targetDays = getTargetDaysForFrequency(input.frequency, input.targetDays);
      const path = `users/${uid}/habits/${habitId}`;

      try {
        await updateDoc(doc(db, 'users', uid, 'habits', habitId), {
          title,
          category: input.category,
          frequency: input.frequency,
          targetDays,
          reminderEnabled: Boolean(input.reminderEnabled),
          reminderTime,
          accentColor: input.accentColor,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [uid],
  );

  const updateHabitReminder = useCallback(
    async (habitId: string, reminderEnabled: boolean, reminderTime: string) => {
      if (!uid) return;
      const safeTime = TIME_HHMM_PATTERN.test(reminderTime) ? reminderTime : '08:00';
      const path = `users/${uid}/habits/${habitId}`;
      try {
        await updateDoc(doc(db, 'users', uid, 'habits', habitId), {
          reminderEnabled,
          reminderTime: safeTime,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [uid],
  );

  const setHabitArchived = useCallback(
    async (habitId: string, archived: boolean) => {
      if (!uid) return;
      const path = `users/${uid}/habits/${habitId}`;
      try {
        await updateDoc(doc(db, 'users', uid, 'habits', habitId), {
          archived,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [uid],
  );

  const deleteHabit = useCallback(
    async (habitId: string) => {
      if (!uid) return;
      const path = `users/${uid}/habits/${habitId}`;
      try {
        // Delete associated checkins in a batch alongside the habit
        const related = checkins.filter((c) => c.habitId === habitId);
        const batch = writeBatch(db);
        for (const c of related.slice(0, 450)) {
          batch.delete(doc(db, 'users', uid, 'checkins', c.id));
        }
        batch.delete(doc(db, 'users', uid, 'habits', habitId));
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [uid, checkins],
  );

  const toggleCheckin = useCallback(
    async (habitId: string, dateKey: string, note = '') => {
      if (!uid) return;
      if (!ID_PATTERN.test(habitId) || !DATE_KEY_PATTERN.test(dateKey)) return;
      const checkinId = `${habitId}_${dateKey}`;
      const path = `users/${uid}/checkins/${checkinId}`;
      const existing = checkins.find((c) => c.id === checkinId);

      try {
        if (existing) {
          await deleteDoc(doc(db, 'users', uid, 'checkins', checkinId));
        } else {
          await setDoc(doc(db, 'users', uid, 'checkins', checkinId), {
            id: checkinId,
            ownerId: uid,
            habitId,
            dateKey,
            note: sanitizeString(note, MAX_NOTE_LENGTH),
            completedAt: serverTimestamp(),
          });
        }
      } catch (error) {
        handleFirestoreError(error, existing ? OperationType.DELETE : OperationType.CREATE, path);
      }
    },
    [uid, checkins],
  );

  const ensureCheckinCompleted = useCallback(
    async (habitId: string, dateKey: string, note = '') => {
      if (!uid) return;
      if (!ID_PATTERN.test(habitId) || !DATE_KEY_PATTERN.test(dateKey)) return;
      const checkinId = `${habitId}_${dateKey}`;
      const existing = checkins.find((c) => c.id === checkinId);
      if (existing) return;
      const path = `users/${uid}/checkins/${checkinId}`;
      try {
        await setDoc(doc(db, 'users', uid, 'checkins', checkinId), {
          id: checkinId,
          ownerId: uid,
          habitId,
          dateKey,
          note: sanitizeString(note, MAX_NOTE_LENGTH),
          completedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [uid, checkins],
  );

  const updateCheckinNote = useCallback(
    async (checkinId: string, note: string) => {
      if (!uid) return;
      const path = `users/${uid}/checkins/${checkinId}`;
      try {
        await updateDoc(doc(db, 'users', uid, 'checkins', checkinId), {
          note: sanitizeString(note, MAX_NOTE_LENGTH),
          completedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [uid],
  );

  const updateProfileReminders = useCallback(
    async (remindersEnabled: boolean, quietHoursStart: string, quietHoursEnd: string) => {
      if (!uid || !profile) return;
      const safeStart = TIME_HHMM_PATTERN.test(quietHoursStart) ? quietHoursStart : '22:00';
      const safeEnd = TIME_HHMM_PATTERN.test(quietHoursEnd) ? quietHoursEnd : '07:00';
      const path = `users/${uid}`;
      try {
        await updateDoc(doc(db, 'users', uid), {
          remindersEnabled,
          quietHoursStart: safeStart,
          quietHoursEnd: safeEnd,
          updatedAt: serverTimestamp(),
        });
        setProfile((prev) =>
          prev
            ? {
                ...prev,
                remindersEnabled,
                quietHoursStart: safeStart,
                quietHoursEnd: safeEnd,
              }
            : prev,
        );
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [uid, profile],
  );

  const seedStarterHabits = useCallback(async () => {
    if (!uid || seeding) return;
    setSeeding(true);
    const baseTime = Date.now();
    const starters: Array<{ suffix: string; data: HabitFormInput }> = [
      {
        suffix: 'hydrate',
        data: {
          title: 'Drink 500ml water after waking',
          category: 'Health',
          frequency: 'daily',
          targetDays: [0, 1, 2, 3, 4, 5, 6],
          reminderEnabled: true,
          reminderTime: '07:30',
          accentColor: 'rose',
        },
      },
      {
        suffix: 'focus',
        data: {
          title: '45-minute distraction-free deep work',
          category: 'Focus',
          frequency: 'weekdays',
          targetDays: [1, 2, 3, 4, 5],
          reminderEnabled: true,
          reminderTime: '09:30',
          accentColor: 'blue',
        },
      },
      {
        suffix: 'walk',
        data: {
          title: '20-minute outdoor walk',
          category: 'Fitness',
          frequency: 'daily',
          targetDays: [0, 1, 2, 3, 4, 5, 6],
          reminderEnabled: true,
          reminderTime: '13:00',
          accentColor: 'amber',
        },
      },
      {
        suffix: 'read',
        data: {
          title: 'Read 15 pages before sleep',
          category: 'Learning',
          frequency: 'daily',
          targetDays: [0, 1, 2, 3, 4, 5, 6],
          reminderEnabled: true,
          reminderTime: '21:00',
          accentColor: 'violet',
        },
      },
    ];

    try {
      const batch = writeBatch(db);
      for (let i = 0; i < starters.length; i += 1) {
        const item = starters[i];
        const habitId = `hab_${baseTime}_${i}_${item.suffix}`;
        batch.set(doc(db, 'users', uid, 'habits', habitId), {
          id: habitId,
          ownerId: uid,
          title: item.data.title,
          category: item.data.category,
          frequency: item.data.frequency,
          targetDays: item.data.targetDays,
          reminderEnabled: item.data.reminderEnabled,
          reminderTime: item.data.reminderTime,
          accentColor: item.data.accentColor,
          archived: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${uid}/habits`);
    } finally {
      setSeeding(false);
    }
  }, [uid, seeding]);

  // Derived indexes for O(1) lookups
  const todayKey = toDateKey(new Date());

  const checkinsByHabit = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const c of checkins) {
      let set = map.get(c.habitId);
      if (!set) {
        set = new Set<string>();
        map.set(c.habitId, set);
      }
      set.add(c.dateKey);
    }
    return map;
  }, [checkins]);

  const checkinMap = useMemo(() => {
    const map = new Map<string, Checkin>();
    for (const c of checkins) {
      map.set(c.id, c);
    }
    return map;
  }, [checkins]);

  const statsByHabit = useMemo(() => {
    const map = new Map<string, HabitStreakStats>();
    for (const habit of habits) {
      const set = checkinsByHabit.get(habit.id) ?? new Set<string>();
      map.set(habit.id, calculateHabitStats(habit, set, todayKey));
    }
    return map;
  }, [habits, checkinsByHabit, todayKey]);

  const activeHabits = useMemo(() => habits.filter((h) => !h.archived), [habits]);
  const archivedHabits = useMemo(() => habits.filter((h) => h.archived), [habits]);

  return {
    user,
    authReady,
    authPending,
    authError,
    profile,
    habits,
    activeHabits,
    archivedHabits,
    checkins,
    checkinMap,
    checkinsByHabit,
    statsByHabit,
    todayKey,
    dataLoading,
    seeding,
    signInWithGoogle,
    logout,
    createHabit,
    updateHabitDetails,
    updateHabitReminder,
    setHabitArchived,
    deleteHabit,
    toggleCheckin,
    ensureCheckinCompleted,
    updateCheckinNote,
    updateProfileReminders,
    seedStarterHabits,
  };
}
