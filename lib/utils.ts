import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import { addDays, format, parseISO, differenceInCalendarDays } from "date-fns";
import { GroceryAisle, RecurrencePattern } from "@/types/household";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function generateId(prefix = "id"): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-4)}`;
}

export function toISODate(date: Date = new Date()): string {
  return format(date, "yyyy-MM-dd");
}

export function offsetDate(days: number, base: Date = new Date()): string {
  return toISODate(addDays(base, days));
}

export function formatDisplayDate(isoDate: string, pattern = "EEE, MMM d"): string {
  try {
    return format(parseISO(isoDate), pattern);
  } catch {
    return isoDate;
  }
}

export function formatTime12h(time24?: string): string {
  if (!time24) return "";
  const [hStr, mStr] = time24.split(":");
  const h = Number(hStr);
  const m = Number(mStr ?? "0");
  if (Number.isNaN(h)) return time24;
  const period = h >= 12 ? "PM" : "AM";
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, "0")} ${period}`;
}

export function formatEventTimeRange(startTime?: string, endTime?: string, allDay?: boolean): string {
  if (allDay || !startTime) return "All day";
  if (!endTime) return formatTime12h(startTime);
  return `${formatTime12h(startTime)} – ${formatTime12h(endTime)}`;
}

export function getDaysDelta(isoDate: string, today: string = toISODate()): number {
  try {
    return differenceInCalendarDays(parseISO(isoDate), parseISO(today));
  } catch {
    return 0;
  }
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatRecurrenceLabel(recurrence: RecurrencePattern): string {
  switch (recurrence.frequency) {
    case "daily":
      return "Daily";
    case "weekly":
      return "Weekly";
    case "monthly":
      return "Monthly";
    case "custom":
      return recurrence.customLabel || `Every ${recurrence.intervalDays ?? 3} days`;
    default:
      return "One-time";
  }
}

export function getNextDueDateForRecurrence(recurrence: RecurrencePattern, fromDate: string = toISODate()): string {
  const base = parseISO(fromDate);
  switch (recurrence.frequency) {
    case "daily":
      return toISODate(addDays(base, 1));
    case "weekly":
      return toISODate(addDays(base, 7));
    case "monthly":
      return toISODate(addDays(base, 30));
    case "custom":
      return toISODate(addDays(base, recurrence.intervalDays ?? 3));
    default:
      return fromDate;
  }
}

const AISLE_KEYWORDS: Array<{ aisle: GroceryAisle; keywords: string[] }> = [
  {
    aisle: "Produce",
    keywords: [
      "apple", "banana", "avocado", "spinach", "lettuce", "tomato", "onion",
      "garlic", "carrot", "berry", "berries", "strawberr", "blueberr", "lemon",
      "lime", "cilantro", "broccoli", "pepper", "cucumber", "potato", "salad", "herb", "fruit",
    ],
  },
  {
    aisle: "Dairy & Eggs",
    keywords: [
      "milk", "egg", "cheese", "yogurt", "butter", "cream", "oat milk",
      "almond milk", "cheddar", "parmesan", "mozzarella", "half and half", "kefir",
    ],
  },
  {
    aisle: "Meat & Seafood",
    keywords: [
      "chicken", "beef", "salmon", "shrimp", "pork", "turkey", "bacon",
      "sausage", "steak", "fish", "tuna", "ground",
    ],
  },
  {
    aisle: "Bakery",
    keywords: ["bread", "sourdough", "bagel", "tortilla", "bun", "muffin", "croissant", "roll", "pita"],
  },
  {
    aisle: "Frozen",
    keywords: ["frozen", "ice cream", "pizza", "edamame", "waffle", "peas"],
  },
  {
    aisle: "Household",
    keywords: [
      "paper towel", "toilet paper", "soap", "detergent", "trash bag", "sponge",
      "foil", "zip", "napkin", "cleaner", "dish", "laundry", "tissue", "shampoo",
    ],
  },
  {
    aisle: "Pantry",
    keywords: [
      "pasta", "rice", "olive oil", "beans", "coffee", "tea", "cereal", "oats",
      "flour", "sugar", "sauce", "broth", "peanut butter", "honey", "snack",
      "crackers", "chips", "nuts", "almond", "spice", "canned", "maple",
    ],
  },
];

export function guessGroceryAisle(itemName: string): GroceryAisle {
  const lower = itemName.toLowerCase();
  for (const group of AISLE_KEYWORDS) {
    if (group.keywords.some((kw) => lower.includes(kw))) {
      return group.aisle;
    }
  }
  return "Other";
}

export function formatHouseholdGreetingName(householdName: string): string {
  const trimmed = householdName.trim();
  if (!trimmed) return "Home";
  const match = trimmed.match(/^The\s+(.+?)\s+(Household|Family)$/i);
  if (match) {
    const base = match[1].trim();
    return /s$/i.test(base) ? base : `${base}s`;
  }
  return trimmed;
}

export function deriveInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
