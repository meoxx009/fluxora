/**
 * User-scoped sessionStorage cache with smart dependency invalidation.
 *
 * Security rules:
 * - Strictly scoped by (userId, ideaId, moduleId, version) so switching users or ideas
 *   can never leak another user's cached state.
 * - Never store auth tokens, JWTs, API keys, passwords, or secrets here.
 * - Cleared completely on logout via `clearUserSessionCache()`.
 * - Safe in SSR and private-browsing environments (degrades cleanly to cache miss).
 */

export const SESSION_CACHE_PREFIX = "fluxora:sc:";
export const SESSION_CACHE_VERSION = "v1";
export const DEFAULT_SESSION_CACHE_TTL_MS = 15 * 60 * 1000;

export type SessionCacheModule =
  "overview" | "radar" | "finance" | "simulator" | "legal" | "suppliers" | "blueprint" | "ai";

export type SessionCacheChangeType =
  | "selling_price"
  | "category"
  | "city"
  | "stage"
  | "finance_inputs"
  | "simulation_saved"
  | "legal_updated"
  | "suppliers_updated";

export interface SessionCacheScope {
  userId: string;
  ideaId: string;
  moduleId: SessionCacheModule;
  version?: string;
}

interface StoredCacheEnvelope<T> {
  userId: string;
  ideaId: string;
  moduleId: SessionCacheModule;
  version: string;
  storedAt: number;
  expiresAt: number;
  value: T;
}

const INVALIDATION_MATRIX: Record<SessionCacheChangeType, readonly SessionCacheModule[]> = {
  selling_price: ["finance", "simulator", "blueprint", "overview", "ai"],
  category: ["radar", "finance", "simulator", "legal", "suppliers", "blueprint", "overview", "ai"],
  city: ["radar", "legal", "suppliers", "blueprint", "overview", "ai"],
  stage: ["radar", "finance", "simulator", "overview", "blueprint", "ai"],
  finance_inputs: ["simulator", "blueprint", "overview", "ai"],
  simulation_saved: ["blueprint", "overview", "ai"],
  legal_updated: ["blueprint", "overview", "ai"],
  suppliers_updated: ["blueprint", "overview", "ai"],
};

function getSessionStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

function normalizeSegment(raw: string): string {
  return encodeURIComponent(raw.trim());
}

export function buildSessionCacheKey(scope: SessionCacheScope): string {
  const version = scope.version ?? SESSION_CACHE_VERSION;
  return `${SESSION_CACHE_PREFIX}${normalizeSegment(scope.userId)}:${normalizeSegment(scope.ideaId)}:${normalizeSegment(scope.moduleId)}:${normalizeSegment(version)}`;
}

export function getInvalidatedModulesForChange(
  changeType: SessionCacheChangeType,
): readonly SessionCacheModule[] {
  return INVALIDATION_MATRIX[changeType];
}

export function getCachedModule<T>(scope: SessionCacheScope, nowMs: number = Date.now()): T | null {
  if (!scope.userId.trim() || !scope.ideaId.trim()) return null;
  const storage = getSessionStorage();
  if (!storage) return null;

  const version = scope.version ?? SESSION_CACHE_VERSION;
  const key = buildSessionCacheKey(scope);
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredCacheEnvelope<T>>;
    if (
      parsed.userId !== scope.userId ||
      parsed.ideaId !== scope.ideaId ||
      parsed.moduleId !== scope.moduleId ||
      parsed.version !== version ||
      typeof parsed.expiresAt !== "number"
    ) {
      storage.removeItem(key);
      return null;
    }
    if (nowMs > parsed.expiresAt) {
      storage.removeItem(key);
      return null;
    }
    return parsed.value as T;
  } catch {
    return null;
  }
}

export function setCachedModule<T>(
  scope: SessionCacheScope,
  value: T,
  ttlMs: number = DEFAULT_SESSION_CACHE_TTL_MS,
  nowMs: number = Date.now(),
): boolean {
  if (!scope.userId.trim() || !scope.ideaId.trim() || ttlMs <= 0) return false;
  const storage = getSessionStorage();
  if (!storage) return false;

  const version = scope.version ?? SESSION_CACHE_VERSION;
  const key = buildSessionCacheKey(scope);
  const envelope: StoredCacheEnvelope<T> = {
    userId: scope.userId,
    ideaId: scope.ideaId,
    moduleId: scope.moduleId,
    version,
    storedAt: nowMs,
    expiresAt: nowMs + ttlMs,
    value,
  };
  try {
    storage.setItem(key, JSON.stringify(envelope));
    return true;
  } catch {
    return false;
  }
}

export function invalidateModules(
  userId: string,
  ideaId: string,
  modules: readonly SessionCacheModule[],
): number {
  const storage = getSessionStorage();
  if (!storage || !userId.trim() || !ideaId.trim() || modules.length === 0) return 0;

  const targetPrefixes = new Set(
    modules.map(
      (moduleId) =>
        `${SESSION_CACHE_PREFIX}${normalizeSegment(userId)}:${normalizeSegment(ideaId)}:${normalizeSegment(moduleId)}:`,
    ),
  );
  const keysToDelete: string[] = [];
  for (let i = 0; i < storage.length; i += 1) {
    const key = storage.key(i);
    if (!key) continue;
    for (const prefix of targetPrefixes) {
      if (key.startsWith(prefix)) {
        keysToDelete.push(key);
        break;
      }
    }
  }
  for (const key of keysToDelete) {
    storage.removeItem(key);
  }
  return keysToDelete.length;
}

export function invalidateForChange(
  userId: string,
  ideaId: string,
  changeType: SessionCacheChangeType,
): number {
  return invalidateModules(userId, ideaId, getInvalidatedModulesForChange(changeType));
}

export function clearIdeaSessionCache(userId: string, ideaId: string): number {
  const storage = getSessionStorage();
  if (!storage || !userId.trim() || !ideaId.trim()) return 0;
  const prefix = `${SESSION_CACHE_PREFIX}${normalizeSegment(userId)}:${normalizeSegment(ideaId)}:`;
  const keysToDelete: string[] = [];
  for (let i = 0; i < storage.length; i += 1) {
    const key = storage.key(i);
    if (key && key.startsWith(prefix)) keysToDelete.push(key);
  }
  for (const key of keysToDelete) {
    storage.removeItem(key);
  }
  return keysToDelete.length;
}

export function clearUserSessionCache(userId?: string): number {
  const storage = getSessionStorage();
  if (!storage) return 0;
  const prefix = userId
    ? `${SESSION_CACHE_PREFIX}${normalizeSegment(userId)}:`
    : SESSION_CACHE_PREFIX;
  const keysToDelete: string[] = [];
  for (let i = 0; i < storage.length; i += 1) {
    const key = storage.key(i);
    if (key && key.startsWith(prefix)) keysToDelete.push(key);
  }
  for (const key of keysToDelete) {
    storage.removeItem(key);
  }
  return keysToDelete.length;
}
