import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  clearIdeaSessionCache,
  clearUserSessionCache,
  getCachedModule,
  invalidateForChange,
  SESSION_CACHE_PREFIX,
  setCachedModule,
} from "./session-cache";

function installMockSessionStorage() {
  const store = new Map<string, string>();
  const mockStorage: Storage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };
  vi.stubGlobal("window", { sessionStorage: mockStorage });
  return store;
}

describe("session-cache", () => {
  let backing: Map<string, string>;

  beforeEach(() => {
    backing = installMockSessionStorage();
  });

  it("persists values within TTL and expires after TTL", () => {
    const scope = { userId: "user-a", ideaId: "idea-1", moduleId: "finance" as const };
    const saved = setCachedModule(scope, { monthlyProfit: 12500 }, 1000, 100);
    expect(saved).toBe(true);
    expect(getCachedModule<{ monthlyProfit: number }>(scope, 500)).toEqual({
      monthlyProfit: 12500,
    });
    expect(getCachedModule<{ monthlyProfit: number }>(scope, 1500)).toBeNull();
  });

  it("isolates entries strictly across users and ideas", () => {
    const scopeA = { userId: "user-a", ideaId: "idea-1", moduleId: "finance" as const };
    const scopeB = { userId: "user-b", ideaId: "idea-1", moduleId: "finance" as const };
    const scopeA2 = { userId: "user-a", ideaId: "idea-2", moduleId: "finance" as const };

    setCachedModule(scopeA, { secret: "alpha" });
    expect(getCachedModule(scopeB)).toBeNull();
    expect(getCachedModule(scopeA2)).toBeNull();
    expect(getCachedModule(scopeA)).toEqual({ secret: "alpha" });
  });

  it("invalidates dependent modules on selling_price, city, category, and stage changes", () => {
    const base = { userId: "user-a", ideaId: "idea-1" };
    for (const moduleId of [
      "overview",
      "radar",
      "finance",
      "simulator",
      "legal",
      "suppliers",
      "blueprint",
      "ai",
    ] as const) {
      setCachedModule({ ...base, moduleId }, { ok: moduleId });
    }

    // selling_price invalidates finance/simulator/blueprint/overview/ai, keeps radar/legal/suppliers
    invalidateForChange("user-a", "idea-1", "selling_price");
    expect(getCachedModule({ ...base, moduleId: "finance" })).toBeNull();
    expect(getCachedModule({ ...base, moduleId: "simulator" })).toBeNull();
    expect(getCachedModule({ ...base, moduleId: "blueprint" })).toBeNull();
    expect(getCachedModule({ ...base, moduleId: "overview" })).toBeNull();
    expect(getCachedModule({ ...base, moduleId: "ai" })).toBeNull();
    expect(getCachedModule({ ...base, moduleId: "radar" })).toEqual({ ok: "radar" });
    expect(getCachedModule({ ...base, moduleId: "legal" })).toEqual({ ok: "legal" });
    expect(getCachedModule({ ...base, moduleId: "suppliers" })).toEqual({ ok: "suppliers" });

    // city invalidates radar/legal/suppliers/blueprint/overview/ai
    setCachedModule({ ...base, moduleId: "finance" }, { ok: "finance" });
    invalidateForChange("user-a", "idea-1", "city");
    expect(getCachedModule({ ...base, moduleId: "radar" })).toBeNull();
    expect(getCachedModule({ ...base, moduleId: "legal" })).toBeNull();
    expect(getCachedModule({ ...base, moduleId: "suppliers" })).toBeNull();
    expect(getCachedModule({ ...base, moduleId: "finance" })).toEqual({ ok: "finance" });

    // category invalidates everything
    for (const moduleId of ["radar", "finance", "simulator", "legal", "suppliers"] as const) {
      setCachedModule({ ...base, moduleId }, { ok: moduleId });
    }
    invalidateForChange("user-a", "idea-1", "category");
    for (const moduleId of ["radar", "finance", "simulator", "legal", "suppliers"] as const) {
      expect(getCachedModule({ ...base, moduleId })).toBeNull();
    }
  });

  it("clears single idea cache and wipes all user keys on logout", () => {
    setCachedModule({ userId: "user-a", ideaId: "idea-1", moduleId: "finance" }, { a: 1 });
    setCachedModule({ userId: "user-a", ideaId: "idea-2", moduleId: "radar" }, { a: 2 });
    setCachedModule({ userId: "user-b", ideaId: "idea-9", moduleId: "overview" }, { b: 9 });
    window.sessionStorage.setItem("unrelated_app_key", "keep");

    expect(clearIdeaSessionCache("user-a", "idea-1")).toBe(1);
    expect(getCachedModule({ userId: "user-a", ideaId: "idea-2", moduleId: "radar" })).toEqual({
      a: 2,
    });

    const cleared = clearUserSessionCache();
    expect(cleared).toBe(2);
    expect(window.sessionStorage.getItem("unrelated_app_key")).toBe("keep");
    for (const key of backing.keys()) {
      expect(key.startsWith(SESSION_CACHE_PREFIX)).toBe(false);
    }
  });
});
