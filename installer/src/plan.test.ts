import { expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { join } from "node:path";
import catalog from "../catalog/catalog.json";
import { buildPlan, resolveModules, stepToArgv } from "./plan";
import type { Catalog } from "./types";

const cat = catalog as Catalog;

test("every profile references only existing modules", () => {
  for (const p of Object.values(cat.profiles)) expect(() => resolveModules(cat, p.modules)).not.toThrow();
});

test("every module installs on at least Linux and every profile module on all three OSes", () => {
  for (const m of cat.modules) expect(m.install.linux).toBeDefined();
  const inProfiles = new Set(Object.values(cat.profiles).flatMap((p) => p.modules));
  for (const m of cat.modules.filter((m) => inProfiles.has(m.id))) expect(Object.keys(m.install).sort()).toEqual(["linux", "macos", "windows"]);
});

test("every module has the metadata the catalog UI and docs rely on", () => {
  for (const m of cat.modules) {
    for (const field of [m.id, m.name, m.desc, m.category] as const)
      expect(typeof field === "string" && field.trim().length > 0).toBe(true);
  }
});

test("module ids are unique and every script ref exists in the repo", () => {
  expect(new Set(cat.modules.map((m) => m.id)).size).toBe(cat.modules.length);
  for (const m of cat.modules) for (const st of Object.values(m.install))
    if (st.kind === "script") expect(existsSync(join(import.meta.dir, "../..", st.ref))).toBe(true);
});

test("every step in the catalog builds a valid command", () => {
  for (const m of cat.modules) expect(() => buildPlan([m], "linux")).not.toThrow();
  for (const m of cat.modules) expect(() => buildPlan([m], "macos")).not.toThrow();
  for (const m of cat.modules) expect(() => buildPlan([m], "windows")).not.toThrow();
});

test("plan maps to the native package manager per OS", () => {
  const mods = resolveModules(cat, ["git"]);
  expect(buildPlan(mods, "linux").commands.at(-1)!.argv.slice(0, 3)).toEqual(["sudo", "apt-get", "install"]);
  expect(buildPlan(mods, "macos").commands[0]!.argv[0]).toBe("brew");
  expect(buildPlan(mods, "windows").commands[0]!.argv[0]).toBe("winget");
});

test("modules without a step for the OS are skipped, not failed", () => {
  const m = { id: "x", name: "x", desc: "", category: "c", install: { linux: { kind: "apt", ref: "x" } } } as const;
  const r = buildPlan([m as never], "windows");
  expect(r.commands).toHaveLength(0);
  expect(r.skipped).toHaveLength(1);
});

test("shell metacharacters in a ref are rejected", () => {
  expect(() => stepToArgv({ kind: "apt", ref: "git; rm -rf /" })).toThrow();
  expect(() => stepToArgv({ kind: "apt", ref: "$(whoami)" })).toThrow();
});

test("an unknown step kind fails loudly instead of spawning an empty command", () => {
  expect(() => stepToArgv({ kind: "snap", ref: "git" } as never)).toThrow(/unsupported step kind/);
});

test("unknown module id fails loudly", () => {
  expect(() => resolveModules(cat, ["nope"])).toThrow(/unknown module/);
});

test("script steps run from the repo root, whatever the cwd", () => {
  const root = join(import.meta.dir, "../..");
  const [cmd] = buildPlan(resolveModules(cat, ["zsh"]), "linux", root).commands;
  expect(cmd!.argv).toEqual(["bash", join(root, "programas/zsh/setup.sh")]);
  expect(existsSync(cmd!.argv[1]!)).toBe(true);
});

test("apt steps are preceded by one index refresh, other managers are not", () => {
  const linux = buildPlan(resolveModules(cat, ["git", "zsh"]), "linux").commands.map((c) => c.argv.join(" "));
  expect(linux[0]).toBe("sudo apt-get update");
  expect(linux.filter((a) => a === "sudo apt-get update")).toHaveLength(1);
  expect(buildPlan(resolveModules(cat, ["zsh"]), "linux").commands.map((c) => c.argv[1])).not.toContain("apt-get");
  expect(buildPlan(resolveModules(cat, ["git"]), "macos").commands).toHaveLength(1);
});
