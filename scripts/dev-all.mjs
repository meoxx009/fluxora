/* eslint-disable no-console */
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");
const apiDir = path.join(repoRoot, "apps", "api");
const isWin = process.platform === "win32";

const pythonBin = isWin
  ? path.join(apiDir, ".venv", "Scripts", "python.exe")
  : path.join(apiDir, ".venv", "bin", "python");

const webProc = spawn(isWin ? "pnpm.cmd" : "pnpm", ["--filter", "@fluxora/web", "dev"], {
  cwd: repoRoot,
  stdio: "inherit",
  shell: isWin,
});

const apiProc = spawn(pythonBin, ["-m", "uvicorn", "main:app", "--reload", "--port", "8000"], {
  cwd: apiDir,
  stdio: "inherit",
  shell: false,
});

function shutdown() {
  for (const child of [webProc, apiProc]) {
    if (!child.killed) {
      child.kill("SIGTERM");
    }
  }
}

process.on("SIGINT", () => {
  shutdown();
  process.exit(0);
});
process.on("SIGTERM", () => {
  shutdown();
  process.exit(0);
});

webProc.on("exit", (code) => {
  if (code && code !== 0) {
    shutdown();
    process.exit(code);
  }
});

apiProc.on("exit", (code) => {
  if (code && code !== 0) {
    shutdown();
    process.exit(code);
  }
});
