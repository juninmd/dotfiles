import { expect, test } from "bun:test";
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const dir = join(import.meta.dir, "../../programas");
const scripts = readdirSync(dir).filter((id) => existsSync(join(dir, id, "setup.sh")))
  .map((id) => ({ id, text: readFileSync(join(dir, id, "setup.sh"), "utf8") }));

// The installer spawns `bash programas/<id>/setup.sh` with a clean environment: nobody exports these for the script.
test("scripts define the path variables they use instead of expecting them from the caller", () => {
  const broken = scripts.flatMap(({ id, text }) => ["ROOT_DIR", "SCRIPT_DIR", "COMMON_DIR"]
    .filter((name) => {
      const used = text.search(new RegExp(`\\$\\{?${name}\\b`));
      const set = text.search(new RegExp(`^\\s*(?:export )?${name}=`, "m"));
      return used >= 0 && (set < 0 || set > used);
    }).map((name) => `${id}: ${name}`));
  expect(broken).toEqual([]);
});

test("no script has a literal \\n glued to the next command", () => {
  expect(scripts.filter(({ text }) => /["']\\n[a-z]/.test(text)).map((s) => s.id)).toEqual([]);
});

test("every script parses as bash", () => {
  const broken = scripts.filter(({ id }) => Bun.spawnSync(["bash", "-n", join(dir, id, "setup.sh")]).exitCode !== 0).map((s) => s.id);
  expect(broken).toEqual([]);
}, 60_000);
