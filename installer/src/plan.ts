import { existsSync } from "node:fs";
import { join } from "node:path";
import type { Catalog, Module, OS, PlannedCommand, Step } from "./types";

const ID_RE = /^[@A-Za-z0-9][A-Za-z0-9._\/-]*$/;

export function stepToArgv(step: Step, root = ""): string[] {
  // Refs come from the catalog, but still reject anything shell-ish.
  if (!ID_RE.test(step.ref)) throw new Error(`invalid ref: ${step.ref}`);
  switch (step.kind) {
    case "apt": return ["sudo", "apt-get", "install", "-y", step.ref];
    case "brew": return ["brew", "install", step.ref];
    case "cask": return ["brew", "install", "--cask", step.ref];
    case "winget":
      return ["winget", "install", "--id", step.ref, "-e", "--accept-package-agreements", "--accept-source-agreements"];
    // Refs are relative to the repo; resolving them keeps the step working from any cwd.
    case "script": return ["bash", root ? join(root, step.ref) : step.ref];
    case "npm": return ["npm", "install", "-g", step.ref];
    default: throw new Error(`unsupported step kind: ${(step as { kind: string }).kind}`);
  }
}

export function resolveModules(catalog: Catalog, ids: string[]): Module[] {
  const byId = new Map(catalog.modules.map((m) => [m.id, m]));
  return [...new Set(ids)].map((id) => {
    const m = byId.get(id);
    if (!m) throw new Error(`unknown module: ${id}`);
    return m;
  });
}

export function buildPlan(mods: Module[], os: OS, root = ""): { commands: PlannedCommand[]; skipped: Module[] } {
  const commands: PlannedCommand[] = [];
  const skipped: Module[] = [];
  for (const m of mods) {
    const step = m.install[os];
    if (!step) skipped.push(m);
    else commands.push({ moduleId: m.id, argv: stepToArgv(step, root), label: `${step.kind} ${step.ref}` });
  }
  // A fresh Debian/Ubuntu image has an empty package index: `apt-get install` fails until it is refreshed.
  if (mods.some((m) => m.install[os]?.kind === "apt"))
    commands.unshift({ moduleId: "apt-update", argv: ["sudo", "apt-get", "update"], label: "apt update" });
  return { commands, skipped };
}

/** Script steps whose file is not on disk: the compiled binary ships without `programas/`. */
export const missingScripts = (commands: PlannedCommand[]): PlannedCommand[] =>
  commands.filter((c) => c.argv[0] === "bash" && !existsSync(c.argv[1]!));
