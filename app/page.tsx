"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Sparkles,
  CalendarDays,
  CheckCircle2,
  Circle,
  Clock,
  MapPin,
  Plus,
  Flame,
  ArrowRight,
  ShoppingCart,
  AlertCircle,
  UtensilsCrossed,
  Trophy,
  Repeat,
  CheckSquare,
} from "lucide-react";
import { useHousehold } from "@/components/household-provider";
import { MemberAvatar, MemberPill } from "@/components/member-avatar";
import { generateProactiveBriefings } from "@/lib/ai-context";
import {
  cn,
  formatDisplayDate,
  formatEventTimeRange,
  formatHouseholdGreetingName,
  formatRecurrenceLabel,
  getDaysDelta,
  guessGroceryAisle,
  toISODate,
} from "@/lib/utils";
import { ChorePriority, DayOfWeek } from "@/types/household";

type QuickAddMode = "chore" | "grocery" | "event";

const DAY_INDEX_TO_SHORT: DayOfWeek[] = [
  "Sun",
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat",
];

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default function CommandCenterPage() {
  const {
    state,
    getMemberById,
    toggleChore,
    addChore,
    addListItem,
    addEvent,
    setAIDrawerOpen,
    showToast,
  } = useHousehold();

  const today = toISODate();
  const todayDayName = DAY_INDEX_TO_SHORT[new Date().getDay()];

  // Quick-add bar state
  const [quickMode, setQuickMode] = useState<QuickAddMode>("chore");
  const [quickText, setQuickText] = useState("");
  const [quickAssignee, setQuickAssignee] = useState<string>(
    state.members[0]?.id ?? "unassigned"
  );
  const [quickPriority, setQuickPriority] = useState<ChorePriority>("medium");
  const [quickQuantity, setQuickQuantity] = useState("");
  const [quickEventTime, setQuickEventTime] = useState("16:00");

  const todayEvents = useMemo(
    () =>
      state.events
        .filter((e) => e.date === today)
        .sort((a, b) =>
          (a.startTime ?? "00:00").localeCompare(b.startTime ?? "00:00")
        ),
    [state.events, today]
  );

  const actionableChores = useMemo(() => {
    return state.chores
      .filter((c) => !c.completed && getDaysDelta(c.dueDate, today) <= 0)
      .sort((a, b) => {
        const deltaA = getDaysDelta(a.dueDate, today);
        const deltaB = getDaysDelta(b.dueDate, today);
        if (deltaA !== deltaB) return deltaA - deltaB;
        const prioWeight = { high: 0, medium: 1, low: 2 };
        return prioWeight[a.priority] - prioWeight[b.priority];
      });
  }, [state.chores, today]);

  const completedTodayCount = useMemo(
    () => state.chores.filter((c) => c.completed).length,
    [state.chores]
  );

  const overdueCount = useMemo(
    () =>
      actionableChores.filter((c) => getDaysDelta(c.dueDate, today) < 0).length,
    [actionableChores, today]
  );

  const groceryList = useMemo(
    () => state.lists.find((l) => l.type === "grocery") ?? state.lists[0],
    [state.lists]
  );

  const groceryRemaining = useMemo(
    () => groceryList?.items.filter((i) => !i.checked) ?? [],
    [groceryList]
  );

  const briefings = useMemo(() => generateProactiveBriefings(state), [state]);

  const tonightsMeal = useMemo(
    () =>
      state.notes.find(
        (n) => n.section === "meal_plan" && n.mealDetails?.dayOfWeek === todayDayName
      ),
    [state.notes, todayDayName]
  );

  const leaderboard = useMemo(
    () => [...state.members].sort((a, b) => b.points - a.points),
    [state.members]
  );

  const handleQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickText.trim();
    if (!trimmed) return;

    if (quickMode === "chore") {
      addChore({
        title: trimmed,
        assigneeId: quickAssignee,
        priority: quickPriority,
        dueDate: today,
        recurrence: { frequency: "none" },
        points: quickPriority === "high" ? 25 : quickPriority === "medium" ? 15 : 10,
      });
    } else if (quickMode === "grocery" && groceryList) {
      const aisle = guessGroceryAisle(trimmed);
      addListItem(groceryList.id, {
        name: trimmed,
        quantity: quickQuantity.trim() || undefined,
        aisle,
      });
      showToast(`Added "${trimmed}" to Groceries (${aisle})`);
      setQuickQuantity("");
    } else if (quickMode === "event") {
      addEvent({
        title: trimmed,
        date: today,
        startTime: quickEventTime,
        allDay: false,
        memberIds: state.members.map((m) => m.id),
        isShared: true,
        category: "family",
        source: "hearth",
      });
    }

    setQuickText("");
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header & Today's Date */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-hearth-ember">
            {formatDisplayDate(today, "EEEE, MMMM d, yyyy")}
          </p>
          <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-bold tracking-tight text-hearth-ink">
            {getGreeting()}, {formatHouseholdGreetingName(state.settings.householdName)}
          </h1>
          <p className="mt-1 text-sm text-hearth-muted">
            Everything happening at home today — synced, shared, and calm.
          </p>
        </div>

        {/* Stat Pills */}
        <div className="flex flex-wrap gap-2">
          <Link
            href="/calendar"
            className="inline-flex items-center gap-2 rounded-xl border border-hearth-border bg-hearth-surface px-3.5 py-2 text-xs font-semibold text-hearth-ink shadow-sm hover:border-hearth-ember/40 transition-colors min-h-[42px]"
          >
            <CalendarDays className="h-4 w-4 text-hearth-sky" />
            <span>{todayEvents.length} today</span>
          </Link>
          <Link
            href="/chores"
            className={cn(
              "inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold shadow-sm transition-colors min-h-[42px]",
              overdueCount > 0
                ? "border-hearth-berry/30 bg-hearth-berry-soft text-hearth-berry"
                : "border-hearth-border bg-hearth-surface text-hearth-ink hover:border-hearth-ember/40"
            )}
          >
            <CheckSquare className="h-4 w-4" />
            <span>
              {overdueCount > 0
                ? `${overdueCount} overdue`
                : `${actionableChores.length} due`}
            </span>
          </Link>
          <Link
            href="/lists"
            className="inline-flex items-center gap-2 rounded-xl border border-hearth-border bg-hearth-surface px-3.5 py-2 text-xs font-semibold text-hearth-ink shadow-sm hover:border-hearth-ember/40 transition-colors min-h-[42px]"
          >
            <ShoppingCart className="h-4 w-4 text-hearth-sage" />
            <span>{groceryRemaining.length} groceries</span>
          </Link>
        </div>
      </div>

      {/* Quick-Add Bar */}
      <section className="hearth-card p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-hearth-muted">
              Quick Add
            </span>
            <div className="inline-flex rounded-xl bg-hearth-subtle p-1">
              {(
                [
                  { id: "chore", label: "Chore / Task" },
                  { id: "grocery", label: "Grocery" },
                  { id: "event", label: "Today's Event" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setQuickMode(tab.id)}
                  className={cn(
                    "rounded-lg px-3 py-1.5 text-xs font-semibold transition-all min-h-[34px]",
                    quickMode === tab.id
                      ? "bg-hearth-surface text-hearth-ink shadow-sm"
                      : "text-hearth-muted hover:text-hearth-ink"
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {quickMode === "grocery" && quickText.trim() && (
            <span className="inline-flex items-center gap-1 rounded-full bg-hearth-sage-soft px-2.5 py-1 text-xs font-semibold text-hearth-sage">
              Auto-aisle: {guessGroceryAisle(quickText)}
            </span>
          )}
        </div>

        <form onSubmit={handleQuickAdd} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={quickText}
            onChange={(e) => setQuickText(e.target.value)}
            placeholder={
              quickMode === "chore"
                ? "Add a task or chore due today (e.g., Take out recycling)..."
                : quickMode === "grocery"
                ? "Add a grocery item (e.g., Almond milk, Strawberries)..."
                : "Add a quick family event for today (e.g., Pick up dry cleaning)..."
            }
            className="flex-1 rounded-xl border border-hearth-border bg-hearth-bg px-4 py-3 text-sm text-hearth-ink placeholder:text-hearth-muted focus:border-hearth-ember focus:bg-white focus:outline-none focus:ring-2 focus:ring-hearth-ember/15 min-h-[46px]"
          />

          {quickMode === "chore" && (
            <div className="flex gap-2">
              <select
                value={quickAssignee}
                onChange={(e) => setQuickAssignee(e.target.value)}
                aria-label="Assignee"
                className="rounded-xl border border-hearth-border bg-hearth-bg px-3 py-2.5 text-sm font-medium text-hearth-ink focus:border-hearth-ember focus:outline-none min-h-[46px]"
              >
                {state.members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
                <option value="unassigned">Unassigned</option>
              </select>
              <select
                value={quickPriority}
                onChange={(e) => setQuickPriority(e.target.value as ChorePriority)}
                aria-label="Priority"
                className="rounded-xl border border-hearth-border bg-hearth-bg px-3 py-2.5 text-sm font-medium text-hearth-ink focus:border-hearth-ember focus:outline-none min-h-[46px]"
              >
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>
          )}

          {quickMode === "grocery" && (
            <input
              type="text"
              value={quickQuantity}
              onChange={(e) => setQuickQuantity(e.target.value)}
              placeholder="Qty (e.g., 2 packs)"
              className="sm:w-40 rounded-xl border border-hearth-border bg-hearth-bg px-3.5 py-2.5 text-sm text-hearth-ink placeholder:text-hearth-muted focus:border-hearth-ember focus:bg-white focus:outline-none min-h-[46px]"
            />
          )}

          {quickMode === "event" && (
            <input
              type="time"
              value={quickEventTime}
              onChange={(e) => setQuickEventTime(e.target.value)}
              aria-label="Event time"
              className="sm:w-36 rounded-xl border border-hearth-border bg-hearth-bg px-3.5 py-2.5 text-sm font-medium text-hearth-ink focus:border-hearth-ember focus:outline-none min-h-[46px]"
            />
          )}

          <button
            type="submit"
            disabled={!quickText.trim()}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-hearth-ember px-5 py-3 text-sm font-semibold text-white hover:bg-hearth-ember-dark disabled:opacity-40 transition-colors min-h-[46px] shrink-0"
          >
            <Plus className="h-4 w-4" />
            Add
          </button>
        </form>
      </section>

      {/* Main Two-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Today's Schedule + Overdue/Due Chores */}
        <div className="lg:col-span-7 space-y-6">
          {/* Today's Family Schedule */}
          <section className="hearth-card p-5">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-hearth-sky-soft text-hearth-sky">
                  <CalendarDays className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-serif text-xl font-semibold text-hearth-ink">
                    Today&apos;s Family Schedule
                  </h2>
                  <p className="text-xs text-hearth-muted">
                    {todayEvents.length} upcoming event{todayEvents.length === 1 ? "" : "s"}
                    {state.settings.googleCalendar.connected && " · Synced with Google Calendar"}
                  </p>
                </div>
              </div>
              <Link
                href="/calendar"
                className="inline-flex items-center gap-1 text-xs font-semibold text-hearth-ember hover:text-hearth-ember-dark min-h-[38px] px-2"
              >
                Full Calendar
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {todayEvents.length === 0 ? (
              <div className="rounded-xl border border-dashed border-hearth-border bg-hearth-bg/60 p-6 text-center">
                <p className="text-sm font-medium text-hearth-ink">
                  No events scheduled for today.
                </p>
                <p className="mt-1 text-xs text-hearth-muted">
                  Use the Quick Add bar above or open the Family Calendar to add one.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {todayEvents.map((evt) => {
                  const primaryMember = getMemberById(evt.memberIds[0] ?? "");
                  const accentColor = evt.isShared
                    ? "#C65D3B"
                    : primaryMember?.color ?? "#3B6E8C";
                  return (
                    <div
                      key={evt.id}
                      className="flex items-start gap-3.5 rounded-xl border border-hearth-border/80 bg-hearth-bg/50 p-3.5 hover:bg-hearth-bg transition-colors"
                    >
                      <div
                        className="mt-1 h-10 w-1.5 rounded-full shrink-0"
                        style={{ backgroundColor: accentColor }}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-hearth-ink">
                            <Clock className="h-3.5 w-3.5 text-hearth-muted" />
                            {formatEventTimeRange(evt.startTime, evt.endTime, evt.allDay)}
                          </span>
                          {evt.isShared && (
                            <span className="rounded-full bg-hearth-ember-soft px-2 py-0.5 text-[11px] font-semibold text-hearth-ember-dark">
                              Whole Family
                            </span>
                          )}
                          {evt.source === "google" && (
                            <span className="rounded-full bg-hearth-sky-soft px-2 py-0.5 text-[11px] font-semibold text-hearth-sky">
                              Google Cal
                            </span>
                          )}
                        </div>
                        <h3 className="mt-1 text-sm font-semibold text-hearth-ink">
                          {evt.title}
                        </h3>
                        {evt.location && (
                          <p className="mt-0.5 flex items-center gap-1 text-xs text-hearth-muted">
                            <MapPin className="h-3.5 w-3.5 shrink-0" />
                            <span className="truncate">{evt.location}</span>
                          </p>
                        )}
                      </div>
                      <div className="flex -space-x-1.5 shrink-0">
                        {evt.memberIds.slice(0, 4).map((mid) => (
                          <MemberAvatar
                            key={mid}
                            member={getMemberById(mid)}
                            size="xs"
                          />
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Overdue & Due Today Chores */}
          <section className="hearth-card p-5">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-hearth-honey-soft text-hearth-honey">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-serif text-xl font-semibold text-hearth-ink">
                    Overdue &amp; Due Today
                  </h2>
                  <p className="text-xs text-hearth-muted">
                    {actionableChores.length} remaining · {completedTodayCount} completed
                  </p>
                </div>
              </div>
              <Link
                href="/chores"
                className="inline-flex items-center gap-1 text-xs font-semibold text-hearth-ember hover:text-hearth-ember-dark min-h-[38px] px-2"
              >
                All Chores
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {actionableChores.length === 0 ? (
              <div className="rounded-xl border border-hearth-sage/30 bg-hearth-sage-soft/60 p-6 text-center">
                <p className="text-sm font-semibold text-hearth-sage">
                  All caught up for today!
                </p>
                <p className="mt-1 text-xs text-hearth-muted">
                  Every overdue and due-today chore has been completed.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {actionableChores.map((chore) => {
                  const assignee = getMemberById(chore.assigneeId);
                  const delta = getDaysDelta(chore.dueDate, today);
                  const isOverdue = delta < 0;

                  return (
                    <div
                      key={chore.id}
                      className={cn(
                        "flex items-center gap-3 rounded-xl border p-3 transition-all",
                        isOverdue
                          ? "border-hearth-berry/30 bg-hearth-berry-soft/35"
                          : "border-hearth-border/80 bg-hearth-bg/40 hover:bg-hearth-bg"
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => toggleChore(chore.id)}
                        className="touch-target flex items-center justify-center rounded-xl text-hearth-muted hover:text-hearth-sage transition-colors shrink-0"
                        aria-label={`Mark "${chore.title}" complete`}
                      >
                        <Circle className="h-6 w-6" />
                      </button>

                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-hearth-ink">
                            {chore.title}
                          </span>
                          {isOverdue && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-hearth-berry/15 px-2 py-0.5 text-[11px] font-bold text-hearth-berry">
                              <AlertCircle className="h-3 w-3" />
                              {Math.abs(delta)}d overdue
                            </span>
                          )}
                          {chore.priority === "high" && (
                            <span className="rounded-full bg-hearth-ember-soft px-2 py-0.5 text-[11px] font-semibold text-hearth-ember-dark">
                              High
                            </span>
                          )}
                        </div>
                        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-hearth-muted">
                          <MemberPill member={assignee} />
                          {chore.recurrence.frequency !== "none" && (
                            <span className="inline-flex items-center gap-1">
                              <Repeat className="h-3 w-3" />
                              {formatRecurrenceLabel(chore.recurrence)}
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1 font-semibold text-hearth-honey">
                            <Flame className="h-3 w-3" />
                            {chore.streak} streak · +{chore.points} pts
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Household AI Briefing Panel + Dinner & Family Streaks */}
        <div className="lg:col-span-5 space-y-6">
          {/* Dedicated Household AI Assistant Briefings Panel */}
          <section className="rounded-2xl border border-hearth-ember/30 bg-gradient-to-br from-[#FFFDF9] via-[#FDF5EC] to-[#FCEEE8] p-5 shadow-card">
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-hearth-ink text-[#F4B37E] shadow-sm">
                  <Sparkles className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-serif text-xl font-semibold text-hearth-ink">
                      Household AI Briefing
                    </h2>
                  </div>
                  <p className="text-xs text-hearth-muted">
                    Live proactive digest · Ready for LLM API
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-white/90 border border-hearth-ember/25 px-2.5 py-1 text-[11px] font-bold text-hearth-ember">
                AI Ready
              </span>
            </div>

            <div className="space-y-2.5">
              {briefings.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-hearth-border/80 bg-white/90 p-3.5 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={cn(
                            "h-2 w-2 rounded-full shrink-0",
                            item.severity === "urgent" && "bg-hearth-berry",
                            item.severity === "attention" && "bg-hearth-honey",
                            item.severity === "info" && "bg-hearth-sky",
                            item.severity === "positive" && "bg-hearth-sage"
                          )}
                        />
                        <h3 className="text-sm font-semibold text-hearth-ink">
                          {item.title}
                        </h3>
                      </div>
                      <p className="mt-1 pl-4 text-xs text-hearth-muted leading-relaxed">
                        {item.detail}
                      </p>
                    </div>
                  </div>
                  {item.href && item.suggestedAction && (
                    <div className="mt-2 pl-4">
                      <Link
                        href={item.href}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-hearth-ember hover:text-hearth-ember-dark"
                      >
                        {item.suggestedAction}
                        <ArrowRight className="h-3 w-3" />
                      </Link>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setAIDrawerOpen(true)}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-hearth-ink px-4 py-3 text-sm font-semibold text-white hover:bg-[#2F3531] transition-colors min-h-[44px]"
              >
                <Sparkles className="h-4 w-4 text-[#F4B37E]" />
                Ask Hearth Assistant
              </button>
            </div>
          </section>

          {/* Tonight's Dinner & Grocery Preview */}
          <section className="hearth-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <UtensilsCrossed className="h-4 w-4 text-hearth-ember" />
                <h2 className="font-serif text-lg font-semibold text-hearth-ink">
                  Tonight&apos;s Dinner ({todayDayName})
                </h2>
              </div>
              <Link
                href="/hub"
                className="text-xs font-semibold text-hearth-ember hover:text-hearth-ember-dark"
              >
                Meal Plan
              </Link>
            </div>

            {tonightsMeal?.mealDetails ? (
              <div className="rounded-xl bg-hearth-bg border border-hearth-border/80 p-3.5">
                <p className="text-sm font-bold text-hearth-ink">
                  {tonightsMeal.mealDetails.dinner}
                </p>
                <p className="mt-1 text-xs text-hearth-muted">
                  {tonightsMeal.content}
                </p>
                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <MemberPill
                    member={
                      tonightsMeal.mealDetails.cookId
                        ? getMemberById(tonightsMeal.mealDetails.cookId)
                        : undefined
                    }
                    labelOverride={
                      tonightsMeal.mealDetails.cookId
                        ? `Cook: ${getMemberById(tonightsMeal.mealDetails.cookId)?.name ?? "TBD"}`
                        : "Cook: Anyone"
                    }
                  />
                  {tonightsMeal.mealDetails.prepMinutes && (
                    <span className="text-xs font-medium text-hearth-muted">
                      ~{tonightsMeal.mealDetails.prepMinutes} min
                    </span>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-xs text-hearth-muted">
                No dinner set for {todayDayName} yet.
              </p>
            )}

            {/* Grocery Quick Peek */}
            <div className="pt-3 border-t border-hearth-border/70">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-hearth-muted">
                  Groceries Needed ({groceryRemaining.length})
                </span>
                <Link
                  href="/lists"
                  className="text-xs font-semibold text-hearth-sage hover:underline"
                >
                  Open List
                </Link>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {groceryRemaining.slice(0, 6).map((item) => (
                  <span
                    key={item.id}
                    className="rounded-full border border-hearth-border bg-hearth-bg px-2.5 py-1 text-xs font-medium text-hearth-ink"
                  >
                    {item.name}
                  </span>
                ))}
                {groceryRemaining.length > 6 && (
                  <span className="rounded-full bg-hearth-subtle px-2.5 py-1 text-xs font-semibold text-hearth-muted">
                    +{groceryRemaining.length - 6} more
                  </span>
                )}
              </div>
            </div>
          </section>

          {/* Family Streaks & Points */}
          <section className="hearth-card p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Trophy className="h-4 w-4 text-hearth-honey" />
                <h2 className="font-serif text-lg font-semibold text-hearth-ink">
                  Family Streaks
                </h2>
              </div>
              <Link
                href="/chores"
                className="text-xs font-semibold text-hearth-ember hover:text-hearth-ember-dark"
              >
                Chore Board
              </Link>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {leaderboard.map((member) => (
                <div
                  key={member.id}
                  className="flex items-center gap-2.5 rounded-xl border border-hearth-border/80 bg-hearth-bg/50 p-2.5"
                >
                  <MemberAvatar member={member} size="sm" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-hearth-ink">
                      {member.name}
                    </p>
                    <p className="text-[11px] font-medium text-hearth-muted">
                      {member.points} pts ·{" "}
                      <span className="text-hearth-honey font-semibold">
                        {member.currentStreak}d
                      </span>
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
