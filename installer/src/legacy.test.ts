import { expect, test } from "bun:test";
import { join } from "node:path";

const script = join(import.meta.dir, "../../setup-2026.sh");

// --dry-run only prints the module names. LS_COLORS is missing on macOS, in containers and in cron.
test.if(process.platform === "linux").each(["minimal", "dev", "full", "ai-dev"])("setup-2026.sh --profile %s --dry-run works without LS_COLORS", (profile) => {
  const { LS_COLORS: _, ...env } = process.env;
  const r = Bun.spawnSync(["bash", script, "--profile", profile, "--dry-run"], { env, stdin: "ignore", timeout: 20_000 });
  expect(r.stderr.toString()).toBe("");
  expect(r.exitCode).toBe(0);
  expect(r.stdout.toString()).toMatch(/\[dry-run\] \[(\d+)\/\1\]/);
}, 30_000);
