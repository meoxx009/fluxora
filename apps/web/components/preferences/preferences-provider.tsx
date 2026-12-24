"use client";

import * as React from "react";

import {
  DEFAULT_PREFERENCES,
  applyPreferencesToDocument,
  clearGuestPreferences,
  loadGuestPreferences,
  parsePreferences,
  saveGuestPreferences,
  type UserPreferences,
} from "@/lib/preferences";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

interface PreferencesContextValue {
  preferences: UserPreferences;
  updatePreferences: (patch: Partial<UserPreferences>) => Promise<void>;
  resetPreferences: () => Promise<void>;
  saving: boolean;
  saveError: string | null;
  mode: "guest" | "auth";
}

const PreferencesContext = React.createContext<PreferencesContextValue>({
  preferences: DEFAULT_PREFERENCES,
  updatePreferences: async () => {},
  resetPreferences: async () => {},
  saving: false,
  saveError: null,
  mode: "guest",
});

export function PreferencesProvider({
  children,
  initialPreferences,
  mode = "guest",
}: {
  children: React.ReactNode;
  initialPreferences?: UserPreferences;
  mode?: "guest" | "auth";
}) {
  const [preferences, setPreferences] = React.useState<UserPreferences>(
    initialPreferences ?? DEFAULT_PREFERENCES,
  );
  const [saving, setSaving] = React.useState(false);
  const [saveError, setSaveError] = React.useState<string | null>(null);
  const hydratedRef = React.useRef(false);

  // Hydrate guest preferences from localStorage after mount (zero SSR hydration mismatch).
  // Skip on nested providers if auth already supplied server preferences.
  React.useEffect(() => {
    if (hydratedRef.current) return;
    hydratedRef.current = true;
    if (mode === "auth" && initialPreferences) {
      applyPreferencesToDocument(initialPreferences);
      return;
    }
    if (typeof window === "undefined" || window.location.pathname.startsWith("/app")) {
      return;
    }
    const rafId = window.requestAnimationFrame(() => {
      const stored = loadGuestPreferences();
      setPreferences(stored);
      applyPreferencesToDocument(stored);
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [mode, initialPreferences]);

  // Keep DOM attributes synchronized on every change immediately.
  React.useEffect(() => {
    if (
      mode === "guest" &&
      typeof window !== "undefined" &&
      window.location.pathname.startsWith("/app")
    ) {
      return;
    }
    applyPreferencesToDocument(preferences);
  }, [mode, preferences]);

  const updatePreferences = React.useCallback(
    async (patch: Partial<UserPreferences>) => {
      setSaveError(null);
      const next = parsePreferences({ ...preferences, ...patch });
      // Optimistic immediate apply (< 16ms visual feedback).
      setPreferences(next);
      applyPreferencesToDocument(next);

      if (mode === "guest") {
        saveGuestPreferences(next);
        return;
      }

      setSaving(true);
      try {
        const supabase = createSupabaseBrowserClient();
        const { error } = await supabase.auth.updateUser({
          data: { preferences: next },
        });
        if (error) {
          setSaveError("Could not sync preference to your account. Please retry.");
        }
      } catch {
        setSaveError("Could not sync preference to your account. Please retry.");
      } finally {
        setSaving(false);
      }
    },
    [mode, preferences],
  );

  const resetPreferences = React.useCallback(async () => {
    setSaveError(null);
    const next = { ...DEFAULT_PREFERENCES };
    setPreferences(next);
    applyPreferencesToDocument(next);
    if (mode === "guest") {
      clearGuestPreferences();
      return;
    }
    setSaving(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.updateUser({
        data: { preferences: next },
      });
      if (error) {
        setSaveError("Could not reset preferences on your account.");
      }
    } finally {
      setSaving(false);
    }
  }, [mode]);

  const value = React.useMemo(
    () => ({ preferences, updatePreferences, resetPreferences, saving, saveError, mode }),
    [preferences, updatePreferences, resetPreferences, saving, saveError, mode],
  );

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function usePreferences() {
  return React.useContext(PreferencesContext);
}
