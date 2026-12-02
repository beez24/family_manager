"use client";

import React, { useMemo, useState } from "react";
import {
  Wifi,
  PhoneCall,
  UtensilsCrossed,
  Wrench,
  Copy,
  Check,
  Eye,
  EyeOff,
  Plus,
  ShoppingCart,
  CheckCircle2,
  AlertCircle,
  Clock,
  Trash2,
  X,
  KeyRound,
  ShieldAlert,
  FileText,
} from "lucide-react";
import { useHousehold } from "@/components/household-provider";
import { MemberPill } from "@/components/member-avatar";
import {
  DayOfWeek,
  HouseholdNote,
  HouseholdNoteSection,
  MaintenanceLogDetails,
} from "@/types/household";
import {
  cn,
  formatCurrency,
  formatDisplayDate,
  getDaysDelta,
  offsetDate,
  toISODate,
} from "@/lib/utils";

type HubTab = "all" | HouseholdNoteSection;

const DAYS_ORDER: DayOfWeek[] = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export default function HouseholdHubPage() {
  const {
    state,
    getMemberById,
    addNote,
    updateNote,
    deleteNote,
    completeMaintenanceTask,
    addIngredientsToGroceries,
    showToast,
  } = useHousehold();

  const today = toISODate();
  const [activeTab, setActiveTab] = useState<HubTab>("all");
  const [showPasswords, setShowPasswords] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Add Entry Modal
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newSection, setNewSection] = useState<HouseholdNoteSection>("maintenance");
  const [formTitle, setFormTitle] = useState("");
  const [formContent, setFormContent] = useState("");
  // Contact fields
  const [contactPhone, setContactPhone] = useState("");
  const [contactRel, setContactRel] = useState("");
  const [contactAddr, setContactAddr] = useState("");
  // Maintenance fields
  const [maintCategory, setMaintCategory] =
    useState<MaintenanceLogDetails["category"]>("HVAC");
  const [maintInterval, setMaintInterval] = useState(90);
  const [maintVendor, setMaintVendor] = useState("");
  const [maintCost, setMaintCost] = useState("");

  // Edit Meal Modal
  const [editingMeal, setEditingMeal] = useState<HouseholdNote | null>(null);
  const [mealDinner, setMealDinner] = useState("");
  const [mealNotes, setMealNotes] = useState("");
  const [mealCookId, setMealCookId] = useState("");
  const [mealPrep, setMealPrep] = useState(30);
  const [mealIngredientsText, setMealIngredientsText] = useState("");

  const copyValue = async (key: string, value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      showToast(`Copied ${label}`);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      showToast(`${label}: ${value}`);
    }
  };

  const wifiNotes = useMemo(
    () => state.notes.filter((n) => n.section === "wifi_guest"),
    [state.notes]
  );
  const emergencyNotes = useMemo(
    () => state.notes.filter((n) => n.section === "emergency"),
    [state.notes]
  );
  const mealNotesList = useMemo(() => {
    return state.notes
      .filter((n) => n.section === "meal_plan" && n.mealDetails)
      .sort(
        (a, b) =>
          DAYS_ORDER.indexOf(a.mealDetails!.dayOfWeek) -
          DAYS_ORDER.indexOf(b.mealDetails!.dayOfWeek)
      );
  }, [state.notes]);
  const maintenanceNotes = useMemo(() => {
    return state.notes
      .filter((n) => n.section === "maintenance" && n.maintenanceDetails)
      .sort((a, b) =>
        a.maintenanceDetails!.nextDue.localeCompare(b.maintenanceDetails!.nextDue)
      );
  }, [state.notes]);
  const generalNotes = useMemo(
    () => state.notes.filter((n) => n.section === "general"),
    [state.notes]
  );

  const openMealEdit = (note: HouseholdNote) => {
    setEditingMeal(note);
    setMealDinner(note.mealDetails?.dinner ?? "");
    setMealNotes(note.content);
    setMealCookId(note.mealDetails?.cookId ?? state.members[0]?.id ?? "");
    setMealPrep(note.mealDetails?.prepMinutes ?? 30);
    setMealIngredientsText((note.mealDetails?.ingredients ?? []).join(", "));
  };

  const handleSaveMeal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMeal || !editingMeal.mealDetails) return;
    const ingredients = mealIngredientsText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    updateNote(editingMeal.id, {
      content: mealNotes.trim(),
      mealDetails: {
        ...editingMeal.mealDetails,
        dinner: mealDinner.trim() || "TBD",
        cookId: mealCookId || undefined,
        prepMinutes: Number(mealPrep) || undefined,
        ingredients,
      },
    });
    showToast(`Updated ${editingMeal.mealDetails.dayOfWeek} dinner`);
    setEditingMeal(null);
  };

  const handleAddEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) return;

    if (newSection === "emergency") {
      addNote({
        section: "emergency",
        title: formTitle.trim(),
        content: formContent.trim(),
        contactDetails: {
          phone: contactPhone.trim() || "(555) 000-0000",
          relationship: contactRel.trim() || "Contact",
          address: contactAddr.trim() || undefined,
        },
      });
    } else if (newSection === "maintenance") {
      const interval = Math.max(7, Number(maintInterval) || 90);
      addNote({
        section: "maintenance",
        title: formTitle.trim(),
        content: formContent.trim(),
        maintenanceDetails: {
          category: maintCategory,
          intervalDays: interval,
          lastCompleted: today,
          nextDue: offsetDate(interval),
          vendor: maintVendor.trim() || "DIY",
          estimatedCost: maintCost ? Number(maintCost) : undefined,
        },
      });
    } else {
      addNote({
        section: newSection,
        title: formTitle.trim(),
        content: formContent.trim(),
      });
    }

    setFormTitle("");
    setFormContent("");
    setContactPhone("");
    setContactRel("");
    setContactAddr("");
    setMaintVendor("");
    setMaintCost("");
    setIsAddModalOpen(false);
  };

  const showSection = (sec: HouseholdNoteSection) =>
    activeTab === "all" || activeTab === sec;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-serif text-3xl font-bold text-hearth-ink">
            Household Hub
          </h1>
          <p className="mt-1 text-sm text-hearth-muted">
            Essential home info — Wi-Fi &amp; guest access, emergency contacts, weekly meals, and maintenance logs.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setNewSection(
              activeTab === "all" || activeTab === "meal_plan"
                ? "maintenance"
                : activeTab
            );
            setIsAddModalOpen(true);
          }}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-hearth-ember px-4 py-2.5 text-sm font-semibold text-white hover:bg-hearth-ember-dark transition-colors min-h-[44px] shadow-sm self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          Add Reference
        </button>
      </div>

      {/* Section Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {(
          [
            { id: "all", label: "All Sections", icon: FileText },
            { id: "wifi_guest", label: "Wi-Fi & Guests", icon: Wifi },
            { id: "emergency", label: "Emergency Contacts", icon: ShieldAlert },
            { id: "meal_plan", label: "Meal Planner", icon: UtensilsCrossed },
            { id: "maintenance", label: "Maintenance Logs", icon: Wrench },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "inline-flex shrink-0 items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition-all min-h-[44px]",
                active
                  ? "bg-hearth-ink text-white border-hearth-ink shadow-sm"
                  : "bg-hearth-surface text-hearth-muted border-hearth-border hover:text-hearth-ink"
              )}
            >
              <Icon className="h-4 w-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* WI-FI & GUEST DETAILS */}
      {showSection("wifi_guest") && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Wifi className="h-5 w-5 text-hearth-sky" />
              <h2 className="font-serif text-xl font-semibold text-hearth-ink">
                Wi-Fi &amp; Guest Details
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setShowPasswords((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-hearth-border bg-hearth-surface px-3 py-1.5 text-xs font-semibold text-hearth-ink hover:bg-hearth-subtle min-h-[38px]"
            >
              {showPasswords ? (
                <>
                  <EyeOff className="h-3.5 w-3.5" />
                  Hide Codes
                </>
              ) : (
                <>
                  <Eye className="h-3.5 w-3.5" />
                  Reveal Codes
                </>
              )}
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {wifiNotes.map((note) => (
              <div key={note.id} className="hearth-card p-5 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-serif text-lg font-semibold text-hearth-ink">
                      {note.title}
                    </h3>
                    {note.tags && (
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {note.tags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded-full bg-hearth-subtle px-2 py-0.5 text-[11px] font-medium text-hearth-muted"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  {!note.wifiDetails && (
                    <button
                      type="button"
                      onClick={() => deleteNote(note.id)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-hearth-muted hover:bg-hearth-berry-soft hover:text-hearth-berry"
                      aria-label="Delete note"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>

                {note.wifiDetails ? (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between rounded-xl border border-hearth-border bg-hearth-bg px-3.5 py-2.5">
                      <div>
                        <span className="block text-[11px] font-semibold uppercase tracking-wider text-hearth-muted">
                          Primary Network
                        </span>
                        <span className="text-sm font-bold text-hearth-ink font-mono">
                          {note.wifiDetails.networkName}
                        </span>
                        <span className="block text-xs text-hearth-muted font-mono mt-0.5">
                          Pass:{" "}
                          {showPasswords
                            ? note.wifiDetails.password
                            : "••••••••••••"}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          copyValue(
                            "wifi-main",
                            note.wifiDetails!.password,
                            "Home Wi-Fi password"
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl bg-hearth-surface border border-hearth-border px-3 py-2 text-xs font-semibold text-hearth-ink hover:bg-hearth-subtle min-h-[40px]"
                      >
                        {copiedKey === "wifi-main" ? (
                          <Check className="h-3.5 w-3.5 text-hearth-sage" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        Copy
                      </button>
                    </div>

                    {note.wifiDetails.guestNetwork && (
                      <div className="flex items-center justify-between rounded-xl border border-hearth-border bg-hearth-bg px-3.5 py-2.5">
                        <div>
                          <span className="block text-[11px] font-semibold uppercase tracking-wider text-hearth-muted">
                            Guest Network
                          </span>
                          <span className="text-sm font-bold text-hearth-ink font-mono">
                            {note.wifiDetails.guestNetwork}
                          </span>
                          <span className="block text-xs text-hearth-muted font-mono mt-0.5">
                            Pass:{" "}
                            {showPasswords
                              ? note.wifiDetails.guestPassword
                              : "••••••••••••"}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            copyValue(
                              "wifi-guest",
                              note.wifiDetails!.guestPassword ?? "",
                              "Guest Wi-Fi password"
                            )
                          }
                          className="inline-flex items-center gap-1.5 rounded-xl bg-hearth-surface border border-hearth-border px-3 py-2 text-xs font-semibold text-hearth-ink hover:bg-hearth-subtle min-h-[40px]"
                        >
                          {copiedKey === "wifi-guest" ? (
                            <Check className="h-3.5 w-3.5 text-hearth-sage" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                          Copy
                        </button>
                      </div>
                    )}

                    {note.wifiDetails.doorCode && (
                      <div className="flex items-center gap-2.5 rounded-xl bg-hearth-honey-soft/70 border border-hearth-honey/25 px-3.5 py-2.5 text-xs">
                        <KeyRound className="h-4 w-4 text-hearth-honey shrink-0" />
                        <span className="font-semibold text-hearth-ink">
                          Front Door Guest Code:{" "}
                          <code className="font-mono">
                            {showPasswords ? note.wifiDetails.doorCode : "••••#"}
                          </code>
                        </span>
                      </div>
                    )}

                    <p className="text-xs text-hearth-muted leading-relaxed">
                      {note.content}
                    </p>
                  </div>
                ) : (
                  <p className="whitespace-pre-line text-sm text-hearth-ink/90 leading-relaxed">
                    {note.content}
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* EMERGENCY CONTACTS */}
      {showSection("emergency") && (
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-hearth-berry" />
            <h2 className="font-serif text-xl font-semibold text-hearth-ink">
              Emergency &amp; Key Contacts
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {emergencyNotes.map((note) => {
              const contact = note.contactDetails;
              return (
                <div
                  key={note.id}
                  className={cn(
                    "hearth-card p-4 flex flex-col justify-between gap-3",
                    contact?.isUrgent && "border-hearth-berry/30"
                  )}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-base font-bold text-hearth-ink">
                            {note.title}
                          </h3>
                          {contact?.isUrgent && (
                            <span className="rounded-full bg-hearth-berry-soft px-2 py-0.5 text-[10px] font-bold uppercase text-hearth-berry">
                              Priority
                            </span>
                          )}
                        </div>
                        {contact?.relationship && (
                          <p className="text-xs font-semibold text-hearth-ember mt-0.5">
                            {contact.relationship}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteNote(note.id)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-hearth-muted hover:bg-hearth-berry-soft hover:text-hearth-berry"
                        aria-label="Delete contact"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    {note.content && (
                      <p className="mt-2 text-xs text-hearth-muted leading-relaxed">
                        {note.content}
                      </p>
                    )}

                    {(contact?.address || contact?.hours) && (
                      <p className="mt-1.5 text-xs text-hearth-muted">
                        {[contact.address, contact.hours].filter(Boolean).join(" · ")}
                      </p>
                    )}
                  </div>

                  {contact?.phone && (
                    <div className="flex items-center gap-2 pt-2 border-t border-hearth-border/60">
                      <a
                        href={`tel:${contact.phone.replace(/[^0-9+]/g, "")}`}
                        className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-hearth-sage text-white px-3.5 py-2.5 text-xs font-bold hover:opacity-95 min-h-[42px]"
                      >
                        <PhoneCall className="h-4 w-4" />
                        Call {contact.phone}
                      </a>
                      <button
                        type="button"
                        onClick={() => copyValue(note.id, contact.phone, "phone number")}
                        className="touch-target flex items-center justify-center rounded-xl border border-hearth-border bg-hearth-bg text-hearth-ink hover:bg-hearth-subtle"
                        aria-label="Copy phone number"
                      >
                        {copiedKey === note.id ? (
                          <Check className="h-4 w-4 text-hearth-sage" />
                        ) : (
                          <Copy className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* WEEKLY MEAL PLANNER */}
      {showSection("meal_plan") && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <UtensilsCrossed className="h-5 w-5 text-hearth-ember" />
              <h2 className="font-serif text-xl font-semibold text-hearth-ink">
                Weekly Meal Planner
              </h2>
            </div>
            <span className="text-xs text-hearth-muted">
              Click any meal to edit or send ingredients to Groceries
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {mealNotesList.map((note) => {
              const meal = note.mealDetails!;
              const cook = meal.cookId ? getMemberById(meal.cookId) : undefined;
              return (
                <div
                  key={note.id}
                  className="hearth-card p-4 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="rounded-lg bg-hearth-ember-soft px-2.5 py-1 text-xs font-bold text-hearth-ember-dark">
                        {meal.dayOfWeek}
                      </span>
                      {meal.prepMinutes && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-hearth-muted">
                          <Clock className="h-3 w-3" />
                          {meal.prepMinutes}m
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => openMealEdit(note)}
                      className="text-left group w-full"
                    >
                      <h3 className="text-sm font-bold text-hearth-ink group-hover:text-hearth-ember transition-colors">
                        {meal.dinner}
                      </h3>
                      <p className="mt-1 text-xs text-hearth-muted line-clamp-2">
                        {note.content}
                      </p>
                    </button>

                    {meal.ingredients.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1">
                        {meal.ingredients.slice(0, 3).map((ing) => (
                          <span
                            key={ing}
                            className="rounded-full bg-hearth-bg border border-hearth-border px-2 py-0.5 text-[11px] text-hearth-muted"
                          >
                            {ing}
                          </span>
                        ))}
                        {meal.ingredients.length > 3 && (
                          <span className="text-[11px] text-hearth-muted px-1">
                            +{meal.ingredients.length - 3}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-hearth-border/60">
                    <MemberPill member={cook} />
                    {meal.ingredients.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          addIngredientsToGroceries(
                            meal.ingredients,
                            `${meal.dayOfWeek}: ${meal.dinner}`
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-hearth-sage-soft px-2.5 py-1.5 text-[11px] font-semibold text-hearth-sage hover:bg-hearth-sage hover:text-white transition-colors min-h-[34px]"
                        title="Add missing ingredients to Groceries"
                      >
                        <ShoppingCart className="h-3 w-3" />
                        + List
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* MAINTENANCE LOGS */}
      {showSection("maintenance") && (
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <Wrench className="h-5 w-5 text-hearth-honey" />
            <h2 className="font-serif text-xl font-semibold text-hearth-ink">
              Home Maintenance Logs
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {maintenanceNotes.map((note) => {
              const m = note.maintenanceDetails!;
              const delta = getDaysDelta(m.nextDue, today);
              const isOverdue = delta < 0;
              const isSoon = delta >= 0 && delta <= 10;

              return (
                <div
                  key={note.id}
                  className={cn(
                    "hearth-card p-4 flex flex-col justify-between gap-3",
                    isOverdue && "border-hearth-berry/35 bg-[#FFFBFB]"
                  )}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-hearth-subtle px-2.5 py-0.5 text-[11px] font-semibold text-hearth-ink">
                          {m.category}
                        </span>
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold",
                            isOverdue
                              ? "bg-hearth-berry-soft text-hearth-berry"
                              : isSoon
                              ? "bg-hearth-honey-soft text-hearth-honey"
                              : "bg-hearth-sage-soft text-hearth-sage"
                          )}
                        >
                          {isOverdue && <AlertCircle className="h-3 w-3" />}
                          {isOverdue
                            ? `${Math.abs(delta)}d overdue`
                            : isSoon
                            ? `Due in ${delta}d`
                            : "On schedule"}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteNote(note.id)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-hearth-muted hover:bg-hearth-berry-soft hover:text-hearth-berry"
                        aria-label="Delete log"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <h3 className="mt-2 text-base font-bold text-hearth-ink">
                      {note.title}
                    </h3>
                    {note.content && (
                      <p className="mt-1 text-xs text-hearth-muted leading-relaxed">
                        {note.content}
                      </p>
                    )}

                    <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-hearth-bg p-2.5 text-xs">
                      <div>
                        <span className="block text-[10px] uppercase font-semibold text-hearth-muted">
                          Last Completed
                        </span>
                        <span className="font-semibold text-hearth-ink">
                          {formatDisplayDate(m.lastCompleted, "MMM d, yyyy")}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10px] uppercase font-semibold text-hearth-muted">
                          Next Due (Every {m.intervalDays}d)
                        </span>
                        <span
                          className={cn(
                            "font-semibold",
                            isOverdue ? "text-hearth-berry" : "text-hearth-ink"
                          )}
                        >
                          {formatDisplayDate(m.nextDue, "MMM d, yyyy")}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-hearth-border/60">
                    <span className="text-xs text-hearth-muted truncate">
                      {m.vendor ?? "DIY"}
                      {m.estimatedCost ? ` · ~${formatCurrency(m.estimatedCost)}` : ""}
                    </span>
                    <button
                      type="button"
                      onClick={() => completeMaintenanceTask(note.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-hearth-ink px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#2F3531] min-h-[40px] shrink-0"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 text-hearth-sage-soft" />
                      Log Completed
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* GENERAL NOTES (if any created) */}
      {showSection("general") && generalNotes.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-serif text-xl font-semibold text-hearth-ink">
            General Household Notes
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {generalNotes.map((note) => (
              <div key={note.id} className="hearth-card p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-base font-bold text-hearth-ink">
                    {note.title}
                  </h3>
                  <button
                    type="button"
                    onClick={() => deleteNote(note.id)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-hearth-muted hover:bg-hearth-berry-soft hover:text-hearth-berry"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <p className="whitespace-pre-line text-sm text-hearth-muted">
                  {note.content}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Edit Meal Modal */}
      {editingMeal && editingMeal.mealDetails && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-hearth-ink/35 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-hearth-border bg-hearth-surface shadow-float overflow-hidden animate-fade-in">
            <div className="flex items-center justify-between border-b border-hearth-border px-5 py-4">
              <h2 className="font-serif text-xl font-semibold text-hearth-ink">
                Edit {editingMeal.mealDetails.dayOfWeek} Dinner
              </h2>
              <button
                type="button"
                onClick={() => setEditingMeal(null)}
                className="touch-target flex items-center justify-center rounded-xl text-hearth-muted hover:bg-hearth-subtle"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveMeal} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-hearth-muted mb-1.5">
                  Dinner Name
                </label>
                <input
                  type="text"
                  required
                  value={mealDinner}
                  onChange={(e) => setMealDinner(e.target.value)}
                  className="w-full rounded-xl border border-hearth-border bg-hearth-bg px-3.5 py-2.5 text-sm min-h-[44px]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-hearth-muted mb-1.5">
                  Notes / Sides
                </label>
                <textarea
                  rows={2}
                  value={mealNotes}
                  onChange={(e) => setMealNotes(e.target.value)}
                  className="w-full rounded-xl border border-hearth-border bg-hearth-bg px-3.5 py-2.5 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-hearth-muted mb-1.5">
                    Assigned Cook
                  </label>
                  <select
                    value={mealCookId}
                    onChange={(e) => setMealCookId(e.target.value)}
                    className="w-full rounded-xl border border-hearth-border bg-hearth-bg px-3 py-2.5 text-sm min-h-[44px]"
                  >
                    {state.members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-hearth-muted mb-1.5">
                    Prep Time (min)
                  </label>
                  <input
                    type="number"
                    min={5}
                    value={mealPrep}
                    onChange={(e) => setMealPrep(Number(e.target.value))}
                    className="w-full rounded-xl border border-hearth-border bg-hearth-bg px-3.5 py-2.5 text-sm min-h-[44px]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-hearth-muted mb-1.5">
                  Key Ingredients (comma separated)
                </label>
                <input
                  type="text"
                  value={mealIngredientsText}
                  onChange={(e) => setMealIngredientsText(e.target.value)}
                  placeholder="Chicken, Broccoli, Lemons"
                  className="w-full rounded-xl border border-hearth-border bg-hearth-bg px-3.5 py-2.5 text-sm min-h-[44px]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-hearth-border">
                <button
                  type="button"
                  onClick={() => setEditingMeal(null)}
                  className="rounded-xl border border-hearth-border px-4 py-2.5 text-sm font-semibold text-hearth-muted min-h-[44px]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-hearth-ember px-5 py-2.5 text-sm font-semibold text-white hover:bg-hearth-ember-dark min-h-[44px]"
                >
                  Save Meal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Reference Entry Modal */}
      {isAddModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-hearth-ink/35 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-2xl border border-hearth-border bg-hearth-surface shadow-float overflow-hidden animate-fade-in">
            <div className="flex items-center justify-between border-b border-hearth-border px-5 py-4">
              <h2 className="font-serif text-xl font-semibold text-hearth-ink">
                Add to Household Hub
              </h2>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="touch-target flex items-center justify-center rounded-xl text-hearth-muted hover:bg-hearth-subtle"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleAddEntry} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-hearth-muted mb-1.5">
                  Section
                </label>
                <select
                  value={newSection}
                  onChange={(e) =>
                    setNewSection(e.target.value as HouseholdNoteSection)
                  }
                  className="w-full rounded-xl border border-hearth-border bg-hearth-bg px-3.5 py-2.5 text-sm min-h-[44px]"
                >
                  <option value="maintenance">Maintenance Log</option>
                  <option value="emergency">Emergency Contact</option>
                  <option value="wifi_guest">Wi-Fi / Guest Info Note</option>
                  <option value="general">General Note</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-hearth-muted mb-1.5">
                  Title *
                </label>
                <input
                  type="text"
                  required
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder={
                    newSection === "emergency"
                      ? "e.g., Dr. Lin — Family Dentist"
                      : newSection === "maintenance"
                      ? "e.g., Flush Tankless Water Heater"
                      : "e.g., Trash & Yard Waste Schedule"
                  }
                  className="w-full rounded-xl border border-hearth-border bg-hearth-bg px-3.5 py-2.5 text-sm min-h-[44px]"
                />
              </div>

              {newSection === "emergency" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-hearth-muted mb-1.5">
                      Phone Number
                    </label>
                    <input
                      type="tel"
                      value={contactPhone}
                      onChange={(e) => setContactPhone(e.target.value)}
                      placeholder="(555) 123-4567"
                      className="w-full rounded-xl border border-hearth-border bg-hearth-bg px-3.5 py-2.5 text-sm min-h-[44px]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-hearth-muted mb-1.5">
                      Role / Relationship
                    </label>
                    <input
                      type="text"
                      value={contactRel}
                      onChange={(e) => setContactRel(e.target.value)}
                      placeholder="Electrician, Neighbor, Doctor..."
                      className="w-full rounded-xl border border-hearth-border bg-hearth-bg px-3.5 py-2.5 text-sm min-h-[44px]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-hearth-muted mb-1.5">
                      Address (Optional)
                    </label>
                    <input
                      type="text"
                      value={contactAddr}
                      onChange={(e) => setContactAddr(e.target.value)}
                      className="w-full rounded-xl border border-hearth-border bg-hearth-bg px-3.5 py-2.5 text-sm min-h-[44px]"
                    />
                  </div>
                </div>
              )}

              {newSection === "maintenance" && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-hearth-muted mb-1.5">
                      Category
                    </label>
                    <select
                      value={maintCategory}
                      onChange={(e) =>
                        setMaintCategory(
                          e.target.value as MaintenanceLogDetails["category"]
                        )
                      }
                      className="w-full rounded-xl border border-hearth-border bg-hearth-bg px-3 py-2.5 text-sm min-h-[44px]"
                    >
                      <option value="HVAC">HVAC</option>
                      <option value="Plumbing">Plumbing</option>
                      <option value="Yard & Pool">Yard &amp; Pool</option>
                      <option value="Appliances">Appliances</option>
                      <option value="Safety">Safety</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-hearth-muted mb-1.5">
                      Interval (Days)
                    </label>
                    <input
                      type="number"
                      min={7}
                      value={maintInterval}
                      onChange={(e) => setMaintInterval(Number(e.target.value))}
                      className="w-full rounded-xl border border-hearth-border bg-hearth-bg px-3.5 py-2.5 text-sm min-h-[44px]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-hearth-muted mb-1.5">
                      Vendor / DIY
                    </label>
                    <input
                      type="text"
                      value={maintVendor}
                      onChange={(e) => setMaintVendor(e.target.value)}
                      placeholder="DIY or company name"
                      className="w-full rounded-xl border border-hearth-border bg-hearth-bg px-3.5 py-2.5 text-sm min-h-[44px]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-hearth-muted mb-1.5">
                      Est. Cost ($)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={maintCost}
                      onChange={(e) => setMaintCost(e.target.value)}
                      placeholder="Optional"
                      className="w-full rounded-xl border border-hearth-border bg-hearth-bg px-3.5 py-2.5 text-sm min-h-[44px]"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-hearth-muted mb-1.5">
                  Details / Notes
                </label>
                <textarea
                  rows={3}
                  value={formContent}
                  onChange={(e) => setFormContent(e.target.value)}
                  placeholder="Account numbers, instructions, model sizes..."
                  className="w-full rounded-xl border border-hearth-border bg-hearth-bg px-3.5 py-2.5 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-hearth-border">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="rounded-xl border border-hearth-border px-4 py-2.5 text-sm font-semibold text-hearth-muted min-h-[44px]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-hearth-ember px-5 py-2.5 text-sm font-semibold text-white hover:bg-hearth-ember-dark min-h-[44px]"
                >
                  Save Entry
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
