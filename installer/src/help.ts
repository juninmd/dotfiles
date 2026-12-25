import type { Catalog, OS } from "./types";

export const usageText = (catalog: Catalog) => `Uso: dotfiles [opções]

  --profile <nome>  usa um perfil sem abrir o menu: ${Object.keys(catalog.profiles).join(", ")}
  --dry-run         mostra o plano e não instala nada
  --yes             não pergunta "Executar o plano?"
  --list            lista os perfis e seus módulos; com --profile, detalha um perfil
  --version, -v     mostra a versão
  --help, -h        mostra esta ajuda

Exemplos:
  dotfiles                           abre o menu
  dotfiles --profile dev --dry-run   só mostra o que o perfil dev faria
  dotfiles --profile dev --yes       instala o perfil dev sem perguntar

Saída: 0 tudo certo, 1 algum módulo falhou, 2 opção inválida`;

/** Plain text for terminals and scripts: one profile per line, or one module per line with `profile`. */
export function listText(catalog: Catalog, os: OS, profile?: string): string {
  if (!profile) return Object.entries(catalog.profiles).map(([id, p]) => `${id}: ${p.modules.join(" ")}`).join("\n");
  const chosen = catalog.profiles[profile]!;
  const byId = new Map(catalog.modules.map((m) => [m.id, m]));
  const width = Math.max(...chosen.modules.map((id) => id.length));
  return chosen.modules.map((id) => {
    const m = byId.get(id)!;
    const step = m.install[os];
    return `${id.padEnd(width)}  ${(step?.kind ?? "-").padEnd(6)}  ${m.desc}`;
  }).join("\n");
}
