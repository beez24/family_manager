"use client";

import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  Circle,
  Plus,
  Flame,
  Repeat,
  RotateCcw,
  AlertCircle,
  Trash2,
  Pencil,
  X,
  Trophy,
  Sparkles,
  Home,
} from "lucide-react";
import { useHousehold } from "@/components/household-provider";
import { MemberAvatar, MemberPill } from "@/components/member-avatar";
import {
  Chore,
  ChorePriority,
  RecurrenceFrequency,
} from "@/types/household";
import {
  cn,
  formatDisplayDate,
  formatRecurrenceLabel,
  getDaysDelta,
  toISODate,
} from "@/lib/utils";

type StatusFilter = "all" | "active" | "overdue" | "completed";

const PRIORITY_STYLES: Record<ChorePriority, { label: string; className: string }> = {
  high: {
    label: "High",
    className: "bg-hearth-berry-soft text-hearth-berry border-hearth-berry/25",
  },
  medium: {
    label: "Medium",
    className: "bg-hearth-honey-soft text-hearth-honey border-hearth-honey/25",
  },
  low: {
    label: "Low",
    className: "bg-hearth-subtle text-hearth-muted border-hearth-border",
  },
};

export default function ChoresPage() {
  const {
    state,
    getMemberById,
    toggleChore,
    addChore,
    updateChore,
    deleteChore,
    toggleAutoResetRecurring,
    resetRecurringChores,
  } = useHousehold();

  const today = toISODate();

  // Filters
  const [memberFilter, setMemberFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [recurrenceFilter, setRecurrenceFilter] = useState<string>("all");

  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [assigneeId, setAssigneeId] = useState<string>(
    state.members[0]?.id ?? "unassigned"
  );
  const [priority, setPriority] = useState<ChorePriority>("medium");
  const [dueDate, setDueDate] = useState(today);
  const [frequency, setFrequency] = useState<RecurrenceFrequency>("weekly");
  const [intervalDays, setIntervalDays] = useState(3);
  const [customLabel, setCustomLabel] = useState("Every Tue & Thu");
  const [points, setPoints] = useState(15);
  const [room, setRoom] = useState("Kitchen");

  const filteredChores = useMemo(() => {
    return state.chores
      .filter((c) => {
        if (memberFilter !== "all" && c.assigneeId !== memberFilter) return false;
        if (recurrenceFilter !== "all" && c.recurrence.frequency !== recurrenceFilter) {
          return false;
        }
        const delta = getDaysDelta(c.dueDate, today);
        if (statusFilter === "active" && c.completed) return false;
        if (statusFilter === "completed" && !c.completed) return false;
        if (statusFilter === "overdue" && (c.completed || delta >= 0)) return false;
        return true;
      })
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        const deltaA = getDaysDelta(a.dueDate, today);
        const deltaB = getDaysDelta(b.dueDate, today);
        if (deltaA !== deltaB) return deltaA - deltaB;
        const pRank = { high: 0, medium: 1, low: 2 };
        return pRank[a.priority] - pRank[b.priority];
      });
  }, [state.chores, memberFilter, statusFilter, recurrenceFilter, today]);

  const completedRecurringCount = useMemo(
    () =>
      state.chores.filter(
        (c) => c.completed && c.recurrence.frequency !== "none"
      ).length,
    [state.chores]
  );

  const openCreateModal = () => {
    setEditingId(null);
    setTitle("");
    setDescription("");
    setAssigneeId(memberFilter !== "all" ? memberFilter : state.members[0]?.id ?? "unassigned");
    setPriority("medium");
    setDueDate(today);
    setFrequency("weekly");
    setIntervalDays(3);
    setCustomLabel("Every Tue & Thu");
    setPoints(15);
    setRoom("Kitchen");
    setIsModalOpen(true);
  };

  const openEditModal = (chore: Chore) => {
    setEditingId(chore.id);
    setTitle(chore.title);
    setDescription(chore.description ?? "");
    setAssigneeId(chore.assigneeId);
    setPriority(chore.priority);
    setDueDate(chore.dueDate);
    setFrequency(chore.recurrence.frequency);
    setIntervalDays(chore.recurrence.intervalDays ?? 3);
    setCustomLabel(chore.recurrence.customLabel ?? "");
    setPoints(chore.points);
    setRoom(chore.room ?? "");
    setIsModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const recurrence =
      frequency === "custom"
        ? {
            frequency,
            intervalDays: Math.max(1, Number(intervalDays) || 3),
            customLabel: customLabel.trim() || `Every ${intervalDays} days`,
          }
        : { frequency };

    const payload = {
      title: title.trim(),
      description: description.trim() || undefined,
      assigneeId,
      priority,
      dueDate,
      recurrence,
      points: Math.max(5, Number(points) || 15),
      room: room.trim() || undefined,
    };

    if (editingId) {
      updateChore(editingId, payload);
    } else {
      addChore(payload);
    }
    setIsModalOpen(false);
  };

  const groupedSections = useMemo(() => {
    const overdue: Chore[] = [];
    const dueToday: Chore[] = [];
    const upcoming: Chore[] = [];
    const completed: Chore[] = [];

    for (const c of filteredChores) {
      if (c.completed) {
        completed.push(c);
      } else {
        const delta = getDaysDelta(c.dueDate, today);
        if (delta < 0) overdue.push(c);
        else if (delta === 0) dueToday.push(c);
        else upcoming.push(c);
      }
    }

    return [
      { id: "overdue", label: "Overdue", items: overdue, tone: "berry" as const },
      { id: "today", label: "Due Today", items: dueToday, tone: "honey" as const },
      { id: "upcoming", label: "Upcoming", items: upcoming, tone: "neutral" as const },
      { id: "completed", label: "Completed", items: completed, tone: "sage" as const },
    ].filter((section) => section.items.length > 0);
  }, [filteredChores, today]);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-serif text-3xl font-bold text-hearth-ink">
            Chores &amp; Routines
          </h1>
          <p className="mt-1 text-sm text-hearth-muted">
            Recurring tasks, family streaks, and household points.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-hearth-ember px-4 py-2.5 text-sm font-semibold text-white hover:bg-hearth-ember-dark transition-colors min-h-[44px] shadow-sm self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          New Chore
        </button>
      </div>

      {/* Family Members Points & Quick Filter Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {state.members.map((member) => {
          const active = memberFilter === member.id;
          const remainingForMember = state.chores.filter(
            (c) => !c.completed && c.assigneeId === member.id
          ).length;

          return (
            <button
              key={member.id}
              type="button"
              onClick={() =>
                setMemberFilter((prev) => (prev === member.id ? "all" : member.id))
              }
              className={cn(
                "hearth-card text-left p-3.5 transition-all",
                active
                  ? "ring-2 ring-hearth-ember border-hearth-ember bg-[#FFFDFB]"
                  : "hover:border-hearth-ember/40"
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <MemberAvatar member={member} size="md" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-hearth-ink">
                      {member.name}
                    </p>
                    <p className="text-xs text-hearth-muted">
                      {remainingForMember} left
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-hearth-honey-soft px-2 py-0.5 text-xs font-bold text-hearth-honey shrink-0">
                  <Flame className="h-3.5 w-3.5" />
                  {member.currentStreak}
                </span>
              </div>
              <div className="mt-3 flex items-center justify-between text-xs pt-2.5 border-t border-hearth-border/60">
                <span className="inline-flex items-center gap-1 font-semibold text-hearth-ink">
                  <Trophy className="h-3.5 w-3.5 text-hearth-honey" />
                  {member.points} pts
                </span>
                <span className="text-[11px] font-semibold text-hearth-ember">
                  {active ? "Filtering ✓" : "Filter"}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Filter & Reset Recurring Controls */}
      <div className="hearth-card p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {/* Status Pills */}
          <div className="inline-flex rounded-xl bg-hearth-subtle p-1">
            {(
              [
                { id: "all", label: "All" },
                { id: "active", label: "Active" },
                { id: "overdue", label: "Overdue" },
                { id: "completed", label: "Completed" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-semibold transition-all min-h-[36px]",
                  statusFilter === tab.id
                    ? "bg-hearth-surface text-hearth-ink shadow-sm"
                    : "text-hearth-muted hover:text-hearth-ink"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Recurrence Select */}
          <select
            value={recurrenceFilter}
            onChange={(e) => setRecurrenceFilter(e.target.value)}
            aria-label="Filter by schedule"
            className="rounded-xl border border-hearth-border bg-hearth-bg px-3 py-2 text-xs font-semibold text-hearth-ink min-h-[42px]"
          >
            <option value="all">All Schedules</option>
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
            <option value="custom">Custom</option>
            <option value="none">One-time</option>
          </select>

          {memberFilter !== "all" && (
            <button
              type="button"
              onClick={() => setMemberFilter("all")}
              className="inline-flex items-center gap-1 rounded-xl border border-hearth-border bg-hearth-surface px-3 py-2 text-xs font-semibold text-hearth-muted hover:text-hearth-ink min-h-[42px]"
            >
              Clear Member Filter
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Reset Recurring Toggle & Trigger */}
        <div className="flex flex-wrap items-center gap-3 pt-3 lg:pt-0 border-t lg:border-t-0 border-hearth-border/70">
          <button
            type="button"
            role="switch"
            aria-checked={state.settings.autoResetRecurring}
            onClick={toggleAutoResetRecurring}
            className="inline-flex items-center gap-2.5 text-xs font-semibold text-hearth-ink min-h-[42px]"
          >
            <span
              className={cn(
                "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors",
                state.settings.autoResetRecurring
                  ? "bg-hearth-sage"
                  : "bg-hearth-border"
              )}
            >
              <span
                className={cn(
                  "inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform",
                  state.settings.autoResetRecurring
                    ? "translate-x-6"
                    : "translate-x-1"
                )}
              />
            </span>
            <span>Reset Recurring</span>
          </button>

          <button
            type="button"
            onClick={resetRecurringChores}
            disabled={completedRecurringCount === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-hearth-border bg-hearth-bg px-3.5 py-2 text-xs font-semibold text-hearth-ink hover:bg-hearth-subtle disabled:opacity-45 transition-colors min-h-[42px]"
          >
            <RotateCcw className="h-3.5 w-3.5 text-hearth-ember" />
            Reset Done ({completedRecurringCount})
          </button>
        </div>
      </div>

      {/* Chore Groups */}
      {groupedSections.length === 0 ? (
        <div className="hearth-card p-10 text-center">
          <Sparkles className="mx-auto h-10 w-10 text-hearth-sage" />
          <h3 className="mt-3 font-serif text-xl font-semibold text-hearth-ink">
            No chores match these filters
          </h3>
          <p className="mt-1 text-sm text-hearth-muted">
            Adjust your filters or add a new recurring routine.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {groupedSections.map((section) => (
            <section key={section.id} className="space-y-2.5">
              <div className="flex items-center gap-2 px-1">
                <h2 className="font-serif text-lg font-semibold text-hearth-ink">
                  {section.label}
                </h2>
                <span
                  className={cn(
                    "rounded-full px-2.5 py-0.5 text-xs font-bold",
                    section.tone === "berry" && "bg-hearth-berry-soft text-hearth-berry",
                    section.tone === "honey" && "bg-hearth-honey-soft text-hearth-honey",
                    section.tone === "sage" && "bg-hearth-sage-soft text-hearth-sage",
                    section.tone === "neutral" && "bg-hearth-subtle text-hearth-muted"
                  )}
                >
                  {section.items.length}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {section.items.map((chore) => {
                  const assignee = getMemberById(chore.assigneeId);
                  const delta = getDaysDelta(chore.dueDate, today);
                  const isOverdue = !chore.completed && delta < 0;
                  const prio = PRIORITY_STYLES[chore.priority];

                  return (
                    <div
                      key={chore.id}
                      className={cn(
                        "hearth-card p-4 flex items-start gap-3 transition-all",
                        chore.completed && "opacity-75 bg-hearth-bg/70",
                        isOverdue && "border-hearth-berry/35 bg-[#FFFBFB]"
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => toggleChore(chore.id)}
                        className={cn(
                          "touch-target -ml-1 -mt-1 flex items-center justify-center rounded-xl transition-colors shrink-0",
                          chore.completed
                            ? "text-hearth-sage"
                            : "text-hearth-muted hover:text-hearth-sage"
                        )}
                        aria-label={
                          chore.completed
                            ? `Mark "${chore.title}" incomplete`
                            : `Complete "${chore.title}"`
                        }
                      >
                        {chore.completed ? (
                          <CheckCircle2 className="h-7 w-7 fill-hearth-sage-soft" />
                        ) : (
                          <Circle className="h-7 w-7" />
                        )}
                      </button>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <h3
                            className={cn(
                              "text-sm font-semibold text-hearth-ink leading-snug",
                              chore.completed && "line-through text-hearth-muted"
                            )}
                          >
                            {chore.title}
                          </h3>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => openEditModal(chore)}
                              className="flex h-8 w-8 items-center justify-center rounded-lg text-hearth-muted hover:bg-hearth-subtle hover:text-hearth-ink"
                              aria-label="Edit chore"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteChore(chore.id)}
                              className="flex h-8 w-8 items-center justify-center rounded-lg text-hearth-muted hover:bg-hearth-berry-soft hover:text-hearth-berry"
                              aria-label="Delete chore"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        {chore.description && (
                          <p className="mt-1 text-xs text-hearth-muted leading-relaxed">
                            {chore.description}
                          </p>
                        )}

                        <div className="mt-3 flex flex-wrap items-center gap-1.5">
                          <MemberPill member={assignee} />

                          <span
                            className={cn(
                              "rounded-full border px-2 py-0.5 text-[11px] font-semibold",
                              prio.className
                            )}
                          >
                            {prio.label}
                          </span>

                          {chore.recurrence.frequency !== "none" && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-hearth-subtle px-2.5 py-0.5 text-[11px] font-medium text-hearth-ink">
                              <Repeat className="h-3 w-3 text-hearth-muted" />
                              {formatRecurrenceLabel(chore.recurrence)}
                            </span>
                          )}

                          {chore.room && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-hearth-bg border border-hearth-border px-2 py-0.5 text-[11px] text-hearth-muted">
                              <Home className="h-3 w-3" />
                              {chore.room}
                            </span>
                          )}
                        </div>

                        <div className="mt-2.5 flex items-center justify-between text-xs pt-2 border-t border-hearth-border/50">
                          <span
                            className={cn(
                              "inline-flex items-center gap-1 font-semibold",
                              isOverdue ? "text-hearth-berry" : "text-hearth-muted"
                            )}
                          >
                            {isOverdue && <AlertCircle className="h-3.5 w-3.5" />}
                            {isOverdue
                              ? `Overdue (${formatDisplayDate(chore.dueDate, "MMM d")})`
                              : delta === 0
                              ? "Due Today"
                              : `Due ${formatDisplayDate(chore.dueDate, "EEE, MMM d")}`}
                          </span>

                          <span className="inline-flex items-center gap-1.5 font-semibold text-hearth-honey">
                            <Flame className="h-3.5 w-3.5" />
                            {chore.streak} streak · {chore.points} pts
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Create / Edit Chore Modal */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-hearth-ink/35 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-2xl border border-hearth-border bg-hearth-surface shadow-float overflow-hidden animate-fade-in">
            <div className="flex items-center justify-between border-b border-hearth-border px-5 py-4">
              <h2 className="font-serif text-xl font-semibold text-hearth-ink">
                {editingId ? "Edit Chore" : "New Chore or Routine"}
              </h2>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="touch-target flex items-center justify-center rounded-xl text-hearth-muted hover:bg-hearth-subtle"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
              <div>
                <label className="block text-xs font-semibold text-hearth-muted mb-1.5">
                  Chore Title *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Vacuum downstairs rug, Take out compost..."
                  className="w-full rounded-xl border border-hearth-border bg-hearth-bg px-3.5 py-2.5 text-sm text-hearth-ink focus:border-hearth-ember focus:bg-white focus:outline-none min-h-[44px]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-hearth-muted mb-1.5">
                  Details / Checklist Note
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional instructions..."
                  className="w-full rounded-xl border border-hearth-border bg-hearth-bg px-3.5 py-2.5 text-sm text-hearth-ink focus:border-hearth-ember focus:bg-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-hearth-muted mb-1.5">
                    Assigned To
                  </label>
                  <select
                    value={assigneeId}
                    onChange={(e) => setAssigneeId(e.target.value)}
                    className="w-full rounded-xl border border-hearth-border bg-hearth-bg px-3 py-2.5 text-sm text-hearth-ink min-h-[44px]"
                  >
                    {state.members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                    <option value="unassigned">Unassigned</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-hearth-muted mb-1.5">
                    Priority
                  </label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as ChorePriority)}
                    className="w-full rounded-xl border border-hearth-border bg-hearth-bg px-3 py-2.5 text-sm text-hearth-ink min-h-[44px]"
                  >
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-hearth-muted mb-1.5">
                    Due Date
                  </label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full rounded-xl border border-hearth-border bg-hearth-bg px-3 py-2.5 text-sm text-hearth-ink min-h-[44px]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-hearth-muted mb-1.5">
                    Recurrence
                  </label>
                  <select
                    value={frequency}
                    onChange={(e) =>
                      setFrequency(e.target.value as RecurrenceFrequency)
                    }
                    className="w-full rounded-xl border border-hearth-border bg-hearth-bg px-3 py-2.5 text-sm text-hearth-ink min-h-[44px]"
                  >
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                    <option value="custom">Custom Schedule</option>
                    <option value="none">One-time</option>
                  </select>
                </div>
              </div>

              {frequency === "custom" && (
                <div className="grid grid-cols-2 gap-3 rounded-xl border border-hearth-border bg-hearth-bg/70 p-3">
                  <div>
                    <label className="block text-xs font-semibold text-hearth-muted mb-1">
                      Every N Days
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={365}
                      value={intervalDays}
                      onChange={(e) => setIntervalDays(Number(e.target.value))}
                      className="w-full rounded-lg border border-hearth-border bg-white px-3 py-2 text-sm min-h-[40px]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-hearth-muted mb-1">
                      Label
                    </label>
                    <input
                      type="text"
                      value={customLabel}
                      onChange={(e) => setCustomLabel(e.target.value)}
                      placeholder="e.g., Every Tue & Thu"
                      className="w-full rounded-lg border border-hearth-border bg-white px-3 py-2 text-sm min-h-[40px]"
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-hearth-muted mb-1.5">
                    Room / Zone
                  </label>
                  <input
                    type="text"
                    value={room}
                    onChange={(e) => setRoom(e.target.value)}
                    placeholder="Kitchen, Yard, Laundry..."
                    className="w-full rounded-xl border border-hearth-border bg-hearth-bg px-3.5 py-2.5 text-sm text-hearth-ink min-h-[44px]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-hearth-muted mb-1.5">
                    Points Reward
                  </label>
                  <input
                    type="number"
                    min={5}
                    step={5}
                    value={points}
                    onChange={(e) => setPoints(Number(e.target.value))}
                    className="w-full rounded-xl border border-hearth-border bg-hearth-bg px-3.5 py-2.5 text-sm text-hearth-ink min-h-[44px]"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-hearth-border">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="rounded-xl border border-hearth-border px-4 py-2.5 text-sm font-semibold text-hearth-muted hover:bg-hearth-subtle min-h-[44px]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-hearth-ember px-5 py-2.5 text-sm font-semibold text-white hover:bg-hearth-ember-dark min-h-[44px]"
                >
                  {editingId ? "Save Changes" : "Create Chore"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
