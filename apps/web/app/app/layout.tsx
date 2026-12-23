import { redirect } from "next/navigation";

import { ConsentGate } from "@/components/auth/consent-gate";
import { CURRENT_POLICY_VERSION } from "@/lib/auth-helpers";
import { hasCurrentConsent } from "@/lib/consent";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function ProtectedAppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/app");
  }

  const consented = await hasCurrentConsent(supabase, user.id, CURRENT_POLICY_VERSION);
  if (!consented) {
    return <ConsentGate userId={user.id} />;
  }

  return <>{children}</>;
}
