import {
  AIBriefingItem,
  HouseholdAIContext,
  HouseholdState,
} from "@/types/household";
import {
  formatCurrency,
  formatDisplayDate,
  formatEventTimeRange,
  formatRecurrenceLabel,
  getDaysDelta,
  toISODate,
} from "@/lib/utils";

/**
 * Aggregates live household state (calendar, chores, lists, maintenance, meal plan)
 * into a compact, structured JSON object ready to inject into an LLM system prompt
 * or tool context (e.g., Gemini, OpenAI, or Claude APIs).
 */
export function buildHouseholdAIContext(
  state: HouseholdState,
  referenceDate: Date = new Date()
): HouseholdAIContext {
  const today = toISODate(referenceDate);
  const memberName = (id: string) =>
    state.members.find((m) => m.id === id)?.name ?? "Unassigned";

  const todayEvents = state.events
    .filter((e) => e.date === today)
    .sort((a, b) => (a.startTime ?? "00:00").localeCompare(b.startTime ?? "00:00"));

  const upcomingEvents = state.events
    .filter((e) => {
      const delta = getDaysDelta(e.date, today);
      return delta >= 1 && delta <= 7;
    })
    .sort((a, b) => a.date.localeCompare(b.date) || (a.startTime ?? "").localeCompare(b.startTime ?? ""));

  const overdueChores = state.chores.filter(
    (c) => !c.completed && getDaysDelta(c.dueDate, today) < 0
  );
  const dueTodayChores = state.chores.filter(
    (c) => !c.completed && c.dueDate === today
  );
  const completedChores = state.chores.filter((c) => c.completed);

  const listsSummary = state.lists.map((list) => {
    const remaining = list.items.filter((i) => !i.checked);
    const checked = list.items.filter((i) => i.checked);
    const estimatedRemainingCost = remaining.reduce(
      (sum, item) => sum + (item.estimatedCost ?? 0),
      0
    );
    return {
      listName: list.name,
      type: list.type,
      remainingCount: remaining.length,
      checkedCount: checked.length,
      estimatedRemainingCost,
      remainingItems: remaining.map((i) =>
        i.quantity ? `${i.name} (${i.quantity})` : i.name
      ),
    };
  });

  const dueSoonOrOverdue = state.notes
    .filter((n) => n.section === "maintenance" && n.maintenanceDetails)
    .filter((n) => getDaysDelta(n.maintenanceDetails!.nextDue, today) <= 7)
    .map((n) => ({
      title: n.title,
      nextDue: n.maintenanceDetails!.nextDue,
      category: n.maintenanceDetails!.category,
    }));

  const mealPlanSummary = state.notes
    .filter((n) => n.section === "meal_plan" && n.mealDetails)
    .map((n) => ({
      day: n.mealDetails!.dayOfWeek,
      dinner: n.mealDetails!.dinner,
      cook: n.mealDetails!.cookId ? memberName(n.mealDetails!.cookId) : "Anyone",
    }));

  return {
    generatedAt: new Date().toISOString(),
    today,
    householdName: state.settings.householdName,
    familyMembers: state.members.map((m) => ({
      id: m.id,
      name: m.name,
      role: m.role,
      points: m.points,
      currentStreak: m.currentStreak,
    })),
    scheduleSummary: {
      todayCount: todayEvents.length,
      upcoming7DaysCount: upcomingEvents.length,
      todayEvents: todayEvents.map((e) => ({
        title: e.title,
        time: formatEventTimeRange(e.startTime, e.endTime, e.allDay),
        location: e.location,
        participants: e.isShared
          ? ["Whole Family"]
          : e.memberIds.map(memberName),
        source: e.source,
      })),
      upcomingEvents: upcomingEvents.map((e) => ({
        date: e.date,
        title: e.title,
        time: formatEventTimeRange(e.startTime, e.endTime, e.allDay),
        participants: e.isShared
          ? ["Whole Family"]
          : e.memberIds.map(memberName),
      })),
    },
    choresSummary: {
      overdueCount: overdueChores.length,
      dueTodayCount: dueTodayChores.length,
      completedCount: completedChores.length,
      overdueChores: overdueChores.map((c) => ({
        title: c.title,
        assignee: memberName(c.assigneeId),
        dueDate: c.dueDate,
        priority: c.priority,
      })),
      dueTodayChores: dueTodayChores.map((c) => ({
        title: c.title,
        assignee: memberName(c.assigneeId),
        priority: c.priority,
        recurrence: formatRecurrenceLabel(c.recurrence),
      })),
    },
    listsSummary,
    maintenanceSummary: {
      dueSoonOrOverdue,
    },
    mealPlanSummary,
  };
}

/**
 * Serializes the live household context into formatted JSON ready for LLM APIs.
 */
export function serializeHouseholdContextJSON(state: HouseholdState): string {
  return JSON.stringify(buildHouseholdAIContext(state), null, 2);
}

/**
 * Computes proactive dashboard briefings directly from live household data.
 */
export function generateProactiveBriefings(state: HouseholdState): AIBriefingItem[] {
  const ctx = buildHouseholdAIContext(state);
  const briefings: AIBriefingItem[] = [];

  if (ctx.choresSummary.overdueCount > 0) {
    const first = ctx.choresSummary.overdueChores[0];
    briefings.push({
      id: "brief-overdue",
      severity: "urgent",
      category: "chores",
      title: `${ctx.choresSummary.overdueCount} overdue chore${ctx.choresSummary.overdueCount > 1 ? "s" : ""} need attention`,
      detail: `"${first.title}" (${first.assignee}) was due ${formatDisplayDate(first.dueDate)}.`,
      suggestedAction: "Review Chores",
      href: "/chores",
    });
  }

  if (ctx.maintenanceSummary.dueSoonOrOverdue.length > 0) {
    const item = ctx.maintenanceSummary.dueSoonOrOverdue[0];
    const delta = getDaysDelta(item.nextDue, ctx.today);
    briefings.push({
      id: "brief-maint",
      severity: delta < 0 ? "urgent" : "attention",
      category: "maintenance",
      title:
        delta < 0
          ? `Home maintenance overdue: ${item.title}`
          : `Home maintenance due in ${delta} days`,
      detail: `${item.category} • Scheduled for ${formatDisplayDate(item.nextDue)}.`,
      suggestedAction: "Open Maintenance Log",
      href: "/hub",
    });
  }

  if (ctx.scheduleSummary.todayCount > 0) {
    const nextEvt = ctx.scheduleSummary.todayEvents[0];
    briefings.push({
      id: "brief-cal",
      severity: "info",
      category: "calendar",
      title: `${ctx.scheduleSummary.todayCount} event${ctx.scheduleSummary.todayCount > 1 ? "s" : ""} on today's family calendar`,
      detail: `Starting with "${nextEvt.title}" (${nextEvt.time})${nextEvt.location ? ` at ${nextEvt.location}` : ""}.`,
      suggestedAction: "View Schedule",
      href: "/calendar",
    });
  }

  const groceryList = ctx.listsSummary.find((l) => l.type === "grocery");
  if (groceryList && groceryList.remainingCount > 0) {
    briefings.push({
      id: "brief-groceries",
      severity: "positive",
      category: "lists",
      title: `${groceryList.remainingCount} items ready on the Groceries list`,
      detail: `Includes ${groceryList.remainingItems.slice(0, 3).join(", ")}${groceryList.remainingItems.length > 3 ? ", and more." : "."}`,
      suggestedAction: "Open Groceries",
      href: "/lists",
    });
  }

  return briefings;
}

/**
 * Local deterministic assistant responder that queries the serialized HouseholdAIContext.
 * Replace this function with a `fetch("/api/assistant", { body: serializeHouseholdContextJSON(state) })`
 * call when connecting an LLM provider.
 */
export function answerHouseholdQuestion(
  question: string,
  state: HouseholdState
): string {
  const ctx = buildHouseholdAIContext(state);
  const q = question.toLowerCase();

  if (q.includes("schedule") || q.includes("today") || q.includes("calendar") || q.includes("event")) {
    if (ctx.scheduleSummary.todayEvents.length === 0) {
      return `Today's calendar is wide open! Looking ahead, you have ${ctx.scheduleSummary.upcoming7DaysCount} upcoming events over the next 7 days.`;
    }
    const lines = ctx.scheduleSummary.todayEvents.map(
      (e) =>
        `• **${e.time}** — ${e.title} (${e.participants.join(", ")})${e.location ? ` @ ${e.location}` : ""}`
    );
    return `Here is today's schedule for ${ctx.householdName} (${ctx.scheduleSummary.todayCount} events):\n\n${lines.join("\n")}\n\nThere are also ${ctx.scheduleSummary.upcoming7DaysCount} events coming up over the next 7 days.`;
  }

  if (q.includes("chore") || q.includes("overdue") || q.includes("task") || q.includes("streak")) {
    const overdueLines = ctx.choresSummary.overdueChores.map(
      (c) => `• **${c.title}** — ${c.assignee} (due ${formatDisplayDate(c.dueDate)}, ${c.priority} priority)`
    );
    const todayLines = ctx.choresSummary.dueTodayChores.map(
      (c) => `• **${c.title}** — ${c.assignee} (${c.recurrence})`
    );
    const leader = [...ctx.familyMembers].sort((a, b) => b.points - a.points)[0];

    return [
      ctx.choresSummary.overdueCount > 0
        ? `**Overdue (${ctx.choresSummary.overdueCount}):**\n${overdueLines.join("\n")}`
        : "No overdue chores right now — great work!",
      ctx.choresSummary.dueTodayCount > 0
        ? `\n**Due Today (${ctx.choresSummary.dueTodayCount}):**\n${todayLines.join("\n")}`
        : "\nAll of today's chores are checked off!",
      leader
        ? `\n🏆 **Points leader:** ${leader.name} with ${leader.points} pts (${leader.currentStreak}-day streak).`
        : "",
    ].join("\n");
  }

  if (q.includes("grocer") || q.includes("shop") || q.includes("list") || q.includes("buy")) {
    const lines = ctx.listsSummary.map((l) => {
      const cost =
        l.estimatedRemainingCost > 0
          ? ` — est. ${formatCurrency(l.estimatedRemainingCost)}`
          : "";
      const preview = l.remainingItems.slice(0, 4).join(", ");
      return `• **${l.listName}**: ${l.remainingCount} remaining${cost}${preview ? `\n  _${preview}${l.remainingItems.length > 4 ? "…" : ""}_` : ""}`;
    });
    return `Here's the current status of your household lists:\n\n${lines.join("\n\n")}`;
  }

  if (q.includes("dinner") || q.includes("meal") || q.includes("eat") || q.includes("cook")) {
    if (ctx.mealPlanSummary.length === 0) {
      return "You don't have any meals planned in the Household Hub yet.";
    }
    const lines = ctx.mealPlanSummary.map(
      (m) => `• **${m.day}:** ${m.dinner} _(Cook: ${m.cook})_`
    );
    return `Here is this week's family meal plan:\n\n${lines.join("\n")}`;
  }

  if (q.includes("maint") || q.includes("filter") || q.includes("home") || q.includes("wi-fi") || q.includes("wifi")) {
    const wifi = state.notes.find((n) => n.wifiDetails);
    const maintLines = ctx.maintenanceSummary.dueSoonOrOverdue.map(
      (m) => `• **${m.title}** (${m.category}) — due ${formatDisplayDate(m.nextDue)}`
    );
    const parts: string[] = [];
    if (q.includes("wifi") || q.includes("wi-fi")) {
      if (wifi?.wifiDetails) {
        parts.push(
          `**Home Wi-Fi:** \`${wifi.wifiDetails.networkName}\` (Password: \`${wifi.wifiDetails.password}\`)\n**Guest Wi-Fi:** \`${wifi.wifiDetails.guestNetwork ?? "N/A"}\` (Password: \`${wifi.wifiDetails.guestPassword ?? "N/A"}\`)`
        );
      }
    }
    if (maintLines.length > 0) {
      parts.push(`**Maintenance due soon or overdue:**\n${maintLines.join("\n")}`);
    } else {
      parts.push("All tracked home maintenance items are on schedule!");
    }
    return parts.join("\n\n");
  }

  // General household digest
  const groceryCount =
    ctx.listsSummary.find((l) => l.type === "grocery")?.remainingCount ?? 0;
  return `Here's a quick pulse on **${ctx.householdName}** for today:\n\n• **Calendar:** ${ctx.scheduleSummary.todayCount} events today (${ctx.scheduleSummary.upcoming7DaysCount} in the next 7 days)\n• **Chores:** ${ctx.choresSummary.overdueCount} overdue, ${ctx.choresSummary.dueTodayCount} due today, ${ctx.choresSummary.completedCount} completed\n• **Groceries:** ${groceryCount} items left to pick up\n• **Maintenance:** ${ctx.maintenanceSummary.dueSoonOrOverdue.length} item(s) due soon or overdue\n\nAsk me about your **schedule**, **overdue chores**, **groceries**, **meal plan**, or **Wi-Fi & maintenance** — or inspect the live JSON context below!`;
}
