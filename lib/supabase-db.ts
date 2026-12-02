import { SupabaseClient } from "@supabase/supabase-js";
import {
  CalendarEvent,
  Chore,
  FamilyMember,
  GoogleCalendarSyncState,
  HouseholdNote,
  HouseholdSettings,
  HouseholdState,
  ListItem,
  ShoppingList,
} from "@/types/household";
import { createSeedHouseholdState, SCHEMA_VERSION } from "@/lib/seed-data";
import { deriveInitials, toISODate } from "@/lib/utils";

export interface CloudHouseholdMeta {
  id: string;
  name: string;
  inviteCode: string;
  role: "owner" | "member";
}

// ----------------------------------------------------------------------------
// Row <-> Domain Mappers
// ----------------------------------------------------------------------------

function memberToRow(householdId: string, m: FamilyMember, sortOrder = 0) {
  return {
    id: m.id,
    household_id: householdId,
    name: m.name,
    role: m.role,
    initials: m.initials,
    color: m.color,
    soft_color: m.softColor,
    email: m.email ?? null,
    google_calendar_id: m.googleCalendarId ?? null,
    points: m.points,
    current_streak: m.currentStreak,
    sort_order: sortOrder,
  };
}

function rowToMember(r: Record<string, unknown>): FamilyMember {
  return {
    id: String(r.id),
    name: String(r.name),
    role: (r.role as FamilyMember["role"]) ?? "parent",
    initials: String(r.initials),
    color: String(r.color ?? "#C65D3B"),
    softColor: String(r.soft_color ?? "#FCEEE8"),
    email: (r.email as string | null) ?? undefined,
    googleCalendarId: (r.google_calendar_id as string | null) ?? undefined,
    points: Number(r.points ?? 0),
    currentStreak: Number(r.current_streak ?? 0),
  };
}

function eventToRow(householdId: string, e: CalendarEvent) {
  return {
    id: e.id,
    household_id: householdId,
    title: e.title,
    date: e.date,
    start_time: e.startTime ?? null,
    end_time: e.endTime ?? null,
    all_day: e.allDay,
    location: e.location ?? null,
    description: e.description ?? null,
    member_ids: e.memberIds ?? [],
    is_shared: e.isShared,
    category: e.category,
    source: e.source,
    google_event_id: e.googleEventId ?? null,
    google_calendar_id: e.googleCalendarId ?? null,
  };
}

function rowToEvent(r: Record<string, unknown>): CalendarEvent {
  return {
    id: String(r.id),
    title: String(r.title),
    date: String(r.date),
    startTime: (r.start_time as string | null) ?? undefined,
    endTime: (r.end_time as string | null) ?? undefined,
    allDay: Boolean(r.all_day),
    location: (r.location as string | null) ?? undefined,
    description: (r.description as string | null) ?? undefined,
    memberIds: Array.isArray(r.member_ids) ? (r.member_ids as string[]) : [],
    isShared: Boolean(r.is_shared),
    category: (r.category as CalendarEvent["category"]) ?? "family",
    source: (r.source as CalendarEvent["source"]) ?? "hearth",
    googleEventId: (r.google_event_id as string | null) ?? undefined,
    googleCalendarId: (r.google_calendar_id as string | null) ?? undefined,
  };
}

function choreToRow(householdId: string, c: Chore) {
  return {
    id: c.id,
    household_id: householdId,
    title: c.title,
    description: c.description ?? null,
    assignee_id: c.assigneeId,
    priority: c.priority,
    due_date: c.dueDate,
    recurrence: c.recurrence,
    completed: c.completed,
    completed_at: c.completedAt ?? null,
    streak: c.streak,
    points: c.points,
    room: c.room ?? null,
  };
}

function rowToChore(r: Record<string, unknown>): Chore {
  return {
    id: String(r.id),
    title: String(r.title),
    description: (r.description as string | null) ?? undefined,
    assigneeId: String(r.assignee_id ?? "unassigned"),
    priority: (r.priority as Chore["priority"]) ?? "medium",
    dueDate: String(r.due_date),
    recurrence: (r.recurrence as Chore["recurrence"]) ?? { frequency: "none" },
    completed: Boolean(r.completed),
    completedAt: (r.completed_at as string | null) ?? undefined,
    streak: Number(r.streak ?? 0),
    points: Number(r.points ?? 15),
    room: (r.room as string | null) ?? undefined,
  };
}

function listToRow(householdId: string, l: ShoppingList) {
  return {
    id: l.id,
    household_id: householdId,
    name: l.name,
    type: l.type,
    description: l.description ?? null,
    icon: l.icon,
    color: l.color,
    created_at: l.createdAt,
  };
}

function listItemToRow(householdId: string, item: ListItem) {
  return {
    id: item.id,
    household_id: householdId,
    list_id: item.listId,
    name: item.name,
    checked: item.checked,
    quantity: item.quantity ?? null,
    aisle: item.aisle ?? null,
    store_tag: item.storeTag ?? null,
    estimated_cost: item.estimatedCost ?? null,
    url: item.url ?? null,
    notes: item.notes ?? null,
    added_by: item.addedBy ?? null,
    created_at: item.createdAt,
  };
}

function rowToListItem(r: Record<string, unknown>): ListItem {
  return {
    id: String(r.id),
    listId: String(r.list_id),
    name: String(r.name),
    checked: Boolean(r.checked),
    quantity: (r.quantity as string | null) ?? undefined,
    aisle: (r.aisle as ListItem["aisle"]) ?? undefined,
    storeTag: (r.store_tag as string | null) ?? undefined,
    estimatedCost:
      r.estimated_cost !== null && r.estimated_cost !== undefined
        ? Number(r.estimated_cost)
        : undefined,
    url: (r.url as string | null) ?? undefined,
    notes: (r.notes as string | null) ?? undefined,
    addedBy: (r.added_by as string | null) ?? undefined,
    createdAt: String(r.created_at ?? toISODate()),
  };
}

function noteToRow(householdId: string, n: HouseholdNote) {
  return {
    id: n.id,
    household_id: householdId,
    section: n.section,
    title: n.title,
    content: n.content,
    pinned: Boolean(n.pinned),
    tags: n.tags ?? null,
    wifi_details: n.wifiDetails ?? null,
    contact_details: n.contactDetails ?? null,
    meal_details: n.mealDetails ?? null,
    maintenance_details: n.maintenanceDetails ?? null,
    updated_at: n.updatedAt,
  };
}

function rowToNote(r: Record<string, unknown>): HouseholdNote {
  return {
    id: String(r.id),
    section: (r.section as HouseholdNote["section"]) ?? "general",
    title: String(r.title),
    content: String(r.content ?? ""),
    pinned: Boolean(r.pinned),
    tags: Array.isArray(r.tags) ? (r.tags as string[]) : undefined,
    wifiDetails: (r.wifi_details as HouseholdNote["wifiDetails"]) ?? undefined,
    contactDetails:
      (r.contact_details as HouseholdNote["contactDetails"]) ?? undefined,
    mealDetails: (r.meal_details as HouseholdNote["mealDetails"]) ?? undefined,
    maintenanceDetails:
      (r.maintenance_details as HouseholdNote["maintenanceDetails"]) ??
      undefined,
    updatedAt: String(r.updated_at ?? toISODate()),
  };
}

/**
 * Rewrites seed IDs with a unique household prefix so multiple households
 * can safely seed demo data in the same Supabase database without PK clashes.
 */
function scopeSeedStateToHousehold(
  householdId: string,
  householdName: string
): HouseholdState {
  const seed = createSeedHouseholdState();
  const pfx = householdId.replace(/-/g, "").slice(0, 8);
  const mapMemberId = (id: string) =>
    id === "unassigned" ? "unassigned" : `${pfx}-${id}`;

  return {
    ...seed,
    members: seed.members.map((m) => ({
      ...m,
      id: mapMemberId(m.id),
    })),
    events: seed.events.map((e) => ({
      ...e,
      id: `${pfx}-${e.id}`,
      memberIds: e.memberIds.map(mapMemberId),
    })),
    chores: seed.chores.map((c) => ({
      ...c,
      id: `${pfx}-${c.id}`,
      assigneeId: mapMemberId(c.assigneeId),
    })),
    lists: seed.lists.map((l) => {
      const scopedListId = `${pfx}-${l.id}`;
      return {
        ...l,
        id: scopedListId,
        items: l.items.map((item) => ({
          ...item,
          id: `${pfx}-${item.id}`,
          listId: scopedListId,
          addedBy: item.addedBy ? mapMemberId(item.addedBy) : undefined,
        })),
      };
    }),
    notes: seed.notes.map((n) => ({
      ...n,
      id: `${pfx}-${n.id}`,
      mealDetails: n.mealDetails
        ? {
            ...n.mealDetails,
            cookId: n.mealDetails.cookId
              ? mapMemberId(n.mealDetails.cookId)
              : undefined,
          }
        : undefined,
    })),
    settings: {
      ...seed.settings,
      householdName,
    },
  };
}

// ----------------------------------------------------------------------------
// Household Membership & Lifecycle
// ----------------------------------------------------------------------------

export async function fetchUserHouseholdMeta(
  supabase: SupabaseClient,
  userId: string
): Promise<CloudHouseholdMeta | null> {
  const { data: link, error: linkErr } = await supabase
    .from("hearth_household_users")
    .select("household_id, role")
    .eq("user_id", userId)
    .order("joined_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (linkErr) throw linkErr;
  if (!link) return null;

  const { data: hh, error: hhErr } = await supabase
    .from("hearth_households")
    .select("id, name, invite_code")
    .eq("id", link.household_id)
    .single();

  if (hhErr) throw hhErr;

  return {
    id: String(hh.id),
    name: String(hh.name),
    inviteCode: String(hh.invite_code),
    role: (link.role as "owner" | "member") ?? "member",
  };
}

export async function createCloudHousehold(
  supabase: SupabaseClient,
  householdName: string,
  options: {
    includeDemoData: boolean;
    creatorName?: string;
    creatorEmail?: string;
  }
): Promise<CloudHouseholdMeta> {
  const { data, error } = await supabase.rpc("create_hearth_household", {
    p_name: householdName.trim() || "My Household",
  });
  if (error) throw error;

  const row = Array.isArray(data) ? data[0] : data;
  if (!row?.id) {
    throw new Error("Failed to create household in Supabase.");
  }

  const meta: CloudHouseholdMeta = {
    id: String(row.id),
    name: String(row.name),
    inviteCode: String(row.invite_code),
    role: "owner",
  };

  if (options.includeDemoData) {
    const scoped = scopeSeedStateToHousehold(meta.id, meta.name);
    await replaceAllCloudHouseholdData(supabase, meta.id, scoped);
  } else {
    const pfx = meta.id.replace(/-/g, "").slice(0, 8);
    const displayName =
      options.creatorName?.trim() ||
      options.creatorEmail?.split("@")[0] ||
      "Home Owner";
    const starterMember: FamilyMember = {
      id: `${pfx}-mem-owner`,
      name: displayName,
      role: "parent",
      initials: deriveInitials(displayName),
      color: "#C65D3B",
      softColor: "#FCEEE8",
      email: options.creatorEmail,
      points: 0,
      currentStreak: 0,
    };
    const today = toISODate();
    const starterLists: ShoppingList[] = [
      {
        id: `${pfx}-list-groceries`,
        name: "Groceries",
        type: "grocery",
        description: "Weekly kitchen & pantry restock, auto-grouped by aisle.",
        icon: "shopping-cart",
        color: "#3E7A56",
        items: [],
        createdAt: today,
      },
      {
        id: `${pfx}-list-shopping`,
        name: "General Shopping",
        type: "shopping",
        description: "Household purchases with store tags & estimated cost.",
        icon: "shopping-bag",
        color: "#C65D3B",
        items: [],
        createdAt: today,
      },
    ];

    const { error: mErr } = await supabase
      .from("hearth_family_members")
      .insert([memberToRow(meta.id, starterMember, 0)]);
    if (mErr) throw mErr;

    const { error: lErr } = await supabase
      .from("hearth_shopping_lists")
      .insert(starterLists.map((l) => listToRow(meta.id, l)));
    if (lErr) throw lErr;
  }

  return meta;
}

export async function joinCloudHouseholdByCode(
  supabase: SupabaseClient,
  inviteCode: string
): Promise<CloudHouseholdMeta> {
  const { data, error } = await supabase.rpc("join_hearth_household_by_code", {
    p_invite_code: inviteCode.trim(),
  });
  if (error) throw error;

  const row = Array.isArray(data) ? data[0] : data;
  if (!row?.id) {
    throw new Error("Could not join household with that invite code.");
  }

  return {
    id: String(row.id),
    name: String(row.name),
    inviteCode: String(row.invite_code),
    role: "member",
  };
}

export async function regenerateCloudInviteCode(
  supabase: SupabaseClient,
  householdId: string
): Promise<string> {
  const { data, error } = await supabase.rpc("regenerate_hearth_invite_code", {
    p_household_id: householdId,
  });
  if (error) throw error;
  return String(data);
}

// ----------------------------------------------------------------------------
// Full State Load & Bulk Replace (for Demo Seed / Reset)
// ----------------------------------------------------------------------------

export async function loadCloudHouseholdState(
  supabase: SupabaseClient,
  householdId: string
): Promise<{ state: HouseholdState; inviteCode: string }> {
  const [hhRes, memRes, evtRes, chrRes, lstRes, itmRes, noteRes] =
    await Promise.all([
      supabase
        .from("hearth_households")
        .select("*")
        .eq("id", householdId)
        .single(),
      supabase
        .from("hearth_family_members")
        .select("*")
        .eq("household_id", householdId)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true }),
      supabase
        .from("hearth_calendar_events")
        .select("*")
        .eq("household_id", householdId)
        .order("date", { ascending: true }),
      supabase
        .from("hearth_chores")
        .select("*")
        .eq("household_id", householdId)
        .order("due_date", { ascending: true }),
      supabase
        .from("hearth_shopping_lists")
        .select("*")
        .eq("household_id", householdId)
        .order("created_at", { ascending: true }),
      supabase
        .from("hearth_list_items")
        .select("*")
        .eq("household_id", householdId)
        .order("created_at", { ascending: false }),
      supabase
        .from("hearth_notes")
        .select("*")
        .eq("household_id", householdId)
        .order("updated_at", { ascending: false }),
    ]);

  const firstError =
    hhRes.error ||
    memRes.error ||
    evtRes.error ||
    chrRes.error ||
    lstRes.error ||
    itmRes.error ||
    noteRes.error;
  if (firstError) throw firstError;

  const hh = hhRes.data as Record<string, unknown>;
  const allItems = (itmRes.data ?? []).map((r) =>
    rowToListItem(r as Record<string, unknown>)
  );

  const lists: ShoppingList[] = (lstRes.data ?? []).map((r) => {
    const rec = r as Record<string, unknown>;
    const id = String(rec.id);
    return {
      id,
      name: String(rec.name),
      type: (rec.type as ShoppingList["type"]) ?? "custom",
      description: (rec.description as string | null) ?? undefined,
      icon: (rec.icon as ShoppingList["icon"]) ?? "list-todo",
      color: String(rec.color ?? "#3E7A56"),
      createdAt: String(rec.created_at ?? toISODate()),
      items: allItems.filter((i) => i.listId === id),
    };
  });

  const defaultGoogle: GoogleCalendarSyncState = {
    connected: false,
    syncedCalendarIds: [],
    autoSync: false,
  };

  const settings: HouseholdSettings = {
    householdName: String(hh.name ?? "My Household"),
    autoResetRecurring: Boolean(hh.auto_reset_recurring ?? true),
    lastRecurringResetAt:
      (hh.last_recurring_reset_at as string | null) ?? undefined,
    googleCalendar: {
      ...defaultGoogle,
      ...((hh.google_calendar as Partial<GoogleCalendarSyncState>) ?? {}),
    },
  };

  return {
    inviteCode: String(hh.invite_code ?? ""),
    state: {
      version: SCHEMA_VERSION,
      members: (memRes.data ?? []).map((r) =>
        rowToMember(r as Record<string, unknown>)
      ),
      events: (evtRes.data ?? []).map((r) =>
        rowToEvent(r as Record<string, unknown>)
      ),
      chores: (chrRes.data ?? []).map((r) =>
        rowToChore(r as Record<string, unknown>)
      ),
      lists,
      notes: (noteRes.data ?? []).map((r) =>
        rowToNote(r as Record<string, unknown>)
      ),
      settings,
    },
  };
}

export async function replaceAllCloudHouseholdData(
  supabase: SupabaseClient,
  householdId: string,
  state: HouseholdState
): Promise<void> {
  // Clear child tables first
  await Promise.all([
    supabase.from("hearth_list_items").delete().eq("household_id", householdId),
    supabase.from("hearth_calendar_events").delete().eq("household_id", householdId),
    supabase.from("hearth_chores").delete().eq("household_id", householdId),
    supabase.from("hearth_notes").delete().eq("household_id", householdId),
  ]);
  await Promise.all([
    supabase.from("hearth_shopping_lists").delete().eq("household_id", householdId),
    supabase.from("hearth_family_members").delete().eq("household_id", householdId),
  ]);

  // Update household settings
  await supabase
    .from("hearth_households")
    .update({
      name: state.settings.householdName,
      auto_reset_recurring: state.settings.autoResetRecurring,
      last_recurring_reset_at: state.settings.lastRecurringResetAt ?? null,
      google_calendar: state.settings.googleCalendar,
      updated_at: new Date().toISOString(),
    })
    .eq("id", householdId);

  if (state.members.length > 0) {
    const { error } = await supabase
      .from("hearth_family_members")
      .insert(state.members.map((m, idx) => memberToRow(householdId, m, idx)));
    if (error) throw error;
  }

  if (state.events.length > 0) {
    const { error } = await supabase
      .from("hearth_calendar_events")
      .insert(state.events.map((e) => eventToRow(householdId, e)));
    if (error) throw error;
  }

  if (state.chores.length > 0) {
    const { error } = await supabase
      .from("hearth_chores")
      .insert(state.chores.map((c) => choreToRow(householdId, c)));
    if (error) throw error;
  }

  if (state.lists.length > 0) {
    const { error } = await supabase
      .from("hearth_shopping_lists")
      .insert(state.lists.map((l) => listToRow(householdId, l)));
    if (error) throw error;

    const flatItems = state.lists.flatMap((l) => l.items);
    if (flatItems.length > 0) {
      const { error: itemErr } = await supabase
        .from("hearth_list_items")
        .insert(flatItems.map((i) => listItemToRow(householdId, i)));
      if (itemErr) throw itemErr;
    }
  }

  if (state.notes.length > 0) {
    const { error } = await supabase
      .from("hearth_notes")
      .insert(state.notes.map((n) => noteToRow(householdId, n)));
    if (error) throw error;
  }
}

export async function resetCloudHouseholdToDemo(
  supabase: SupabaseClient,
  householdId: string,
  keepHouseholdName: string
): Promise<HouseholdState> {
  const scoped = scopeSeedStateToHousehold(householdId, keepHouseholdName);
  await replaceAllCloudHouseholdData(supabase, householdId, scoped);
  return scoped;
}

// ----------------------------------------------------------------------------
// Granular Mutations
// ----------------------------------------------------------------------------

export const cloudDb = {
  async updateHouseholdSettings(
    supabase: SupabaseClient,
    householdId: string,
    settings: HouseholdSettings
  ) {
    const { error } = await supabase
      .from("hearth_households")
      .update({
        name: settings.householdName,
        auto_reset_recurring: settings.autoResetRecurring,
        last_recurring_reset_at: settings.lastRecurringResetAt ?? null,
        google_calendar: settings.googleCalendar,
        updated_at: new Date().toISOString(),
      })
      .eq("id", householdId);
    if (error) throw error;
  },

  async upsertMember(
    supabase: SupabaseClient,
    householdId: string,
    member: FamilyMember,
    sortOrder = 0
  ) {
    const { error } = await supabase
      .from("hearth_family_members")
      .upsert(memberToRow(householdId, member, sortOrder));
    if (error) throw error;
  },

  async deleteMember(
    supabase: SupabaseClient,
    householdId: string,
    memberId: string
  ) {
    await supabase
      .from("hearth_chores")
      .update({ assignee_id: "unassigned" })
      .eq("household_id", householdId)
      .eq("assignee_id", memberId);

    const { error } = await supabase
      .from("hearth_family_members")
      .delete()
      .eq("household_id", householdId)
      .eq("id", memberId);
    if (error) throw error;
  },

  async upsertEvents(
    supabase: SupabaseClient,
    householdId: string,
    events: CalendarEvent[]
  ) {
    if (events.length === 0) return;
    const { error } = await supabase
      .from("hearth_calendar_events")
      .upsert(events.map((e) => eventToRow(householdId, e)));
    if (error) throw error;
  },

  async deleteEvent(
    supabase: SupabaseClient,
    householdId: string,
    eventId: string
  ) {
    const { error } = await supabase
      .from("hearth_calendar_events")
      .delete()
      .eq("household_id", householdId)
      .eq("id", eventId);
    if (error) throw error;
  },

  async upsertChores(
    supabase: SupabaseClient,
    householdId: string,
    chores: Chore[]
  ) {
    if (chores.length === 0) return;
    const { error } = await supabase
      .from("hearth_chores")
      .upsert(chores.map((c) => choreToRow(householdId, c)));
    if (error) throw error;
  },

  async deleteChore(
    supabase: SupabaseClient,
    householdId: string,
    choreId: string
  ) {
    const { error } = await supabase
      .from("hearth_chores")
      .delete()
      .eq("household_id", householdId)
      .eq("id", choreId);
    if (error) throw error;
  },

  async upsertList(
    supabase: SupabaseClient,
    householdId: string,
    list: ShoppingList
  ) {
    const { error } = await supabase
      .from("hearth_shopping_lists")
      .upsert(listToRow(householdId, list));
    if (error) throw error;
  },

  async deleteList(
    supabase: SupabaseClient,
    householdId: string,
    listId: string
  ) {
    const { error } = await supabase
      .from("hearth_shopping_lists")
      .delete()
      .eq("household_id", householdId)
      .eq("id", listId);
    if (error) throw error;
  },

  async upsertListItems(
    supabase: SupabaseClient,
    householdId: string,
    items: ListItem[]
  ) {
    if (items.length === 0) return;
    const { error } = await supabase
      .from("hearth_list_items")
      .upsert(items.map((i) => listItemToRow(householdId, i)));
    if (error) throw error;
  },

  async deleteListItem(
    supabase: SupabaseClient,
    householdId: string,
    itemId: string
  ) {
    const { error } = await supabase
      .from("hearth_list_items")
      .delete()
      .eq("household_id", householdId)
      .eq("id", itemId);
    if (error) throw error;
  },

  async clearCheckedListItems(
    supabase: SupabaseClient,
    householdId: string,
    listId: string
  ) {
    const { error } = await supabase
      .from("hearth_list_items")
      .delete()
      .eq("household_id", householdId)
      .eq("list_id", listId)
      .eq("checked", true);
    if (error) throw error;
  },

  async upsertNote(
    supabase: SupabaseClient,
    householdId: string,
    note: HouseholdNote
  ) {
    const { error } = await supabase
      .from("hearth_notes")
      .upsert(noteToRow(householdId, note));
    if (error) throw error;
  },

  async deleteNote(
    supabase: SupabaseClient,
    householdId: string,
    noteId: string
  ) {
    const { error } = await supabase
      .from("hearth_notes")
      .delete()
      .eq("household_id", householdId)
      .eq("id", noteId);
    if (error) throw error;
  },
};

// ----------------------------------------------------------------------------
// Realtime Subscription for Multi-Device Sync
// ----------------------------------------------------------------------------

export function subscribeToHouseholdRealtime(
  supabase: SupabaseClient,
  householdId: string,
  onRemoteChange: () => void
): () => void {
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;

  const scheduleRefresh = () => {
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      onRemoteChange();
    }, 350);
  };

  const tables = [
    "hearth_family_members",
    "hearth_calendar_events",
    "hearth_chores",
    "hearth_shopping_lists",
    "hearth_list_items",
    "hearth_notes",
  ];

  let channel = supabase.channel(`hearth-sync-${householdId}`).on(
    "postgres_changes",
    {
      event: "*",
      schema: "public",
      table: "hearth_households",
      filter: `id=eq.${householdId}`,
    },
    scheduleRefresh
  );

  for (const table of tables) {
    channel = channel.on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table,
        filter: `household_id=eq.${householdId}`,
      },
      scheduleRefresh
    );
  }

  channel.subscribe();

  return () => {
    if (debounceTimer) clearTimeout(debounceTimer);
    supabase.removeChannel(channel);
  };
}
