"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Accessibility,
  Check,
  Database,
  Download,
  LayoutGrid,
  LogOut,
  Palette,
  RotateCcw,
  Shield,
  Trash2,
  User,
} from "lucide-react";

import { usePreferences } from "@/components/preferences/preferences-provider";
import {
  Badge,
  Banner,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Switch,
} from "@/components/ui";
import { deleteAccountViaApi } from "@/lib/api";
import {
  FONT_SIZE_SCALE,
  clearGuestPreferences,
  type DensityPref,
  type FontFamilyPref,
  type FontSizePref,
} from "@/lib/preferences";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { DEMO_IDEA, DEMO_NUMERIC_INPUTS } from "@/content/demo";
import { cn } from "@/lib/utils";

type SettingsTab = "profile" | "appearance" | "accessibility" | "workspace" | "data" | "security";

const SETTINGS_TABS: ReadonlyArray<{
  id: SettingsTab;
  label: string;
  Icon: typeof User;
}> = [
  { id: "profile", label: "Profile", Icon: User },
  { id: "appearance", label: "Appearance", Icon: Palette },
  { id: "accessibility", label: "Accessibility", Icon: Accessibility },
  { id: "workspace", label: "Workspace", Icon: LayoutGrid },
  { id: "data", label: "Data & Privacy", Icon: Database },
  { id: "security", label: "Security", Icon: Shield },
];

export interface SettingsWorkspaceProps {
  mode: "guest" | "auth";
  userId?: string;
  fullName?: string | null;
  email?: string | null;
  emailConfirmed?: boolean;
  backHref: string;
  backLabel: string;
}

export function SettingsWorkspace({
  mode,
  userId,
  fullName,
  email,
  emailConfirmed = false,
  backHref,
  backLabel,
}: SettingsWorkspaceProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();
  const { preferences, updatePreferences, resetPreferences, saving, saveError } = usePreferences();

  const paramTab = searchParams.get("tab") as SettingsTab | null;
  const activeTab: SettingsTab =
    paramTab && SETTINGS_TABS.some((t) => t.id === paramTab) ? paramTab : "profile";

  function selectTab(next: SettingsTab) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("tab", next);
    router.replace(`?${params.toString()}`, { scroll: false });
  }

  // Profile form (authenticated only)
  const [nameDraft, setNameDraft] = React.useState(fullName ?? "");
  const [savingName, setSavingName] = React.useState(false);

  // Data export / clear / account delete states
  const [exporting, setExporting] = React.useState(false);
  const [clearDialogOpen, setClearDialogOpen] = React.useState(false);
  const [clearing, setClearing] = React.useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = React.useState("");
  const [deletingAccount, setDeletingAccount] = React.useState(false);
  const [deleteError, setDeleteError] = React.useState<string | null>(null);
  const [signingOut, setSigningOut] = React.useState(false);

  async function handleSaveName(event: React.FormEvent) {
    event.preventDefault();
    if (mode !== "auth" || !userId) return;
    setSavingName(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase
        .from("profiles")
        .upsert(
          { user_id: userId, full_name: nameDraft.trim() || null },
          { onConflict: "user_id" },
        );
      if (error) {
        toast({
          variant: "destructive",
          title: "Could not save profile",
          description: error.message,
        });
        return;
      }
      toast({ variant: "success", title: "Profile updated" });
      router.refresh();
    } finally {
      setSavingName(false);
    }
  }

  async function handleExportData() {
    setExporting(true);
    try {
      let payload: Record<string, unknown>;
      if (mode === "guest") {
        payload = {
          exported_at: new Date().toISOString(),
          account_type: "guest_demo",
          note: "Local guest demo data and display preferences only. No server records.",
          demo_idea: DEMO_IDEA,
          demo_inputs: DEMO_NUMERIC_INPUTS,
          preferences,
        };
      } else {
        const supabase = createSupabaseBrowserClient();
        const [
          profileRes,
          consentsRes,
          ideasRes,
          radarRes,
          financeRes,
          simRes,
          legalProgRes,
          legalCondRes,
          shortlistRes,
        ] = await Promise.all([
          supabase.from("profiles").select("*").eq("user_id", userId!),
          supabase.from("consents").select("*").eq("user_id", userId!),
          supabase.from("ideas").select("*").eq("user_id", userId!),
          supabase.from("radar_results").select("*").eq("user_id", userId!),
          supabase.from("finance_inputs").select("*").eq("user_id", userId!),
          supabase.from("simulations").select("*").eq("user_id", userId!),
          supabase.from("legal_progress").select("*").eq("user_id", userId!),
          supabase.from("legal_conditions").select("*").eq("user_id", userId!),
          supabase.from("supplier_shortlist").select("*").eq("user_id", userId!),
        ]);

        payload = {
          exported_at: new Date().toISOString(),
          account_type: "authenticated",
          user_id: userId,
          email: email ?? null,
          preferences,
          profiles: profileRes.data ?? [],
          consents: consentsRes.data ?? [],
          ideas: ideasRes.data ?? [],
          radar_results: radarRes.data ?? [],
          finance_inputs: financeRes.data ?? [],
          simulations: simRes.data ?? [],
          legal_progress: legalProgRes.data ?? [],
          legal_conditions: legalCondRes.data ?? [],
          supplier_shortlist: shortlistRes.data ?? [],
        };
      }

      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `fluxora-export-${mode}-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast({ variant: "success", title: "Data exported", description: "Downloaded as JSON." });
    } catch {
      toast({
        variant: "destructive",
        title: "Export failed",
        description: "Could not compile your data export.",
      });
    } finally {
      setExporting(false);
    }
  }

  async function handleClearWorkspace() {
    setClearing(true);
    try {
      if (mode === "guest") {
        await resetPreferences();
        setClearDialogOpen(false);
        toast({ variant: "success", title: "Demo preferences reset" });
        router.refresh();
        return;
      }

      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.from("ideas").delete().eq("user_id", userId!);
      if (error) {
        toast({
          variant: "destructive",
          title: "Could not clear workspace",
          description: error.message,
        });
        return;
      }
      setClearDialogOpen(false);
      toast({
        variant: "success",
        title: "Workspace cleared",
        description: "All ideas and linked records were deleted. Your account remains active.",
      });
      router.refresh();
    } finally {
      setClearing(false);
    }
  }

  async function handleDeleteAccount() {
    if (mode !== "auth") return;
    setDeleteError(null);
    if (deleteConfirmText.trim() !== "DELETE") {
      setDeleteError('Type "DELETE" exactly to confirm.');
      return;
    }

    setDeletingAccount(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session?.access_token) {
        setDeleteError("Your session expired. Please log in again before deleting your account.");
        return;
      }

      await deleteAccountViaApi(session.access_token, deleteConfirmText.trim());
      clearGuestPreferences();
      await supabase.auth.signOut();
      setDeleteDialogOpen(false);
      router.replace("/");
      router.refresh();
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : "Account deletion failed. Please try again.",
      );
    } finally {
      setDeletingAccount(false);
    }
  }

  async function handleSignOut() {
    setSigningOut(true);
    try {
      const supabase = createSupabaseBrowserClient();
      await supabase.auth.signOut();
      clearGuestPreferences();
      router.replace("/login");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Link
            href={backHref}
            className="type-small inline-flex items-center text-ink-muted hover:text-obsidian"
          >
            ← {backLabel}
          </Link>
          <h1 className="type-h1 mt-1 text-obsidian">Settings</h1>
          <p className="type-body text-ink-muted">
            {mode === "guest"
              ? "Customize your guest demo appearance and accessibility preferences locally."
              : "Manage your profile, display preferences, accessibility, data export, and account security."}
          </p>
        </div>
        {saving && (
          <Badge variant="neutral" className="self-start sm:self-auto">
            Syncing…
          </Badge>
        )}
      </div>

      {saveError && <Banner variant="warning">{saveError}</Banner>}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[240px_1fr]">
        {/* Section nav (horizontal scrollable on mobile, sticky vertical rail on desktop) */}
        <nav
          aria-label="Settings sections"
          className="flex gap-1.5 overflow-x-auto pb-1 lg:sticky lg:top-20 lg:flex-col lg:self-start lg:overflow-visible"
        >
          {SETTINGS_TABS.map(({ id, label, Icon }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                aria-current={isActive ? "page" : undefined}
                onClick={() => selectTab(id)}
                className={cn(
                  "flex min-h-10 shrink-0 cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 py-2 text-left text-sm font-medium transition-colors duration-100 active:scale-[0.98] motion-reduce:transition-none",
                  isActive
                    ? "border-obsidian bg-obsidian text-canvas shadow-sm"
                    : "border-transparent bg-transparent text-ink-muted hover:bg-surface-subtle hover:text-obsidian",
                )}
              >
                <Icon
                  className={cn("size-4 shrink-0", isActive ? "text-lime" : "text-ink-muted")}
                  strokeWidth={1.7}
                  aria-hidden="true"
                />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        {/* Main settings panel */}
        <div className="flex flex-col gap-5">
          {activeTab === "profile" && (
            <Card>
              <CardHeader>
                <CardTitle className="font-display text-xl">Profile</CardTitle>
                <CardDescription>
                  {mode === "guest"
                    ? "You are exploring FLUXORA in offline Guest Demo mode."
                    : "Your account identity across FLUXORA."}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-5">
                <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-ice bg-surface-subtle p-4">
                  <span
                    aria-hidden="true"
                    className={cn(
                      "inline-flex size-14 shrink-0 items-center justify-center rounded-full font-display text-lg font-bold",
                      mode === "auth"
                        ? "bg-obsidian text-lime"
                        : "border border-ice bg-canvas text-obsidian",
                    )}
                  >
                    {mode === "guest" ? "GD" : (fullName || email || "U").slice(0, 2).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-display text-base font-bold text-obsidian">
                        {mode === "guest" ? "GUEST DEMO" : fullName || "Founder"}
                      </p>
                      <Badge variant={mode === "auth" ? "live" : "neutral"}>
                        {mode === "auth" ? "Authenticated" : "Guest Demo"}
                      </Badge>
                    </div>
                    <p className="mt-0.5 text-sm text-ink-muted">
                      {mode === "guest"
                        ? "No email or account identity is assigned in guest mode."
                        : email || "No email listed"}
                    </p>
                  </div>
                </div>

                {mode === "auth" ? (
                  <form onSubmit={handleSaveName} className="flex max-w-md flex-col gap-4">
                    <Input
                      label="Full name"
                      value={nameDraft}
                      onChange={(e) => setNameDraft(e.target.value)}
                      placeholder="Your name"
                    />
                    <Input label="Email address" value={email ?? ""} readOnly disabled />
                    <div>
                      <Button
                        type="submit"
                        variant="primary"
                        size="sm"
                        loading={savingName}
                        loadingLabel="Saving…"
                      >
                        Save profile
                      </Button>
                    </div>
                  </form>
                ) : (
                  <div className="flex flex-wrap gap-3">
                    <Button asChild variant="primary" size="sm">
                      <Link href="/signup">Create free account</Link>
                    </Button>
                    <Button asChild variant="outline" size="sm">
                      <Link href="/login">Log in</Link>
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {activeTab === "appearance" && (
            <Card>
              <CardHeader>
                <CardTitle className="font-display text-xl">Appearance</CardTitle>
                <CardDescription>
                  Changes apply immediately across the app.{" "}
                  {mode === "guest"
                    ? "Saved locally in this browser."
                    : "Synced to your account preferences."}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-6">
                {/* Font family */}
                <div className="flex flex-col gap-2.5">
                  <p className="type-label text-ink-muted">Font family</p>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {(
                      [
                        {
                          value: "brand" as FontFamilyPref,
                          title: "Brand Default",
                          desc: "Bricolage Grotesque headings, Inter body, Space Grotesk numbers.",
                        },
                        {
                          value: "inter" as FontFamilyPref,
                          title: "Inter",
                          desc: "Clean neutral Inter typography across headings, body, and data.",
                        },
                      ] as const
                    ).map((opt) => {
                      const active = preferences.fontFamily === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          data-pref-font={opt.value}
                          aria-pressed={active}
                          onClick={() => updatePreferences({ fontFamily: opt.value })}
                          className={cn(
                            "flex cursor-pointer flex-col gap-1 rounded-2xl border p-4 text-left transition-colors duration-100 active:scale-[0.99]",
                            active
                              ? "border-obsidian bg-surface-subtle shadow-sm"
                              : "border-ice bg-canvas hover:border-obsidian/35",
                          )}
                        >
                          <span className="flex items-center justify-between gap-2">
                            <span className="font-display text-sm font-bold text-obsidian">
                              {opt.title}
                            </span>
                            {active && (
                              <span className="inline-flex size-5 items-center justify-center rounded-full bg-obsidian text-lime">
                                <Check className="size-3" strokeWidth={2.5} aria-hidden="true" />
                              </span>
                            )}
                          </span>
                          <span className="text-xs text-ink-muted">{opt.desc}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Font size */}
                <div className="flex flex-col gap-2.5">
                  <p className="type-label text-ink-muted">Font size</p>
                  <div className="grid grid-cols-3 gap-3">
                    {(["small", "default", "large"] as FontSizePref[]).map((sizeKey) => {
                      const active = preferences.fontSize === sizeKey;
                      const meta = FONT_SIZE_SCALE[sizeKey];
                      return (
                        <button
                          key={sizeKey}
                          type="button"
                          data-pref-fontsize={sizeKey}
                          aria-pressed={active}
                          onClick={() => updatePreferences({ fontSize: sizeKey })}
                          className={cn(
                            "flex cursor-pointer flex-col items-center justify-center gap-0.5 rounded-2xl border px-3 py-3 text-center transition-colors duration-100 active:scale-[0.98]",
                            active
                              ? "border-obsidian bg-obsidian text-canvas"
                              : "border-ice bg-canvas text-ink hover:border-obsidian/35",
                          )}
                        >
                          <span className="text-sm font-bold">{meta.label}</span>
                          <span
                            className={cn(
                              "font-mono-num text-xs",
                              active ? "text-lime" : "text-ink-muted",
                            )}
                          >
                            {meta.pct}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Live preview */}
                <div className="rounded-2xl border border-ice bg-surface-subtle p-4">
                  <p className="type-label text-ink-muted">Live preview</p>
                  <p className="mt-1.5 font-display text-xl font-bold text-obsidian">
                    Simulate before you invest.
                  </p>
                  <p className="mt-1 text-sm text-ink-muted">
                    Break-even target: <span className="type-numeric text-obsidian">90 orders</span>{" "}
                    · Sample P50: <span className="type-numeric text-obsidian">-₹9,376</span>
                  </p>
                </div>
              </CardContent>
            </Card>
          )}

          {activeTab === "accessibility" && (
            <Card>
              <CardHeader>
                <CardTitle className="font-display text-xl">Accessibility</CardTitle>
                <CardDescription>
                  These controls never override your operating system&apos;s reduced-motion setting
                  to re-enable motion.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <div className="flex items-center justify-between gap-4 rounded-2xl border border-ice p-4">
                  <div>
                    <p className="text-sm font-semibold text-obsidian">Reduce Motion</p>
                    <p className="text-xs text-ink-muted">
                      Stops continuous animations, cursor trailing, and decorative transitions.
                    </p>
                  </div>
                  <Switch
                    aria-label="Reduce Motion"
                    checked={preferences.reduceMotion}
                    onCheckedChange={(checked) => updatePreferences({ reduceMotion: checked })}
                  />
                </div>

                <div className="flex items-center justify-between gap-4 rounded-2xl border border-ice p-4">
                  <div>
                    <p className="text-sm font-semibold text-obsidian">Higher Contrast</p>
                    <p className="text-xs text-ink-muted">
                      Strengthens borders, card edges, and secondary text contrast.
                    </p>
                  </div>
                  <Switch
                    aria-label="Higher Contrast"
                    checked={preferences.highContrast}
                    onCheckedChange={(checked) => updatePreferences({ highContrast: checked })}
                  />
                </div>
              </CardContent>
            </Card>
          )}

          {activeTab === "workspace" && (
            <Card>
              <CardHeader>
                <CardTitle className="font-display text-xl">Workspace</CardTitle>
                <CardDescription>
                  Choose how compact or spacious workspace cards and padding feel.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {(
                  [
                    {
                      value: "comfortable" as DensityPref,
                      title: "Comfortable",
                      desc: "Generous breathing room across workspace panels and cards.",
                    },
                    {
                      value: "compact" as DensityPref,
                      title: "Compact",
                      desc: "Tighter vertical padding so more metrics fit above the fold.",
                    },
                  ] as const
                ).map((opt) => {
                  const active = preferences.density === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      data-pref-density={opt.value}
                      aria-pressed={active}
                      onClick={() => updatePreferences({ density: opt.value })}
                      className={cn(
                        "flex cursor-pointer flex-col gap-1 rounded-2xl border p-4 text-left transition-colors duration-100 active:scale-[0.99]",
                        active
                          ? "border-obsidian bg-surface-subtle shadow-sm"
                          : "border-ice bg-canvas hover:border-obsidian/35",
                      )}
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className="font-display text-sm font-bold text-obsidian">
                          {opt.title}
                        </span>
                        {active && (
                          <span className="inline-flex size-5 items-center justify-center rounded-full bg-obsidian text-lime">
                            <Check className="size-3" strokeWidth={2.5} aria-hidden="true" />
                          </span>
                        )}
                      </span>
                      <span className="text-xs text-ink-muted">{opt.desc}</span>
                    </button>
                  );
                })}
              </CardContent>
            </Card>
          )}

          {activeTab === "data" && (
            <div className="flex flex-col gap-5">
              {/* Export my data */}
              <Card>
                <CardHeader>
                  <CardTitle className="font-display text-xl">Export My Data</CardTitle>
                  <CardDescription>
                    {mode === "guest"
                      ? "Download your local guest demo inputs and display preferences as JSON."
                      : "Download a JSON archive of only your own saved profile, consents, ideas, finance inputs, simulations, radar results, legal progress, and supplier shortlist."}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Button
                    variant="outline"
                    size="sm"
                    loading={exporting}
                    loadingLabel="Preparing JSON…"
                    onClick={handleExportData}
                  >
                    <Download className="size-4" strokeWidth={1.6} aria-hidden="true" />
                    Export JSON
                  </Button>
                </CardContent>
              </Card>

              {/* Clear workspace data */}
              <Card>
                <CardHeader>
                  <CardTitle className="font-display text-xl">
                    {mode === "guest" ? "Reset Demo Data" : "Clear Workspace Data"}
                  </CardTitle>
                  <CardDescription>
                    {mode === "guest"
                      ? "Restores all local appearance, accessibility, and workspace preferences to defaults."
                      : "Deletes all of your saved ideas and linked records (finance, simulations, radar, legal ticks, shortlists). Your authentication account and email stay intact."}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Button variant="outline" size="sm" onClick={() => setClearDialogOpen(true)}>
                    <RotateCcw className="size-4" strokeWidth={1.6} aria-hidden="true" />
                    {mode === "guest" ? "Reset demo preferences" : "Clear workspace data"}
                  </Button>
                </CardContent>
              </Card>

              {/* Separate Danger Zone: Delete Account Permanently (auth only) */}
              {mode === "auth" && (
                <Card id="danger-zone" className="border-danger/50 bg-danger/[0.02]">
                  <CardHeader>
                    <CardTitle className="font-display text-xl text-danger">
                      Delete Account Permanently
                    </CardTitle>
                    <CardDescription>
                      Danger zone. Permanently removes your Supabase authentication user and
                      cascades deletion of all profile, consent, idea, and simulation records. This
                      cannot be undone.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => {
                        setDeleteConfirmText("");
                        setDeleteError(null);
                        setDeleteDialogOpen(true);
                      }}
                    >
                      <Trash2 className="size-4" strokeWidth={1.6} aria-hidden="true" />
                      Delete account permanently
                    </Button>
                  </CardContent>
                </Card>
              )}
            </div>
          )}

          {activeTab === "security" && (
            <Card>
              <CardHeader>
                <CardTitle className="font-display text-xl">Security &amp; Session</CardTitle>
                <CardDescription>
                  {mode === "guest"
                    ? "Guest demo sessions do not authenticate or access private data."
                    : "Manage your active Supabase Auth session."}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                {mode === "auth" ? (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-ice p-4">
                      <div>
                        <p className="text-sm font-semibold text-obsidian">Email verification</p>
                        <p className="text-xs text-ink-muted">{email}</p>
                      </div>
                      <Badge variant={emailConfirmed ? "live" : "assumption"}>
                        {emailConfirmed ? "Verified" : "Pending"}
                      </Badge>
                    </div>
                    <div className="flex flex-wrap gap-3">
                      <Button
                        variant="outline"
                        size="sm"
                        loading={signingOut}
                        loadingLabel="Signing out…"
                        onClick={handleSignOut}
                      >
                        <LogOut className="size-4" strokeWidth={1.6} aria-hidden="true" />
                        Sign out
                      </Button>
                    </div>
                  </>
                ) : (
                  <div className="flex flex-wrap gap-3">
                    <Button asChild variant="primary" size="sm">
                      <Link href="/signup">Sign up</Link>
                    </Button>
                    <Button asChild variant="outline" size="sm">
                      <Link href="/login">Log in</Link>
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Clear Workspace Confirmation Dialog */}
      <Dialog open={clearDialogOpen} onOpenChange={setClearDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {mode === "guest" ? "Reset demo preferences?" : "Clear all workspace data?"}
            </DialogTitle>
            <DialogDescription>
              {mode === "guest"
                ? "This restores your local guest demo display settings to defaults."
                : "All of your ideas and linked workspace records will be permanently removed. Your login account will remain active."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">
                Cancel
              </Button>
            </DialogClose>
            <Button
              type="button"
              variant="destructive"
              loading={clearing}
              loadingLabel="Clearing…"
              onClick={handleClearWorkspace}
            >
              {mode === "guest" ? "Reset defaults" : "Clear workspace"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Account Type-to-Confirm Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-danger">Permanently delete your account?</DialogTitle>
            <DialogDescription>
              This sends an authenticated request to delete your account and all cascading data.
              Type <strong>DELETE</strong> below to confirm.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            {deleteError && <Banner variant="danger">{deleteError}</Banner>}
            <Input
              label='Type "DELETE" to confirm'
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              placeholder="DELETE"
              autoComplete="off"
            />
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">
                Cancel
              </Button>
            </DialogClose>
            <Button
              type="button"
              variant="destructive"
              disabled={deleteConfirmText.trim() !== "DELETE"}
              loading={deletingAccount}
              loadingLabel="Deleting account…"
              onClick={handleDeleteAccount}
            >
              Delete permanently
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
