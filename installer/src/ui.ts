import * as p from "@clack/prompts";
import pc from "picocolors";
import { buildPlan, missingScripts, resolveModules } from "./plan";
import { runCommand } from "./run";
import type { Catalog, OS } from "./types";

const OS_LABEL: Record<OS, string> = { linux: "Linux", macos: "macOS", windows: "Windows" };

export interface Options { dryRun: boolean; profile?: string; yes: boolean; root: string }

function bail(v: unknown): asserts v is Exclude<typeof v, symbol> {
  if (p.isCancel(v)) { p.cancel("Cancelado. Nada foi alterado."); process.exit(0); }
}

export async function start(catalog: Catalog, os: OS, opts: Options): Promise<void> {
  // Without a terminal the menu would wait forever for a key that cannot arrive.
  if (!process.stdin.isTTY && !(opts.profile && (opts.yes || opts.dryRun))) {
    console.error("Sem terminal interativo. Use --profile <nome> com --yes (instala) ou --dry-run (só mostra o plano).");
    process.exit(2);
  }
  if (process.stdout.isTTY) console.clear();
  p.intro(pc.bgMagenta(pc.black(" dotfiles ")) + pc.dim(`  instalador oficial · ${OS_LABEL[os]}`));
  if (opts.dryRun) p.log.warn("Modo --dry-run: nada será instalado.");

  let ids: string[];
  if (opts.profile) {
    const prof = catalog.profiles[opts.profile];
    if (!prof) { p.cancel(`Perfil desconhecido: ${opts.profile}`); process.exit(2); }
    ids = prof.modules;
  } else {
    const choice = await p.select({
      message: "Escolha um perfil",
      options: [
        ...Object.entries(catalog.profiles).map(([k, v]) => ({ value: k, label: v.name, hint: `${v.desc} · ${v.modules.length} apps` })),
        { value: "custom", label: "Personalizado", hint: "escolher módulo a módulo" },
      ],
    });
    bail(choice);
    if (choice === "custom") {
      const available = catalog.modules.filter((m) => m.install[os]);
      const picked = await p.autocompleteMultiselect({
        message: `Digite para filtrar · Tab marca · Enter confirma (${available.length} módulos em ${OS_LABEL[os]})`,
        options: available.map((m) => ({ value: m.id, label: m.name, hint: `${m.category} · ${m.desc}` })),
        required: true, // Enter with nothing marked used to end in "Tudo pronto" with an empty plan
      });
      bail(picked);
      ids = picked as string[];
    } else ids = catalog.profiles[choice as string]!.modules;
  }

  const { commands, skipped } = buildPlan(resolveModules(catalog, ids), os, opts.root);
  p.note(commands.map((c) => `${pc.cyan("›")} ${c.label}`).join("\n") || "(vazio)", `Plano · ${commands.length} passos`);
  if (skipped.length) p.log.info(`Sem suporte em ${OS_LABEL[os]}: ${skipped.map((m) => m.name).join(", ")}`);

  const missing = missingScripts(commands);
  if (missing.length) {
    p.log.error(`${missing.length} de ${commands.length} passos usam scripts que não estão em ${opts.root}.\nBaixe o repositório e aponte DOTFILES_DIR para ele:\n`
      + pc.cyan("git clone https://github.com/juninmd/dotfiles.git ~/dotfiles\nexport DOTFILES_DIR=~/dotfiles"));
    // Stop before the first command, so the machine is not left half installed.
    if (!opts.dryRun) { p.cancel("Nada foi alterado."); process.exit(1); }
  }

  if (!opts.yes && !opts.dryRun) {
    const ok = await p.confirm({ message: "Executar o plano?" });
    bail(ok);
    if (!ok) { p.cancel("Nada foi alterado."); return; }
  }

  const failed: string[] = [];
  for (const c of commands) {
    const s = p.spinner();
    s.start(`Instalando ${c.moduleId}`);
    const r = await runCommand(c, opts.dryRun);
    if (r.ok) s.stop(`${pc.green("✔")} ${c.moduleId}`);
    else {
      s.stop(`${pc.red("✘")} ${c.moduleId} (exit ${r.code})`);
      if (r.detail) p.log.message(pc.dim(r.detail));
      failed.push(c.moduleId);
    }
  }
  if (failed.length) { p.outro(pc.red(`Falhou: ${failed.join(", ")}`)); process.exit(1); }
  p.outro(pc.green(opts.dryRun ? "Simulação concluída ✨" : "Tudo pronto ✨ Reinicie o terminal."));
}
