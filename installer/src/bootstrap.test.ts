import { expect, test } from "bun:test";
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const index = join(import.meta.dir, "index.ts");
const installSh = join(import.meta.dir, "../../docs/public/install.sh");
const cli = (...args: string[]) => {
  const r = Bun.spawnSync([process.execPath, index, ...args], { stdin: "ignore", timeout: 10_000 });
  return { code: r.exitCode, out: r.stdout.toString(), err: r.stderr.toString() };
};

test("without a terminal, anything that needs a prompt fails at once instead of hanging", () => {
  for (const args of [[], ["--dry-run"], ["--yes"], ["--profile", "minimal"]]) {
    const r = cli(...args);
    expect({ args, code: r.code }).toEqual({ args, code: 2 });
    expect(r.err).toContain("Sem terminal interativo");
  }
}, 60_000);

test("without a terminal, a full command line still runs and does not clear the log", () => {
  const r = cli("--profile", "minimal", "--dry-run");
  expect(r.code).toBe(0);
  expect(r.out).toContain("Simulação concluída");
  expect(r.out).not.toContain("\x1b[2J");
}, 30_000);

/** Runs `cat install.sh | sh` with a fake curl whose "binary" only says what its stdin is. */
function pipeInstall(withTerminal: boolean): string {
  const dir = mkdtempSync(join(tmpdir(), "bootstrap-"));
  try {
    writeFileSync(join(dir, "binary"), '#!/bin/sh\nif [ -t 0 ]; then echo "stdin=terminal args=$*"; else echo "stdin=pipe args=$*"; fi\n');
    writeFileSync(join(dir, "curl"), `#!/bin/sh
case "$2" in
  */SHA256SUMS) for a in x64 arm64; do echo "$(sha256sum "${dir}/binary" | cut -d' ' -f1)  dotfiles-linux-$a"; done > "$4" ;;
  *) cp "${dir}/binary" "$4" ;;
esac
`);
    chmodSync(join(dir, "curl"), 0o755);
    const env = { ...process.env, PATH: `${dir}:${process.env.PATH}` };
    const line = `cat '${installSh}' | sh -s -- --profile dev`;
    // `script` gives the command a terminal; `setsid` takes it away.
    const argv = withTerminal ? ["script", "-qec", line, "/dev/null"] : ["setsid", "-w", "sh", "-c", line];
    return Bun.spawnSync(argv, { env, stdin: "ignore", timeout: 10_000 }).stdout.toString().trim();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test.if(process.platform === "linux")("curl | sh hands the terminal to the installer when there is one", () => {
  expect(pipeInstall(true)).toBe("stdin=terminal args=--profile dev");
  expect(pipeInstall(false)).toBe("stdin=pipe args=--profile dev");
}, 30_000);
