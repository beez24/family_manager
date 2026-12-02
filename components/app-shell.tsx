"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Flame,
  LayoutDashboard,
  CalendarDays,
  CheckSquare,
  ShoppingCart,
  Home,
  Sparkles,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
} from "lucide-react";
import { useHousehold } from "@/components/household-provider";
import { MemberAvatar } from "@/components/member-avatar";
import { AIDrawer } from "@/components/ai-drawer";
import { HouseholdSettingsModal } from "@/components/household-settings-modal";
import { AuthGate } from "@/components/auth-gate";
import { cn, getDaysDelta, toISODate } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/", label: "Command Center", shortLabel: "Home", icon: LayoutDashboard },
  { href: "/calendar", label: "Family Calendar", shortLabel: "Calendar", icon: CalendarDays },
  { href: "/chores", label: "Chores & Routines", shortLabel: "Chores", icon: CheckSquare },
  { href: "/lists", label: "Lists & Shopping", shortLabel: "Lists", icon: ShoppingCart },
  { href: "/hub", label: "Household Hub", shortLabel: "Hub", icon: Home },
] as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { state, storageMode, setAIDrawerOpen, setSettingsOpen, toastMessage } = useHousehold();
  const [collapsed, setCollapsed] = useState(false);

  const badges = useMemo(() => {
    const today = toISODate();
    const urgentChores = state.chores.filter(
      (c) => !c.completed && getDaysDelta(c.dueDate, today) <= 0
    ).length;
    const groceryRemaining =
      state.lists
        .find((l) => l.type === "grocery")
        ?.items.filter((i) => !i.checked).length ?? 0;
    const todayEvents = state.events.filter((e) => e.date === today).length;
    return {
      "/calendar": todayEvents > 0 ? todayEvents : undefined,
      "/chores": urgentChores > 0 ? urgentChores : undefined,
      "/lists": groceryRemaining > 0 ? groceryRemaining : undefined,
    } as Record<string, number | undefined>;
  }, [state.chores, state.lists, state.events]);

  return (
    <AuthGate>
    <div className="min-h-screen flex flex-col md:flex-row bg-hearth-bg text-hearth-ink">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={cn(
          "hidden md:flex md:flex-col md:sticky md:top-0 md:h-screen shrink-0 border-r border-hearth-border bg-hearth-surface transition-all duration-200 z-30",
          collapsed ? "w-[84px]" : "w-[268px]"
        )}
      >
        {/* Brand Header */}
        <div className="flex items-center justify-between gap-2 px-4 py-5 border-b border-hearth-border/70">
          <Link
            href="/"
            className="flex items-center gap-3 overflow-hidden group"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-hearth-ember text-white shadow-sm group-hover:bg-hearth-ember-dark transition-colors">
              <Flame className="h-5 w-5" />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <span className="block font-serif text-xl font-bold tracking-tight text-hearth-ink leading-none">
                  Hearth
                </span>
                <span className="mt-1 block truncate text-xs text-hearth-muted">
                  {state.settings.householdName}
                </span>
              </div>
            )}
          </Link>

          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-hearth-muted hover:bg-hearth-subtle hover:text-hearth-ink transition-colors"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 space-y-1.5 p-3 overflow-y-auto" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            const badgeCount = badges[item.href];

            return (
              <Link
                key={item.href}
                href={item.href}
                title={collapsed ? item.label : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-semibold transition-all min-h-[46px]",
                  active
                    ? "bg-hearth-ember-soft text-hearth-ember-dark shadow-sm"
                    : "text-hearth-muted hover:bg-hearth-subtle/80 hover:text-hearth-ink",
                  collapsed && "justify-center px-0"
                )}
              >
                <Icon
                  className={cn(
                    "h-5 w-5 shrink-0",
                    active ? "text-hearth-ember" : "text-hearth-muted"
                  )}
                />
                {!collapsed && (
                  <>
                    <span className="flex-1 truncate">{item.label}</span>
                    {badgeCount !== undefined && (
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[11px] font-bold",
                          active
                            ? "bg-hearth-ember text-white"
                            : "bg-hearth-subtle text-hearth-ink"
                        )}
                      >
                        {badgeCount}
                      </span>
                    )}
                  </>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Household Members & AI Trigger Footer */}
        <div className="border-t border-hearth-border/70 p-3 space-y-3">
          {/* AI Assistant Trigger */}
          <button
            type="button"
            onClick={() => setAIDrawerOpen(true)}
            title="Open Household AI Assistant"
            className={cn(
              "w-full flex items-center gap-2.5 rounded-xl bg-hearth-ink text-white hover:bg-[#2F3531] transition-colors font-semibold text-sm min-h-[46px] shadow-sm",
              collapsed ? "justify-center px-0" : "px-3.5"
            )}
          >
            <Sparkles className="h-4 w-4 shrink-0 text-[#F4B37E]" />
            {!collapsed && (
              <>
                <span className="flex-1 text-left">Ask Hearth AI</span>
                <span className="rounded-md bg-white/15 px-1.5 py-0.5 text-[10px] font-medium">
                  Beta
                </span>
              </>
            )}
          </button>

          {/* Family Strip & Settings Trigger */}
          {!collapsed ? (
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="w-full text-left rounded-xl bg-hearth-bg border border-hearth-border/70 p-3 hover:border-hearth-ember/40 hover:bg-hearth-subtle/50 transition-colors group"
              title="Edit household name & family members"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-hearth-muted">
                  <span
                    className={cn(
                      "h-2 w-2 rounded-full",
                      storageMode === "cloud" ? "bg-hearth-sage" : "bg-hearth-honey"
                    )}
                    title={
                      storageMode === "cloud"
                        ? "Synced with Supabase Cloud"
                        : "Local browser storage"
                    }
                  />
                  {storageMode === "cloud" ? "Cloud Synced" : "Household"}
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-hearth-muted group-hover:text-hearth-ember transition-colors">
                  <Settings className="h-3.5 w-3.5" />
                  Settings
                </span>
              </div>
              <div className="flex items-center -space-x-1.5">
                {state.members.slice(0, 5).map((m) => (
                  <MemberAvatar key={m.id} member={m} size="sm" />
                ))}
                <span className="pl-3.5 text-xs font-medium text-hearth-muted">
                  {state.members.length} member{state.members.length === 1 ? "" : "s"}
                </span>
              </div>
            </button>
          ) : (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="flex h-10 w-10 items-center justify-center rounded-xl text-hearth-muted hover:bg-hearth-subtle hover:text-hearth-ember transition-colors"
                title="Household Settings"
                aria-label="Household Settings"
              >
                <Settings className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="sticky top-0 z-30 flex md:hidden items-center justify-between gap-3 border-b border-hearth-border bg-hearth-surface/95 backdrop-blur-md px-4 py-3">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-hearth-ember text-white">
            <Flame className="h-5 w-5" />
          </div>
          <div>
            <span className="block font-serif text-lg font-bold leading-none text-hearth-ink">
              Hearth
            </span>
            <span className="block text-[11px] text-hearth-muted">
              {state.settings.householdName}
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="touch-target flex items-center justify-center rounded-xl border border-hearth-border bg-hearth-bg text-hearth-muted hover:text-hearth-ink"
            aria-label="Household Settings"
          >
            <Settings className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setAIDrawerOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-hearth-ink px-3.5 py-2 text-xs font-semibold text-white min-h-[40px]"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#F4B37E]" />
            Hearth AI
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 pb-24 md:pb-10">
        <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6 lg:px-8 lg:py-7">
          {children}
        </div>
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        className="fixed bottom-0 inset-x-0 z-30 md:hidden border-t border-hearth-border bg-hearth-surface/95 backdrop-blur-md px-2 py-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
        aria-label="Mobile navigation"
      >
        <div className="grid grid-cols-5 gap-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            const badgeCount = badges[item.href];

            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "relative flex flex-col items-center justify-center gap-1 rounded-xl py-2 min-h-[54px] text-[11px] font-semibold transition-colors",
                  active
                    ? "bg-hearth-ember-soft text-hearth-ember-dark"
                    : "text-hearth-muted active:bg-hearth-subtle"
                )}
              >
                <div className="relative">
                  <Icon className={cn("h-5 w-5", active && "text-hearth-ember")} />
                  {badgeCount !== undefined && (
                    <span className="absolute -top-1.5 -right-2.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-hearth-ember px-1 text-[10px] font-bold text-white">
                      {badgeCount}
                    </span>
                  )}
                </div>
                <span className="truncate">{item.shortLabel}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Slide-Over AI Drawer */}
      <AIDrawer />

      {/* Household Settings Modal */}
      <HouseholdSettingsModal />

      {/* Toast Feedback */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-24 md:bottom-6 right-4 md:right-6 z-50 flex items-center gap-2.5 rounded-2xl bg-hearth-ink px-4 py-3 text-sm font-medium text-white shadow-float animate-fade-in"
        >
          <span className="h-2 w-2 rounded-full bg-hearth-sage" />
          {toastMessage}
        </div>
      )}
    </div>
    </AuthGate>
  );
}
