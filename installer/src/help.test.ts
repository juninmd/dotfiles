import { expect, test } from "bun:test";
import { join } from "node:path";
import catalog from "../catalog/catalog.json";
import pkg from "../package.json";
import { listText } from "./help";
import type { Catalog } from "./types";

// None of these command lines can install: they print and exit before the plan is built.
const cli = (...args: string[]) => {
  const r = Bun.spawnSync([process.execPath, join(import.meta.dir, "index.ts"), ...args], { stdin: "ignore", timeout: 10_000 });
  return { code: r.exitCode, out: r.stdout.toString().trim(), err: r.stderr.toString() };
};

test("--version and --list print and exit without opening the installer", () => {
  expect(cli("--version")).toMatchObject({ code: 0, out: pkg.version });
  const list = cli("--list");
  expect(list.code).toBe(0);
  expect(list.out.split("\n").map((l) => l.split(":")[0])).toEqual(Object.keys(catalog.profiles));
}, 30_000);

test("--list --profile shows every module of the profile and how it is installed", () => {
  for (const [id, profile] of Object.entries(catalog.profiles)) for (const os of ["linux", "macos", "windows"] as const) {
    const lines = listText(catalog as Catalog, os, id).split("\n");
    expect(lines.map((l) => l.split(" ")[0])).toEqual(profile.modules);
  }
  expect(listText(catalog as Catalog, "linux", "minimal")).toMatch(/^git +apt /);
});

test("an unknown profile is a usage error, also with --list", () => {
  for (const args of [["--profile", "nope", "--yes"], ["--list", "--profile", "nope"], ["--profile", "constructor", "--dry-run"]]) {
    const r = cli(...args);
    expect({ args, code: r.code }).toEqual({ args, code: 2 });
    expect(r.err).toContain("Perfil desconhecido");
  }
}, 30_000);
