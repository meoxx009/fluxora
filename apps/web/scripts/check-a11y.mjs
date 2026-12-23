/* eslint-disable no-console */
import { chromium } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const targetUrl = process.env.A11Y_URL ?? "http://127.0.0.1:3000/";
const useBundled = process.env.PW_USE_BUNDLED === "1" || process.env.CI === "true";

async function launchBrowser() {
  if (useBundled) {
    return chromium.launch({ headless: true });
  }
  try {
    return await chromium.launch({ headless: true, channel: "chrome" });
  } catch {
    return chromium.launch({ headless: true });
  }
}

function blend(fg, bg) {
  const a = fg.a;
  return {
    r: Math.round(fg.r * a + bg.r * (1 - a)),
    g: Math.round(fg.g * a + bg.g * (1 - a)),
    b: Math.round(fg.b * a + bg.b * (1 - a)),
    a: 1,
  };
}

function relLum({ r, g, b }) {
  const ch = [r, g, b].map((v) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}

function contrastRatio(c1, c2) {
  const [hi, lo] = [relLum(c1), relLum(c2)].sort((a, b) => b - a);
  return (hi + 0.05) / (lo + 0.05);
}

async function measureContrast(page, selector, label, opts = {}) {
  const loc = page.locator(selector).first();
  const count = await loc.count();
  if (count === 0) {
    console.log(`  [SKIP] ${label} (not found: ${selector})`);
    return null;
  }
  await loc.scrollIntoViewIfNeeded();
  if (opts.hover) {
    await loc.hover();
    await page.waitForTimeout(200);
  }
  const resolved = await loc.evaluate((el) => {
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    const ctx = canvas.getContext("2d");
    const toRgba = (cssColor) => {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = "rgba(0,0,0,0)";
      ctx.fillStyle = cssColor;
      ctx.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
      return { r, g, b, a: a / 255 };
    };
    const cs = window.getComputedStyle(el);
    const layers = [];
    let cur = el;
    while (cur) {
      layers.push(toRgba(window.getComputedStyle(cur).backgroundColor));
      cur = cur.parentElement;
    }
    return {
      fg: toRgba(cs.color),
      colorStr: cs.color,
      opacity: Number(cs.opacity),
      fontSize: cs.fontSize,
      layers,
    };
  });

  // Composite ancestor backgrounds from root down to element
  let bg = { r: 255, g: 255, b: 255, a: 1 };
  for (let i = resolved.layers.length - 1; i >= 0; i -= 1) {
    const parsed = resolved.layers[i];
    if (parsed && parsed.a > 0) {
      bg = blend(parsed, bg);
    }
  }
  const fgWithOpacity = { ...resolved.fg, a: resolved.fg.a * resolved.opacity };
  const effectiveFg = blend(fgWithOpacity, bg);
  const ratio = contrastRatio(effectiveFg, bg);
  console.log(
    `  ${label}: ${ratio.toFixed(2)}:1 (fg rgb(${effectiveFg.r},${effectiveFg.g},${effectiveFg.b}), opacity ${resolved.opacity}, bg rgb(${bg.r},${bg.g},${bg.b}), font ${resolved.fontSize})`,
  );
  return ratio;
}

const browser = await launchBrowser();
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.goto(targetUrl, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);

  // Scroll smoothly through the page so scroll-reveal animations settle before axe color-contrast checks.
  const totalHeight = await page.evaluate(() => document.body.scrollHeight);
  for (let y = 0; y <= totalHeight; y += 600) {
    await page.evaluate((pos) => window.scrollTo(0, pos), y);
    await page.waitForTimeout(180);
  }
  await page.waitForTimeout(550);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(150);

  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();

  console.log(`URL: ${targetUrl} (1440x900)`);
  console.log(`axe passes: ${results.passes.length}`);
  console.log(`axe violations: ${results.violations.length}`);
  console.log(`axe incomplete: ${results.incomplete.length}`);

  for (const inc of results.incomplete) {
    console.log(`  INCOMPLETE [${inc.impact}] ${inc.id}: ${inc.help} (${inc.nodes.length} nodes)`);
    for (const node of inc.nodes) {
      const reason = node.any?.[0]?.message ?? node.failureSummary ?? "no detail";
      console.log(`    - ${node.target.join(" ")} :: ${reason}`);
    }
  }
  for (const v of results.violations) {
    console.log(`  VIOLATION [${v.impact}] ${v.id}: ${v.help}`);
    for (const node of v.nodes) {
      console.log(`    - ${node.target.join(" ")} :: ${node.failureSummary}`);
    }
  }

  // Targeted contrast spot-checks for T0.5 showcase elements (no-op if absent on other routes)
  console.log("\nTargeted contrast spot-checks:");
  await measureContrast(page, '[data-provenance="sample"]', "Sample data badge (taupe)");
  await measureContrast(page, '[data-provenance="live"]', "Live badge (success tint)");
  await measureContrast(page, '[data-provenance="assumption"]', "Assumption badge");
  await measureContrast(page, '[data-demo-banner="true"] p', "Demo banner title");
  await measureContrast(
    page,
    'div[role="status"]:has-text("Contribution margin warning") p',
    "Warning banner title",
  );
  await measureContrast(
    page,
    'div[role="alert"]:has-text("Request failed") p',
    "Danger banner title",
  );
  await measureContrast(page, 'button:has-text("Try live demo")', "Secondary button (default)");
  await measureContrast(page, 'button:has-text("Try live demo")', "Secondary button (hover)", {
    hover: true,
  });
  await measureContrast(page, 'button:has-text("Ghost")', "Ghost button (default)");
  await measureContrast(page, 'button:has-text("Ghost")', "Ghost button (hover)", { hover: true });
  await measureContrast(page, 'button:has-text("Disabled")', "Disabled button (WCAG exempt)");
  await measureContrast(page, "header p.text-ink-muted", "Muted text on Linen");
  await measureContrast(page, "section.bg-cotton p.text-ink-muted", "Muted text on Cotton");

  if (results.violations.length > 0) {
    process.exitCode = 1;
  }
} finally {
  await browser.close();
}
