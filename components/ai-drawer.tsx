"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  Sparkles,
  X,
  Send,
  Code2,
  MessageSquare,
  Copy,
  Check,
  Calendar,
  CheckSquare,
  ShoppingCart,
  Wrench,
  UtensilsCrossed,
} from "lucide-react";
import { useHousehold } from "@/components/household-provider";
import {
  answerHouseholdQuestion,
  serializeHouseholdContextJSON,
} from "@/lib/ai-context";
import { cn, generateId } from "@/lib/utils";

interface ChatMessage {
  id: string;
  role: "assistant" | "user";
  content: string;
  timestamp: string;
}

const SUGGESTED_PROMPTS = [
  { label: "Today's schedule", query: "What's on our family schedule today?", icon: Calendar },
  { label: "Overdue chores", query: "Which chores are overdue or due today?", icon: CheckSquare },
  { label: "Grocery run", query: "Summarize our groceries and shopping lists", icon: ShoppingCart },
  { label: "Dinner plan", query: "What's on the meal plan this week?", icon: UtensilsCrossed },
  { label: "Wi-Fi & maintenance", query: "Show our Wi-Fi info and upcoming home maintenance", icon: Wrench },
];

function renderSimpleMarkdown(text: string) {
  return text.split("\n").map((line, lineIdx) => {
    const tokens = line.split(/(\*\*.*?\*\*|`.*?`|_.*?_)/g);
    return (
      <p key={lineIdx} className={line.trim() === "" ? "h-2" : "leading-relaxed"}>
        {tokens.map((tok, i) => {
          if (tok.startsWith("**") && tok.endsWith("**")) {
            return (
              <strong key={i} className="font-semibold text-hearth-ink">
                {tok.slice(2, -2)}
              </strong>
            );
          }
          if (tok.startsWith("`") && tok.endsWith("`")) {
            return (
              <code
                key={i}
                className="rounded bg-hearth-subtle px-1.5 py-0.5 text-xs font-mono text-hearth-ember-dark"
              >
                {tok.slice(1, -1)}
              </code>
            );
          }
          if (tok.startsWith("_") && tok.endsWith("_")) {
            return (
              <em key={i} className="text-hearth-muted">
                {tok.slice(1, -1)}
              </em>
            );
          }
          return <React.Fragment key={i}>{tok}</React.Fragment>;
        })}
      </p>
    );
  });
}

export function AIDrawer() {
  const { state, isAIDrawerOpen, setAIDrawerOpen } = useHousehold();
  const [activeTab, setActiveTab] = useState<"chat" | "context">("chat");
  const [input, setInput] = useState("");
  const [copied, setCopied] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: "msg-welcome",
      role: "assistant",
      content:
        "Hi! I'm your **Hearth Assistant**.\n\nI stay synced with your live family calendar, chores, grocery lists, meal plan, and maintenance logs. Ask me anything about today — or open the **JSON Context** tab to inspect the structured payload ready for an LLM API.",
      timestamp: "Just now",
    },
  ]);

  const scrollRef = useRef<HTMLDivElement>(null);

  const serializedContext = useMemo(
    () => serializeHouseholdContextJSON(state),
    [state]
  );

  const handleSend = (text?: string) => {
    const query = (text ?? input).trim();
    if (!query) return;

    const nowLabel = new Date().toLocaleTimeString([], {
      hour: "numeric",
      minute: "2-digit",
    });

    const userMsg: ChatMessage = {
      id: generateId("msg"),
      role: "user",
      content: query,
      timestamp: nowLabel,
    };

    const replyText = answerHouseholdQuestion(query, state);
    const assistantMsg: ChatMessage = {
      id: generateId("msg"),
      role: "assistant",
      content: replyText,
      timestamp: nowLabel,
    };

    setMessages((prev) => [...prev, userMsg, assistantMsg]);
    setInput("");

    setTimeout(() => {
      scrollRef.current?.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior: "smooth",
      });
    }, 40);
  };

  const handleCopyJSON = async () => {
    try {
      await navigator.clipboard.writeText(serializedContext);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored in restricted clipboard contexts
    }
  };

  if (!isAIDrawerOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Household AI Assistant"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-hearth-ink/30 backdrop-blur-[2px]"
        onClick={() => setAIDrawerOpen(false)}
      />

      {/* Drawer Panel */}
      <aside className="relative z-10 flex h-full w-full max-w-lg flex-col bg-hearth-bg border-l border-hearth-border shadow-float animate-slide-in-right">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-hearth-border bg-hearth-surface px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-hearth-ember-soft text-hearth-ember">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-serif text-lg font-semibold text-hearth-ink">
                  Household AI Assistant
                </h2>
                <span className="rounded-full bg-hearth-sage-soft px-2 py-0.5 text-[11px] font-semibold text-hearth-sage">
                  Context Ready
                </span>
              </div>
              <p className="text-xs text-hearth-muted">
                Reads live calendar, chores, lists & hub notes
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setAIDrawerOpen(false)}
            className="touch-target flex items-center justify-center rounded-xl text-hearth-muted hover:bg-hearth-subtle hover:text-hearth-ink transition-colors"
            aria-label="Close AI Assistant"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="flex items-center gap-2 border-b border-hearth-border bg-hearth-surface px-5 py-2.5">
          <button
            type="button"
            onClick={() => setActiveTab("chat")}
            className={cn(
              "flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors min-h-[38px]",
              activeTab === "chat"
                ? "bg-hearth-ink text-white"
                : "text-hearth-muted hover:bg-hearth-subtle hover:text-hearth-ink"
            )}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            Assistant Chat
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("context")}
            className={cn(
              "flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors min-h-[38px]",
              activeTab === "context"
                ? "bg-hearth-ink text-white"
                : "text-hearth-muted hover:bg-hearth-subtle hover:text-hearth-ink"
            )}
          >
            <Code2 className="h-3.5 w-3.5" />
            Live JSON Context
          </button>
        </div>

        {activeTab === "chat" ? (
          <>
            {/* Quick Prompts */}
            <div className="flex gap-2 overflow-x-auto border-b border-hearth-border/70 bg-hearth-bg px-5 py-3">
              {SUGGESTED_PROMPTS.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => handleSend(item.query)}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-hearth-border bg-hearth-surface px-3 py-1.5 text-xs font-medium text-hearth-ink hover:border-hearth-ember/50 hover:bg-hearth-ember-soft/60 transition-colors min-h-[36px]"
                  >
                    <Icon className="h-3.5 w-3.5 text-hearth-ember" />
                    {item.label}
                  </button>
                );
              })}
            </div>

            {/* Messages */}
            <div
              ref={scrollRef}
              className="flex-1 space-y-4 overflow-y-auto px-5 py-4"
            >
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={cn(
                    "flex flex-col gap-1",
                    msg.role === "user" ? "items-end" : "items-start"
                  )}
                >
                  <div
                    className={cn(
                      "max-w-[90%] rounded-2xl px-4 py-3 text-sm",
                      msg.role === "user"
                        ? "bg-hearth-ember text-white rounded-br-md"
                        : "bg-hearth-surface border border-hearth-border text-hearth-ink rounded-bl-md shadow-sm"
                    )}
                  >
                    {msg.role === "user" ? (
                      <p className="leading-relaxed">{msg.content}</p>
                    ) : (
                      <div className="space-y-1">
                        {renderSimpleMarkdown(msg.content)}
                      </div>
                    )}
                  </div>
                  <span className="px-1 text-[11px] text-hearth-muted">
                    {msg.role === "assistant" ? "Hearth AI" : "You"} · {msg.timestamp}
                  </span>
                </div>
              ))}
            </div>

            {/* Composer */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSend();
              }}
              className="border-t border-hearth-border bg-hearth-surface p-4"
            >
              <div className="flex items-center gap-2 rounded-2xl border border-hearth-border bg-hearth-bg px-3 py-1.5 focus-within:border-hearth-ember focus-within:ring-2 focus-within:ring-hearth-ember/15">
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask about schedule, chores, groceries, meals..."
                  className="flex-1 bg-transparent py-2 text-sm text-hearth-ink placeholder:text-hearth-muted focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!input.trim()}
                  className="touch-target flex items-center justify-center rounded-xl bg-hearth-ember px-3 text-white hover:bg-hearth-ember-dark disabled:opacity-40 transition-colors"
                  aria-label="Send message"
                >
                  <Send className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-2 text-[11px] text-hearth-muted">
                Powered locally by <code className="font-mono">lib/ai-context.ts</code>. Swap in an LLM route handler (Gemini / OpenAI / Claude) anytime.
              </p>
            </form>
          </>
        ) : (
          <div className="flex flex-1 flex-col overflow-hidden p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-hearth-ink">
                  Serialized Household Context Payload
                </h3>
                <p className="text-xs text-hearth-muted">
                  Auto-updated from live state via <code className="font-mono">buildHouseholdAIContext()</code>
                </p>
              </div>
              <button
                type="button"
                onClick={handleCopyJSON}
                className="inline-flex items-center gap-1.5 rounded-xl border border-hearth-border bg-hearth-surface px-3 py-2 text-xs font-semibold text-hearth-ink hover:bg-hearth-subtle min-h-[40px]"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-hearth-sage" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy JSON
                  </>
                )}
              </button>
            </div>
            <pre className="flex-1 overflow-auto rounded-2xl border border-hearth-border bg-[#1E221F] p-4 text-xs leading-relaxed text-[#EFEAE2] font-mono">
              {serializedContext}
            </pre>
          </div>
        )}
      </aside>
    </div>
  );
}
