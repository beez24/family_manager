"use client";

import React, { useMemo, useState } from "react";
import {
  ShoppingCart,
  ShoppingBag,
  Wrench,
  Luggage,
  ListTodo,
  Sparkles,
  Plus,
  CheckCircle2,
  Circle,
  Trash2,
  ExternalLink,
  Store,
  ChevronDown,
  ChevronRight,
  X,
  Eye,
  EyeOff,
  CheckCheck,
} from "lucide-react";
import { useHousehold } from "@/components/household-provider";
import {
  GROCERY_AISLES,
  GroceryAisle,
  ListItem,
  ShoppingList,
  ShoppingListType,
} from "@/types/household";
import { cn, formatCurrency, guessGroceryAisle } from "@/lib/utils";

const LIST_ICONS = {
  "shopping-cart": ShoppingCart,
  "shopping-bag": ShoppingBag,
  wrench: Wrench,
  luggage: Luggage,
  "list-todo": ListTodo,
  sparkles: Sparkles,
};

const LIST_COLORS = ["#3E7A56", "#C65D3B", "#3B6E8C", "#C9822B", "#7C5295"];

export default function ListsPage() {
  const {
    state,
    createList,
    deleteList,
    addListItem,
    toggleListItem,
    deleteListItem,
    clearCheckedItems,
    showToast,
  } = useHousehold();

  const [activeListId, setActiveListId] = useState<string>(
    state.lists[0]?.id ?? "list-groceries"
  );
  const [hideChecked, setHideChecked] = useState(false);
  const [storeFilter, setStoreFilter] = useState<string>("all");
  const [collapsedAisles, setCollapsedAisles] = useState<Record<string, boolean>>({});

  // Quick-add form
  const [itemName, setItemName] = useState("");
  const [itemQty, setItemQty] = useState("");
  const [itemAisleOverride, setItemAisleOverride] = useState<GroceryAisle | "auto">("auto");
  const [itemStore, setItemStore] = useState("");
  const [itemCost, setItemCost] = useState("");
  const [itemUrl, setItemUrl] = useState("");
  const [itemNotes, setItemNotes] = useState("");

  // New List Modal
  const [isNewListOpen, setIsNewListOpen] = useState(false);
  const [newListName, setNewListName] = useState("");
  const [newListDesc, setNewListDesc] = useState("");
  const [newListType, setNewListType] = useState<ShoppingListType>("custom");
  const [newListIcon, setNewListIcon] = useState<ShoppingList["icon"]>("list-todo");
  const [newListColor, setNewListColor] = useState(LIST_COLORS[2]);

  const activeList =
    state.lists.find((l) => l.id === activeListId) ?? state.lists[0];

  const detectedAisle = useMemo(
    () => (itemName.trim() ? guessGroceryAisle(itemName) : "Produce"),
    [itemName]
  );

  const uniqueStores = useMemo(() => {
    if (!activeList || activeList.type !== "shopping") return [];
    const set = new Set<string>();
    activeList.items.forEach((i) => {
      if (i.storeTag) set.add(i.storeTag);
    });
    return Array.from(set).sort();
  }, [activeList]);

  const visibleItems = useMemo(() => {
    if (!activeList) return [];
    return activeList.items.filter((item) => {
      if (hideChecked && item.checked) return false;
      if (
        activeList.type === "shopping" &&
        storeFilter !== "all" &&
        item.storeTag !== storeFilter
      ) {
        return false;
      }
      return true;
    });
  }, [activeList, hideChecked, storeFilter]);

  const groceryGroups = useMemo(() => {
    if (!activeList || activeList.type !== "grocery") return [];
    const map = new Map<GroceryAisle, ListItem[]>();
    for (const aisle of GROCERY_AISLES) {
      map.set(aisle, []);
    }
    for (const item of visibleItems) {
      const aisle = item.aisle ?? guessGroceryAisle(item.name);
      map.get(aisle)?.push(item);
    }
    return GROCERY_AISLES.map((aisle) => ({
      aisle,
      items: (map.get(aisle) ?? []).sort((a, b) => Number(a.checked) - Number(b.checked)),
    })).filter((g) => g.items.length > 0);
  }, [activeList, visibleItems]);

  const stats = useMemo(() => {
    if (!activeList) return { remaining: 0, checked: 0, remainingCost: 0, totalCost: 0 };
    const remaining = activeList.items.filter((i) => !i.checked);
    const checked = activeList.items.filter((i) => i.checked);
    const remainingCost = remaining.reduce((sum, i) => sum + (i.estimatedCost ?? 0), 0);
    const totalCost = activeList.items.reduce((sum, i) => sum + (i.estimatedCost ?? 0), 0);
    return {
      remaining: remaining.length,
      checked: checked.length,
      remainingCost,
      totalCost,
    };
  }, [activeList]);

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeList || !itemName.trim()) return;

    const aisle =
      activeList.type === "grocery"
        ? itemAisleOverride === "auto"
          ? guessGroceryAisle(itemName)
          : itemAisleOverride
        : undefined;

    addListItem(activeList.id, {
      name: itemName.trim(),
      quantity: itemQty.trim() || undefined,
      aisle,
      storeTag: activeList.type === "shopping" ? itemStore.trim() || undefined : undefined,
      estimatedCost:
        activeList.type === "shopping" && itemCost
          ? Number(itemCost)
          : undefined,
      url: activeList.type === "shopping" ? itemUrl.trim() || undefined : undefined,
      notes: itemNotes.trim() || undefined,
    });

    showToast(
      aisle
        ? `Added "${itemName.trim()}" to ${aisle}`
        : `Added "${itemName.trim()}" to ${activeList.name}`
    );

    setItemName("");
    setItemQty("");
    setItemAisleOverride("auto");
    setItemStore("");
    setItemCost("");
    setItemUrl("");
    setItemNotes("");
  };

  const handleCreateList = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newListName.trim()) return;
    const created = createList({
      name: newListName.trim(),
      description: newListDesc.trim() || undefined,
      type: newListType,
      icon: newListIcon,
      color: newListColor,
    });
    setActiveListId(created.id);
    setStoreFilter("all");
    setNewListName("");
    setNewListDesc("");
    setIsNewListOpen(false);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-serif text-3xl font-bold text-hearth-ink">
            Lists &amp; Shopping
          </h1>
          <p className="mt-1 text-sm text-hearth-muted">
            Aisle-grouped groceries, budgeted shopping lists, and custom household checklists.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsNewListOpen(true)}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-hearth-ember px-4 py-2.5 text-sm font-semibold text-white hover:bg-hearth-ember-dark transition-colors min-h-[44px] shadow-sm self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          New Custom List
        </button>
      </div>

      {/* Multi-List Switcher Tabs */}
      <div className="flex gap-2.5 overflow-x-auto pb-1">
        {state.lists.map((list) => {
          const Icon = LIST_ICONS[list.icon] ?? ListTodo;
          const remaining = list.items.filter((i) => !i.checked).length;
          const isActive = activeList?.id === list.id;

          return (
            <button
              key={list.id}
              type="button"
              onClick={() => {
                setActiveListId(list.id);
                setStoreFilter("all");
              }}
              className={cn(
                "flex shrink-0 items-center gap-3 rounded-2xl border px-4 py-3 text-left transition-all min-h-[56px]",
                isActive
                  ? "bg-hearth-surface border-hearth-ember shadow-card ring-1 ring-hearth-ember/30"
                  : "bg-hearth-surface/60 border-hearth-border hover:bg-hearth-surface"
              )}
            >
              <span
                className="flex h-9 w-9 items-center justify-center rounded-xl text-white shrink-0"
                style={{ backgroundColor: list.color }}
              >
                <Icon className="h-4 w-4" />
              </span>
              <div>
                <p className="text-sm font-bold text-hearth-ink leading-tight">
                  {list.name}
                </p>
                <p className="text-xs text-hearth-muted mt-0.5">
                  {remaining} remaining · {list.items.length} total
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {activeList && (
        <div className="space-y-5">
          {/* Active List Header & Controls */}
          <div className="hearth-card p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-serif text-2xl font-semibold text-hearth-ink">
                    {activeList.name}
                  </h2>
                  <span className="rounded-full bg-hearth-subtle px-2.5 py-0.5 text-[11px] font-semibold capitalize text-hearth-muted">
                    {activeList.type === "grocery"
                      ? "Auto-grouped by Aisle"
                      : activeList.type === "shopping"
                      ? "Store & Budget"
                      : "Checklist"}
                  </span>
                </div>
                {activeList.description && (
                  <p className="mt-1 text-xs text-hearth-muted">
                    {activeList.description}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setHideChecked((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-hearth-border bg-hearth-bg px-3 py-2 text-xs font-semibold text-hearth-ink hover:bg-hearth-subtle min-h-[40px]"
                >
                  {hideChecked ? (
                    <>
                      <Eye className="h-3.5 w-3.5" />
                      Show Checked ({stats.checked})
                    </>
                  ) : (
                    <>
                      <EyeOff className="h-3.5 w-3.5" />
                      Hide Checked
                    </>
                  )}
                </button>

                {stats.checked > 0 && (
                  <button
                    type="button"
                    onClick={() => clearCheckedItems(activeList.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-hearth-border bg-hearth-bg px-3 py-2 text-xs font-semibold text-hearth-ember hover:bg-hearth-ember-soft min-h-[40px]"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    Clear Checked ({stats.checked})
                  </button>
                )}

                {activeList.type === "custom" && state.lists.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      const nextId = state.lists.find((l) => l.id !== activeList.id)?.id;
                      deleteList(activeList.id);
                      if (nextId) setActiveListId(nextId);
                    }}
                    className="inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-semibold text-hearth-berry hover:bg-hearth-berry-soft min-h-[40px]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete List
                  </button>
                )}
              </div>
            </div>

            {/* Budget Banner for General Shopping */}
            {activeList.type === "shopping" && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-hearth-ember-soft/60 border border-hearth-ember/20 px-4 py-3">
                <div className="flex items-center gap-4">
                  <div>
                    <span className="block text-[11px] font-semibold uppercase tracking-wider text-hearth-muted">
                      Est. Remaining
                    </span>
                    <span className="font-serif text-xl font-bold text-hearth-ink">
                      {formatCurrency(stats.remainingCost)}
                    </span>
                  </div>
                  <div className="h-8 w-px bg-hearth-border" />
                  <div>
                    <span className="block text-[11px] font-semibold uppercase tracking-wider text-hearth-muted">
                      Total Planned
                    </span>
                    <span className="text-sm font-semibold text-hearth-muted">
                      {formatCurrency(stats.totalCost)}
                    </span>
                  </div>
                </div>

                {uniqueStores.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setStoreFilter("all")}
                      className={cn(
                        "rounded-full px-3 py-1 text-xs font-semibold min-h-[32px]",
                        storeFilter === "all"
                          ? "bg-hearth-ink text-white"
                          : "bg-white text-hearth-muted border border-hearth-border"
                      )}
                    >
                      All Stores
                    </button>
                    {uniqueStores.map((store) => (
                      <button
                        key={store}
                        type="button"
                        onClick={() => setStoreFilter(store)}
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold min-h-[32px]",
                          storeFilter === store
                            ? "bg-hearth-ember text-white"
                            : "bg-white text-hearth-ink border border-hearth-border hover:border-hearth-ember/40"
                        )}
                      >
                        <Store className="h-3 w-3" />
                        {store}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Add Item Form */}
            <form
              onSubmit={handleAddItem}
              className="space-y-2.5 pt-3 border-t border-hearth-border/70"
            >
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  placeholder={
                    activeList.type === "grocery"
                      ? "Add grocery item (e.g., Sourdough bread, Organic milk)..."
                      : activeList.type === "shopping"
                      ? "Add item to buy (e.g., Smoke detector batteries)..."
                      : `Add item to ${activeList.name}...`
                  }
                  className="flex-1 rounded-xl border border-hearth-border bg-hearth-bg px-4 py-2.5 text-sm text-hearth-ink placeholder:text-hearth-muted focus:border-hearth-ember focus:bg-white focus:outline-none min-h-[46px]"
                />

                {activeList.type === "grocery" && (
                  <>
                    <input
                      type="text"
                      value={itemQty}
                      onChange={(e) => setItemQty(e.target.value)}
                      placeholder="Qty (e.g., 2 lbs)"
                      className="sm:w-36 rounded-xl border border-hearth-border bg-hearth-bg px-3.5 py-2.5 text-sm text-hearth-ink focus:border-hearth-ember focus:bg-white focus:outline-none min-h-[46px]"
                    />
                    <select
                      value={itemAisleOverride}
                      onChange={(e) =>
                        setItemAisleOverride(e.target.value as GroceryAisle | "auto")
                      }
                      aria-label="Grocery aisle"
                      className="sm:w-44 rounded-xl border border-hearth-border bg-hearth-bg px-3 py-2.5 text-sm font-medium text-hearth-ink min-h-[46px]"
                    >
                      <option value="auto">
                        Auto ({detectedAisle})
                      </option>
                      {GROCERY_AISLES.map((aisle) => (
                        <option key={aisle} value={aisle}>
                          {aisle}
                        </option>
                      ))}
                    </select>
                  </>
                )}

                {activeList.type === "shopping" && (
                  <>
                    <input
                      type="text"
                      value={itemStore}
                      onChange={(e) => setItemStore(e.target.value)}
                      placeholder="Store (Target, Costco...)"
                      className="sm:w-40 rounded-xl border border-hearth-border bg-hearth-bg px-3.5 py-2.5 text-sm text-hearth-ink min-h-[46px]"
                    />
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={itemCost}
                      onChange={(e) => setItemCost(e.target.value)}
                      placeholder="Est. $"
                      className="sm:w-28 rounded-xl border border-hearth-border bg-hearth-bg px-3.5 py-2.5 text-sm text-hearth-ink min-h-[46px]"
                    />
                  </>
                )}

                <button
                  type="submit"
                  disabled={!itemName.trim()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-hearth-ember px-5 py-2.5 text-sm font-semibold text-white hover:bg-hearth-ember-dark disabled:opacity-40 transition-colors min-h-[46px] shrink-0"
                >
                  <Plus className="h-4 w-4" />
                  Add
                </button>
              </div>

              {activeList.type === "shopping" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="url"
                    value={itemUrl}
                    onChange={(e) => setItemUrl(e.target.value)}
                    placeholder="Optional product link (https://...)"
                    className="rounded-xl border border-hearth-border bg-hearth-bg px-3.5 py-2 text-xs text-hearth-ink min-h-[40px]"
                  />
                  <input
                    type="text"
                    value={itemNotes}
                    onChange={(e) => setItemNotes(e.target.value)}
                    placeholder="Optional notes (size, model, coupon...)"
                    className="rounded-xl border border-hearth-border bg-hearth-bg px-3.5 py-2 text-xs text-hearth-ink min-h-[40px]"
                  />
                </div>
              )}
            </form>
          </div>

          {/* GROCERY AISLE-GROUPED VIEW */}
          {activeList.type === "grocery" ? (
            groceryGroups.length === 0 ? (
              <div className="hearth-card p-10 text-center">
                <ShoppingCart className="mx-auto h-10 w-10 text-hearth-sage/60" />
                <p className="mt-3 text-sm font-semibold text-hearth-ink">
                  Your grocery list is empty!
                </p>
                <p className="mt-1 text-xs text-hearth-muted">
                  Add items above and Hearth will automatically organize them by supermarket aisle.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {groceryGroups.map(({ aisle, items }) => {
                  const isCollapsed = collapsedAisles[aisle];
                  const remainingInAisle = items.filter((i) => !i.checked).length;

                  return (
                    <section key={aisle} className="hearth-card overflow-hidden">
                      <button
                        type="button"
                        onClick={() =>
                          setCollapsedAisles((prev) => ({
                            ...prev,
                            [aisle]: !prev[aisle],
                          }))
                        }
                        className="w-full flex items-center justify-between px-4 py-3.5 bg-hearth-bg/70 border-b border-hearth-border/70 hover:bg-hearth-subtle/70 transition-colors min-h-[48px]"
                      >
                        <div className="flex items-center gap-2">
                          {isCollapsed ? (
                            <ChevronRight className="h-4 w-4 text-hearth-muted" />
                          ) : (
                            <ChevronDown className="h-4 w-4 text-hearth-muted" />
                          )}
                          <h3 className="font-serif text-base font-semibold text-hearth-ink">
                            {aisle}
                          </h3>
                        </div>
                        <span className="rounded-full bg-hearth-sage-soft px-2.5 py-0.5 text-xs font-bold text-hearth-sage">
                          {remainingInAisle} left
                        </span>
                      </button>

                      {!isCollapsed && (
                        <ul className="divide-y divide-hearth-border/50">
                          {items.map((item) => (
                            <li
                              key={item.id}
                              className={cn(
                                "flex items-center gap-2.5 px-3 py-2 transition-colors",
                                item.checked && "bg-hearth-bg/40 opacity-65"
                              )}
                            >
                              <button
                                type="button"
                                onClick={() => toggleListItem(activeList.id, item.id)}
                                className={cn(
                                  "touch-target flex items-center justify-center rounded-xl shrink-0",
                                  item.checked
                                    ? "text-hearth-sage"
                                    : "text-hearth-muted hover:text-hearth-sage"
                                )}
                                aria-label={`Toggle ${item.name}`}
                              >
                                {item.checked ? (
                                  <CheckCircle2 className="h-6 w-6 fill-hearth-sage-soft" />
                                ) : (
                                  <Circle className="h-6 w-6" />
                                )}
                              </button>

                              <div className="flex-1 min-w-0">
                                <p
                                  className={cn(
                                    "text-sm font-semibold text-hearth-ink",
                                    item.checked && "line-through text-hearth-muted"
                                  )}
                                >
                                  {item.name}
                                </p>
                                {(item.quantity || item.notes) && (
                                  <p className="text-xs text-hearth-muted truncate">
                                    {[item.quantity, item.notes]
                                      .filter(Boolean)
                                      .join(" · ")}
                                  </p>
                                )}
                              </div>

                              <button
                                type="button"
                                onClick={() => deleteListItem(activeList.id, item.id)}
                                className="flex h-9 w-9 items-center justify-center rounded-lg text-hearth-muted hover:bg-hearth-berry-soft hover:text-hearth-berry shrink-0"
                                aria-label={`Delete ${item.name}`}
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </section>
                  );
                })}
              </div>
            )
          ) : (
            /* GENERAL SHOPPING & CUSTOM LIST VIEW */
            <section className="hearth-card overflow-hidden">
              {visibleItems.length === 0 ? (
                <div className="p-10 text-center">
                  <p className="text-sm font-semibold text-hearth-ink">
                    No items to display.
                  </p>
                  <p className="mt-1 text-xs text-hearth-muted">
                    Add your first item using the bar above.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-hearth-border/60">
                  {[...visibleItems]
                    .sort((a, b) => Number(a.checked) - Number(b.checked))
                    .map((item) => (
                      <li
                        key={item.id}
                        className={cn(
                          "flex items-start sm:items-center gap-3 px-4 py-3.5 transition-colors",
                          item.checked && "bg-hearth-bg/50 opacity-65"
                        )}
                      >
                        <button
                          type="button"
                          onClick={() => toggleListItem(activeList.id, item.id)}
                          className={cn(
                            "touch-target -ml-1 flex items-center justify-center rounded-xl shrink-0",
                            item.checked
                              ? "text-hearth-sage"
                              : "text-hearth-muted hover:text-hearth-sage"
                          )}
                          aria-label={`Toggle ${item.name}`}
                        >
                          {item.checked ? (
                            <CheckCircle2 className="h-6 w-6 fill-hearth-sage-soft" />
                          ) : (
                            <Circle className="h-6 w-6" />
                          )}
                        </button>

                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={cn(
                                "text-sm font-semibold text-hearth-ink",
                                item.checked && "line-through text-hearth-muted"
                              )}
                            >
                              {item.name}
                            </span>

                            {item.storeTag && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-hearth-sky-soft px-2.5 py-0.5 text-[11px] font-semibold text-hearth-sky">
                                <Store className="h-3 w-3" />
                                {item.storeTag}
                              </span>
                            )}

                            {item.estimatedCost !== undefined && (
                              <span className="rounded-full bg-hearth-honey-soft px-2.5 py-0.5 text-[11px] font-bold text-hearth-honey">
                                ~{formatCurrency(item.estimatedCost)}
                              </span>
                            )}
                          </div>

                          {(item.notes || item.url) && (
                            <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-hearth-muted">
                              {item.notes && <span>{item.notes}</span>}
                              {item.url && (
                                <a
                                  href={item.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 font-semibold text-hearth-ember hover:underline"
                                >
                                  View link
                                  <ExternalLink className="h-3 w-3" />
                                </a>
                              )}
                            </div>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => deleteListItem(activeList.id, item.id)}
                          className="touch-target flex items-center justify-center rounded-xl text-hearth-muted hover:bg-hearth-berry-soft hover:text-hearth-berry shrink-0"
                          aria-label={`Delete ${item.name}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </li>
                    ))}
                </ul>
              )}
            </section>
          )}
        </div>
      )}

      {/* Create New Custom List Modal */}
      {isNewListOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-hearth-ink/35 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-hearth-border bg-hearth-surface shadow-float overflow-hidden animate-fade-in">
            <div className="flex items-center justify-between border-b border-hearth-border px-5 py-4">
              <h2 className="font-serif text-xl font-semibold text-hearth-ink">
                Create Custom List
              </h2>
              <button
                type="button"
                onClick={() => setIsNewListOpen(false)}
                className="touch-target flex items-center justify-center rounded-xl text-hearth-muted hover:bg-hearth-subtle"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateList} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-hearth-muted mb-1.5">
                  List Name *
                </label>
                <input
                  type="text"
                  required
                  value={newListName}
                  onChange={(e) => setNewListName(e.target.value)}
                  placeholder="e.g., Home Maintenance, Camping Gear, Holiday Gifts"
                  className="w-full rounded-xl border border-hearth-border bg-hearth-bg px-3.5 py-2.5 text-sm text-hearth-ink min-h-[44px]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-hearth-muted mb-1.5">
                  Description
                </label>
                <input
                  type="text"
                  value={newListDesc}
                  onChange={(e) => setNewListDesc(e.target.value)}
                  placeholder="Short description..."
                  className="w-full rounded-xl border border-hearth-border bg-hearth-bg px-3.5 py-2.5 text-sm text-hearth-ink min-h-[44px]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-hearth-muted mb-1.5">
                  List Style
                </label>
                <select
                  value={newListType}
                  onChange={(e) => setNewListType(e.target.value as ShoppingListType)}
                  className="w-full rounded-xl border border-hearth-border bg-hearth-bg px-3.5 py-2.5 text-sm text-hearth-ink min-h-[44px]"
                >
                  <option value="custom">Custom Checklist</option>
                  <option value="grocery">Grocery (Auto-grouped by aisle)</option>
                  <option value="shopping">Shopping (Stores, estimated cost &amp; links)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-hearth-muted mb-1.5">
                  Icon &amp; Accent Color
                </label>
                <div className="flex flex-wrap items-center gap-2 mb-3">
                  {(Object.keys(LIST_ICONS) as Array<ShoppingList["icon"]>).map(
                    (iconKey) => {
                      const Icon = LIST_ICONS[iconKey];
                      return (
                        <button
                          key={iconKey}
                          type="button"
                          onClick={() => setNewListIcon(iconKey)}
                          className={cn(
                            "flex h-10 w-10 items-center justify-center rounded-xl border transition-colors",
                            newListIcon === iconKey
                              ? "border-hearth-ember bg-hearth-ember-soft text-hearth-ember"
                              : "border-hearth-border bg-hearth-bg text-hearth-muted"
                          )}
                        >
                          <Icon className="h-4 w-4" />
                        </button>
                      );
                    }
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {LIST_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setNewListColor(c)}
                      className={cn(
                        "h-8 w-8 rounded-full transition-transform",
                        newListColor === c && "ring-2 ring-offset-2 ring-hearth-ink scale-110"
                      )}
                      style={{ backgroundColor: c }}
                      aria-label={`Select color ${c}`}
                    />
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-hearth-border">
                <button
                  type="button"
                  onClick={() => setIsNewListOpen(false)}
                  className="rounded-xl border border-hearth-border px-4 py-2.5 text-sm font-semibold text-hearth-muted min-h-[44px]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-hearth-ember px-5 py-2.5 text-sm font-semibold text-white hover:bg-hearth-ember-dark min-h-[44px]"
                >
                  Create List
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
