export const WEB_REQUIRED_VARS = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "NEXT_PUBLIC_API_URL",
  "NEXT_PUBLIC_FLAGS",
];

export const API_REQUIRED_VARS = [
  "ENV",
  "ALLOWED_ORIGINS",
  "SUPABASE_URL",
  "SUPABASE_SERVICE_ROLE_KEY",
  "GEMINI_API_KEY",
  "GEMINI_MODEL",
];

export const API_JWT_PAIR_VARS = ["SUPABASE_JWT_SECRET", "SUPABASE_JWKS_URL"];

const FORBIDDEN_WEB_NAME = /(SERVICE_ROLE|SECRET|GEMINI|SERPAPI)/i;
const SUPABASE_URL_PATTERN = /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i;

/**
 * Classify a Supabase API key strictly by prefix or decoded JWT `role` claim.
 * NEVER returns the key or any substring of it.
 */
export function classifySupabaseKey(rawValue) {
  const val = rawValue.trim();
  if (!val) return "empty";
  if (val.startsWith("sb_secret_")) return "secret";
  if (val.startsWith("sb_publishable_")) return "publishable";
  const parts = val.split(".");
  if (parts.length === 3) {
    try {
      const payloadJson = Buffer.from(parts[1], "base64url").toString("utf8");
      const payload = JSON.parse(payloadJson);
      if (payload && payload.role === "service_role") return "legacy service_role";
      if (payload && payload.role === "anon") return "anon";
    } catch {
      return "unknown";
    }
  }
  return "unknown";
}

/**
 * Parse a .env file into a key -> boolean(isSet) map plus sanitized URL metadata.
 * Never returns raw secret values in reports.
 */
export function parseEnvContent(content) {
  const values = new Map();
  const lines = content.split(/\r?\n/);

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIndex = line.indexOf("=");
    if (eqIndex === -1) continue;
    const key = line.slice(0, eqIndex).trim();
    if (!key) continue;
    const rawValue = line.slice(eqIndex + 1).trim();
    values.set(key, rawValue);
  }

  return values;
}

function normalizeUrl(value) {
  return value.trim().replace(/\/+$/, "").toLowerCase();
}

/**
 * Build a zero-leak diagnostic report for web and api env files.
 * Accepts string contents (or null if a file is missing) so it is purely unit-testable.
 */
export function evaluateEnvFiles({ webContent, apiContent }) {
  const lines = [];
  const errors = [];

  if (webContent === null) {
    lines.push("WEB (apps/web/.env.local): MISSING");
    errors.push(
      "Missing apps/web/.env.local. Run: Copy-Item apps\\web\\.env.example apps\\web\\.env.local",
    );
  } else {
    const webValues = parseEnvContent(webContent);
    lines.push("WEB (apps/web/.env.local):");

    for (const key of webValues.keys()) {
      if (FORBIDDEN_WEB_NAME.test(key)) {
        lines.push(`  ${key}: FORBIDDEN_NAME`);
        errors.push(`Forbidden variable name in apps/web/.env.local: ${key}`);
      }
    }

    for (const name of WEB_REQUIRED_VARS) {
      const value = webValues.get(name) ?? "";
      const isSet = value.length > 0;
      lines.push(`  ${name}: ${isSet ? "SET" : "EMPTY"} (REQUIRED)`);
      if (!isSet) {
        errors.push(`Missing required web variable: ${name}`);
      }
    }

    const webSupaUrl = webValues.get("NEXT_PUBLIC_SUPABASE_URL") ?? "";
    if (webSupaUrl.length > 0) {
      const formatOk = SUPABASE_URL_PATTERN.test(webSupaUrl);
      lines.push(`  NEXT_PUBLIC_SUPABASE_URL format: ${formatOk ? "OK" : "BAD format"}`);
      if (!formatOk) {
        errors.push(
          "NEXT_PUBLIC_SUPABASE_URL has invalid format (expected https://<ref>.supabase.co)",
        );
      }
    }
  }

  lines.push("");

  if (apiContent === null) {
    lines.push("API (apps/api/.env): MISSING");
    errors.push("Missing apps/api/.env. Run: Copy-Item apps\\api\\.env.example apps\\api\\.env");
  } else {
    const apiValues = parseEnvContent(apiContent);
    lines.push("API (apps/api/.env):");

    for (const name of API_REQUIRED_VARS) {
      const value = apiValues.get(name) ?? "";
      const isSet = value.length > 0;
      lines.push(`  ${name}: ${isSet ? "SET" : "EMPTY"} (REQUIRED)`);
      if (!isSet) {
        errors.push(`Missing required API variable: ${name}`);
      }
    }

    const svcValue = apiValues.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    if (svcValue.length > 0) {
      const keyType = classifySupabaseKey(svcValue);
      lines.push(`  SUPABASE_SERVICE_ROLE_KEY type: ${keyType}`);
      if (keyType === "publishable" || keyType === "anon") {
        errors.push(
          `SUPABASE_SERVICE_ROLE_KEY has wrong key type "${keyType}" (must be secret or legacy service_role)`,
        );
      }
    }

    const jwtSecretSet = (apiValues.get("SUPABASE_JWT_SECRET") ?? "").length > 0;
    const jwksUrlSet = (apiValues.get("SUPABASE_JWKS_URL") ?? "").length > 0;
    const jwtPairSatisfied = jwtSecretSet || jwksUrlSet;

    lines.push(
      `  SUPABASE_JWT_SECRET: ${jwtSecretSet ? "SET" : "EMPTY"} (${jwksUrlSet ? "OPTIONAL" : "REQUIRED_IF_NO_JWKS"})`,
    );
    lines.push(
      `  SUPABASE_JWKS_URL: ${jwksUrlSet ? "SET" : "EMPTY"} (${jwtSecretSet ? "OPTIONAL" : "REQUIRED_IF_NO_JWT_SECRET"})`,
    );
    if (!jwtPairSatisfied) {
      errors.push("Missing required API JWT config: set SUPABASE_JWT_SECRET or SUPABASE_JWKS_URL");
    }

    const serpApiSet = (apiValues.get("SERPAPI_KEY") ?? "").length > 0;
    lines.push(`  SERPAPI_KEY: ${serpApiSet ? "SET" : "EMPTY"} (OPTIONAL)`);

    const apiSupaUrl = apiValues.get("SUPABASE_URL") ?? "";
    if (apiSupaUrl.length > 0) {
      const formatOk = SUPABASE_URL_PATTERN.test(apiSupaUrl);
      lines.push(`  SUPABASE_URL format: ${formatOk ? "OK" : "BAD format"}`);
      if (!formatOk) {
        errors.push("SUPABASE_URL has invalid format (expected https://<ref>.supabase.co)");
      }
    }

    if (webContent !== null) {
      const webSupaUrl = parseEnvContent(webContent).get("NEXT_PUBLIC_SUPABASE_URL") ?? "";
      if (webSupaUrl.length > 0 && apiSupaUrl.length > 0) {
        const match = normalizeUrl(webSupaUrl) === normalizeUrl(apiSupaUrl);
        lines.push("");
        lines.push(`SUPABASE URL match (web vs api): ${match ? "MATCH" : "MISMATCH"}`);
        if (!match) {
          errors.push("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_URL do not match");
        }
      }
    }
  }

  return {
    ok: errors.length === 0,
    report: lines.join("\n"),
    errors,
  };
}
