"use client";

import React, { useMemo, useState } from "react";
import {
  addDays,
  format,
  parseISO,
  startOfWeek,
} from "date-fns";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Plus,
  RefreshCw,
  MapPin,
  Clock,
  Check,
  X,
  Trash2,
  Cloud,
  CloudOff,
  Settings2,
  Users,
} from "lucide-react";
import { useHousehold } from "@/components/household-provider";
import { MemberAvatar } from "@/components/member-avatar";
import { CalendarEvent, EventCategory } from "@/types/household";
import {
  cn,
  formatDisplayDate,
  formatEventTimeRange,
  toISODate,
} from "@/lib/utils";
import {
  GOOGLE_CALENDAR_SCOPES,
  isRealGoogleConfigured,
} from "@/lib/google-calendar";

type CalendarViewMode = "day" | "week" | "agenda";

const EVENT_CATEGORIES: Array<{ value: EventCategory; label: string }> = [
  { value: "family", label: "Family" },
  { value: "school", label: "School" },
  { value: "sports", label: "Sports" },
  { value: "health", label: "Health" },
  { value: "home", label: "Home" },
  { value: "social", label: "Social" },
  { value: "work", label: "Work" },
];

export default function FamilyCalendarPage() {
  const {
    state,
    getMemberById,
    addEvent,
    updateEvent,
    deleteEvent,
    connectGoogleCalendar,
    disconnectGoogleCalendar,
    syncGoogleCalendar,
    toggleSyncedCalendarId,
  } = useHousehold();

  const [viewMode, setViewMode] = useState<CalendarViewMode>("week");
  const [anchorDate, setAnchorDate] = useState<Date>(() => new Date());
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]); // empty = all
  const [showSharedOnly, setShowSharedOnly] = useState(false);

  // Sync & Modals
  const [isSyncing, setIsSyncing] = useState(false);
  const [isSyncModalOpen, setIsSyncModalOpen] = useState(false);
  const [googleEmailInput, setGoogleEmailInput] = useState(
    state.settings.googleCalendar.accountEmail ?? "miller.family@gmail.com"
  );

  const [isEventModalOpen, setIsEventModalOpen] = useState(false);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [formTitle, setFormTitle] = useState("");
  const [formDate, setFormDate] = useState(toISODate());
  const [formStart, setFormStart] = useState("10:00");
  const [formEnd, setFormEnd] = useState("11:00");
  const [formAllDay, setFormAllDay] = useState(false);
  const [formLocation, setFormLocation] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formCategory, setFormCategory] = useState<EventCategory>("family");
  const [formIsShared, setFormIsShared] = useState(true);
  const [formMemberIds, setFormMemberIds] = useState<string[]>(
    state.members.map((m) => m.id)
  );

  const todayISO = toISODate();
  const anchorISO = toISODate(anchorDate);

  const weekDays = useMemo(() => {
    const start = startOfWeek(anchorDate, { weekStartsOn: 0 });
    return Array.from({ length: 7 }, (_, i) => addDays(start, i));
  }, [anchorDate]);

  const filteredEvents = useMemo(() => {
    return state.events
      .filter((evt) => {
        if (showSharedOnly && !evt.isShared) return false;
        if (selectedMemberIds.length > 0) {
          const matchesMember = evt.memberIds.some((id) =>
            selectedMemberIds.includes(id)
          );
          if (!matchesMember && !evt.isShared) return false;
        }
        return true;
      })
      .sort(
        (a, b) =>
          a.date.localeCompare(b.date) ||
          (a.allDay ? "00:00" : a.startTime ?? "00:00").localeCompare(
            b.allDay ? "00:00" : b.startTime ?? "00:00"
          )
      );
  }, [state.events, selectedMemberIds, showSharedOnly]);

  const toggleMemberFilter = (memberId: string) => {
    setSelectedMemberIds((prev) =>
      prev.includes(memberId)
        ? prev.filter((id) => id !== memberId)
        : [...prev, memberId]
    );
  };

  const navigateDate = (direction: -1 | 1) => {
    const step = viewMode === "week" ? 7 : viewMode === "day" ? 1 : 7;
    setAnchorDate((prev) => addDays(prev, direction * step));
  };

  const openCreateModal = (defaultDate?: string) => {
    setEditingEventId(null);
    setFormTitle("");
    setFormDate(defaultDate ?? anchorISO);
    setFormStart("10:00");
    setFormEnd("11:00");
    setFormAllDay(false);
    setFormLocation("");
    setFormDescription("");
    setFormCategory("family");
    setFormIsShared(true);
    setFormMemberIds(state.members.map((m) => m.id));
    setIsEventModalOpen(true);
  };

  const openEditModal = (evt: CalendarEvent) => {
    setEditingEventId(evt.id);
    setFormTitle(evt.title);
    setFormDate(evt.date);
    setFormStart(evt.startTime ?? "10:00");
    setFormEnd(evt.endTime ?? "11:00");
    setFormAllDay(evt.allDay);
    setFormLocation(evt.location ?? "");
    setFormDescription(evt.description ?? "");
    setFormCategory(evt.category);
    setFormIsShared(evt.isShared);
    setFormMemberIds(evt.memberIds);
    setIsEventModalOpen(true);
  };

  const handleSaveEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) return;

    const payload = {
      title: formTitle.trim(),
      date: formDate,
      startTime: formAllDay ? undefined : formStart,
      endTime: formAllDay ? undefined : formEnd,
      allDay: formAllDay,
      location: formLocation.trim() || undefined,
      description: formDescription.trim() || undefined,
      category: formCategory,
      isShared: formIsShared,
      memberIds: formIsShared
        ? state.members.map((m) => m.id)
        : formMemberIds.length > 0
        ? formMemberIds
        : [state.members[0]?.id ?? "mem-claire"],
      source: "hearth" as const,
    };

    if (editingEventId) {
      updateEvent(editingEventId, payload);
    } else {
      addEvent(payload);
    }
    setIsEventModalOpen(false);
  };

  const handleSyncNow = async () => {
    setIsSyncing(true);
    try {
      await syncGoogleCalendar();
    } finally {
      setIsSyncing(false);
    }
  };

  const handleConnectGoogle = async () => {
    setIsSyncing(true);
    try {
      await connectGoogleCalendar(googleEmailInput);
    } finally {
      setIsSyncing(false);
    }
  };

  const getEventAccent = (evt: CalendarEvent) => {
    if (evt.isShared) return "#C65D3B";
    const first = getMemberById(evt.memberIds[0] ?? "");
    return first?.color ?? "#3B6E8C";
  };

  const dayEvents = filteredEvents.filter((e) => e.date === anchorISO);

  // Agenda grouped by date (from anchorDate - 1 day onward)
  const agendaGroups = useMemo(() => {
    const startISO = toISODate(addDays(anchorDate, -1));
    const upcoming = filteredEvents.filter((e) => e.date >= startISO);
    const map = new Map<string, CalendarEvent[]>();
    for (const evt of upcoming) {
      const list = map.get(evt.date) ?? [];
      list.push(evt);
      map.set(evt.date, list);
    }
    return Array.from(map.entries());
  }, [filteredEvents, anchorDate]);

  const gcal = state.settings.googleCalendar;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-serif text-3xl font-bold text-hearth-ink">
            Family Calendar
          </h1>
          <p className="mt-1 text-sm text-hearth-muted">
            Unified schedule for every family member — ready for Google Calendar sync.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsSyncModalOpen(true)}
            className={cn(
              "inline-flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition-colors min-h-[44px]",
              gcal.connected
                ? "border-hearth-sage/30 bg-hearth-sage-soft text-hearth-sage hover:bg-hearth-sage-soft/80"
                : "border-hearth-border bg-hearth-surface text-hearth-muted hover:text-hearth-ink"
            )}
          >
            {gcal.connected ? (
              <Cloud className="h-4 w-4" />
            ) : (
              <CloudOff className="h-4 w-4" />
            )}
            {gcal.connected ? "Google Synced" : "Connect Google Cal"}
            <Settings2 className="h-3.5 w-3.5 opacity-70" />
          </button>

          {gcal.connected && (
            <button
              type="button"
              onClick={handleSyncNow}
              disabled={isSyncing}
              className="inline-flex items-center gap-1.5 rounded-xl border border-hearth-border bg-hearth-surface px-3.5 py-2.5 text-xs font-semibold text-hearth-ink hover:bg-hearth-subtle transition-colors min-h-[44px]"
            >
              <RefreshCw
                className={cn("h-4 w-4 text-hearth-sky", isSyncing && "animate-spin")}
              />
              {isSyncing ? "Syncing..." : "Sync Now"}
            </button>
          )}

          <button
            type="button"
            onClick={() => openCreateModal()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-hearth-ember px-4 py-2.5 text-sm font-semibold text-white hover:bg-hearth-ember-dark transition-colors min-h-[44px] shadow-sm"
          >
            <Plus className="h-4 w-4" />
            New Event
          </button>
        </div>
      </div>

      {/* Controls: View Switcher, Date Nav & Family Filters */}
      <div className="hearth-card p-4 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Date Navigator */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigateDate(-1)}
              className="touch-target flex items-center justify-center rounded-xl border border-hearth-border bg-hearth-bg hover:bg-hearth-subtle text-hearth-ink"
              aria-label="Previous"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setAnchorDate(new Date())}
              className="rounded-xl border border-hearth-border bg-hearth-surface px-3.5 py-2 text-xs font-semibold text-hearth-ink hover:bg-hearth-subtle min-h-[44px]"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => navigateDate(1)}
              className="touch-target flex items-center justify-center rounded-xl border border-hearth-border bg-hearth-bg hover:bg-hearth-subtle text-hearth-ink"
              aria-label="Next"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <span className="ml-2 font-serif text-lg font-semibold text-hearth-ink">
              {viewMode === "week"
                ? `${format(weekDays[0], "MMM d")} – ${format(weekDays[6], "MMM d, yyyy")}`
                : format(anchorDate, "EEEE, MMM d, yyyy")}
            </span>
          </div>

          {/* Day / Week / Agenda Switcher */}
          <div className="inline-flex rounded-xl bg-hearth-subtle p-1 self-start sm:self-auto">
            {(["day", "week", "agenda"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setViewMode(mode)}
                className={cn(
                  "rounded-lg px-4 py-2 text-xs font-semibold capitalize transition-all min-h-[38px]",
                  viewMode === mode
                    ? "bg-hearth-surface text-hearth-ink shadow-sm"
                    : "text-hearth-muted hover:text-hearth-ink"
                )}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        {/* Color-Coded Family Member Filter Pills */}
        <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-hearth-border/70">
          <button
            type="button"
            onClick={() => {
              setSelectedMemberIds([]);
              setShowSharedOnly(false);
            }}
            className={cn(
              "rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors min-h-[38px] border",
              selectedMemberIds.length === 0 && !showSharedOnly
                ? "bg-hearth-ink text-white border-hearth-ink"
                : "bg-hearth-bg text-hearth-muted border-hearth-border hover:text-hearth-ink"
            )}
          >
            Everyone
          </button>

          {state.members.map((member) => {
            const active = selectedMemberIds.includes(member.id);
            return (
              <button
                key={member.id}
                type="button"
                onClick={() => toggleMemberFilter(member.id)}
                className={cn(
                  "inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold transition-all min-h-[38px] border",
                  active
                    ? "ring-2 ring-offset-1"
                    : "opacity-85 hover:opacity-100"
                )}
                style={{
                  backgroundColor: active ? member.color : member.softColor,
                  color: active ? "#FFFFFF" : member.color,
                  borderColor: active ? member.color : "transparent",
                }}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: active ? "#FFFFFF" : member.color }}
                />
                {member.name}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setShowSharedOnly((v) => !v)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors min-h-[38px] border",
              showSharedOnly
                ? "bg-hearth-ember text-white border-hearth-ember"
                : "bg-hearth-ember-soft text-hearth-ember-dark border-transparent hover:border-hearth-ember/30"
            )}
          >
            <Users className="h-3.5 w-3.5" />
            Shared Only
          </button>
        </div>
      </div>

      {/* WEEK VIEW */}
      {viewMode === "week" && (
        <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
          {weekDays.map((day) => {
            const iso = toISODate(day);
            const isToday = iso === todayISO;
            const eventsForDay = filteredEvents.filter((e) => e.date === iso);

            return (
              <div
                key={iso}
                className={cn(
                  "hearth-card flex flex-col min-h-[200px] md:min-h-[320px] p-3",
                  isToday && "ring-2 ring-hearth-ember border-hearth-ember/50 bg-[#FFFDFB]"
                )}
              >
                <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-hearth-border/70">
                  <div>
                    <span className="block text-[11px] font-semibold uppercase tracking-wider text-hearth-muted">
                      {format(day, "EEE")}
                    </span>
                    <span
                      className={cn(
                        "inline-flex h-7 w-7 items-center justify-center rounded-full text-sm font-bold mt-0.5",
                        isToday
                          ? "bg-hearth-ember text-white"
                          : "text-hearth-ink"
                      )}
                    >
                      {format(day, "d")}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => openCreateModal(iso)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-hearth-muted hover:bg-hearth-subtle hover:text-hearth-ink"
                    aria-label={`Add event on ${iso}`}
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                <div className="flex-1 space-y-2">
                  {eventsForDay.length === 0 ? (
                    <p className="py-4 text-center text-xs text-hearth-muted/70">
                      Open
                    </p>
                  ) : (
                    eventsForDay.map((evt) => {
                      const accent = getEventAccent(evt);
                      return (
                        <button
                          key={evt.id}
                          type="button"
                          onClick={() => openEditModal(evt)}
                          className="w-full text-left rounded-xl border border-hearth-border/70 bg-hearth-bg/70 p-2.5 hover:bg-hearth-subtle/70 transition-colors"
                          style={{ borderLeftWidth: 4, borderLeftColor: accent }}
                        >
                          <p className="text-[11px] font-bold text-hearth-muted">
                            {evt.allDay ? "All day" : formatEventTimeRange(evt.startTime)}
                          </p>
                          <p className="mt-0.5 text-xs font-semibold text-hearth-ink line-clamp-2">
                            {evt.title}
                          </p>
                          <div className="mt-1.5 flex items-center justify-between gap-1">
                            <div className="flex -space-x-1">
                              {evt.memberIds.slice(0, 3).map((mid) => (
                                <MemberAvatar
                                  key={mid}
                                  member={getMemberById(mid)}
                                  size="xs"
                                />
                              ))}
                            </div>
                            {evt.source === "google" && (
                              <span className="text-[10px] font-bold text-hearth-sky">
                                GCal
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* DAY VIEW */}
      {viewMode === "day" && (
        <section className="hearth-card p-5 space-y-3">
          <div className="flex items-center justify-between pb-3 border-b border-hearth-border/70">
            <div>
              <h2 className="font-serif text-xl font-semibold text-hearth-ink">
                {format(anchorDate, "EEEE, MMMM d")}
              </h2>
              <p className="text-xs text-hearth-muted">
                {dayEvents.length} scheduled event{dayEvents.length === 1 ? "" : "s"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => openCreateModal(anchorISO)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-hearth-subtle px-3.5 py-2 text-xs font-semibold text-hearth-ink hover:bg-hearth-border/60 min-h-[40px]"
            >
              <Plus className="h-3.5 w-3.5" />
              Add to Day
            </button>
          </div>

          {dayEvents.length === 0 ? (
            <div className="py-12 text-center">
              <CalendarDays className="mx-auto h-10 w-10 text-hearth-muted/50" />
              <p className="mt-3 text-sm font-semibold text-hearth-ink">
                Clear schedule on {format(anchorDate, "MMM d")}
              </p>
              <p className="mt-1 text-xs text-hearth-muted">
                Tap &ldquo;Add to Day&rdquo; to schedule an appointment, practice, or family time.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {dayEvents.map((evt) => {
                const accent = getEventAccent(evt);
                return (
                  <div
                    key={evt.id}
                    onClick={() => openEditModal(evt)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") openEditModal(evt);
                    }}
                    className="flex flex-col sm:flex-row sm:items-center gap-4 rounded-2xl border border-hearth-border bg-hearth-bg/50 p-4 hover:bg-hearth-bg cursor-pointer transition-colors"
                    style={{ borderLeftWidth: 5, borderLeftColor: accent }}
                  >
                    <div className="sm:w-40 shrink-0">
                      <span className="inline-flex items-center gap-1.5 text-sm font-bold text-hearth-ink">
                        <Clock className="h-4 w-4 text-hearth-muted" />
                        {formatEventTimeRange(evt.startTime, evt.endTime, evt.allDay)}
                      </span>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        <span className="rounded-full bg-hearth-subtle px-2 py-0.5 text-[11px] font-medium capitalize text-hearth-muted">
                          {evt.category}
                        </span>
                        {evt.source === "google" && (
                          <span className="rounded-full bg-hearth-sky-soft px-2 py-0.5 text-[11px] font-semibold text-hearth-sky">
                            Google Cal
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex-1 min-w-0">
                      <h3 className="text-base font-semibold text-hearth-ink">
                        {evt.title}
                      </h3>
                      {evt.location && (
                        <p className="mt-1 flex items-center gap-1.5 text-xs text-hearth-muted">
                          <MapPin className="h-3.5 w-3.5 shrink-0" />
                          {evt.location}
                        </p>
                      )}
                      {evt.description && (
                        <p className="mt-1 text-xs text-hearth-muted">
                          {evt.description}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {evt.isShared && (
                        <span className="rounded-full bg-hearth-ember-soft px-2.5 py-1 text-xs font-semibold text-hearth-ember-dark">
                          Shared
                        </span>
                      )}
                      <div className="flex -space-x-1.5">
                        {evt.memberIds.map((mid) => (
                          <MemberAvatar
                            key={mid}
                            member={getMemberById(mid)}
                            size="sm"
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* AGENDA VIEW */}
      {viewMode === "agenda" && (
        <div className="space-y-4">
          {agendaGroups.length === 0 ? (
            <div className="hearth-card p-10 text-center">
              <p className="text-sm font-semibold text-hearth-ink">
                No upcoming events match your current filters.
              </p>
            </div>
          ) : (
            agendaGroups.map(([dateISO, items]) => {
              const isToday = dateISO === todayISO;
              return (
                <section key={dateISO} className="hearth-card p-5">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <h3 className="font-serif text-lg font-semibold text-hearth-ink">
                        {formatDisplayDate(dateISO, "EEEE, MMMM d")}
                      </h3>
                      {isToday && (
                        <span className="rounded-full bg-hearth-ember px-2.5 py-0.5 text-[11px] font-bold text-white">
                          Today
                        </span>
                      )}
                    </div>
                    <span className="text-xs font-medium text-hearth-muted">
                      {items.length} event{items.length === 1 ? "" : "s"}
                    </span>
                  </div>

                  <div className="divide-y divide-hearth-border/60">
                    {items.map((evt) => {
                      const accent = getEventAccent(evt);
                      return (
                        <button
                          key={evt.id}
                          type="button"
                          onClick={() => openEditModal(evt)}
                          className="w-full text-left flex items-center gap-4 py-3 first:pt-1 last:pb-1 hover:bg-hearth-bg/60 rounded-xl px-2 -mx-2 transition-colors"
                        >
                          <span
                            className="h-9 w-1.5 rounded-full shrink-0"
                            style={{ backgroundColor: accent }}
                          />
                          <div className="w-28 sm:w-36 shrink-0 text-xs font-bold text-hearth-muted">
                            {formatEventTimeRange(evt.startTime, evt.endTime, evt.allDay)}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold text-hearth-ink truncate">
                              {evt.title}
                            </p>
                            {evt.location && (
                              <p className="text-xs text-hearth-muted truncate">
                                {evt.location}
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {evt.source === "google" && (
                              <span className="hidden sm:inline-flex rounded-full bg-hearth-sky-soft px-2 py-0.5 text-[11px] font-semibold text-hearth-sky">
                                Google Cal
                              </span>
                            )}
                            <div className="flex -space-x-1.5">
                              {evt.memberIds.slice(0, 4).map((mid) => (
                                <MemberAvatar
                                  key={mid}
                                  member={getMemberById(mid)}
                                  size="xs"
                                />
                              ))}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              );
            })
          )}
        </div>
      )}

      {/* Event Create / Edit Modal */}
      {isEventModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-hearth-ink/35 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-2xl border border-hearth-border bg-hearth-surface shadow-float overflow-hidden animate-fade-in">
            <div className="flex items-center justify-between border-b border-hearth-border px-5 py-4">
              <h2 className="font-serif text-xl font-semibold text-hearth-ink">
                {editingEventId ? "Edit Event" : "Add Family Event"}
              </h2>
              <button
                type="button"
                onClick={() => setIsEventModalOpen(false)}
                className="touch-target flex items-center justify-center rounded-xl text-hearth-muted hover:bg-hearth-subtle"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEvent} className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
              <div>
                <label className="block text-xs font-semibold text-hearth-muted mb-1.5">
                  Event Title *
                </label>
                <input
                  type="text"
                  required
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="e.g., Soccer game, Dentist appointment..."
                  className="w-full rounded-xl border border-hearth-border bg-hearth-bg px-3.5 py-2.5 text-sm text-hearth-ink focus:border-hearth-ember focus:bg-white focus:outline-none min-h-[44px]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-hearth-muted mb-1.5">
                    Date
                  </label>
                  <input
                    type="date"
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="w-full rounded-xl border border-hearth-border bg-hearth-bg px-3.5 py-2.5 text-sm text-hearth-ink focus:border-hearth-ember focus:outline-none min-h-[44px]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-hearth-muted mb-1.5">
                    Category
                  </label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value as EventCategory)}
                    className="w-full rounded-xl border border-hearth-border bg-hearth-bg px-3.5 py-2.5 text-sm text-hearth-ink focus:border-hearth-ember focus:outline-none min-h-[44px]"
                  >
                    {EVENT_CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <label className="inline-flex items-center gap-2 text-sm font-medium text-hearth-ink cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formAllDay}
                    onChange={(e) => setFormAllDay(e.target.checked)}
                    className="h-4 w-4 rounded accent-hearth-ember"
                  />
                  All-day event
                </label>
                <label className="inline-flex items-center gap-2 text-sm font-medium text-hearth-ink cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formIsShared}
                    onChange={(e) => setFormIsShared(e.target.checked)}
                    className="h-4 w-4 rounded accent-hearth-ember"
                  />
                  Shared household event
                </label>
              </div>

              {!formAllDay && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-hearth-muted mb-1.5">
                      Start Time
                    </label>
                    <input
                      type="time"
                      value={formStart}
                      onChange={(e) => setFormStart(e.target.value)}
                      className="w-full rounded-xl border border-hearth-border bg-hearth-bg px-3.5 py-2.5 text-sm text-hearth-ink min-h-[44px]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-hearth-muted mb-1.5">
                      End Time
                    </label>
                    <input
                      type="time"
                      value={formEnd}
                      onChange={(e) => setFormEnd(e.target.value)}
                      className="w-full rounded-xl border border-hearth-border bg-hearth-bg px-3.5 py-2.5 text-sm text-hearth-ink min-h-[44px]"
                    />
                  </div>
                </div>
              )}

              {!formIsShared && (
                <div>
                  <label className="block text-xs font-semibold text-hearth-muted mb-1.5">
                    Family Members
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {state.members.map((m) => {
                      const selected = formMemberIds.includes(m.id);
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() =>
                            setFormMemberIds((prev) =>
                              prev.includes(m.id)
                                ? prev.filter((id) => id !== m.id)
                                : [...prev, m.id]
                            )
                          }
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold min-h-[36px] border",
                            selected ? "ring-2 ring-offset-1" : "opacity-60"
                          )}
                          style={{
                            backgroundColor: selected ? m.color : m.softColor,
                            color: selected ? "#FFFFFF" : m.color,
                            borderColor: m.color,
                          }}
                        >
                          {selected && <Check className="h-3 w-3" />}
                          {m.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-hearth-muted mb-1.5">
                  Location
                </label>
                <input
                  type="text"
                  value={formLocation}
                  onChange={(e) => setFormLocation(e.target.value)}
                  placeholder="Optional address or room"
                  className="w-full rounded-xl border border-hearth-border bg-hearth-bg px-3.5 py-2.5 text-sm text-hearth-ink focus:border-hearth-ember focus:bg-white focus:outline-none min-h-[44px]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-hearth-muted mb-1.5">
                  Notes
                </label>
                <textarea
                  rows={2}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="What to bring, parking notes, reminders..."
                  className="w-full rounded-xl border border-hearth-border bg-hearth-bg px-3.5 py-2.5 text-sm text-hearth-ink focus:border-hearth-ember focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-hearth-border">
                {editingEventId ? (
                  <button
                    type="button"
                    onClick={() => {
                      deleteEvent(editingEventId);
                      setIsEventModalOpen(false);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-hearth-berry hover:bg-hearth-berry-soft min-h-[44px]"
                  >
                    <Trash2 className="h-4 w-4" />
                    Delete
                  </button>
                ) : (
                  <span />
                )}
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setIsEventModalOpen(false)}
                    className="rounded-xl border border-hearth-border px-4 py-2.5 text-sm font-semibold text-hearth-muted hover:bg-hearth-subtle min-h-[44px]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-xl bg-hearth-ember px-5 py-2.5 text-sm font-semibold text-white hover:bg-hearth-ember-dark min-h-[44px]"
                  >
                    {editingEventId ? "Save Changes" : "Add Event"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Google Calendar Sync Settings Modal */}
      {isSyncModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-hearth-ink/35 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-2xl border border-hearth-border bg-hearth-surface shadow-float overflow-hidden animate-fade-in">
            <div className="flex items-center justify-between border-b border-hearth-border px-5 py-4">
              <div>
                <h2 className="font-serif text-xl font-semibold text-hearth-ink">
                  Google Calendar Sync
                </h2>
                <p className="text-xs text-hearth-muted">
                  Powered by stubbed OAuth service in{" "}
                  <code className="font-mono">lib/google-calendar.ts</code>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsSyncModalOpen(false)}
                className="touch-target flex items-center justify-center rounded-xl text-hearth-muted hover:bg-hearth-subtle"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="rounded-xl border border-hearth-border bg-hearth-bg p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-hearth-muted">
                    Connection Mode
                  </span>
                  <span
                    className={cn(
                      "rounded-full px-2.5 py-0.5 text-[11px] font-bold",
                      isRealGoogleConfigured()
                        ? "bg-hearth-sage-soft text-hearth-sage"
                        : "bg-hearth-honey-soft text-hearth-honey"
                    )}
                  >
                    {isRealGoogleConfigured()
                      ? "Live OAuth Configured"
                      : "Mock OAuth Mode"}
                  </span>
                </div>
                <p className="mt-2 text-xs text-hearth-muted leading-relaxed">
                  Add <code className="font-mono">NEXT_PUBLIC_GOOGLE_CLIENT_ID</code> and{" "}
                  <code className="font-mono">GOOGLE_CLIENT_SECRET</code> to connect live Google Calendar API v3 endpoints.
                </p>
                <p className="mt-1.5 text-[11px] text-hearth-muted font-mono">
                  Scopes: {GOOGLE_CALENDAR_SCOPES.join(", ")}
                </p>
              </div>

              {gcal.connected ? (
                <>
                  <div className="flex items-center justify-between rounded-xl border border-hearth-sage/30 bg-hearth-sage-soft/50 p-3.5">
                    <div>
                      <p className="text-sm font-semibold text-hearth-ink">
                        {gcal.accountEmail}
                      </p>
                      <p className="text-xs text-hearth-muted">
                        Last synced:{" "}
                        {gcal.lastSyncedAt
                          ? format(parseISO(gcal.lastSyncedAt), "MMM d, h:mm a")
                          : "Never"}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={disconnectGoogleCalendar}
                      className="rounded-xl border border-hearth-berry/30 bg-white px-3 py-2 text-xs font-semibold text-hearth-berry hover:bg-hearth-berry-soft min-h-[40px]"
                    >
                      Disconnect
                    </button>
                  </div>

                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-hearth-muted mb-2">
                      Synced Family Calendars
                    </p>
                    <div className="space-y-2">
                      {state.members
                        .filter((m) => m.googleCalendarId)
                        .map((member) => {
                          const enabled = gcal.syncedCalendarIds.includes(
                            member.googleCalendarId!
                          );
                          return (
                            <label
                              key={member.id}
                              className="flex items-center justify-between rounded-xl border border-hearth-border bg-hearth-bg/50 px-3.5 py-2.5 cursor-pointer"
                            >
                              <div className="flex items-center gap-2.5">
                                <MemberAvatar member={member} size="xs" />
                                <div>
                                  <p className="text-sm font-semibold text-hearth-ink">
                                    {member.name}
                                  </p>
                                  <p className="text-xs text-hearth-muted">
                                    {member.googleCalendarId}
                                  </p>
                                </div>
                              </div>
                              <input
                                type="checkbox"
                                checked={enabled}
                                onChange={() =>
                                  toggleSyncedCalendarId(member.googleCalendarId!)
                                }
                                className="h-5 w-5 accent-hearth-ember"
                              />
                            </label>
                          );
                        })}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleSyncNow}
                    disabled={isSyncing}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-hearth-ember py-3 text-sm font-semibold text-white hover:bg-hearth-ember-dark min-h-[46px]"
                  >
                    <RefreshCw className={cn("h-4 w-4", isSyncing && "animate-spin")} />
                    {isSyncing ? "Syncing Calendars..." : "Sync Events from Google Now"}
                  </button>
                </>
              ) : (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-hearth-muted mb-1.5">
                      Google Account Email (Demo)
                    </label>
                    <input
                      type="email"
                      value={googleEmailInput}
                      onChange={(e) => setGoogleEmailInput(e.target.value)}
                      className="w-full rounded-xl border border-hearth-border bg-hearth-bg px-3.5 py-2.5 text-sm text-hearth-ink min-h-[44px]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleConnectGoogle}
                    disabled={isSyncing}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-hearth-ink py-3 text-sm font-semibold text-white hover:bg-[#2F3531] min-h-[46px]"
                  >
                    <Cloud className="h-4 w-4" />
                    {isSyncing ? "Connecting..." : "Connect Google Calendar"}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
