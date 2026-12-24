/* eslint-disable no-console */
import fs from "node:fs";
import path from "node:path";

const WEB_ROOT = path.resolve(process.cwd());
const FORBIDDEN_PUBLIC_NAME =
  /^NEXT_PUBLIC_[A-Z0-9_]*(SERVICE_ROLE|SECRET|GEMINI|SERPAPI)[A-Z0-9_]*$/;
const FORBIDDEN_SERVER_SECRET_REF = /\b(SUPABASE_SERVICE_ROLE_KEY|GEMINI_API_KEY|SERPAPI_KEY)\b/;
const PUBLIC_VAR_MATCH = /\bNEXT_PUBLIC_[A-Z0-9_]+\b/g;

const SCAN_DIRS = ["app", "components", "lib", "hooks"];
const IGNORED_FILES = new Set(["env.test.ts", "env-check.test.ts", "check-env-safety.mjs"]);
const CODE_EXT = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs"]);

function collectFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(full));
    } else if (!IGNORED_FILES.has(entry.name) && CODE_EXT.has(path.extname(entry.name))) {
      results.push(full);
    }
  }
  return results;
}

const violations = [];

// 1. Check apps/web/.env.example variable names (never read or log values)
const envExamplePath = path.join(WEB_ROOT, ".env.example");
if (fs.existsSync(envExamplePath)) {
  const lines = fs.readFileSync(envExamplePath, "utf8").split(/\r?\n/);
  lines.forEach((line, index) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) return;
    const key = trimmed.split("=", 1)[0].trim();
    if (FORBIDDEN_PUBLIC_NAME.test(key)) {
      violations.push(`.env.example:${index + 1}: forbidden NEXT_PUBLIC_ name "${key}"`);
    }
    if (FORBIDDEN_SERVER_SECRET_REF.test(key)) {
      violations.push(
        `.env.example:${index + 1}: server-only secret "${key}" must not be in web env`,
      );
    }
  });
}

// 2. Scan web source directories for forbidden NEXT_PUBLIC_ names or server secret refs
for (const subdir of SCAN_DIRS) {
  for (const file of collectFiles(path.join(WEB_ROOT, subdir))) {
    const rel = path.relative(WEB_ROOT, file).split(path.sep).join("/");
    const lines = fs.readFileSync(file, "utf8").split(/\r?\n/);
    lines.forEach((line, index) => {
      const publicMatches = line.match(PUBLIC_VAR_MATCH) ?? [];
      for (const name of publicMatches) {
        if (FORBIDDEN_PUBLIC_NAME.test(name)) {
          violations.push(`${rel}:${index + 1}: forbidden NEXT_PUBLIC_ name "${name}"`);
        }
      }
      if (FORBIDDEN_SERVER_SECRET_REF.test(line)) {
        violations.push(`${rel}:${index + 1}: server-only secret reference found in apps/web`);
      }
    });
  }
}

if (violations.length > 0) {
  console.error("Web env safety check FAILED:");
  for (const v of violations) {
    console.error(`  - ${v}`);
  }
  process.exit(1);
}

console.log("Web env safety check PASSED (0 forbidden NEXT_PUBLIC_ names or server secret refs).");
