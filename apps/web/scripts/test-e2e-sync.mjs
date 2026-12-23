/* eslint-disable no-console */
/**
 * Local end-to-end Playwright verification (Stage 4.1).
 * Auto-skips when Supabase env files are absent (safe for CI without secrets).
 *
 * Tests:
 * 1. Signup/login temp user A -> consent row persisted -> create idea -> reload persists -> logout
 * 2. /app redirects unauthenticated visitor to /login
 * 3. Second temp user B cannot see user A's idea in /app or /app/ideas/[id]
 * 4. Captures 1440px and 360px screenshots (sync-v1-*.png) when CAPTURE_SCREENSHOTS=1
 * 5. Runs axe-core (color-contrast ON) on /login, /signup, /app, and one module page
 * 6. Cleans up both temp users in `finally`
 */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const WEB_URL = process.env.E2E_URL ?? "http://127.0.0.1:3000";
const CAPTURE = process.env.CAPTURE_SCREENSHOTS === "1";
const SCREENSHOT_DIR = path.resolve(process.cwd(), "../../docs/screenshots");

function readEnvFile(filePath) {
  const map = new Map();
  if (!fs.existsSync(filePath)) return map;
  for (const raw of fs.readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#") || !line.includes("=")) continue;
    const eq = line.indexOf("=");
    map.set(line.slice(0, eq).trim(), line.slice(eq + 1).trim());
  }
  return map;
}

const apiEnv = readEnvFile(path.resolve(process.cwd(), "../api/.env"));
const webEnv = readEnvFile(path.resolve(process.cwd(), ".env.local"));

const SUPABASE_URL = (process.env.SUPABASE_URL || apiEnv.get("SUPABASE_URL") || "").replace(
  /\/+$/,
  "",
);
const SERVICE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY || apiEnv.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const ANON_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || webEnv.get("NEXT_PUBLIC_SUPABASE_ANON_KEY") || "";

if (!SUPABASE_URL || !SERVICE_KEY || !ANON_KEY) {
  console.log("SKIPPED: Live Supabase env vars absent (safe for CI without secrets).");
  process.exit(0);
}

function assert(cond, msg) {
  if (!cond) throw new Error(`E2E ASSERTION FAILED: ${msg}`);
}

async function createTempUser(label) {
  const email = `fluxora-e2e-${label}-${crypto.randomUUID().slice(0, 8)}@example.invalid`;
  const password = `Fx!${crypto.randomBytes(16).toString("base64url")}`;
  const res = await fetch(`${SUPABASE_URL}/auth/v1/admin/users`, {
    method: "POST",
    headers: {
      apikey: SERVICE_KEY,
      Authorization: `Bearer ${SERVICE_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: `E2E ${label}`, consent_policy_version: "v1.0" },
    }),
  });
  assert(res.ok, `Admin create user ${label} failed with HTTP ${res.status}`);
  const body = await res.json();
  return { id: body.id, email, password };
}

async function deleteTempUser(userId) {
  await fetch(`${SUPABASE_URL}/auth/v1/admin/users/${userId}`, {
    method: "DELETE",
    headers: {
      apikey: SERVICE_KEY,
      Authorization: `Bearer ${SERVICE_KEY}`,
    },
  });
}

async function runAxe(page, routeLabel) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  console.log(
    `[AXE] ${routeLabel}: passes=${results.passes.length}, violations=${results.violations.length}, incomplete=${results.incomplete.length}`,
  );
  if (results.violations.length > 0) {
    for (const v of results.violations) {
      console.error(`  VIOLATION [${v.impact}] ${v.id}: ${v.help}`);
      for (const n of v.nodes) {
        console.error(`    - ${n.target.join(" ")}`);
      }
    }
    throw new Error(`axe violations found on ${routeLabel}`);
  }
}

const createdIds = [];
const browser = await chromium.launch({ headless: true, channel: "chrome" });

try {
  if (CAPTURE) fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

  // Unauthenticated redirect check
  const anonCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const ap = await anonCtx.newPage();
  await ap.goto(`${WEB_URL}/app`, { waitUntil: "networkidle" });
  assert(
    ap.url().includes("/login"),
    `Unauthenticated /app did not redirect to /login: ${ap.url()}`,
  );
  console.log("[E2E] Unauthenticated /app -> /login redirect: PASS");

  // Capture + axe on /login and /signup
  await runAxe(ap, "/login");
  if (CAPTURE) {
    await ap.screenshot({ path: path.join(SCREENSHOT_DIR, "sync-v1-1440-login.png") });
  }
  await ap.goto(`${WEB_URL}/signup`, { waitUntil: "networkidle" });
  await runAxe(ap, "/signup");
  if (CAPTURE) {
    await ap.screenshot({ path: path.join(SCREENSHOT_DIR, "sync-v1-1440-signup.png") });
  }
  await anonCtx.close();

  // Mobile 360px /login & /signup screenshots
  if (CAPTURE) {
    const mobAuth = await browser.newContext({ viewport: { width: 360, height: 800 } });
    const mp = await mobAuth.newPage();
    await mp.goto(`${WEB_URL}/login`, { waitUntil: "networkidle" });
    await mp.screenshot({ path: path.join(SCREENSHOT_DIR, "sync-v1-360-login.png") });
    await mp.goto(`${WEB_URL}/signup`, { waitUntil: "networkidle" });
    await mp.screenshot({ path: path.join(SCREENSHOT_DIR, "sync-v1-360-signup.png") });
    await mobAuth.close();
  }

  // Create temp users A and B (verified email so login works immediately without SMTP)
  const userA = await createTempUser("a");
  createdIds.push(userA.id);
  const userB = await createTempUser("b");
  createdIds.push(userB.id);

  // User A logs in via UI
  const ctxA = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const pA = await ctxA.newPage();
  await pA.goto(`${WEB_URL}/login`, { waitUntil: "networkidle" });
  await pA.getByLabel("Email address").fill(userA.email);
  await pA.getByLabel("Password", { exact: true }).fill(userA.password);
  await pA.getByRole("button", { name: "Log in" }).click();
  await pA.waitForURL(`${WEB_URL}/app`, { timeout: 15000 });
  await pA.waitForLoadState("networkidle");
  console.log("[E2E] User A login -> /app: PASS");

  // Confirm consent row was created automatically on /app
  const consentRes = await fetch(
    `${SUPABASE_URL}/rest/v1/consents?user_id=eq.${userA.id}&select=id,policy_version`,
    {
      headers: {
        apikey: SERVICE_KEY,
        Authorization: `Bearer ${SERVICE_KEY}`,
      },
    },
  );
  const consents = await consentRes.json();
  assert(Array.isArray(consents) && consents.length >= 1, "Consent row missing for user A");
  console.log(`[E2E] User A consent row verified (count=${consents.length}): PASS`);

  // Create an idea in UI
  const ideaTitle = "E2E Spice Tea Brand";
  await pA.getByRole("button", { name: "New idea" }).click();
  await pA.getByLabel("Idea name").fill(ideaTitle);
  await pA.getByLabel("Category").fill("Food & beverage");
  await pA.getByLabel("City").fill("Jaipur");
  await pA.getByLabel("Budget (₹)").fill("150000");
  await pA.getByRole("button", { name: "Create idea" }).click();
  await pA.getByText(ideaTitle).first().waitFor({ state: "visible", timeout: 10000 });

  // Reload and confirm persistence
  await pA.reload({ waitUntil: "networkidle" });
  assert(
    await pA.getByText(ideaTitle).first().isVisible(),
    "Created idea did not persist after reload",
  );
  console.log("[E2E] Create idea + reload persistence: PASS");

  await runAxe(pA, "/app");
  if (CAPTURE) {
    await pA.screenshot({
      path: path.join(SCREENSHOT_DIR, "sync-v1-1440-app.png"),
      fullPage: true,
    });
  }

  // Open idea overview & Finance module
  await pA.getByRole("link", { name: "Open" }).first().click();
  await pA.waitForURL(/\/app\/ideas\/[^/]+$/, { timeout: 10000 });
  const ideaUrl = pA.url();
  await pA.waitForLoadState("networkidle");
  await pA.waitForTimeout(300);
  if (CAPTURE) {
    await pA.screenshot({
      path: path.join(SCREENSHOT_DIR, "sync-v1-1440-idea-overview.png"),
      fullPage: true,
    });
  }

  await pA.goto(`${ideaUrl}/finance`, { waitUntil: "networkidle" });
  await pA.waitForTimeout(300);
  await runAxe(pA, "/app/ideas/[id]/finance");

  // Mobile 360px screenshots of /app and idea overview
  if (CAPTURE) {
    await pA.setViewportSize({ width: 360, height: 800 });
    await pA.goto(`${WEB_URL}/app`, { waitUntil: "networkidle" });
    await pA.screenshot({ path: path.join(SCREENSHOT_DIR, "sync-v1-360-app.png"), fullPage: true });
    await pA.goto(ideaUrl, { waitUntil: "networkidle" });
    await pA.waitForTimeout(300);
    await pA.screenshot({
      path: path.join(SCREENSHOT_DIR, "sync-v1-360-idea-overview.png"),
      fullPage: true,
    });
    await pA.setViewportSize({ width: 1440, height: 900 });
  }

  // Logout & verify /app redirects back to /login
  await pA.goto(`${WEB_URL}/app`, { waitUntil: "networkidle" });
  await pA.getByRole("button", { name: "Log out" }).click();
  await pA.waitForURL(/\/login/, { timeout: 10000 });
  await pA.goto(`${WEB_URL}/app`, { waitUntil: "networkidle" });
  assert(pA.url().includes("/login"), "/app still accessible after logout");
  console.log("[E2E] Logout + protected redirect: PASS");
  await ctxA.close();

  // User B logs in and verifies A's idea is invisible (list + direct URL)
  const ctxB = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const pB = await ctxB.newPage();
  await pB.goto(`${WEB_URL}/login`, { waitUntil: "networkidle" });
  await pB.getByLabel("Email address").fill(userB.email);
  await pB.getByLabel("Password", { exact: true }).fill(userB.password);
  await pB.getByRole("button", { name: "Log in" }).click();
  await pB.waitForURL(`${WEB_URL}/app`, { timeout: 15000 });
  await pB.waitForLoadState("networkidle");

  assert((await pB.getByText(ideaTitle).count()) === 0, "User B saw User A's idea in /app!");
  const directRes = await pB.goto(ideaUrl, { waitUntil: "networkidle" });
  assert(
    directRes && directRes.status() === 404,
    `User B direct idea URL returned ${directRes?.status()} instead of 404`,
  );
  console.log("[E2E] User B isolation (/app list + direct URL 404): PASS");
  await ctxB.close();

  console.log("\nALL STAGE 4 E2E CHECKS PASSED.");
} finally {
  await browser.close();
  for (const uid of createdIds) {
    await deleteTempUser(uid);
  }
  if (createdIds.length > 0) {
    console.log(`Cleaned up ${createdIds.length} temp E2E users.`);
  }
}
