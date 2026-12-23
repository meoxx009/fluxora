"use client";

import * as React from "react";
import { CheckCircle2, RefreshCw, Sparkles, XCircle } from "lucide-react";

import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui";
import { fetchApiHealth, fetchApiMe, runGeminiSmoke } from "@/lib/api";
import { getPublicEnv } from "@/lib/env";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

interface StatusRow {
  label: string;
  ok: boolean | null;
  detail: string;
}

function StatusIcon({ ok }: { ok: boolean | null }) {
  if (ok === null) {
    return <span className="size-4 rounded-full bg-ice" aria-hidden="true" />;
  }
  if (ok) {
    return <CheckCircle2 className="size-4 text-success" strokeWidth={1.5} aria-hidden="true" />;
  }
  return <XCircle className="size-4 text-danger" strokeWidth={1.5} aria-hidden="true" />;
}

export function DevStatusPanel() {
  const [webEnvOk, setWebEnvOk] = React.useState<boolean | null>(null);
  const [apiHealthOk, setApiHealthOk] = React.useState<boolean | null>(null);
  const [sessionPresent, setSessionPresent] = React.useState<boolean | null>(null);
  const [meOk, setMeOk] = React.useState<boolean | null>(null);
  const [geminiOk, setGeminiOk] = React.useState<boolean | null>(null);
  const [geminiModel, setGeminiModel] = React.useState<string | null>(null);
  const [geminiLatency, setGeminiLatency] = React.useState<number | null>(null);
  const [availableModels, setAvailableModels] = React.useState<string[] | null>(null);
  const [checking, setChecking] = React.useState(false);
  const [runningGemini, setRunningGemini] = React.useState(false);

  const runChecks = React.useCallback(async () => {
    let token: string | null = null;

    try {
      getPublicEnv();
      setWebEnvOk(true);
    } catch {
      setWebEnvOk(false);
    }

    try {
      const health = await fetchApiHealth();
      setApiHealthOk(health.status === "ok" && health.config_loaded);
    } catch {
      setApiHealthOk(false);
    }

    try {
      const supabase = createSupabaseBrowserClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();
      token = session?.access_token ?? null;
      setSessionPresent(Boolean(token));
    } catch {
      setSessionPresent(false);
    }

    if (token) {
      try {
        const me = await fetchApiMe(token);
        setMeOk(Boolean(me.id));
      } catch {
        setMeOk(false);
      }
    } else {
      setMeOk(false);
    }
  }, []);

  React.useEffect(() => {
    const id = setTimeout(() => {
      void runChecks();
    }, 0);
    return () => clearTimeout(id);
  }, [runChecks]);

  async function handleRecheck() {
    setChecking(true);
    try {
      await runChecks();
    } finally {
      setChecking(false);
    }
  }

  async function handleGeminiSmoke() {
    setRunningGemini(true);
    setAvailableModels(null);
    try {
      const supabase = createSupabaseBrowserClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session?.access_token) {
        setGeminiOk(false);
        return;
      }
      const res = await runGeminiSmoke(session.access_token);
      setGeminiOk(res.ok);
      setGeminiModel(res.model);
      setGeminiLatency(res.latency_ms);
      if (res.available_models?.length) {
        setAvailableModels(res.available_models);
      }
    } catch {
      setGeminiOk(false);
    } finally {
      setRunningGemini(false);
    }
  }

  const rows: StatusRow[] = [
    { label: "Web public env valid", ok: webEnvOk, detail: "booleans only" },
    { label: "API /health reachable & config loaded", ok: apiHealthOk, detail: "/health" },
    { label: "Supabase session present", ok: sessionPresent, detail: "browser auth cookie" },
    { label: "API /api/v1/me verified", ok: meOk, detail: "Bearer JWT check" },
    {
      label: "Gemini smoke test",
      ok: geminiOk,
      detail:
        geminiModel !== null && geminiLatency !== null
          ? `${geminiModel} (${geminiLatency} ms)`
          : "Click button to run 1 tiny call",
    },
  ];

  return (
    <Card className="w-full max-w-2xl rounded-xl border-ice shadow-md">
      <CardHeader className="gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Badge variant="assumption">Dev-only · 404 in production</Badge>
          <Button
            variant="outline"
            size="sm"
            loading={checking}
            loadingLabel="Checking…"
            onClick={() => void handleRecheck()}
          >
            <RefreshCw className="size-4" strokeWidth={1.5} aria-hidden="true" />
            Re-check
          </Button>
        </div>
        <CardTitle className="font-display text-2xl">Stack sync status</CardTitle>
        <CardDescription>
          Reports booleans only — never prints env values, tokens, or API keys.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <ul className="divide-y divide-ice rounded-lg border border-ice bg-linen/50 px-4">
          {rows.map((row) => (
            <li key={row.label} className="flex items-center justify-between gap-4 py-3">
              <div className="flex items-center gap-2.5">
                <StatusIcon ok={row.ok} />
                <div>
                  <p className="type-small font-medium text-ink">{row.label}</p>
                  <p className="text-xs text-ink-muted">{row.detail}</p>
                </div>
              </div>
              <span className="type-label text-ink">
                {row.ok === null ? "PENDING" : row.ok ? "OK" : "FAIL"}
              </span>
            </li>
          ))}
        </ul>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="primary"
            size="md"
            loading={runningGemini}
            loadingLabel="Testing Gemini…"
            disabled={!sessionPresent}
            onClick={() => void handleGeminiSmoke()}
          >
            <Sparkles className="size-4" strokeWidth={1.5} aria-hidden="true" />
            Run Gemini smoke
          </Button>
          {!sessionPresent && (
            <p className="text-xs text-ink-muted">
              Log in first to run JWT-protected Gemini smoke.
            </p>
          )}
        </div>

        {availableModels && (
          <div className="rounded-lg border border-warning bg-cotton p-3">
            <p className="type-small font-medium text-ink">
              Accessible Gemini model names for your key:
            </p>
            <p className="mt-1 font-mono text-xs text-ink">{availableModels.join(", ")}</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
