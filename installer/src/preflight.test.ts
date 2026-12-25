import { expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { missingScripts, stepToArgv } from "./plan";

const root = join(import.meta.dir, "../..");
const command = (kind: "script" | "npm", ref: string, dir = root) => ({ moduleId: ref, argv: stepToArgv({ kind, ref }, dir), label: ref });

test("lists only the script steps whose file does not exist", () => {
  const found = missingScripts([command("script", "programas/bat/setup.sh"), command("script", "programas/nope/setup.sh"), command("npm", "cline")]);
  expect(found.map((c) => c.moduleId)).toEqual(["programas/nope/setup.sh"]);
});

// Every package manager on this PATH only records that it was called: nothing can be installed by this test.
test.if(process.platform === "linux")("a real run without the scripts stops before the first command", () => {
  const dir = mkdtempSync(join(tmpdir(), "preflight-"));
  try {
    const log = join(dir, "calls");
    for (const name of ["sudo", "apt-get", "bash"]) writeFileSync(join(dir, name), `#!/bin/sh\necho "${name} $*" >> "${log}"\n`, { mode: 0o755 });
    const run = (...args: string[]) => Bun.spawnSync([process.execPath, join(import.meta.dir, "index.ts"), "--profile", "minimal", ...args],
      { env: { PATH: dir, DOTFILES_DIR: join(dir, "empty") }, stdin: "ignore", timeout: 20_000 });
    const real = run("--yes");
    expect(real.exitCode).toBe(1);
    expect(real.stdout.toString()).toContain("DOTFILES_DIR");
    expect(Bun.file(log).size).toBe(0);
    const dry = run("--dry-run");
    expect(dry.exitCode).toBe(0);
    expect(dry.stdout.toString()).toContain("DOTFILES_DIR");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}, 60_000);
