/**
 * lib/google-calendar.ts
 *
 * Mock / stubbed Google OAuth & Google Calendar API v3 service layer.
 * Ready to drop in real credentials via Next.js Route Handlers or NextAuth:
 *
 * Required env vars for production:
 *   - NEXT_PUBLIC_GOOGLE_CLIENT_ID
 *   - GOOGLE_CLIENT_SECRET
 *   - NEXTAUTH_URL / OAuth redirect URI: /api/auth/callback/google
 *
 * Required OAuth Scopes:
 *   - https://www.googleapis.com/auth/calendar.readonly
 *   - https://www.googleapis.com/auth/calendar.events
 */

import { CalendarEvent, FamilyMember, GoogleCalendarSyncState } from "@/types/household";
import { offsetDate } from "@/lib/utils";

export interface GoogleCalendarSubscription {
  calendarId: string;
  label: string;
  memberId?: string;
  color: string;
  primary?: boolean;
}

export interface GoogleSyncResult {
  syncedAt: string;
  importedEvents: CalendarEvent[];
  updatedCount: number;
  statusMessage: string;
}

export const GOOGLE_CALENDAR_SCOPES = [
  "https://www.googleapis.com/auth/calendar.readonly",
  "https://www.googleapis.com/auth/calendar.events",
] as const;

export function isRealGoogleConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID);
}

/**
 * Simulates initiating a Google OAuth 2.0 consent flow.
 * In production, redirect to Google OAuth endpoint or trigger `signIn("google")`.
 */
export async function connectGoogleCalendarAccount(
  email = "miller.family@gmail.com",
  members: FamilyMember[] = []
): Promise<GoogleCalendarSyncState> {
  await new Promise((resolve) => setTimeout(resolve, 450));

  const syncedCalendarIds = members
    .map((m) => m.googleCalendarId)
    .filter((id): id is string => Boolean(id));

  return {
    connected: true,
    accountEmail: email,
    lastSyncedAt: new Date().toISOString(),
    syncedCalendarIds:
      syncedCalendarIds.length > 0 ? syncedCalendarIds : ["primary"],
    autoSync: true,
  };
}

/**
 * Disconnects Google Calendar sync cleanly while keeping local Hearth events.
 */
export async function disconnectGoogleCalendarAccount(): Promise<GoogleCalendarSyncState> {
  await new Promise((resolve) => setTimeout(resolve, 250));
  return {
    connected: false,
    accountEmail: undefined,
    lastSyncedAt: undefined,
    syncedCalendarIds: [],
    autoSync: false,
  };
}

/**
 * Fetches stubbed Google Calendar events for the current week and merges them
 * safely without duplicating already-imported `googleEventId` entries.
 *
 * Replace the body with:
 *   GET https://www.googleapis.com/calendar/v3/calendars/{calendarId}/events
 *   Authorization: Bearer <access_token>
 */
export async function syncGoogleCalendarEvents(
  existingEvents: CalendarEvent[],
  syncedCalendarIds: string[]
): Promise<GoogleSyncResult> {
  await new Promise((resolve) => setTimeout(resolve, 600));

  const now = new Date();
  const mockRemoteEvents: CalendarEvent[] = [
    {
      id: "evt-gcal-sync-1",
      googleEventId: "gcal-remote-bookfair",
      googleCalendarId: "maya.activities@gmail.com",
      title: "Oakridge School Book Fair",
      date: offsetDate(1, now),
      startTime: "13:30",
      endTime: "15:00",
      allDay: false,
      location: "Oakridge Library",
      description: "Imported from Maya's Google Calendar. Budget: $25.",
      memberIds: ["mem-claire", "mem-maya"],
      isShared: false,
      category: "school",
      source: "google",
    },
    {
      id: "evt-gcal-sync-2",
      googleEventId: "gcal-remote-vet",
      googleCalendarId: "david.primary@gmail.com",
      title: "Biscuit Annual Booster Shot",
      date: offsetDate(3, now),
      startTime: "15:00",
      endTime: "15:45",
      allDay: false,
      location: "Meadowbrook Vet Clinic",
      description: "Imported from David's Google Calendar.",
      memberIds: ["mem-david"],
      isShared: true,
      category: "health",
      source: "google",
    },
    {
      id: "evt-gcal-sync-3",
      googleEventId: "gcal-remote-date",
      googleCalendarId: "claire.primary@gmail.com",
      title: "Parents' Coffee Walk",
      date: offsetDate(2, now),
      startTime: "08:30",
      endTime: "09:15",
      allDay: false,
      location: "Roastery on 4th",
      description: "Synced from Claire's Google Calendar.",
      memberIds: ["mem-claire", "mem-david"],
      isShared: false,
      category: "social",
      source: "google",
    },
  ];

  const existingGoogleIds = new Set(
    existingEvents
      .map((e) => e.googleEventId)
      .filter((id): id is string => Boolean(id))
  );

  const newlyImported = mockRemoteEvents.filter(
    (evt) =>
      !existingGoogleIds.has(evt.googleEventId!) &&
      (syncedCalendarIds.length === 0 ||
        !evt.googleCalendarId ||
        syncedCalendarIds.includes(evt.googleCalendarId))
  );

  return {
    syncedAt: new Date().toISOString(),
    importedEvents: newlyImported,
    updatedCount: newlyImported.length,
    statusMessage:
      newlyImported.length > 0
        ? `Synced ${newlyImported.length} new event${newlyImported.length > 1 ? "s" : ""} from Google Calendar.`
        : "Google Calendar is already up to date.",
  };
}

/**
 * Stub for pushing a newly created Hearth event back to Google Calendar.
 */
export async function pushEventToGoogleCalendar(
  event: CalendarEvent
): Promise<{ googleEventId: string }> {
  await new Promise((resolve) => setTimeout(resolve, 150));
  return {
    googleEventId: `gcal-pushed-${event.id}`,
  };
}
