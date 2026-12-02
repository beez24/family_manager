import { HouseholdState } from "@/types/household";
import { createSeedHouseholdState, SCHEMA_VERSION } from "@/lib/seed-data";

const STORAGE_KEY = "hearth_household_state_v1";

/**
 * Clean repository abstraction so localStorage can be swapped for
 * SQLite (Prisma/Drizzle), Postgres, or Supabase with zero UI refactors.
 */
export interface HouseholdRepository {
  load(): HouseholdState;
  save(state: HouseholdState): void;
  reset(): HouseholdState;
  exportJSON(state: HouseholdState): string;
  importJSON(raw: string): HouseholdState;
}

class LocalStorageHouseholdRepository implements HouseholdRepository {
  private isBrowser(): boolean {
    return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
  }

  load(): HouseholdState {
    if (!this.isBrowser()) {
      return createSeedHouseholdState();
    }

    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const seeded = createSeedHouseholdState();
        this.save(seeded);
        return seeded;
      }
      const parsed = JSON.parse(raw) as HouseholdState;
      if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.members)) {
        const seeded = createSeedHouseholdState();
        this.save(seeded);
        return seeded;
      }
      // Future migrations can run here based on parsed.version vs SCHEMA_VERSION
      return {
        ...createSeedHouseholdState(),
        ...parsed,
        version: SCHEMA_VERSION,
      };
    } catch (err) {
      console.warn("[Hearth Storage] Failed to read localStorage, falling back to seed data:", err);
      return createSeedHouseholdState();
    }
  }

  save(state: HouseholdState): void {
    if (!this.isBrowser()) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.warn("[Hearth Storage] Failed to save state to localStorage:", err);
    }
  }

  reset(): HouseholdState {
    const fresh = createSeedHouseholdState();
    this.save(fresh);
    return fresh;
  }

  exportJSON(state: HouseholdState): string {
    return JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        app: "Hearth",
        ...state,
      },
      null,
      2
    );
  }

  importJSON(raw: string): HouseholdState {
    const parsed = JSON.parse(raw) as HouseholdState;
    if (!parsed || !Array.isArray(parsed.members) || !Array.isArray(parsed.chores)) {
      throw new Error("Invalid Hearth backup JSON structure.");
    }
    const normalized: HouseholdState = {
      ...createSeedHouseholdState(),
      ...parsed,
      version: SCHEMA_VERSION,
    };
    this.save(normalized);
    return normalized;
  }
}

export const householdRepository: HouseholdRepository = new LocalStorageHouseholdRepository();
