"use client";

import React, { useState } from "react";
import {
  Flame,
  Mail,
  Lock,
  ArrowRight,
  Home,
  KeyRound,
  LogOut,
  Loader2,
  CheckCircle2,
  Sparkles,
} from "lucide-react";
import { useHousehold } from "@/components/household-provider";
import { cn } from "@/lib/utils";

export function AuthGate({ children }: { children: React.ReactNode }) {
  const {
    supabaseConfigured,
    forceLocalMode,
    authLoading,
    user,
    cloudHousehold,
    isSyncingCloud,
    signIn,
    signUp,
    signOut,
    enterLocalDemoMode,
    createHouseholdInCloud,
    joinHouseholdInCloud,
  } = useHousehold();

  // Auth form state
  const [authTab, setAuthTab] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [authInfo, setAuthInfo] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Onboarding state (create vs join household)
  const [onboardTab, setOnboardTab] = useState<"create" | "join">("create");
  const [householdName, setHouseholdName] = useState("The Miller Household");
  const [creatorName, setCreatorName] = useState("");
  const [includeDemoData, setIncludeDemoData] = useState(true);
  const [inviteCode, setInviteCode] = useState("");

  // Local mode or already signed-in with an active household -> render app
  if (!supabaseConfigured || forceLocalMode || (user && cloudHousehold)) {
    return <>{children}</>;
  }

  // Loading session
  if (authLoading || (user && isSyncingCloud && !cloudHousehold)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-hearth-bg p-6">
        <div className="hearth-card p-8 max-w-sm w-full text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-hearth-ember text-white shadow-sm">
            <Flame className="h-6 w-6" />
          </div>
          <div className="flex items-center justify-center gap-2 text-sm font-semibold text-hearth-ink">
            <Loader2 className="h-4 w-4 animate-spin text-hearth-ember" />
            Connecting to Hearth Cloud...
          </div>
        </div>
      </div>
    );
  }

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthInfo(null);
    setSubmitting(true);
    try {
      if (authTab === "signin") {
        const res = await signIn(email, password);
        if (res.error) setAuthError(res.error);
      } else {
        const res = await signUp(email, password);
        if (res.error) {
          setAuthError(res.error);
        } else if (res.needsEmailConfirm) {
          setAuthInfo(
            "Check your email for a confirmation link, then sign in here."
          );
          setAuthTab("signin");
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateHousehold = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setSubmitting(true);
    try {
      const res = await createHouseholdInCloud(
        householdName,
        includeDemoData,
        creatorName
      );
      if (res.error) setAuthError(res.error);
    } finally {
      setSubmitting(false);
    }
  };

  const handleJoinHousehold = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setSubmitting(true);
    try {
      const res = await joinHouseholdInCloud(inviteCode);
      if (res.error) setAuthError(res.error);
    } finally {
      setSubmitting(false);
    }
  };

  // Step B: Signed in, needs to create or join a household
  if (user && !cloudHousehold) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-hearth-bg p-4 sm:p-6">
        <div className="hearth-card w-full max-w-md p-6 sm:p-8 space-y-6 animate-fade-in">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-hearth-ember text-white shadow-sm">
                <Flame className="h-6 w-6" />
              </div>
              <div>
                <h1 className="font-serif text-2xl font-bold text-hearth-ink">
                  Welcome to Hearth
                </h1>
                <p className="text-xs text-hearth-muted truncate max-w-[220px]">
                  Signed in as {user.email}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={signOut}
              className="inline-flex items-center gap-1 rounded-xl border border-hearth-border px-3 py-2 text-xs font-semibold text-hearth-muted hover:text-hearth-ink min-h-[38px]"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          </div>

          {/* Mode Tabs */}
          <div className="grid grid-cols-2 rounded-xl bg-hearth-subtle p-1">
            <button
              type="button"
              onClick={() => {
                setOnboardTab("create");
                setAuthError(null);
              }}
              className={cn(
                "flex items-center justify-center gap-1.5 rounded-lg py-2.5 text-xs font-semibold transition-all min-h-[40px]",
                onboardTab === "create"
                  ? "bg-hearth-surface text-hearth-ink shadow-sm"
                  : "text-hearth-muted hover:text-hearth-ink"
              )}
            >
              <Home className="h-3.5 w-3.5" />
              Create Household
            </button>
            <button
              type="button"
              onClick={() => {
                setOnboardTab("join");
                setAuthError(null);
              }}
              className={cn(
                "flex items-center justify-center gap-1.5 rounded-lg py-2.5 text-xs font-semibold transition-all min-h-[40px]",
                onboardTab === "join"
                  ? "bg-hearth-surface text-hearth-ink shadow-sm"
                  : "text-hearth-muted hover:text-hearth-ink"
              )}
            >
              <KeyRound className="h-3.5 w-3.5" />
              Join with Code
            </button>
          </div>

          {authError && (
            <div className="rounded-xl border border-hearth-berry/30 bg-hearth-berry-soft px-3.5 py-2.5 text-xs font-medium text-hearth-berry">
              {authError}
            </div>
          )}

          {onboardTab === "create" ? (
            <form onSubmit={handleCreateHousehold} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-hearth-muted mb-1.5">
                  Household / Family Name *
                </label>
                <input
                  type="text"
                  required
                  value={householdName}
                  onChange={(e) => setHouseholdName(e.target.value)}
                  placeholder="e.g., The Miller Household"
                  className="w-full rounded-xl border border-hearth-border bg-hearth-bg px-3.5 py-2.5 text-sm text-hearth-ink focus:border-hearth-ember focus:bg-white focus:outline-none min-h-[44px]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-hearth-muted mb-1.5">
                  Your First Name (Optional)
                </label>
                <input
                  type="text"
                  value={creatorName}
                  onChange={(e) => setCreatorName(e.target.value)}
                  placeholder="e.g., Sean"
                  className="w-full rounded-xl border border-hearth-border bg-hearth-bg px-3.5 py-2.5 text-sm text-hearth-ink focus:border-hearth-ember focus:bg-white focus:outline-none min-h-[44px]"
                />
              </div>

              <label className="flex items-start gap-2.5 rounded-xl border border-hearth-border bg-hearth-bg/70 p-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeDemoData}
                  onChange={(e) => setIncludeDemoData(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-hearth-ember"
                />
                <span className="text-xs text-hearth-muted leading-relaxed">
                  <strong className="text-hearth-ink block">
                    Pre-populate sample data
                  </strong>
                  Adds example events, chores, groceries, meal plan &amp; maintenance logs so you can test every view right away.
                </span>
              </label>

              <button
                type="submit"
                disabled={submitting || !householdName.trim()}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-hearth-ember py-3 text-sm font-semibold text-white hover:bg-hearth-ember-dark disabled:opacity-50 min-h-[46px]"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <>
                    Create Shared Household
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>
          ) : (
            <form onSubmit={handleJoinHousehold} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-hearth-muted mb-1.5">
                  Household Invite Code *
                </label>
                <input
                  type="text"
                  required
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                  placeholder="HRTH-4K9P"
                  className="w-full rounded-xl border border-hearth-border bg-hearth-bg px-3.5 py-3 text-center font-mono text-lg font-bold tracking-widest uppercase text-hearth-ink focus:border-hearth-ember focus:bg-white focus:outline-none min-h-[48px]"
                />
                <p className="mt-1.5 text-xs text-hearth-muted">
                  Ask a family member to copy the code from{" "}
                  <strong>Household Settings</strong>.
                </p>
              </div>

              <button
                type="submit"
                disabled={submitting || !inviteCode.trim()}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-hearth-ember py-3 text-sm font-semibold text-white hover:bg-hearth-ember-dark disabled:opacity-50 min-h-[46px]"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <>
                    Join Household
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  // Step A: Sign In / Create Account
  return (
    <div className="min-h-screen flex items-center justify-center bg-hearth-bg p-4 sm:p-6">
      <div className="hearth-card w-full max-w-md p-6 sm:p-8 space-y-6 animate-fade-in">
        <div className="text-center space-y-2">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-hearth-ember text-white shadow-sm">
            <Flame className="h-6 w-6" />
          </div>
          <h1 className="font-serif text-3xl font-bold text-hearth-ink">
            Hearth
          </h1>
          <p className="text-sm text-hearth-muted">
            Sign in to sync your family calendar, chores, groceries, and home hub across devices.
          </p>
        </div>

        <div className="grid grid-cols-2 rounded-xl bg-hearth-subtle p-1">
          <button
            type="button"
            onClick={() => {
              setAuthTab("signin");
              setAuthError(null);
            }}
            className={cn(
              "rounded-lg py-2 text-xs font-semibold transition-all min-h-[40px]",
              authTab === "signin"
                ? "bg-hearth-surface text-hearth-ink shadow-sm"
                : "text-hearth-muted hover:text-hearth-ink"
            )}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setAuthTab("signup");
              setAuthError(null);
            }}
            className={cn(
              "rounded-lg py-2 text-xs font-semibold transition-all min-h-[40px]",
              authTab === "signup"
                ? "bg-hearth-surface text-hearth-ink shadow-sm"
                : "text-hearth-muted hover:text-hearth-ink"
            )}
          >
            Create Account
          </button>
        </div>

        {authError && (
          <div className="rounded-xl border border-hearth-berry/30 bg-hearth-berry-soft px-3.5 py-2.5 text-xs font-medium text-hearth-berry">
            {authError}
          </div>
        )}

        {authInfo && (
          <div className="flex items-start gap-2 rounded-xl border border-hearth-sage/30 bg-hearth-sage-soft px-3.5 py-2.5 text-xs font-medium text-hearth-sage">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{authInfo}</span>
          </div>
        )}

        <form onSubmit={handleAuthSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-hearth-muted mb-1.5">
              Email Address
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-hearth-muted" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-hearth-border bg-hearth-bg pl-10 pr-3.5 py-2.5 text-sm text-hearth-ink focus:border-hearth-ember focus:bg-white focus:outline-none min-h-[44px]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-hearth-muted mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-hearth-muted" />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-hearth-border bg-hearth-bg pl-10 pr-3.5 py-2.5 text-sm text-hearth-ink focus:border-hearth-ember focus:bg-white focus:outline-none min-h-[44px]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-hearth-ember py-3 text-sm font-semibold text-white hover:bg-hearth-ember-dark disabled:opacity-50 min-h-[46px]"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                {authTab === "signin" ? "Sign In to Hearth" : "Create Account"}
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>

        <div className="pt-3 border-t border-hearth-border/70 text-center">
          <button
            type="button"
            onClick={enterLocalDemoMode}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-hearth-muted hover:text-hearth-ember transition-colors"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Preview in Local Demo Mode (no account)
          </button>
        </div>
      </div>
    </div>
  );
}
