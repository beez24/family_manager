"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { User } from "@supabase/supabase-js";
import {
  CalendarEvent,
  Chore,
  FamilyMember,
  HouseholdNote,
  HouseholdState,
  ListItem,
  ShoppingList,
} from "@/types/household";
import { householdRepository } from "@/lib/storage";
import { createSeedHouseholdState } from "@/lib/seed-data";
import {
  connectGoogleCalendarAccount,
  disconnectGoogleCalendarAccount,
  syncGoogleCalendarEvents,
} from "@/lib/google-calendar";
import {
  generateId,
  getNextDueDateForRecurrence,
  guessGroceryAisle,
  toISODate,
} from "@/lib/utils";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import {
  cloudDb,
  CloudHouseholdMeta,
  createCloudHousehold,
  fetchUserHouseholdMeta,
  joinCloudHouseholdByCode,
  loadCloudHouseholdState,
  regenerateCloudInviteCode,
  resetCloudHouseholdToDemo,
  subscribeToHouseholdRealtime,
} from "@/lib/supabase-db";
import { addDays, format } from "date-fns";

export type StorageMode = "local" | "cloud";

interface HouseholdContextValue {
  state: HouseholdState;
  isHydrated: boolean;
  storageMode: StorageMode;
  supabaseConfigured: boolean;
  authLoading: boolean;
  user: User | null;
  cloudHousehold: CloudHouseholdMeta | null;
  forceLocalMode: boolean;
  isSyncingCloud: boolean;

  // Auth & Cloud Household Actions
  signIn: (email: string, password: string) => Promise<{ error?: string }>;
  signUp: (email: string, password: string) => Promise<{ error?: string; needsEmailConfirm?: boolean }>;
  signOut: () => Promise<void>;
  enterLocalDemoMode: () => void;
  exitLocalDemoMode: () => void;
  createHouseholdInCloud: (
    name: string,
    includeDemoData: boolean,
    creatorName?: string
  ) => Promise<{ error?: string }>;
  joinHouseholdInCloud: (inviteCode: string) => Promise<{ error?: string }>;
  regenerateInviteCode: () => Promise<void>;

  // UI Drawers & Modals
  isAIDrawerOpen: boolean;
  setAIDrawerOpen: (open: boolean) => void;
  isSettingsOpen: boolean;
  setSettingsOpen: (open: boolean) => void;
  toastMessage: string | null;
  showToast: (msg: string) => void;

  // Helpers
  getMemberById: (id: string) => FamilyMember | undefined;

  // Household settings & family member actions
  updateHouseholdName: (name: string) => void;
  addMember: (
    member: Omit<FamilyMember, "id" | "points" | "currentStreak">
  ) => FamilyMember;
  updateMember: (id: string, patch: Partial<FamilyMember>) => void;
  deleteMember: (id: string) => void;
  exportBackupJSON: () => string;

  // Calendar actions
  addEvent: (event: Omit<CalendarEvent, "id">) => CalendarEvent;
  updateEvent: (id: string, patch: Partial<CalendarEvent>) => void;
  deleteEvent: (id: string) => void;
  connectGoogleCalendar: (email?: string) => Promise<void>;
  disconnectGoogleCalendar: () => Promise<void>;
  syncGoogleCalendar: () => Promise<string>;
  toggleSyncedCalendarId: (calendarId: string) => void;

  // Chore actions
  addChore: (chore: Omit<Chore, "id" | "completed" | "streak">) => Chore;
  updateChore: (id: string, patch: Partial<Chore>) => void;
  toggleChore: (id: string) => void;
  deleteChore: (id: string) => void;
  toggleAutoResetRecurring: () => void;
  resetRecurringChores: () => number;

  // List actions
  createList: (
    list: Omit<ShoppingList, "id" | "items" | "createdAt">
  ) => ShoppingList;
  deleteList: (listId: string) => void;
  addListItem: (
    listId: string,
    item: Omit<ListItem, "id" | "listId" | "checked" | "createdAt">
  ) => ListItem;
  toggleListItem: (listId: string, itemId: string) => void;
  updateListItem: (
    listId: string,
    itemId: string,
    patch: Partial<ListItem>
  ) => void;
  deleteListItem: (listId: string, itemId: string) => void;
  clearCheckedItems: (listId: string) => void;
  addIngredientsToGroceries: (ingredients: string[], note?: string) => number;

  // Household Hub notes actions
  addNote: (note: Omit<HouseholdNote, "id" | "updatedAt">) => HouseholdNote;
  updateNote: (id: string, patch: Partial<HouseholdNote>) => void;
  deleteNote: (id: string) => void;
  completeMaintenanceTask: (noteId: string) => void;

  // Workspace utilities
  resetDemoData: () => void;
}

const HouseholdContext = createContext<HouseholdContextValue | null>(null);

export function HouseholdProvider({ children }: { children: React.ReactNode }) {
  const supabaseConfigured = isSupabaseConfigured();
  const [state, setState] = useState<HouseholdState>(() =>
    createSeedHouseholdState()
  );
  const [isHydrated, setIsHydrated] = useState(false);
  const [authLoading, setAuthLoading] = useState(supabaseConfigured);
  const [user, setUser] = useState<User | null>(null);
  const [cloudHousehold, setCloudHousehold] =
    useState<CloudHouseholdMeta | null>(null);
  const [forceLocalMode, setForceLocalMode] = useState(false);
  const [isSyncingCloud, setIsSyncingCloud] = useState(false);

  const [isAIDrawerOpen, setAIDrawerOpen] = useState(false);
  const [isSettingsOpen, setSettingsOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const stateRef = useRef(state);
  stateRef.current = state;

  const cloudHouseholdRef = useRef(cloudHousehold);
  cloudHouseholdRef.current = cloudHousehold;

  const isCloudActive =
    supabaseConfigured && !forceLocalMode && Boolean(user && cloudHousehold);
  const storageMode: StorageMode = isCloudActive ? "cloud" : "local";

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(null), 3400);
    return () => clearTimeout(t);
  }, [toastMessage]);

  const runCloudMutation = useCallback(
    (task: (householdId: string) => Promise<void>) => {
      const supabase = getSupabaseClient();
      const hh = cloudHouseholdRef.current;
      if (!supabase || !hh || forceLocalMode) return;

      void task(hh.id).catch((err) => {
        console.error("[Hearth Cloud Sync Error]", err);
        showToast("Sync error — retrying from cloud");
        void loadCloudHouseholdState(supabase, hh.id)
          .then(({ state: fresh, inviteCode }) => {
            setState(fresh);
            setCloudHousehold((prev) =>
              prev ? { ...prev, inviteCode, name: fresh.settings.householdName } : prev
            );
          })
          .catch(() => {});
      });
    },
    [forceLocalMode, showToast]
  );

  // 1. Hydrate local storage when not using cloud
  useEffect(() => {
    if (!supabaseConfigured || forceLocalMode) {
      const loaded = householdRepository.load();
      setState(loaded);
      setIsHydrated(true);
      setAuthLoading(false);
    }
  }, [supabaseConfigured, forceLocalMode]);

  // 2. Persist to localStorage only in local mode
  useEffect(() => {
    if (!isHydrated || storageMode !== "local") return;
    householdRepository.save(state);
  }, [state, isHydrated, storageMode]);

  // 3. Supabase Auth Session Verification & Listener
  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase || forceLocalMode) return;

    let active = true;

    const loadUserAndHousehold = async (currentUser: User | null) => {
      if (!active) return;
      setUser(currentUser);

      if (!currentUser) {
        setCloudHousehold(null);
        setAuthLoading(false);
        return;
      }

      setIsSyncingCloud(true);
      try {
        const meta = await fetchUserHouseholdMeta(supabase, currentUser.id);
        if (!active) return;
        setCloudHousehold(meta);
        if (meta) {
          const { state: cloudState, inviteCode } =
            await loadCloudHouseholdState(supabase, meta.id);
          if (!active) return;
          setCloudHousehold({ ...meta, inviteCode });
          setState(cloudState);
          setIsHydrated(true);
        }
      } catch (err) {
        console.error("[Hearth] Failed to load cloud household:", err);
        showToast("Could not load household from Supabase");
      } finally {
        if (active) {
          setIsSyncingCloud(false);
          setAuthLoading(false);
        }
      }
    };

    void supabase.auth
      .getUser()
      .then(({ data, error }) => {
        if (error) {
          void loadUserAndHousehold(null);
        } else {
          void loadUserAndHousehold(data.user ?? null);
        }
      })
      .catch(() => {
        void loadUserAndHousehold(null);
      });

    const { data: authSub } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        void loadUserAndHousehold(session?.user ?? null);
      }
    );

    return () => {
      active = false;
      authSub.subscription.unsubscribe();
    };
  }, [forceLocalMode, showToast]);

  // 4. Realtime Cross-Device Subscription
  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase || !cloudHousehold || forceLocalMode) return;

    const householdId = cloudHousehold.id;
    const unsubscribe = subscribeToHouseholdRealtime(
      supabase,
      householdId,
      () => {
        void loadCloudHouseholdState(supabase, householdId)
          .then(({ state: fresh, inviteCode }) => {
            setState(fresh);
            setCloudHousehold((prev) =>
              prev
                ? { ...prev, inviteCode, name: fresh.settings.householdName }
                : prev
            );
          })
          .catch((err) => {
            console.warn("[Hearth Realtime refresh error]", err);
          });
      }
    );

    return unsubscribe;
  }, [cloudHousehold?.id, forceLocalMode]);

  // --- Auth & Cloud Onboarding Actions ---
  const signIn = useCallback(async (email: string, password: string) => {
    const supabase = getSupabaseClient();
    if (!supabase) return { error: "Supabase is not configured." };
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) return { error: error.message };
    setForceLocalMode(false);
    return {};
  }, []);

  const signUp = useCallback(async (email: string, password: string) => {
    const supabase = getSupabaseClient();
    if (!supabase) return { error: "Supabase is not configured." };
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
    });
    if (error) return { error: error.message };
    setForceLocalMode(false);
    const needsEmailConfirm = Boolean(data.user && !data.session);
    return { needsEmailConfirm };
  }, []);

  const signOut = useCallback(async () => {
    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    setUser(null);
    setCloudHousehold(null);
    setSettingsOpen(false);
    showToast("Signed out");
  }, [showToast]);

  const enterLocalDemoMode = useCallback(() => {
    setForceLocalMode(true);
    setState(householdRepository.load());
    setIsHydrated(true);
    setAuthLoading(false);
  }, []);

  const exitLocalDemoMode = useCallback(() => {
    setForceLocalMode(false);
    setAuthLoading(true);
  }, []);

  const createHouseholdInCloud = useCallback(
    async (name: string, includeDemoData: boolean, creatorName?: string) => {
      const supabase = getSupabaseClient();
      if (!supabase || !user) return { error: "Please sign in first." };
      try {
        setIsSyncingCloud(true);
        const meta = await createCloudHousehold(supabase, name, {
          includeDemoData,
          creatorName,
          creatorEmail: user.email,
        });
        const { state: cloudState, inviteCode } = await loadCloudHouseholdState(
          supabase,
          meta.id
        );
        setCloudHousehold({ ...meta, inviteCode });
        setState(cloudState);
        setIsHydrated(true);
        showToast(`Created "${meta.name}" — Invite Code: ${inviteCode}`);
        return {};
      } catch (err) {
        return {
          error:
            err instanceof Error ? err.message : "Failed to create household.",
        };
      } finally {
        setIsSyncingCloud(false);
      }
    },
    [user, showToast]
  );

  const joinHouseholdInCloud = useCallback(
    async (inviteCode: string) => {
      const supabase = getSupabaseClient();
      if (!supabase || !user) return { error: "Please sign in first." };
      try {
        setIsSyncingCloud(true);
        const meta = await joinCloudHouseholdByCode(supabase, inviteCode);
        const { state: cloudState, inviteCode: code } =
          await loadCloudHouseholdState(supabase, meta.id);
        setCloudHousehold({ ...meta, inviteCode: code });
        setState(cloudState);
        setIsHydrated(true);
        showToast(`Joined "${meta.name}"!`);
        return {};
      } catch (err) {
        return {
          error:
            err instanceof Error
              ? err.message
              : "Invalid invite code. Check with your family member and try again.",
        };
      } finally {
        setIsSyncingCloud(false);
      }
    },
    [user, showToast]
  );

  const regenerateInviteCode = useCallback(async () => {
    const supabase = getSupabaseClient();
    const hh = cloudHouseholdRef.current;
    if (!supabase || !hh) return;
    try {
      const newCode = await regenerateCloudInviteCode(supabase, hh.id);
      setCloudHousehold((prev) =>
        prev ? { ...prev, inviteCode: newCode } : prev
      );
      showToast(`New invite code: ${newCode}`);
    } catch {
      showToast("Failed to regenerate invite code");
    }
  }, [showToast]);

  const getMemberById = useCallback(
    (id: string) => state.members.find((m) => m.id === id),
    [state.members]
  );

  // --- Household Settings & Family Members ---
  const updateHouseholdName = useCallback(
    (name: string) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      const nextSettings = {
        ...stateRef.current.settings,
        householdName: trimmed,
      };
      setState((prev) => ({
        ...prev,
        settings: nextSettings,
      }));
      setCloudHousehold((prev) => (prev ? { ...prev, name: trimmed } : prev));
      showToast(`Household renamed to "${trimmed}"`);
      runCloudMutation(async (hhId) => {
        const supabase = getSupabaseClient()!;
        await cloudDb.updateHouseholdSettings(supabase, hhId, nextSettings);
      });
    },
    [showToast, runCloudMutation]
  );

  const addMember = useCallback(
    (member: Omit<FamilyMember, "id" | "points" | "currentStreak">) => {
      const created: FamilyMember = {
        ...member,
        id: generateId("mem"),
        points: 0,
        currentStreak: 0,
      };
      const sortOrder = stateRef.current.members.length;
      setState((prev) => ({
        ...prev,
        members: [...prev.members, created],
      }));
      showToast(`Added ${created.name} to the household`);
      runCloudMutation(async (hhId) => {
        const supabase = getSupabaseClient()!;
        await cloudDb.upsertMember(supabase, hhId, created, sortOrder);
      });
      return created;
    },
    [showToast, runCloudMutation]
  );

  const updateMember = useCallback(
    (id: string, patch: Partial<FamilyMember>) => {
      const existing = stateRef.current.members.find((m) => m.id === id);
      if (!existing) return;
      const updated: FamilyMember = { ...existing, ...patch };
      const idx = stateRef.current.members.findIndex((m) => m.id === id);

      setState((prev) => ({
        ...prev,
        members: prev.members.map((m) => (m.id === id ? updated : m)),
      }));
      showToast("Updated family member");
      runCloudMutation(async (hhId) => {
        const supabase = getSupabaseClient()!;
        await cloudDb.upsertMember(supabase, hhId, updated, Math.max(0, idx));
      });
    },
    [showToast, runCloudMutation]
  );

  const deleteMember = useCallback(
    (id: string) => {
      if (stateRef.current.members.length <= 1) {
        showToast("Keep at least one family member in the household");
        return;
      }
      const target = stateRef.current.members.find((m) => m.id === id);
      const removedName = target?.name ?? "member";

      setState((prev) => ({
        ...prev,
        members: prev.members.filter((m) => m.id !== id),
        chores: prev.chores.map((c) =>
          c.assigneeId === id ? { ...c, assigneeId: "unassigned" } : c
        ),
        events: prev.events.map((e) => ({
          ...e,
          memberIds: e.memberIds.filter((mid) => mid !== id),
        })),
        notes: prev.notes.map((n) =>
          n.mealDetails?.cookId === id
            ? { ...n, mealDetails: { ...n.mealDetails, cookId: undefined } }
            : n
        ),
      }));

      showToast(`Removed ${removedName} from the household`);
      runCloudMutation(async (hhId) => {
        const supabase = getSupabaseClient()!;
        await cloudDb.deleteMember(supabase, hhId, id);
      });
    },
    [showToast, runCloudMutation]
  );

  const exportBackupJSON = useCallback(
    () => householdRepository.exportJSON(state),
    [state]
  );

  // --- Calendar ---
  const addEvent = useCallback(
    (event: Omit<CalendarEvent, "id">) => {
      const created: CalendarEvent = { ...event, id: generateId("evt") };
      setState((prev) => ({
        ...prev,
        events: [...prev.events, created],
      }));
      showToast(`Added "${created.title}" to Family Calendar`);
      runCloudMutation(async (hhId) => {
        const supabase = getSupabaseClient()!;
        await cloudDb.upsertEvents(supabase, hhId, [created]);
      });
      return created;
    },
    [showToast, runCloudMutation]
  );

  const updateEvent = useCallback(
    (id: string, patch: Partial<CalendarEvent>) => {
      const existing = stateRef.current.events.find((e) => e.id === id);
      if (!existing) return;
      const updated = { ...existing, ...patch };
      setState((prev) => ({
        ...prev,
        events: prev.events.map((e) => (e.id === id ? updated : e)),
      }));
      runCloudMutation(async (hhId) => {
        const supabase = getSupabaseClient()!;
        await cloudDb.upsertEvents(supabase, hhId, [updated]);
      });
    },
    [runCloudMutation]
  );

  const deleteEvent = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        events: prev.events.filter((e) => e.id !== id),
      }));
      showToast("Event removed from calendar");
      runCloudMutation(async (hhId) => {
        const supabase = getSupabaseClient()!;
        await cloudDb.deleteEvent(supabase, hhId, id);
      });
    },
    [showToast, runCloudMutation]
  );

  const connectGoogleCalendar = useCallback(
    async (email?: string) => {
      const nextGoogle = await connectGoogleCalendarAccount(
        email,
        stateRef.current.members
      );
      const nextSettings = {
        ...stateRef.current.settings,
        googleCalendar: nextGoogle,
      };
      setState((prev) => ({
        ...prev,
        settings: nextSettings,
      }));
      showToast(`Connected Google Calendar (${nextGoogle.accountEmail})`);
      runCloudMutation(async (hhId) => {
        const supabase = getSupabaseClient()!;
        await cloudDb.updateHouseholdSettings(supabase, hhId, nextSettings);
      });
    },
    [showToast, runCloudMutation]
  );

  const disconnectGoogleCalendar = useCallback(async () => {
    const nextGoogle = await disconnectGoogleCalendarAccount();
    const nextSettings = {
      ...stateRef.current.settings,
      googleCalendar: nextGoogle,
    };
    setState((prev) => ({
      ...prev,
      settings: nextSettings,
    }));
    showToast("Disconnected Google Calendar");
    runCloudMutation(async (hhId) => {
      const supabase = getSupabaseClient()!;
      await cloudDb.updateHouseholdSettings(supabase, hhId, nextSettings);
    });
  }, [showToast, runCloudMutation]);

  const syncGoogleCalendar = useCallback(async () => {
    const result = await syncGoogleCalendarEvents(
      stateRef.current.events,
      stateRef.current.settings.googleCalendar.syncedCalendarIds
    );
    const scopedImported = result.importedEvents.map((e) => ({
      ...e,
      id: generateId("evt"),
    }));
    const nextSettings = {
      ...stateRef.current.settings,
      googleCalendar: {
        ...stateRef.current.settings.googleCalendar,
        connected: true,
        lastSyncedAt: result.syncedAt,
      },
    };
    setState((prev) => ({
      ...prev,
      events: [...prev.events, ...scopedImported],
      settings: nextSettings,
    }));
    showToast(result.statusMessage);
    runCloudMutation(async (hhId) => {
      const supabase = getSupabaseClient()!;
      await cloudDb.upsertEvents(supabase, hhId, scopedImported);
      await cloudDb.updateHouseholdSettings(supabase, hhId, nextSettings);
    });
    return result.statusMessage;
  }, [showToast, runCloudMutation]);

  const toggleSyncedCalendarId = useCallback(
    (calendarId: string) => {
      const current = stateRef.current.settings.googleCalendar.syncedCalendarIds;
      const next = current.includes(calendarId)
        ? current.filter((c) => c !== calendarId)
        : [...current, calendarId];
      const nextSettings = {
        ...stateRef.current.settings,
        googleCalendar: {
          ...stateRef.current.settings.googleCalendar,
          syncedCalendarIds: next,
        },
      };
      setState((prev) => ({
        ...prev,
        settings: nextSettings,
      }));
      runCloudMutation(async (hhId) => {
        const supabase = getSupabaseClient()!;
        await cloudDb.updateHouseholdSettings(supabase, hhId, nextSettings);
      });
    },
    [runCloudMutation]
  );

  // --- Chores ---
  const addChore = useCallback(
    (chore: Omit<Chore, "id" | "completed" | "streak">) => {
      const created: Chore = {
        ...chore,
        id: generateId("chr"),
        completed: false,
        streak: 0,
      };
      setState((prev) => ({
        ...prev,
        chores: [created, ...prev.chores],
      }));
      showToast(`Added chore "${created.title}"`);
      runCloudMutation(async (hhId) => {
        const supabase = getSupabaseClient()!;
        await cloudDb.upsertChores(supabase, hhId, [created]);
      });
      return created;
    },
    [showToast, runCloudMutation]
  );

  const updateChore = useCallback(
    (id: string, patch: Partial<Chore>) => {
      const existing = stateRef.current.chores.find((c) => c.id === id);
      if (!existing) return;
      const updated = { ...existing, ...patch };
      setState((prev) => ({
        ...prev,
        chores: prev.chores.map((c) => (c.id === id ? updated : c)),
      }));
      runCloudMutation(async (hhId) => {
        const supabase = getSupabaseClient()!;
        await cloudDb.upsertChores(supabase, hhId, [updated]);
      });
    },
    [runCloudMutation]
  );

  const toggleChore = useCallback(
    (id: string) => {
      const target = stateRef.current.chores.find((c) => c.id === id);
      if (!target) return;

      const nextCompleted = !target.completed;
      const pointDelta = nextCompleted ? target.points : -target.points;
      const updatedChore: Chore = {
        ...target,
        completed: nextCompleted,
        completedAt: nextCompleted ? new Date().toISOString() : undefined,
        streak: nextCompleted
          ? target.streak + 1
          : Math.max(0, target.streak - 1),
      };

      const memberIdx = stateRef.current.members.findIndex(
        (m) => m.id === target.assigneeId
      );
      const updatedMember =
        memberIdx >= 0
          ? {
              ...stateRef.current.members[memberIdx],
              points: Math.max(
                0,
                stateRef.current.members[memberIdx].points + pointDelta
              ),
              currentStreak: nextCompleted
                ? stateRef.current.members[memberIdx].currentStreak + 1
                : Math.max(
                    0,
                    stateRef.current.members[memberIdx].currentStreak - 1
                  ),
            }
          : null;

      setState((prev) => ({
        ...prev,
        chores: prev.chores.map((c) => (c.id === id ? updatedChore : c)),
        members: updatedMember
          ? prev.members.map((m) =>
              m.id === updatedMember.id ? updatedMember : m
            )
          : prev.members,
      }));

      runCloudMutation(async (hhId) => {
        const supabase = getSupabaseClient()!;
        await cloudDb.upsertChores(supabase, hhId, [updatedChore]);
        if (updatedMember) {
          await cloudDb.upsertMember(supabase, hhId, updatedMember, memberIdx);
        }
      });
    },
    [runCloudMutation]
  );

  const deleteChore = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        chores: prev.chores.filter((c) => c.id !== id),
      }));
      showToast("Chore deleted");
      runCloudMutation(async (hhId) => {
        const supabase = getSupabaseClient()!;
        await cloudDb.deleteChore(supabase, hhId, id);
      });
    },
    [showToast, runCloudMutation]
  );

  const toggleAutoResetRecurring = useCallback(() => {
    const next = !stateRef.current.settings.autoResetRecurring;
    const nextSettings = {
      ...stateRef.current.settings,
      autoResetRecurring: next,
    };
    setState((prev) => ({
      ...prev,
      settings: nextSettings,
    }));
    showToast(
      next ? "Auto-Reset Recurring enabled" : "Auto-Reset Recurring paused"
    );
    runCloudMutation(async (hhId) => {
      const supabase = getSupabaseClient()!;
      await cloudDb.updateHouseholdSettings(supabase, hhId, nextSettings);
    });
  }, [showToast, runCloudMutation]);

  const resetRecurringChores = useCallback(() => {
    const today = toISODate();
    const updatedChores: Chore[] = [];
    const nextChores = stateRef.current.chores.map((c) => {
      if (c.recurrence.frequency !== "none" && c.completed) {
        const nextChore: Chore = {
          ...c,
          completed: false,
          completedAt: undefined,
          dueDate: getNextDueDateForRecurrence(c.recurrence, today),
        };
        updatedChores.push(nextChore);
        return nextChore;
      }
      return c;
    });

    const nextSettings = {
      ...stateRef.current.settings,
      lastRecurringResetAt: today,
    };

    setState((prev) => ({
      ...prev,
      chores: nextChores,
      settings: nextSettings,
    }));

    showToast(
      updatedChores.length > 0
        ? `Reset ${updatedChores.length} recurring chore${updatedChores.length > 1 ? "s" : ""} for the next cycle`
        : "No completed recurring chores to reset"
    );

    if (updatedChores.length > 0) {
      runCloudMutation(async (hhId) => {
        const supabase = getSupabaseClient()!;
        await cloudDb.upsertChores(supabase, hhId, updatedChores);
        await cloudDb.updateHouseholdSettings(supabase, hhId, nextSettings);
      });
    }
    return updatedChores.length;
  }, [showToast, runCloudMutation]);

  // --- Lists ---
  const createList = useCallback(
    (list: Omit<ShoppingList, "id" | "items" | "createdAt">) => {
      const created: ShoppingList = {
        ...list,
        id: generateId("list"),
        items: [],
        createdAt: toISODate(),
      };
      setState((prev) => ({
        ...prev,
        lists: [...prev.lists, created],
      }));
      showToast(`Created "${created.name}" list`);
      runCloudMutation(async (hhId) => {
        const supabase = getSupabaseClient()!;
        await cloudDb.upsertList(supabase, hhId, created);
      });
      return created;
    },
    [showToast, runCloudMutation]
  );

  const deleteList = useCallback(
    (listId: string) => {
      setState((prev) => ({
        ...prev,
        lists: prev.lists.filter((l) => l.id !== listId),
      }));
      showToast("List removed");
      runCloudMutation(async (hhId) => {
        const supabase = getSupabaseClient()!;
        await cloudDb.deleteList(supabase, hhId, listId);
      });
    },
    [showToast, runCloudMutation]
  );

  const addListItem = useCallback(
    (
      listId: string,
      item: Omit<ListItem, "id" | "listId" | "checked" | "createdAt">
    ) => {
      const targetList = stateRef.current.lists.find((l) => l.id === listId);
      const created: ListItem = {
        ...item,
        id: generateId("itm"),
        listId,
        checked: false,
        createdAt: toISODate(),
        aisle:
          targetList?.type === "grocery"
            ? item.aisle ?? guessGroceryAisle(item.name)
            : item.aisle,
      };
      setState((prev) => ({
        ...prev,
        lists: prev.lists.map((l) =>
          l.id === listId ? { ...l, items: [created, ...l.items] } : l
        ),
      }));
      runCloudMutation(async (hhId) => {
        const supabase = getSupabaseClient()!;
        await cloudDb.upsertListItems(supabase, hhId, [created]);
      });
      return created;
    },
    [runCloudMutation]
  );

  const toggleListItem = useCallback(
    (listId: string, itemId: string) => {
      const list = stateRef.current.lists.find((l) => l.id === listId);
      const item = list?.items.find((i) => i.id === itemId);
      if (!item) return;
      const updated = { ...item, checked: !item.checked };

      setState((prev) => ({
        ...prev,
        lists: prev.lists.map((l) =>
          l.id === listId
            ? {
                ...l,
                items: l.items.map((i) => (i.id === itemId ? updated : i)),
              }
            : l
        ),
      }));
      runCloudMutation(async (hhId) => {
        const supabase = getSupabaseClient()!;
        await cloudDb.upsertListItems(supabase, hhId, [updated]);
      });
    },
    [runCloudMutation]
  );

  const updateListItem = useCallback(
    (listId: string, itemId: string, patch: Partial<ListItem>) => {
      const list = stateRef.current.lists.find((l) => l.id === listId);
      const item = list?.items.find((i) => i.id === itemId);
      if (!item) return;
      const updated = { ...item, ...patch };

      setState((prev) => ({
        ...prev,
        lists: prev.lists.map((l) =>
          l.id === listId
            ? {
                ...l,
                items: l.items.map((i) => (i.id === itemId ? updated : i)),
              }
            : l
        ),
      }));
      runCloudMutation(async (hhId) => {
        const supabase = getSupabaseClient()!;
        await cloudDb.upsertListItems(supabase, hhId, [updated]);
      });
    },
    [runCloudMutation]
  );

  const deleteListItem = useCallback(
    (listId: string, itemId: string) => {
      setState((prev) => ({
        ...prev,
        lists: prev.lists.map((l) =>
          l.id === listId
            ? { ...l, items: l.items.filter((i) => i.id !== itemId) }
            : l
        ),
      }));
      runCloudMutation(async (hhId) => {
        const supabase = getSupabaseClient()!;
        await cloudDb.deleteListItem(supabase, hhId, itemId);
      });
    },
    [runCloudMutation]
  );

  const clearCheckedItems = useCallback(
    (listId: string) => {
      setState((prev) => ({
        ...prev,
        lists: prev.lists.map((l) =>
          l.id === listId ? { ...l, items: l.items.filter((i) => !i.checked) } : l
        ),
      }));
      showToast("Cleared checked items");
      runCloudMutation(async (hhId) => {
        const supabase = getSupabaseClient()!;
        await cloudDb.clearCheckedListItems(supabase, hhId, listId);
      });
    },
    [showToast, runCloudMutation]
  );

  const addIngredientsToGroceries = useCallback(
    (ingredients: string[], note?: string) => {
      const grocery = stateRef.current.lists.find((l) => l.type === "grocery");
      if (!grocery) return 0;

      const existingNames = new Set(
        grocery.items
          .filter((i) => !i.checked)
          .map((i) => i.name.toLowerCase().trim())
      );
      const newItems: ListItem[] = [];
      for (const raw of ingredients) {
        const clean = raw.trim();
        if (!clean || existingNames.has(clean.toLowerCase())) continue;
        existingNames.add(clean.toLowerCase());
        newItems.push({
          id: generateId("itm"),
          listId: grocery.id,
          name: clean,
          aisle: guessGroceryAisle(clean),
          notes: note,
          checked: false,
          createdAt: toISODate(),
        });
      }

      if (newItems.length > 0) {
        setState((prev) => ({
          ...prev,
          lists: prev.lists.map((l) =>
            l.id === grocery.id ? { ...l, items: [...newItems, ...l.items] } : l
          ),
        }));
        runCloudMutation(async (hhId) => {
          const supabase = getSupabaseClient()!;
          await cloudDb.upsertListItems(supabase, hhId, newItems);
        });
      }

      showToast(
        newItems.length > 0
          ? `Added ${newItems.length} ingredient${newItems.length > 1 ? "s" : ""} to Groceries`
          : "All ingredients are already on your Groceries list!"
      );
      return newItems.length;
    },
    [showToast, runCloudMutation]
  );

  // --- Notes / Hub ---
  const addNote = useCallback(
    (note: Omit<HouseholdNote, "id" | "updatedAt">) => {
      const created: HouseholdNote = {
        ...note,
        id: generateId("note"),
        updatedAt: toISODate(),
      };
      setState((prev) => ({
        ...prev,
        notes: [created, ...prev.notes],
      }));
      showToast(`Saved "${created.title}" to Household Hub`);
      runCloudMutation(async (hhId) => {
        const supabase = getSupabaseClient()!;
        await cloudDb.upsertNote(supabase, hhId, created);
      });
      return created;
    },
    [showToast, runCloudMutation]
  );

  const updateNote = useCallback(
    (id: string, patch: Partial<HouseholdNote>) => {
      const existing = stateRef.current.notes.find((n) => n.id === id);
      if (!existing) return;
      const updated: HouseholdNote = {
        ...existing,
        ...patch,
        updatedAt: toISODate(),
      };
      setState((prev) => ({
        ...prev,
        notes: prev.notes.map((n) => (n.id === id ? updated : n)),
      }));
      runCloudMutation(async (hhId) => {
        const supabase = getSupabaseClient()!;
        await cloudDb.upsertNote(supabase, hhId, updated);
      });
    },
    [runCloudMutation]
  );

  const deleteNote = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        notes: prev.notes.filter((n) => n.id !== id),
      }));
      showToast("Removed from Household Hub");
      runCloudMutation(async (hhId) => {
        const supabase = getSupabaseClient()!;
        await cloudDb.deleteNote(supabase, hhId, id);
      });
    },
    [showToast, runCloudMutation]
  );

  const completeMaintenanceTask = useCallback(
    (noteId: string) => {
      const existing = stateRef.current.notes.find((n) => n.id === noteId);
      if (!existing?.maintenanceDetails) return;
      const today = toISODate();
      const nextDue = format(
        addDays(new Date(), existing.maintenanceDetails.intervalDays),
        "yyyy-MM-dd"
      );
      const updated: HouseholdNote = {
        ...existing,
        updatedAt: today,
        maintenanceDetails: {
          ...existing.maintenanceDetails,
          lastCompleted: today,
          nextDue,
        },
      };
      setState((prev) => ({
        ...prev,
        notes: prev.notes.map((n) => (n.id === noteId ? updated : n)),
      }));
      showToast("Maintenance logged — next due date updated!");
      runCloudMutation(async (hhId) => {
        const supabase = getSupabaseClient()!;
        await cloudDb.upsertNote(supabase, hhId, updated);
      });
    },
    [showToast, runCloudMutation]
  );

  const resetDemoData = useCallback(() => {
    const supabase = getSupabaseClient();
    const hh = cloudHouseholdRef.current;
    if (supabase && hh && !forceLocalMode) {
      setIsSyncingCloud(true);
      void resetCloudHouseholdToDemo(
        supabase,
        hh.id,
        stateRef.current.settings.householdName
      )
        .then((fresh) => {
          setState(fresh);
          showToast("Cloud household restored with fresh demo data");
        })
        .catch(() => {
          showToast("Failed to reset cloud demo data");
        })
        .finally(() => setIsSyncingCloud(false));
      return;
    }

    const fresh = householdRepository.reset();
    setState(fresh);
    showToast("Demo data restored to defaults");
  }, [forceLocalMode, showToast]);

  return (
    <HouseholdContext.Provider
      value={{
        state,
        isHydrated,
        storageMode,
        supabaseConfigured,
        authLoading,
        user,
        cloudHousehold,
        forceLocalMode,
        isSyncingCloud,
        signIn,
        signUp,
        signOut,
        enterLocalDemoMode,
        exitLocalDemoMode,
        createHouseholdInCloud,
        joinHouseholdInCloud,
        regenerateInviteCode,
        isAIDrawerOpen,
        setAIDrawerOpen,
        isSettingsOpen,
        setSettingsOpen,
        toastMessage,
        showToast,
        getMemberById,
        updateHouseholdName,
        addMember,
        updateMember,
        deleteMember,
        exportBackupJSON,
        addEvent,
        updateEvent,
        deleteEvent,
        connectGoogleCalendar,
        disconnectGoogleCalendar,
        syncGoogleCalendar,
        toggleSyncedCalendarId,
        addChore,
        updateChore,
        toggleChore,
        deleteChore,
        toggleAutoResetRecurring,
        resetRecurringChores,
        createList,
        deleteList,
        addListItem,
        toggleListItem,
        updateListItem,
        deleteListItem,
        clearCheckedItems,
        addIngredientsToGroceries,
        addNote,
        updateNote,
        deleteNote,
        completeMaintenanceTask,
        resetDemoData,
      }}
    >
      {children}
    </HouseholdContext.Provider>
  );
}

export function useHousehold() {
  const ctx = useContext(HouseholdContext);
  if (!ctx) {
    throw new Error("useHousehold must be used within a HouseholdProvider");
  }
  return ctx;
}
