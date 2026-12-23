import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const LOW_CONTRAST_TEXT_RE = /\btext-(?:taupe|warning|success)\b/;
const EXEMPTION_RE = /contrast-ok:/;
const ICON_TAG_RE = /<(?:[A-Z][A-Za-z0-9]*Icon|CheckCircle2|AlertTriangle|Info|Circle[A-Za-z]*)\b/;

export interface ContrastViolation {
  file: string;
  line: number;
  snippet: string;
}

export function scanSourceForLowContrastText(
  source: string,
  file = "fixture.tsx",
): ContrastViolation[] {
  const lines = source.split(/\r?\n/);
  const violations: ContrastViolation[] = [];

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i] ?? "";
    if (!LOW_CONTRAST_TEXT_RE.test(line)) continue;
    if (EXEMPTION_RE.test(line) || (i > 0 && EXEMPTION_RE.test(lines[i - 1] ?? ""))) continue;

    // Allow decorative/semantic icons (text-* sets currentColor for SVG stroke, not body text).
    const context = `${lines[i - 1] ?? ""}\n${line}`;
    if (ICON_TAG_RE.test(line) || (/aria-hidden/.test(line) && ICON_TAG_RE.test(context))) continue;

    violations.push({ file, line: i + 1, snippet: line.trim() });
  }

  return violations;
}

function collectFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      out.push(...collectFiles(full));
    } else if (/\.(?:ts|tsx|mjs)$/.test(entry)) {
      out.push(full);
    }
  }
  return out;
}

describe("small-text contrast guard", () => {
  it("flags text-taupe, text-warning, and text-success on regular text", () => {
    const sample = [
      '<p className="text-sm text-taupe">Bad</p>',
      '<span className="text-xs text-warning">Bad</span>',
      '<p className="text-sm text-success">Bad</p>',
      '<CheckCircle2 className="size-4 text-success" aria-hidden="true" />',
      "/* contrast-ok: 24px heading on white */",
      '<h2 className="text-2xl text-taupe">Allowed</h2>',
    ].join("\n");

    const found = scanSourceForLowContrastText(sample);
    expect(found.map((v) => v.line)).toEqual([1, 2, 3]);
  });

  it("finds zero unexempted low-contrast text classes in apps/web/app and apps/web/components", () => {
    const webRoot = path.resolve(process.cwd());
    const dirs = [path.join(webRoot, "app"), path.join(webRoot, "components")];
    const violations: ContrastViolation[] = [];

    for (const dir of dirs) {
      for (const file of collectFiles(dir)) {
        const rel = path.relative(webRoot, file).replace(/\\/g, "/");
        violations.push(...scanSourceForLowContrastText(readFileSync(file, "utf8"), rel));
      }
    }

    expect(
      violations,
      violations.map((v) => `${v.file}:${v.line} -> ${v.snippet}`).join("\n"),
    ).toEqual([]);
  });
});
