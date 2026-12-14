/**
 * Build the static site for https://demo.365-monitor.com/demo-acc/ and refresh dist/ (the folder to upload).
 * `bun run build:dist` — sets NEXT_BASE_PATH itself, so it works the same in PowerShell and Git Bash.
 */
import { spawnSync } from "node:child_process";
import { cpSync, rmSync } from "node:fs";

const BASE_PATH = "/demo-acc";

const build = spawnSync("bun", ["run", "build"], {
  env: { ...process.env, NEXT_BASE_PATH: BASE_PATH },
  stdio: "inherit",
});
if (build.status !== 0) process.exit(build.status ?? 1);

rmSync("dist", { recursive: true, force: true });
cpSync("out", "dist", { recursive: true });
console.log(`dist/ ready for ${BASE_PATH}/`);
