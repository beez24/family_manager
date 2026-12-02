export type MemberRole = "parent" | "child" | "other";

export interface FamilyMember {
  id: string;
  name: string;
  role: MemberRole;
  initials: string;
  color: string;
  softColor: string;
  email?: string;
  googleCalendarId?: string;
  points: number;
  currentStreak: number;
}

export type EventCategory =
  | "family"
  | "school"
  | "health"
  | "sports"
  | "work"
  | "home"
  | "social";

export interface CalendarEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  startTime?: string; // HH:mm
  endTime?: string; // HH:mm
  allDay: boolean;
  location?: string;
  description?: string;
  memberIds: string[];
  isShared: boolean;
  category: EventCategory;
  source: "hearth" | "google";
  googleEventId?: string;
  googleCalendarId?: string;
}

export type RecurrenceFrequency =
  | "none"
  | "daily"
  | "weekly"
  | "monthly"
  | "custom";

export interface RecurrencePattern {
  frequency: RecurrenceFrequency;
  intervalDays?: number;
  customLabel?: string;
}

export type ChorePriority = "low" | "medium" | "high";

export interface Chore {
  id: string;
  title: string;
  description?: string;
  assigneeId: string; // FamilyMember['id'] or 'unassigned'
  priority: ChorePriority;
  dueDate: string; // YYYY-MM-DD
  recurrence: RecurrencePattern;
  completed: boolean;
  completedAt?: string;
  streak: number;
  points: number;
  room?: string;
}

export type GroceryAisle =
  | "Produce"
  | "Dairy & Eggs"
  | "Meat & Seafood"
  | "Bakery"
  | "Pantry"
  | "Frozen"
  | "Household"
  | "Other";

export const GROCERY_AISLES: GroceryAisle[] = [
  "Produce",
  "Dairy & Eggs",
  "Meat & Seafood",
  "Bakery",
  "Pantry",
  "Frozen",
  "Household",
  "Other",
];

export interface ListItem {
  id: string;
  listId: string;
  name: string;
  checked: boolean;
  quantity?: string;
  aisle?: GroceryAisle;
  storeTag?: string;
  estimatedCost?: number;
  url?: string;
  notes?: string;
  addedBy?: string;
  createdAt: string;
}

export type ShoppingListType = "grocery" | "shopping" | "custom";

export interface ShoppingList {
  id: string;
  name: string;
  type: ShoppingListType;
  description?: string;
  icon: "shopping-cart" | "shopping-bag" | "wrench" | "luggage" | "list-todo" | "sparkles";
  color: string;
  items: ListItem[];
  createdAt: string;
}

export type HouseholdNoteSection =
  | "wifi_guest"
  | "emergency"
  | "meal_plan"
  | "maintenance"
  | "general";

export type DayOfWeek = "Mon" | "Tue" | "Wed" | "Thu" | "Fri" | "Sat" | "Sun";

export interface WifiGuestDetails {
  networkName: string;
  password: string;
  guestNetwork?: string;
  guestPassword?: string;
  doorCode?: string;
  routerLocation?: string;
}

export interface EmergencyContactDetails {
  phone: string;
  relationship: string;
  address?: string;
  hours?: string;
  isUrgent?: boolean;
}

export interface MealPlanDetails {
  dayOfWeek: DayOfWeek;
  dinner: string;
  cookId?: string;
  prepMinutes?: number;
  ingredients: string[];
}

export interface MaintenanceLogDetails {
  intervalDays: number;
  lastCompleted: string; // YYYY-MM-DD
  nextDue: string; // YYYY-MM-DD
  vendor?: string;
  estimatedCost?: number;
  category: "HVAC" | "Plumbing" | "Yard & Pool" | "Appliances" | "Safety";
}

export interface HouseholdNote {
  id: string;
  section: HouseholdNoteSection;
  title: string;
  content: string;
  pinned?: boolean;
  updatedAt: string;
  tags?: string[];
  wifiDetails?: WifiGuestDetails;
  contactDetails?: EmergencyContactDetails;
  mealDetails?: MealPlanDetails;
  maintenanceDetails?: MaintenanceLogDetails;
}

export interface GoogleCalendarSyncState {
  connected: boolean;
  accountEmail?: string;
  lastSyncedAt?: string;
  syncedCalendarIds: string[];
  autoSync: boolean;
}

export interface HouseholdSettings {
  householdName: string;
  autoResetRecurring: boolean;
  lastRecurringResetAt?: string;
  googleCalendar: GoogleCalendarSyncState;
}

export interface HouseholdState {
  version: number;
  members: FamilyMember[];
  events: CalendarEvent[];
  chores: Chore[];
  lists: ShoppingList[];
  notes: HouseholdNote[];
  settings: HouseholdSettings;
}

export interface AIBriefingItem {
  id: string;
  severity: "urgent" | "attention" | "info" | "positive";
  category: "calendar" | "chores" | "lists" | "maintenance";
  title: string;
  detail: string;
  suggestedAction?: string;
  href?: string;
}

export interface HouseholdAIContext {
  generatedAt: string;
  today: string;
  householdName: string;
  familyMembers: Array<{
    id: string;
    name: string;
    role: MemberRole;
    points: number;
    currentStreak: number;
  }>;
  scheduleSummary: {
    todayCount: number;
    upcoming7DaysCount: number;
    todayEvents: Array<{
      title: string;
      time: string;
      location?: string;
      participants: string[];
      source: string;
    }>;
    upcomingEvents: Array<{
      date: string;
      title: string;
      time: string;
      participants: string[];
    }>;
  };
  choresSummary: {
    overdueCount: number;
    dueTodayCount: number;
    completedCount: number;
    overdueChores: Array<{
      title: string;
      assignee: string;
      dueDate: string;
      priority: ChorePriority;
    }>;
    dueTodayChores: Array<{
      title: string;
      assignee: string;
      priority: ChorePriority;
      recurrence: string;
    }>;
  };
  listsSummary: Array<{
    listName: string;
    type: ShoppingListType;
    remainingCount: number;
    checkedCount: number;
    estimatedRemainingCost: number;
    remainingItems: string[];
  }>;
  maintenanceSummary: {
    dueSoonOrOverdue: Array<{
      title: string;
      nextDue: string;
      category: string;
    }>;
  };
  mealPlanSummary: Array<{
    day: DayOfWeek;
    dinner: string;
    cook: string;
  }>;
}
