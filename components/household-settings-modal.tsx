"use client";

import React, { useEffect, useState } from "react";
import {
  X,
  Home,
  Users,
  Plus,
  Pencil,
  Trash2,
  Check,
  Download,
  RotateCcw,
  Cloud,
  HardDrive,
  Copy,
  RefreshCw,
  LogOut,
  KeyRound,
} from "lucide-react";
import { useHousehold } from "@/components/household-provider";
import { MemberAvatar } from "@/components/member-avatar";
import { FamilyMember, MemberRole } from "@/types/household";
import {
  cn,
  deriveInitials,
  formatHouseholdGreetingName,
  toISODate,
} from "@/lib/utils";

const MEMBER_COLOR_PALETTE = [
  { color: "#C65D3B", softColor: "#FCEEE8", label: "Terracotta" },
  { color: "#3B6E8C", softColor: "#E8F1F7", label: "Slate Blue" },
  { color: "#3E7A56", softColor: "#E8F3EC", label: "Sage" },
  { color: "#C9822B", softColor: "#FDF3E2", label: "Honey" },
  { color: "#7C5295", softColor: "#F3ECFA", label: "Plum" },
  { color: "#B84A58", softColor: "#FBECEE", label: "Berry" },
  { color: "#2D7D7D", softColor: "#E6F4F4", label: "Teal" },
];

export function HouseholdSettingsModal() {
  const {
    state,
    storageMode,
    supabaseConfigured,
    user,
    cloudHousehold,
    isSettingsOpen,
    setSettingsOpen,
    updateHouseholdName,
    addMember,
    updateMember,
    deleteMember,
    exportBackupJSON,
    resetDemoData,
    regenerateInviteCode,
    signOut,
    exitLocalDemoMode,
    showToast,
  } = useHousehold();

  const [householdNameInput, setHouseholdNameInput] = useState(
    state.settings.householdName
  );
  const [confirmReset, setConfirmReset] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [regenerating, setRegenerating] = useState(false);

  // Member add / edit state
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [memberName, setMemberName] = useState("");
  const [memberRole, setMemberRole] = useState<MemberRole>("parent");
  const [memberEmail, setMemberEmail] = useState("");
  const [memberPaletteIdx, setMemberPaletteIdx] = useState(0);

  useEffect(() => {
    if (isSettingsOpen) {
      setHouseholdNameInput(state.settings.householdName);
      setConfirmReset(false);
      setShowAddForm(false);
      setEditingMemberId(null);
    }
  }, [isSettingsOpen, state.settings.householdName]);

  if (!isSettingsOpen) return null;

  const isNameDirty =
    householdNameInput.trim().length > 0 &&
    householdNameInput.trim() !== state.settings.householdName;

  const handleSaveHouseholdName = (e: React.FormEvent) => {
    e.preventDefault();
    if (!householdNameInput.trim()) return;
    updateHouseholdName(householdNameInput);
  };

  const openAddMemberForm = () => {
    setEditingMemberId(null);
    setMemberName("");
    setMemberRole("parent");
    setMemberEmail("");
    setMemberPaletteIdx(state.members.length % MEMBER_COLOR_PALETTE.length);
    setShowAddForm(true);
  };

  const openEditMemberForm = (member: FamilyMember) => {
    setShowAddForm(false);
    setEditingMemberId(member.id);
    setMemberName(member.name);
    setMemberRole(member.role);
    setMemberEmail(member.email ?? "");
    const idx = MEMBER_COLOR_PALETTE.findIndex(
      (p) => p.color.toLowerCase() === member.color.toLowerCase()
    );
    setMemberPaletteIdx(idx >= 0 ? idx : 0);
  };

  const handleSaveMember = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = memberName.trim();
    if (!trimmedName) return;
    const swatch = MEMBER_COLOR_PALETTE[memberPaletteIdx] ?? MEMBER_COLOR_PALETTE[0];
    const cleanEmail = memberEmail.trim() || undefined;

    if (editingMemberId) {
      updateMember(editingMemberId, {
        name: trimmedName,
        initials: deriveInitials(trimmedName),
        role: memberRole,
        color: swatch.color,
        softColor: swatch.softColor,
        email: cleanEmail,
        googleCalendarId: cleanEmail,
      });
      setEditingMemberId(null);
    } else {
      addMember({
        name: trimmedName,
        initials: deriveInitials(trimmedName),
        role: memberRole,
        color: swatch.color,
        softColor: swatch.softColor,
        email: cleanEmail,
        googleCalendarId: cleanEmail,
      });
      setShowAddForm(false);
    }
  };

  const handleDownloadBackup = () => {
    const json = exportBackupJSON();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `hearth-backup-${toISODate()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Downloaded Hearth JSON backup");
  };

  const memberFormUI = (submitLabel: string, onCancel: () => void) => (
    <form
      onSubmit={handleSaveMember}
      className="rounded-xl border border-hearth-ember/30 bg-hearth-bg/90 p-4 space-y-3"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold text-hearth-muted mb-1">
            Name *
          </label>
          <input
            type="text"
            required
            value={memberName}
            onChange={(e) => setMemberName(e.target.value)}
            placeholder="e.g., Alex"
            className="w-full rounded-xl border border-hearth-border bg-white px-3 py-2 text-sm text-hearth-ink focus:border-hearth-ember focus:outline-none min-h-[42px]"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-hearth-muted mb-1">
            Role
          </label>
          <select
            value={memberRole}
            onChange={(e) => setMemberRole(e.target.value as MemberRole)}
            className="w-full rounded-xl border border-hearth-border bg-white px-3 py-2 text-sm text-hearth-ink focus:border-hearth-ember focus:outline-none min-h-[42px]"
          >
            <option value="parent">Parent</option>
            <option value="child">Child</option>
            <option value="other">Other</option>
          </select>
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-hearth-muted mb-1">
          Email / Google Calendar ID (Optional)
        </label>
        <input
          type="email"
          value={memberEmail}
          onChange={(e) => setMemberEmail(e.target.value)}
          placeholder="alex@gmail.com"
          className="w-full rounded-xl border border-hearth-border bg-white px-3 py-2 text-sm text-hearth-ink focus:border-hearth-ember focus:outline-none min-h-[42px]"
        />
      </div>

      <div>
        <label className="block text-xs font-semibold text-hearth-muted mb-1.5">
          Profile Color
        </label>
        <div className="flex flex-wrap items-center gap-2">
          {MEMBER_COLOR_PALETTE.map((swatch, idx) => (
            <button
              key={swatch.color}
              type="button"
              onClick={() => setMemberPaletteIdx(idx)}
              className={cn(
                "flex h-9 w-9 items-center justify-center rounded-full transition-transform",
                memberPaletteIdx === idx && "ring-2 ring-offset-2 ring-hearth-ink scale-105"
              )}
              style={{ backgroundColor: swatch.color }}
              title={swatch.label}
              aria-label={`Select ${swatch.label}`}
            >
              {memberPaletteIdx === idx && (
                <Check className="h-4 w-4 text-white" />
              )}
            </button>
          ))}
        </div>
      </div>

      <div className="flex justify-end gap-2 pt-1">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-xl border border-hearth-border bg-white px-3.5 py-2 text-xs font-semibold text-hearth-muted hover:text-hearth-ink min-h-[40px]"
        >
          Cancel
        </button>
        <button
          type="submit"
          className="rounded-xl bg-hearth-ember px-4 py-2 text-xs font-semibold text-white hover:bg-hearth-ember-dark min-h-[40px]"
        >
          {submitLabel}
        </button>
      </div>
    </form>
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-hearth-ink/35 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Household Settings"
    >
      <div
        className="fixed inset-0"
        onClick={() => setSettingsOpen(false)}
      />

      <div className="relative z-10 w-full max-w-xl rounded-2xl border border-hearth-border bg-hearth-surface shadow-float overflow-hidden animate-fade-in">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-hearth-border px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-hearth-ember-soft text-hearth-ember">
              <Home className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-serif text-xl font-semibold text-hearth-ink">
                Household Settings
              </h2>
              <p className="text-xs text-hearth-muted">
                Customize your family name, member profiles, and data backup
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setSettingsOpen(false)}
            className="touch-target flex items-center justify-center rounded-xl text-hearth-muted hover:bg-hearth-subtle hover:text-hearth-ink transition-colors"
            aria-label="Close Household Settings"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-6 max-h-[78vh] overflow-y-auto">
          {/* Cloud Sync & Household Invite Code */}
          <section className="rounded-xl border border-hearth-border bg-hearth-bg p-4 space-y-3">
            {storageMode === "cloud" && cloudHousehold ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-hearth-sage-soft px-2.5 py-1 text-xs font-bold text-hearth-sage">
                      <Cloud className="h-3.5 w-3.5" />
                      Supabase Live Sync
                    </span>
                    <span className="text-xs text-hearth-muted truncate max-w-[200px]">
                      {user?.email}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={signOut}
                    className="inline-flex items-center gap-1 rounded-xl border border-hearth-border bg-white px-3 py-1.5 text-xs font-semibold text-hearth-muted hover:text-hearth-berry min-h-[36px]"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign Out
                  </button>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-hearth-border bg-white px-3.5 py-3">
                  <div>
                    <span className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-hearth-muted">
                      <KeyRound className="h-3 w-3 text-hearth-ember" />
                      Household Invite Code
                    </span>
                    <p className="mt-0.5 font-mono text-lg font-bold tracking-widest text-hearth-ink">
                      {cloudHousehold.inviteCode}
                    </p>
                    <p className="text-[11px] text-hearth-muted">
                      Share with family members to join this household on their phone or tablet.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(
                            cloudHousehold.inviteCode
                          );
                          setCopiedCode(true);
                          showToast("Copied invite code");
                          setTimeout(() => setCopiedCode(false), 1800);
                        } catch {
                          showToast(`Invite code: ${cloudHousehold.inviteCode}`);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-hearth-ink px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#2F3531] min-h-[40px]"
                    >
                      {copiedCode ? (
                        <Check className="h-3.5 w-3.5 text-hearth-sage-soft" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      {copiedCode ? "Copied" : "Copy"}
                    </button>
                    <button
                      type="button"
                      disabled={regenerating}
                      onClick={async () => {
                        setRegenerating(true);
                        try {
                          await regenerateInviteCode();
                        } finally {
                          setRegenerating(false);
                        }
                      }}
                      className="touch-target flex items-center justify-center rounded-xl border border-hearth-border bg-hearth-bg text-hearth-muted hover:text-hearth-ink"
                      title="Generate a new invite code"
                      aria-label="Regenerate invite code"
                    >
                      <RefreshCw
                        className={cn("h-4 w-4", regenerating && "animate-spin")}
                      />
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <HardDrive className="h-4 w-4 text-hearth-muted mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs font-bold text-hearth-ink">
                      Local Storage Mode
                    </p>
                    <p className="text-xs text-hearth-muted leading-relaxed">
                      {supabaseConfigured
                        ? "You are previewing locally. Sign in to sync across devices with Supabase."
                        : "Data is saved in this browser. Add NEXT_PUBLIC_SUPABASE_URL & NEXT_PUBLIC_SUPABASE_ANON_KEY to enable cloud sync and invite codes."}
                    </p>
                  </div>
                </div>
                {supabaseConfigured && (
                  <button
                    type="button"
                    onClick={() => {
                      setSettingsOpen(false);
                      exitLocalDemoMode();
                    }}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-hearth-ember px-3.5 py-2 text-xs font-semibold text-white hover:bg-hearth-ember-dark min-h-[40px] shrink-0"
                  >
                    <Cloud className="h-3.5 w-3.5" />
                    Sign In
                  </button>
                )}
              </div>
            )}
          </section>

          {/* Household Name Section */}
          <section>
            <form onSubmit={handleSaveHouseholdName} className="space-y-2.5">
              <label
                htmlFor="household-name-input"
                className="block text-xs font-semibold uppercase tracking-wider text-hearth-muted"
              >
                Household / Family Name
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  id="household-name-input"
                  type="text"
                  value={householdNameInput}
                  onChange={(e) => setHouseholdNameInput(e.target.value)}
                  placeholder="e.g., The Miller Household"
                  className="flex-1 rounded-xl border border-hearth-border bg-hearth-bg px-3.5 py-2.5 text-sm font-medium text-hearth-ink focus:border-hearth-ember focus:bg-white focus:outline-none focus:ring-2 focus:ring-hearth-ember/15 min-h-[44px]"
                />
                <button
                  type="submit"
                  disabled={!isNameDirty}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-hearth-ember px-5 py-2.5 text-sm font-semibold text-white hover:bg-hearth-ember-dark disabled:opacity-40 transition-colors min-h-[44px] shrink-0"
                >
                  <Check className="h-4 w-4" />
                  Save Name
                </button>
              </div>
              <p className="text-xs text-hearth-muted">
                Dashboard greeting preview:{" "}
                <span className="font-semibold text-hearth-ink">
                  &ldquo;Good morning, {formatHouseholdGreetingName(householdNameInput)}&rdquo;
                </span>
              </p>
            </form>
          </section>

          {/* Family Members Section */}
          <section className="space-y-3 pt-4 border-t border-hearth-border/80">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-hearth-ember" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-hearth-muted">
                  Family Members ({state.members.length})
                </h3>
              </div>
              {!showAddForm && (
                <button
                  type="button"
                  onClick={openAddMemberForm}
                  className="inline-flex items-center gap-1 rounded-xl bg-hearth-subtle px-3 py-1.5 text-xs font-semibold text-hearth-ink hover:bg-hearth-border/60 min-h-[38px]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Member
                </button>
              )}
            </div>

            {showAddForm &&
              memberFormUI("Add Member", () => setShowAddForm(false))}

            <div className="space-y-2">
              {state.members.map((member) => (
                <div key={member.id}>
                  {editingMemberId === member.id ? (
                    memberFormUI("Save Member", () => setEditingMemberId(null))
                  ) : (
                    <div className="flex items-center justify-between gap-3 rounded-xl border border-hearth-border/80 bg-hearth-bg/50 px-3.5 py-2.5">
                      <div className="flex items-center gap-3 min-w-0">
                        <MemberAvatar member={member} size="md" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="truncate text-sm font-semibold text-hearth-ink">
                              {member.name}
                            </p>
                            <span className="rounded-full bg-hearth-subtle px-2 py-0.5 text-[10px] font-semibold capitalize text-hearth-muted">
                              {member.role}
                            </span>
                          </div>
                          <p className="truncate text-xs text-hearth-muted">
                            {member.email || "No email linked"} · {member.points} pts
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditMemberForm(member)}
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-hearth-muted hover:bg-hearth-subtle hover:text-hearth-ink"
                          aria-label={`Edit ${member.name}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteMember(member.id)}
                          disabled={state.members.length <= 1}
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-hearth-muted hover:bg-hearth-berry-soft hover:text-hearth-berry disabled:opacity-30"
                          aria-label={`Remove ${member.name}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>

          {/* Data & Backup Section */}
          <section className="space-y-3 pt-4 border-t border-hearth-border/80">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-hearth-muted">
              Data &amp; Backup
            </h3>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleDownloadBackup}
                className="inline-flex items-center gap-1.5 rounded-xl border border-hearth-border bg-hearth-bg px-3.5 py-2.5 text-xs font-semibold text-hearth-ink hover:bg-hearth-subtle min-h-[42px]"
              >
                <Download className="h-4 w-4 text-hearth-sky" />
                Export JSON Backup
              </button>

              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-hearth-border bg-hearth-bg px-3.5 py-2.5 text-xs font-semibold text-hearth-muted hover:border-hearth-berry/40 hover:text-hearth-berry min-h-[42px]"
                >
                  <RotateCcw className="h-4 w-4" />
                  Reset Demo Data
                </button>
              ) : (
                <div className="flex items-center gap-2 rounded-xl border border-hearth-berry/30 bg-hearth-berry-soft px-3 py-1.5">
                  <span className="text-xs font-semibold text-hearth-berry">
                    Restore defaults?
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      resetDemoData();
                      setConfirmReset(false);
                    }}
                    className="rounded-lg bg-hearth-berry px-2.5 py-1 text-xs font-bold text-white min-h-[32px]"
                  >
                    Yes, Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-hearth-ink min-h-[32px]"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
