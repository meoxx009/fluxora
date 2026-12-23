/* eslint-disable no-console */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";

const BASE_URL = process.env.SHELL_URL ?? "http://127.0.0.1:3000";
const CAPTURE = process.env.CAPTURE_SCREENSHOTS === "1";
const SCREENSHOT_DIR = path.resolve(process.cwd(), "../../docs/screenshots");

const DEMO_ROUTES = [
  { path: "/demo", label: "Overview" },
  { path: "/demo/radar", label: "Opportunity Radar" },
  { path: "/demo/finance", label: "Finance Planner" },
  { path: "/demo/simulator", label: "Decision Simulator" },
  { path: "/demo/legal", label: "Legal & Compliance" },
  { path: "/demo/suppliers", label: "Suppliers" },
  { path: "/demo/blueprint", label: "Business Blueprint" },
];

function assert(condition, message) {
  if (!condition) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

async function launchBrowser() {
  if (process.env.CI === "true" || process.env.PW_USE_BUNDLED === "1") {
    return chromium.launch({ headless: true });
  }
  try {
    return await chromium.launch({ headless: true, channel: "chrome" });
  } catch {
    return chromium.launch({ headless: true });
  }
}

const browser = await launchBrowser();
try {
  if (CAPTURE) {
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  }

  // 1. Desktop 1440px checks across ALL 7 /demo routes
  const desk = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const dp = await desk.newPage();
  const deskErrors = [];
  dp.on("console", (m) => {
    if (m.type() === "error" || /hydrat/i.test(m.text())) deskErrors.push(m.text());
  });
  dp.on("pageerror", (e) => deskErrors.push(String(e)));

  for (const route of DEMO_ROUTES) {
    const res = await dp.goto(`${BASE_URL}${route.path}`, { waitUntil: "networkidle" });
    assert(res && res.status() === 200, `${route.path} returned ${res?.status()}`);
    await dp.evaluate(() => document.fonts.ready);
    await dp.waitForTimeout(320);

    // Always-visible DemoModeBanner + link to /signup
    const banner = dp.locator('[data-demo-banner="true"]');
    assert(await banner.isVisible(), `DemoModeBanner missing on ${route.path}`);
    const signupHref = await banner.locator('a[href="/signup"]').getAttribute("href");
    assert(signupHref === "/signup", `Signup CTA missing in banner on ${route.path}`);

    // Single h1 + active aria-current link on desktop sidebar
    const metrics = await dp.evaluate(() => ({
      h1Count: document.querySelectorAll("h1").length,
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      activeText: document.querySelector('aside a[aria-current="page"]')?.textContent?.trim() ?? "",
    }));
    assert(metrics.h1Count === 1, `${route.path} has ${metrics.h1Count} h1 elements`);
    assert(
      metrics.scrollWidth <= metrics.innerWidth,
      `${route.path} overflows horizontally at 1440px (${metrics.scrollWidth} > ${metrics.innerWidth})`,
    );
    assert(
      metrics.activeText.includes(route.label),
      `${route.path} active sidebar link mismatch: got "${metrics.activeText}", expected "${route.label}"`,
    );

    if (CAPTURE && route.path === "/demo") {
      await dp.screenshot({
        path: path.join(SCREENSHOT_DIR, "shell-v1-1440-overview.png"),
        fullPage: true,
      });
    }
    if (CAPTURE && route.path === "/demo/finance") {
      await dp.screenshot({
        path: path.join(SCREENSHOT_DIR, "shell-v1-1440-finance.png"),
      });
    }
  }
  assert(deskErrors.length === 0, `Desktop console/hydration errors: ${deskErrors.join(" | ")}`);
  console.log("Desktop 1440px (all 7 /demo routes): PASS");
  await desk.close();

  // 2. Mobile 360px drawer keyboard test (open -> focus inside -> Esc close -> focus restored)
  const mob = await browser.newContext({
    viewport: { width: 360, height: 800 },
    reducedMotion: "reduce",
  });
  const mp = await mob.newPage();
  const mobErrors = [];
  mp.on("console", (m) => {
    if (m.type() === "error" || /hydrat/i.test(m.text())) mobErrors.push(m.text());
  });
  mp.on("pageerror", (e) => mobErrors.push(String(e)));

  await mp.goto(`${BASE_URL}/demo`, { waitUntil: "networkidle" });
  await mp.evaluate(() => document.fonts.ready);
  await mp.waitForTimeout(300);

  const mobOverflow = await mp.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    bannerVisible: Boolean(document.querySelector('[data-demo-banner="true"]')),
  }));
  assert(mobOverflow.bannerVisible, "DemoModeBanner missing on mobile /demo");
  assert(
    mobOverflow.scrollWidth <= mobOverflow.innerWidth,
    `Mobile /demo overflows (${mobOverflow.scrollWidth} > ${mobOverflow.innerWidth})`,
  );

  if (CAPTURE) {
    await mp.screenshot({
      path: path.join(SCREENSHOT_DIR, "shell-v1-360-overview.png"),
      fullPage: true,
    });
  }

  // Keyboard open drawer
  const trigger = mp.locator('button[aria-label="Open workspace navigation"]');
  await trigger.focus();
  await mp.keyboard.press("Enter");
  const drawer = mp.locator('[role="dialog"]');
  await drawer.waitFor({ state: "visible" });
  await mp.waitForTimeout(250);

  const focusInside = await mp.evaluate(() => {
    const dialog = document.querySelector('[role="dialog"]');
    return Boolean(dialog && dialog.contains(document.activeElement));
  });
  assert(focusInside, "Focus did not move inside mobile navigation drawer when opened");

  if (CAPTURE) {
    await mp.screenshot({
      path: path.join(SCREENSHOT_DIR, "shell-v1-360-drawer.png"),
    });
  }

  // Esc closes drawer & restores focus to trigger
  await mp.keyboard.press("Escape");
  await drawer.waitFor({ state: "hidden" });
  await mp.waitForTimeout(150);

  const focusRestored = await mp.evaluate(
    () => document.activeElement?.getAttribute("aria-label") === "Open workspace navigation",
  );
  assert(focusRestored, "Focus was not restored to menu trigger button after Esc closed drawer");
  assert(mobErrors.length === 0, `Mobile console/hydration errors: ${mobErrors.join(" | ")}`);
  console.log("Mobile 360px drawer keyboard + reduced-motion + overflow: PASS");
  await mob.close();

  // 3. Check /signup and 404 route
  const misc = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const gp = await misc.newPage();
  const signupRes = await gp.goto(`${BASE_URL}/signup`, { waitUntil: "networkidle" });
  assert(signupRes && signupRes.status() === 200, `/signup returned ${signupRes?.status()}`);
  const notFoundRes = await gp.goto(`${BASE_URL}/does-not-exist-check`, {
    waitUntil: "networkidle",
  });
  assert(
    notFoundRes && notFoundRes.status() === 404,
    `404 route returned ${notFoundRes?.status()}`,
  );
  console.log("Misc routes (/signup 200, 404 styled page): PASS");
  await misc.close();
} finally {
  await browser.close();
}
