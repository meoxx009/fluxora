import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { evaluateEnvFiles } from "./env-check-core.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");
const webEnvPath = path.join(repoRoot, "apps", "web", ".env.local");
const apiEnvPath = path.join(repoRoot, "apps", "api", ".env");

const webContent = fs.existsSync(webEnvPath) ? fs.readFileSync(webEnvPath, "utf8") : null;
const apiContent = fs.existsSync(apiEnvPath) ? fs.readFileSync(apiEnvPath, "utf8") : null;

const result = evaluateEnvFiles({ webContent, apiContent });

process.stdout.write(`${result.report}\n`);

if (!result.ok) {
  process.stderr.write("\nenv:check FAILED:\n");
  for (const err of result.errors) {
    process.stderr.write(`  - ${err}\n`);
  }
  process.exit(1);
}

process.stdout.write("\nenv:check PASSED: all required variables are set and valid.\n");
