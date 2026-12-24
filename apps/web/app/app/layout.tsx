import { redirect } from "next/navigation";

import { ConsentGate } from "@/components/auth/consent-gate";
import { PreferencesProvider } from "@/components/preferences/preferences-provider";
import { CURRENT_POLICY_VERSION } from "@/lib/auth-helpers";
import { hasCurrentConsent } from "@/lib/consent";
import { parsePreferences } from "@/lib/preferences";
import { createSupabaseServerClient, getServerUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function ProtectedAppLayout({ children }: { children: React.ReactNode }) {
  const user = await getServerUser();

  if (!user) {
    redirect("/login?next=/app");
  }

  const supabase = await createSupabaseServerClient();
  const consented = await hasCurrentConsent(supabase, user.id, CURRENT_POLICY_VERSION);
  if (!consented) {
    return <ConsentGate userId={user.id} />;
  }

  const initialPreferences = parsePreferences(user.user_metadata?.preferences);

  return (
    <PreferencesProvider mode="auth" initialPreferences={initialPreferences}>
      {children}
    </PreferencesProvider>
  );
}
