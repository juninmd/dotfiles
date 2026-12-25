import catalog from "../catalog/catalog.json";
import { version } from "../package.json";
import { join } from "node:path";
import { parseCli } from "./args";
import { listText, usageText } from "./help";
import { detectOS } from "./platform";
import { start } from "./ui";
import type { Catalog } from "./types";

const usage = usageText(catalog as Catalog);
let cli;
try {
  cli = parseCli(process.argv.slice(2));
} catch (err) {
  console.error(`${(err as Error).message}\n${usage}`);
  process.exit(2);
}
if (cli.help) {
  console.log(usage);
  process.exit(0);
}
if (cli.version) {
  console.log(version);
  process.exit(0);
}
if (cli.profile !== undefined && !Object.hasOwn(catalog.profiles, cli.profile)) {
  console.error(`Perfil desconhecido: ${cli.profile}\n${usage}`);
  process.exit(2);
}
if (cli.list) {
  console.log(listText(catalog as Catalog, detectOS(), cli.profile));
  process.exit(0);
}
// Scripts live in the repo checkout; a compiled binary has no checkout beside it, so DOTFILES_DIR points at one.
const root = process.env.DOTFILES_DIR || join(import.meta.dir, "../..");
await start(catalog as Catalog, detectOS(), { dryRun: cli.dryRun, yes: cli.yes, profile: cli.profile, root });
