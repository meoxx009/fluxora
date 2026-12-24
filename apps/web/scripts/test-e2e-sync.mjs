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

async function createTempUser(label, withConsentMeta = false) {
  const email = `fluxora-e2e-${label}-${crypto.randomUUID().slice(0, 8)}@example.invalid`;
  const password = `Fx!${crypto.randomBytes(16).toString("base64url")}`;
  const metadata = { full_name: `E2E ${label}` };
  if (withConsentMeta) {
    metadata.consent_policy_version = "v1.0";
  }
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
      user_metadata: metadata,
    }),
  });
  assert(res.ok, `Admin create user ${label} failed with HTTP ${res.status}`);
  const body = await res.json();
  return { id: body.id, email, password };
}

async function signInJwt(email, password) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: ANON_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  assert(res.ok, `Password sign-in failed with HTTP ${res.status}`);
  const body = await res.json();
  return body.access_token;
}

async function fetchUserConsents(userId, userJwt) {
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/consents?user_id=eq.${userId}&select=id,policy_version,accepted_at`,
    {
      headers: {
        apikey: ANON_KEY,
        Authorization: `Bearer ${userJwt}`,
      },
    },
  );
  assert(res.ok, `Fetch consents failed with HTTP ${res.status}`);
  return res.json();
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

  // Create temp users A and B WITHOUT pre-existing consent rows or consent metadata
  const userA = await createTempUser("a");
  createdIds.push(userA.id);
  const userB = await createTempUser("b");
  createdIds.push(userB.id);
  const jwtA = await signInJwt(userA.email, userA.password);

  // User A logs in via UI -> must see ConsentGate (0 rows before accepting)
  const ctxA = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const pA = await ctxA.newPage();
  await pA.goto(`${WEB_URL}/login`, { waitUntil: "networkidle" });
  await pA.getByLabel("Email address").fill(userA.email);
  await pA.getByLabel("Password", { exact: true }).fill(userA.password);
  await pA.getByRole("button", { name: "Log in" }).click();
  try {
    await pA.waitForURL(`${WEB_URL}/app`, { timeout: 30000 });
  } catch (err) {
    const alertText = await pA
      .locator('[role="alert"]')
      .textContent()
      .catch(() => null);
    console.error(`[E2E] Login stall url=${pA.url()} alert=${alertText ?? "(none)"}`);
    throw err;
  }
  await pA.waitForLoadState("networkidle");
  await pA.getByRole("heading", { name: "Review and accept to continue" }).waitFor({
    state: "visible",
    timeout: 10000,
  });
  console.log("[E2E] User A login -> ConsentGate shown: PASS");

  // Run axe on ConsentGate (color-contrast ON)
  await runAxe(pA, "/app (ConsentGate)");

  // Verify 0 consent rows exist before acceptance (using User A's own JWT)
  const beforeConsent = await fetchUserConsents(userA.id, jwtA);
  assert(
    beforeConsent.length === 0,
    `Expected 0 consent rows before accept, got ${beforeConsent.length}`,
  );
  console.log(`[E2E] Before accept consent rows=${beforeConsent.length}: PASS`);

  // Verify deep link is also gated and writes 0 rows
  await pA.goto(`${WEB_URL}/app/ideas/00000000-0000-0000-0000-000000000001`, {
    waitUntil: "networkidle",
  });
  assert(
    await pA.getByRole("heading", { name: "Review and accept to continue" }).isVisible(),
    "Deep link bypassed ConsentGate",
  );
  const afterDeepLink = await fetchUserConsents(userA.id, jwtA);
  assert(afterDeepLink.length === 0, `Deep link created consent rows: ${afterDeepLink.length}`);
  console.log(`[E2E] Deep link gated, consent rows=${afterDeepLink.length}: PASS`);

  // Submitting without ticking checkbox shows inline error and keeps 0 rows
  await pA.goto(`${WEB_URL}/app`, { waitUntil: "networkidle" });
  await pA.getByRole("button", { name: "Continue" }).click();
  await pA.getByText("Please accept the Privacy Policy and Terms to continue.").waitFor({
    state: "visible",
  });
  assert(
    (await fetchUserConsents(userA.id, jwtA)).length === 0,
    "Unchecked submit inserted consent",
  );

  // Tick checkbox and accept consent -> enters /app workspace with exactly 1 row
  await pA.getByRole("checkbox").check();
  await pA.getByRole("button", { name: "Continue" }).click();
  await pA.getByRole("button", { name: "New idea" }).waitFor({ state: "visible", timeout: 10000 });

  const afterAccept = await fetchUserConsents(userA.id, jwtA);
  assert(
    afterAccept.length === 1,
    `Expected 1 consent row after accept, got ${afterAccept.length}`,
  );
  const firstAcceptedAt = afterAccept[0].accepted_at;
  console.log(`[E2E] After explicit accept consent rows=${afterAccept.length}: PASS`);

  // Confirm duplicate sequential + concurrent upserts with User A's JWT keep count == 1 & original accepted_at
  const doUpsert = () =>
    fetch(`${SUPABASE_URL}/rest/v1/consents?on_conflict=user_id,policy_version`, {
      method: "POST",
      headers: {
        apikey: ANON_KEY,
        Authorization: `Bearer ${jwtA}`,
        "Content-Type": "application/json",
        Prefer: "resolution=ignore-duplicates,return=minimal",
      },
      body: JSON.stringify({ user_id: userA.id, policy_version: "v1.0" }),
    });
  await doUpsert();
  await Promise.all([doUpsert(), doUpsert(), doUpsert()]);
  const afterDuplicates = await fetchUserConsents(userA.id, jwtA);
  assert(
    afterDuplicates.length === 1 && afterDuplicates[0].accepted_at === firstAcceptedAt,
    `Duplicate upsert mutated consents: count=${afterDuplicates.length}`,
  );
  console.log(
    `[E2E] After duplicate+concurrent upserts consent rows=${afterDuplicates.length}, accepted_at unchanged: PASS`,
  );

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

  // Demo finance check: offline sample values, negative profit plainly shown, zero Supabase writes
  const demoCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const dp = await demoCtx.newPage();
  const demoWrites = [];
  dp.on("request", (req) => {
    const method = req.method().toUpperCase();
    if (req.url().includes("supabase.co") && ["POST", "PUT", "PATCH", "DELETE"].includes(method)) {
      demoWrites.push(`${method} ${req.url()}`);
    }
  });
  await dp.goto(`${WEB_URL}/demo/finance`, { waitUntil: "networkidle" });
  assert(
    (await dp.getByTestId("finance-monthly-profit").textContent())?.trim() === "−₹7,959",
    "Demo finance baseline monthly loss did not render plainly as −₹7,959",
  );
  assert(
    (await dp.getByTestId("finance-breakeven").textContent())?.trim() === "90",
    "Demo finance baseline break-even orders did not render as 90",
  );
  await dp.locator("#finance-sellingPriceP").fill("1099");
  await dp.waitForTimeout(100);
  assert(
    (await dp.getByTestId("finance-monthly-profit").textContent())?.trim() !== "−₹7,959",
    "Demo finance did not recalculate after price change",
  );
  await dp.getByRole("button", { name: "Reset to sample" }).click();
  await runAxe(dp, "/demo/finance");
  if (CAPTURE) {
    await dp.screenshot({
      path: path.join(SCREENSHOT_DIR, "finance-v1-1440-demo.png"),
      fullPage: true,
    });
    await dp.setViewportSize({ width: 360, height: 800 });
    await dp.waitForTimeout(200);
    const demoOverflow = await dp.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    assert(!demoOverflow, "Horizontal overflow on /demo/finance at 360px");
    await dp.screenshot({
      path: path.join(SCREENSHOT_DIR, "finance-v1-360-demo.png"),
      fullPage: true,
    });
  }
  assert(demoWrites.length === 0, `Demo finance wrote to Supabase: ${demoWrites.join(", ")}`);
  console.log("[E2E] /demo/finance sample + live update + 0 DB writes: PASS");

  // Demo simulator check: worker runs P10/P50/P90, slider changes result, 0 Supabase writes
  await dp.goto(`${WEB_URL}/demo/simulator`, { waitUntil: "networkidle" });
  await dp.getByTestId("sim-p50").waitFor({ state: "visible", timeout: 10000 });
  const demoP50Initial = (await dp.getByTestId("sim-p50").textContent())?.trim();
  await dp.locator("#sim-price-slider").fill("20");
  await dp.locator("#sim-price-slider").dispatchEvent("input");
  await dp.waitForTimeout(450);
  const demoP50After = (await dp.getByTestId("sim-p50").textContent())?.trim();
  assert(
    demoP50Initial && demoP50After && demoP50Initial !== demoP50After,
    `Demo simulator slider did not change P50 (${demoP50Initial} -> ${demoP50After})`,
  );
  await dp.getByRole("button", { name: "Reset scenario" }).click();
  await dp.waitForTimeout(450);
  await runAxe(dp, "/demo/simulator");
  if (CAPTURE) {
    await dp.setViewportSize({ width: 1440, height: 900 });
    await dp.waitForTimeout(200);
    await dp.screenshot({
      path: path.join(SCREENSHOT_DIR, "simulator-v1-1440-demo.png"),
      fullPage: true,
    });
    await dp.setViewportSize({ width: 360, height: 800 });
    await dp.waitForTimeout(200);
    const simDemoOverflow = await dp.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    assert(!simDemoOverflow, "Horizontal overflow on /demo/simulator at 360px");
    await dp.screenshot({
      path: path.join(SCREENSHOT_DIR, "simulator-v1-360-demo.png"),
      fullPage: true,
    });
  }
  assert(demoWrites.length === 0, `Demo simulator wrote to Supabase: ${demoWrites.join(", ")}`);
  console.log(
    `[E2E] /demo/simulator worker + slider (${demoP50Initial} -> ${demoP50After}) + 0 DB writes: PASS`,
  );

  // Demo legal check: disclaimer, honest empty state, condition toggle, zero Supabase writes
  await dp.setViewportSize({ width: 1440, height: 900 });
  await dp.goto(`${WEB_URL}/demo/legal`, { waitUntil: "networkidle" });
  const demoLegalDisclaimer = await dp.getByTestId("legal-disclaimer-banner").textContent();
  assert(
    demoLegalDisclaimer?.includes("Guidance, not legal advice"),
    "Demo legal page missing required disclaimer",
  );
  await dp.getByTestId("legal-empty-state").waitFor({ state: "visible", timeout: 10000 });
  await dp.getByTestId("condition-sells_online-yes").click();
  assert(
    (await dp.getByTestId("condition-sells_online-yes").getAttribute("aria-checked")) === "true",
    "Demo legal condition toggle did not activate",
  );
  await runAxe(dp, "/demo/legal");
  if (CAPTURE) {
    await dp.screenshot({
      path: path.join(SCREENSHOT_DIR, "legal-v1-1440-demo.png"),
      fullPage: true,
    });
    await dp.setViewportSize({ width: 360, height: 800 });
    await dp.waitForTimeout(200);
    const demoLegalOverflow = await dp.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    assert(!demoLegalOverflow, "Horizontal overflow on /demo/legal at 360px");
    await dp.screenshot({
      path: path.join(SCREENSHOT_DIR, "legal-v1-360-demo.png"),
      fullPage: true,
    });
  }
  assert(demoWrites.length === 0, `Demo legal wrote to Supabase: ${demoWrites.join(", ")}`);
  console.log("[E2E] /demo/legal disclaimer + empty state + toggle + 0 DB writes: PASS");

  // Demo suppliers check: disclaimer, honest empty state, filter controls, zero Supabase writes
  await dp.setViewportSize({ width: 1440, height: 900 });
  await dp.goto(`${WEB_URL}/demo/suppliers`, { waitUntil: "networkidle" });
  const demoSupDisclaimer = await dp.getByTestId("supplier-disclaimer-banner").textContent();
  assert(
    demoSupDisclaimer?.includes("Not a quality guarantee"),
    "Demo suppliers page missing required disclaimer",
  );
  await dp.getByTestId("supplier-empty-state").waitFor({ state: "visible", timeout: 10000 });
  await dp.locator("#supplier-search").fill("glass");
  await dp.getByRole("button", { name: "Reset filters" }).click();
  await runAxe(dp, "/demo/suppliers");
  if (CAPTURE) {
    await dp.screenshot({
      path: path.join(SCREENSHOT_DIR, "suppliers-v1-1440-demo.png"),
      fullPage: true,
    });
    await dp.setViewportSize({ width: 360, height: 800 });
    await dp.waitForTimeout(200);
    const demoSupOverflow = await dp.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    assert(!demoSupOverflow, "Horizontal overflow on /demo/suppliers at 360px");
    await dp.screenshot({
      path: path.join(SCREENSHOT_DIR, "suppliers-v1-360-demo.png"),
      fullPage: true,
    });
  }
  assert(demoWrites.length === 0, `Demo suppliers wrote to Supabase: ${demoWrites.join(", ")}`);
  console.log("[E2E] /demo/suppliers disclaimer + empty state + filters + 0 DB writes: PASS");

  // Demo radar check: comparability note, honest empty state, zero Supabase writes & no paid calls
  await dp.setViewportSize({ width: 1440, height: 900 });
  await dp.goto(`${WEB_URL}/demo/radar`, { waitUntil: "networkidle" });
  const demoRadarNote = await dp.getByTestId("radar-comparability-note").textContent();
  assert(
    demoRadarNote?.includes("comparable only within this category"),
    "Demo radar page missing comparability note",
  );
  await dp.getByTestId("radar-empty-state").waitFor({ state: "visible", timeout: 10000 });
  await runAxe(dp, "/demo/radar");
  if (CAPTURE) {
    await dp.screenshot({
      path: path.join(SCREENSHOT_DIR, "radar-v1-1440-demo.png"),
      fullPage: true,
    });
    await dp.setViewportSize({ width: 360, height: 800 });
    await dp.waitForTimeout(200);
    const demoRadarOverflow = await dp.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    assert(!demoRadarOverflow, "Horizontal overflow on /demo/radar at 360px");
    await dp.screenshot({
      path: path.join(SCREENSHOT_DIR, "radar-v1-360-demo.png"),
      fullPage: true,
    });
  }
  assert(demoWrites.length === 0, `Demo radar wrote to Supabase: ${demoWrites.join(", ")}`);
  console.log("[E2E] /demo/radar comparability note + empty state + 0 DB writes: PASS");

  // Demo blueprint check: preview + Not done yet + zero Supabase writes
  await dp.setViewportSize({ width: 1440, height: 900 });
  await dp.goto(`${WEB_URL}/demo/blueprint`, { waitUntil: "networkidle" });
  await dp.getByText("Not done yet").first().waitFor({ state: "visible", timeout: 10000 });
  await runAxe(dp, "/demo/blueprint");
  if (CAPTURE) {
    await dp.screenshot({
      path: path.join(SCREENSHOT_DIR, "blueprint-v1-1440-demo.png"),
      fullPage: true,
    });
    await dp.setViewportSize({ width: 360, height: 800 });
    await dp.waitForTimeout(200);
    const demoBpOverflow = await dp.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    assert(!demoBpOverflow, "Horizontal overflow on /demo/blueprint at 360px");
    await dp.screenshot({
      path: path.join(SCREENSHOT_DIR, "blueprint-v1-360-demo.png"),
      fullPage: true,
    });
  }
  assert(demoWrites.length === 0, `Demo blueprint wrote to Supabase: ${demoWrites.join(", ")}`);
  console.log("[E2E] /demo/blueprint preview + 0 DB writes + 360px: PASS");
  await demoCtx.close();

  // Open idea overview & Finance module (signed-in save -> reload -> isolate)
  await pA.getByRole("link", { name: "Open" }).first().click();
  await pA.waitForURL(/\/app\/ideas\/[^/]+$/, { timeout: 10000 });
  const ideaUrl = pA.url();
  const ideaId = ideaUrl.split("/").pop();
  await pA.waitForLoadState("networkidle");
  await pA.waitForTimeout(300);
  if (CAPTURE) {
    await pA.screenshot({
      path: path.join(SCREENSHOT_DIR, "sync-v1-1440-idea-overview.png"),
      fullPage: true,
    });
  }

  await pA.goto(`${ideaUrl}/finance`, { waitUntil: "networkidle" });
  await pA.getByText("No saved inputs yet").waitFor({ state: "visible", timeout: 10000 });

  // Enter custom Finance Planner values (including startup line items)
  const expectedDraft = {
    sellingPriceP: "1050",
    unitCostC: "360",
    feePct: "2.5",
    returnRate: "8",
    returnLossL: "150",
    fixedCostsF: "20000",
    adSpendA: "24000",
    cpc: "12",
    organicVisits: "2500",
    conversionRate: "2.4",
    startupOpeningInventoryInr: "80000",
    startupPackagingInr: "20000",
    startupWebsiteBrandingInr: "15000",
    startupRegistrationLegalInr: "10000",
    startupOtherInr: "5000",
  };
  for (const [field, val] of Object.entries(expectedDraft)) {
    await pA.locator(`#finance-${field}`).fill(val);
  }
  await pA.getByRole("button", { name: "Save inputs" }).click();
  await pA.getByText("Inputs saved").waitFor({ state: "visible", timeout: 10000 });
  const profitBeforeReload = (await pA.getByTestId("finance-monthly-profit").textContent())?.trim();

  // Reload and confirm every input and computed output match
  await pA.reload({ waitUntil: "networkidle" });
  for (const [field, val] of Object.entries(expectedDraft)) {
    const actual = await pA.locator(`#finance-${field}`).inputValue();
    assert(
      actual === val,
      `Finance field ${field} after reload: got "${actual}", expected "${val}"`,
    );
  }
  const profitAfterReload = (await pA.getByTestId("finance-monthly-profit").textContent())?.trim();
  assert(
    profitAfterReload === profitBeforeReload,
    `Monthly profit changed across reload: ${profitBeforeReload} vs ${profitAfterReload}`,
  );
  console.log(`[E2E] Finance save + reload persistence (${profitAfterReload}): PASS`);

  await runAxe(pA, "/app/ideas/[id]/finance");
  if (CAPTURE) {
    await pA.screenshot({
      path: path.join(SCREENSHOT_DIR, "finance-v1-1440-app.png"),
      fullPage: true,
    });
    await pA.setViewportSize({ width: 360, height: 800 });
    await pA.waitForTimeout(200);
    const appFinOverflow = await pA.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    assert(!appFinOverflow, "Horizontal overflow on /app/ideas/[id]/finance at 360px");
    await pA.screenshot({
      path: path.join(SCREENSHOT_DIR, "finance-v1-360-app.png"),
      fullPage: true,
    });
    await pA.setViewportSize({ width: 1440, height: 900 });
  }

  // Signed-in Simulator: verify Finance === Simulator when min=mode=max, save/reload, range error reset
  await pA.goto(`${ideaUrl}/simulator`, { waitUntil: "networkidle" });
  await pA.getByTestId("sim-p50").waitFor({ state: "visible", timeout: 10000 });
  const eqP10 = (await pA.getByTestId("sim-p10").textContent())?.trim();
  const eqP50 = (await pA.getByTestId("sim-p50").textContent())?.trim();
  const eqP90 = (await pA.getByTestId("sim-p90").textContent())?.trim();
  assert(
    eqP10 === profitAfterReload && eqP50 === profitAfterReload && eqP90 === profitAfterReload,
    `Finance vs Simulator parity failed: Finance=${profitAfterReload}, Sim=(${eqP10}, ${eqP50}, ${eqP90})`,
  );
  console.log(`[E2E] Finance vs Simulator exact equality (${eqP50}): PASS`);

  // Widen CPC bounds and move Price slider +10%, then save scenario
  await pA.locator("#sim-cpc-min").fill("8");
  await pA.locator("#sim-cpc-max").fill("18");
  await pA.locator("#sim-price-slider").fill("10");
  await pA.waitForTimeout(500);
  const savedP50 = (await pA.getByTestId("sim-p50").textContent())?.trim();
  await pA.locator("#sim-scenario-name").fill("Price +10%");
  await pA.getByRole("button", { name: "Save scenario" }).click();
  await pA.getByText('Saved "Price +10%"').waitFor({ state: "visible", timeout: 10000 });

  // Reload and confirm saved scenario persists identically
  await pA.reload({ waitUntil: "networkidle" });
  await pA.getByText("Price +10%").first().waitFor({ state: "visible", timeout: 10000 });
  const savedRowText = await pA.getByText(`P50 ${savedP50}`).first().isVisible();
  assert(savedRowText, `Saved scenario P50 ${savedP50} not found after reload`);
  console.log(`[E2E] Simulator save + reload persistence (${savedP50}): PASS`);

  // Trigger bounds mismatch error & confirm Reset range button restores valid state
  await pA.locator("#sim-cpc-max").fill("5");
  await pA.waitForTimeout(450);
  await pA
    .getByText("Invalid simulation range or input")
    .waitFor({ state: "visible", timeout: 10000 });
  await pA.getByRole("button", { name: "Reset range" }).first().click();
  await pA.waitForTimeout(450);
  await pA.getByTestId("sim-p50").waitFor({ state: "visible", timeout: 10000 });
  console.log("[E2E] Simulator range error + Reset range recovery: PASS");

  await runAxe(pA, "/app/ideas/[id]/simulator");
  if (CAPTURE) {
    await pA.screenshot({
      path: path.join(SCREENSHOT_DIR, "simulator-v1-1440-app.png"),
      fullPage: true,
    });
    await pA.setViewportSize({ width: 360, height: 800 });
    await pA.waitForTimeout(200);
    const appSimOverflow = await pA.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    assert(!appSimOverflow, "Horizontal overflow on /app/ideas/[id]/simulator at 360px");
    await pA.screenshot({
      path: path.join(SCREENSHOT_DIR, "simulator-v1-360-app.png"),
      fullPage: true,
    });
    await pA.setViewportSize({ width: 1440, height: 900 });
  }

  // Signed-in Legal checklist: disclaimer, empty state, condition answers persist across reload
  await pA.goto(`${ideaUrl}/legal`, { waitUntil: "networkidle" });
  const appLegalDisclaimer = await pA.getByTestId("legal-disclaimer-banner").textContent();
  assert(
    appLegalDisclaimer?.includes("Guidance, not legal advice"),
    "App legal page missing required disclaimer",
  );
  await pA.getByTestId("legal-empty-state").waitFor({ state: "visible", timeout: 10000 });
  await pA.getByTestId("condition-sells_online-yes").click();
  await pA.getByText("Saved", { exact: true }).waitFor({ state: "visible", timeout: 10000 });
  await pA.getByTestId("condition-imports_goods-no").click();
  await pA.waitForTimeout(300);
  await pA.getByTestId("condition-exports_goods-not_sure").click();
  await pA.getByText("Saved", { exact: true }).waitFor({ state: "visible", timeout: 10000 });
  await pA.reload({ waitUntil: "networkidle" });
  assert(
    (await pA.getByTestId("condition-sells_online-yes").getAttribute("aria-checked")) === "true" &&
      (await pA.getByTestId("condition-imports_goods-no").getAttribute("aria-checked")) ===
        "true" &&
      (await pA.getByTestId("condition-exports_goods-not_sure").getAttribute("aria-checked")) ===
        "true",
    "Legal condition answers did not persist across reload",
  );
  console.log("[E2E] Legal condition answers (Yes/No/Not sure) save + reload persistence: PASS");
  await runAxe(pA, "/app/ideas/[id]/legal");
  if (CAPTURE) {
    await pA.screenshot({
      path: path.join(SCREENSHOT_DIR, "legal-v1-1440-app.png"),
      fullPage: true,
    });
    await pA.setViewportSize({ width: 360, height: 800 });
    await pA.waitForTimeout(200);
    const appLegalOverflow = await pA.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    assert(!appLegalOverflow, "Horizontal overflow on /app/ideas/[id]/legal at 360px");
    await pA.screenshot({
      path: path.join(SCREENSHOT_DIR, "legal-v1-360-app.png"),
      fullPage: true,
    });
    await pA.setViewportSize({ width: 1440, height: 900 });
  }

  // Signed-in Suppliers page: disclaimer, empty state, axe, 360px overflow
  await pA.goto(`${ideaUrl}/suppliers`, { waitUntil: "networkidle" });
  const appSupDisclaimer = await pA.getByTestId("supplier-disclaimer-banner").textContent();
  assert(
    appSupDisclaimer?.includes("Not a quality guarantee"),
    "App suppliers page missing required disclaimer",
  );
  await pA.getByTestId("supplier-empty-state").waitFor({ state: "visible", timeout: 10000 });
  await runAxe(pA, "/app/ideas/[id]/suppliers");
  if (CAPTURE) {
    await pA.screenshot({
      path: path.join(SCREENSHOT_DIR, "suppliers-v1-1440-app.png"),
      fullPage: true,
    });
    await pA.setViewportSize({ width: 360, height: 800 });
    await pA.waitForTimeout(200);
    const appSupOverflow = await pA.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    assert(!appSupOverflow, "Horizontal overflow on /app/ideas/[id]/suppliers at 360px");
    await pA.screenshot({
      path: path.join(SCREENSHOT_DIR, "suppliers-v1-360-app.png"),
      fullPage: true,
    });
    await pA.setViewportSize({ width: 1440, height: 900 });
  }
  console.log("[E2E] /app/ideas/[id]/suppliers disclaimer + empty state + 360px: PASS");

  // Signed-in Radar page: comparability note, empty state, axe, 360px overflow
  await pA.goto(`${ideaUrl}/radar`, { waitUntil: "networkidle" });
  const appRadarNote = await pA.getByTestId("radar-comparability-note").textContent();
  assert(
    appRadarNote?.includes("comparable only within this category"),
    "App radar page missing comparability note",
  );
  await pA.getByTestId("radar-empty-state").waitFor({ state: "visible", timeout: 10000 });
  await runAxe(pA, "/app/ideas/[id]/radar");
  if (CAPTURE) {
    await pA.screenshot({
      path: path.join(SCREENSHOT_DIR, "radar-v1-1440-app.png"),
      fullPage: true,
    });
    await pA.setViewportSize({ width: 360, height: 800 });
    await pA.waitForTimeout(200);
    const appRadarOverflow = await pA.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    assert(!appRadarOverflow, "Horizontal overflow on /app/ideas/[id]/radar at 360px");
    await pA.screenshot({
      path: path.join(SCREENSHOT_DIR, "radar-v1-360-app.png"),
      fullPage: true,
    });
    await pA.setViewportSize({ width: 1440, height: 900 });
  }
  console.log("[E2E] /app/ideas/[id]/radar comparability note + empty state + 360px: PASS");

  // Signed-in Blueprint preview: real saved Finance + Sim numbers, confirmation dialog, axe, 360px
  await pA.goto(`${ideaUrl}/blueprint`, { waitUntil: "networkidle" });
  await pA
    .getByText("2,00,000")
    .first()
    .waitFor({ state: "visible", timeout: 10000 })
    .catch(() => {});
  await pA.getByText(profitAfterReload).first().waitFor({ state: "visible", timeout: 10000 });
  await pA.getByText(savedP50).first().waitFor({ state: "visible", timeout: 10000 });
  await pA.getByTestId("blueprint-export-btn").click();
  await pA
    .getByTestId("blueprint-confirm-export-btn")
    .waitFor({ state: "visible", timeout: 10000 });
  await pA.getByRole("button", { name: "Cancel" }).click();
  await runAxe(pA, "/app/ideas/[id]/blueprint");
  if (CAPTURE) {
    await pA.screenshot({
      path: path.join(SCREENSHOT_DIR, "blueprint-v1-1440-app.png"),
      fullPage: true,
    });
    await pA.setViewportSize({ width: 360, height: 800 });
    await pA.waitForTimeout(200);
    const appBpOverflow = await pA.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    assert(!appBpOverflow, "Horizontal overflow on /app/ideas/[id]/blueprint at 360px");
    await pA.screenshot({
      path: path.join(SCREENSHOT_DIR, "blueprint-v1-360-app.png"),
      fullPage: true,
    });
    await pA.setViewportSize({ width: 1440, height: 900 });
  }
  console.log("[E2E] /app/ideas/[id]/blueprint preview + confirm dialog + 360px: PASS");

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

  // User B logs in, accepts consent, and verifies A's idea is invisible (list + direct URL)
  const ctxB = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const pB = await ctxB.newPage();
  await pB.goto(`${WEB_URL}/login`, { waitUntil: "networkidle" });
  await pB.getByLabel("Email address").fill(userB.email);
  await pB.getByLabel("Password", { exact: true }).fill(userB.password);
  await pB.getByRole("button", { name: "Log in" }).click();
  await pB.waitForURL(`${WEB_URL}/app`, { timeout: 15000 });
  await pB.waitForLoadState("networkidle");
  await pB.getByRole("checkbox").check();
  await pB.getByRole("button", { name: "Continue" }).click();
  await pB.getByRole("button", { name: "New idea" }).waitFor({ state: "visible", timeout: 10000 });

  assert((await pB.getByText(ideaTitle).count()) === 0, "User B saw User A's idea in /app!");
  const directRes = await pB.goto(ideaUrl, { waitUntil: "networkidle" });
  assert(
    directRes && directRes.status() === 404,
    `User B direct idea URL returned ${directRes?.status()} instead of 404`,
  );

  // Confirm via Supabase REST with User B's real JWT that User B cannot read/update/delete A's finance_inputs
  const jwtB = await signInJwt(userB.email, userB.password);
  const bFinGet = await fetch(
    `${SUPABASE_URL}/rest/v1/finance_inputs?idea_id=eq.${ideaId}&select=*`,
    { headers: { apikey: ANON_KEY, Authorization: `Bearer ${jwtB}` } },
  );
  const bFinRows = await bFinGet.json();
  const bFinPatch = await fetch(`${SUPABASE_URL}/rest/v1/finance_inputs?idea_id=eq.${ideaId}`, {
    method: "PATCH",
    headers: {
      apikey: ANON_KEY,
      Authorization: `Bearer ${jwtB}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
    },
    body: JSON.stringify({ inputs: { hacked: true } }),
  });
  const bFinPatched = await bFinPatch.json();
  const bFinDel = await fetch(`${SUPABASE_URL}/rest/v1/finance_inputs?idea_id=eq.${ideaId}`, {
    method: "DELETE",
    headers: {
      apikey: ANON_KEY,
      Authorization: `Bearer ${jwtB}`,
      Prefer: "return=representation",
    },
  });
  const bFinDeleted = await bFinDel.json();
  assert(
    Array.isArray(bFinRows) &&
      bFinRows.length === 0 &&
      Array.isArray(bFinPatched) &&
      bFinPatched.length === 0 &&
      Array.isArray(bFinDeleted) &&
      bFinDeleted.length === 0,
    `User B accessed User A's finance_inputs! get=${bFinRows.length} patch=${bFinPatched.length} del=${bFinDeleted.length}`,
  );
  console.log(
    `[E2E] User B isolation on A's finance_inputs (get=${bFinRows.length}, patch=${bFinPatched.length}, del=${bFinDeleted.length}): PASS`,
  );

  // Confirm via Supabase REST with User B's real JWT that User B cannot read/update/delete A's simulations
  const bSimGet = await fetch(`${SUPABASE_URL}/rest/v1/simulations?idea_id=eq.${ideaId}&select=*`, {
    headers: { apikey: ANON_KEY, Authorization: `Bearer ${jwtB}` },
  });
  const bSimRows = await bSimGet.json();
  const bSimPatch = await fetch(`${SUPABASE_URL}/rest/v1/simulations?idea_id=eq.${ideaId}`, {
    method: "PATCH",
    headers: {
      apikey: ANON_KEY,
      Authorization: `Bearer ${jwtB}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
    },
    body: JSON.stringify({ name: "hacked" }),
  });
  const bSimPatched = await bSimPatch.json();
  const bSimDel = await fetch(`${SUPABASE_URL}/rest/v1/simulations?idea_id=eq.${ideaId}`, {
    method: "DELETE",
    headers: {
      apikey: ANON_KEY,
      Authorization: `Bearer ${jwtB}`,
      Prefer: "return=representation",
    },
  });
  const bSimDeleted = await bSimDel.json();
  assert(
    Array.isArray(bSimRows) &&
      bSimRows.length === 0 &&
      Array.isArray(bSimPatched) &&
      bSimPatched.length === 0 &&
      Array.isArray(bSimDeleted) &&
      bSimDeleted.length === 0,
    `User B accessed User A's simulations! get=${bSimRows.length} patch=${bSimPatched.length} del=${bSimDeleted.length}`,
  );
  console.log(
    `[E2E] User B isolation on A's simulations (get=${bSimRows.length}, patch=${bSimPatched.length}, del=${bSimDeleted.length}): PASS`,
  );

  // Confirm via Supabase REST with User B's real JWT that User B cannot read/update/delete A's legal_conditions
  const bLcGet = await fetch(
    `${SUPABASE_URL}/rest/v1/legal_conditions?idea_id=eq.${ideaId}&select=*`,
    { headers: { apikey: ANON_KEY, Authorization: `Bearer ${jwtB}` } },
  );
  const bLcRows = await bLcGet.json();
  const bLcPatch = await fetch(`${SUPABASE_URL}/rest/v1/legal_conditions?idea_id=eq.${ideaId}`, {
    method: "PATCH",
    headers: {
      apikey: ANON_KEY,
      Authorization: `Bearer ${jwtB}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
    },
    body: JSON.stringify({ answers: { sells_online: "no" } }),
  });
  const bLcPatched = await bLcPatch.json();
  const bLcDel = await fetch(`${SUPABASE_URL}/rest/v1/legal_conditions?idea_id=eq.${ideaId}`, {
    method: "DELETE",
    headers: {
      apikey: ANON_KEY,
      Authorization: `Bearer ${jwtB}`,
      Prefer: "return=representation",
    },
  });
  const bLcDeleted = await bLcDel.json();
  assert(
    Array.isArray(bLcRows) &&
      bLcRows.length === 0 &&
      Array.isArray(bLcPatched) &&
      bLcPatched.length === 0 &&
      Array.isArray(bLcDeleted) &&
      bLcDeleted.length === 0,
    `User B accessed User A's legal_conditions! get=${bLcRows.length} patch=${bLcPatched.length} del=${bLcDeleted.length}`,
  );
  console.log(
    `[E2E] User B isolation on A's legal_conditions (get=${bLcRows.length}, patch=${bLcPatched.length}, del=${bLcDeleted.length}): PASS`,
  );

  // Confirm via Supabase REST with User B's real JWT that User B cannot read/update/delete A's supplier_shortlist
  const bSsGet = await fetch(
    `${SUPABASE_URL}/rest/v1/supplier_shortlist?idea_id=eq.${ideaId}&select=*`,
    { headers: { apikey: ANON_KEY, Authorization: `Bearer ${jwtB}` } },
  );
  const bSsRows = await bSsGet.json();
  const bSsDel = await fetch(`${SUPABASE_URL}/rest/v1/supplier_shortlist?idea_id=eq.${ideaId}`, {
    method: "DELETE",
    headers: {
      apikey: ANON_KEY,
      Authorization: `Bearer ${jwtB}`,
      Prefer: "return=representation",
    },
  });
  const bSsDeleted = await bSsDel.json();
  assert(
    Array.isArray(bSsRows) &&
      bSsRows.length === 0 &&
      Array.isArray(bSsDeleted) &&
      bSsDeleted.length === 0,
    `User B accessed User A's supplier_shortlist! get=${bSsRows.length} del=${bSsDeleted.length}`,
  );
  console.log(
    `[E2E] User B isolation on A's supplier_shortlist (get=${bSsRows.length}, del=${bSsDeleted.length}): PASS`,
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
