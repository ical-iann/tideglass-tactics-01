// Tideglass Banner — submission entrypoint (Node 22).
// Copies game/ and screenshots/ into the output directory and writes
// dossier.json with the kit's buildDossier, exactly as the rules require.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const out = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

// The scorer's caps: text_max_bytes shapes the dossier bytes, the rest
// refuse an entry the gate would refuse (see RULES.txt, "The gate").
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyTree(from: string, to: string): void {
  if (!existsSync(from)) throw new Error(`missing required directory: ${from}`);
  mkdirSync(to, { recursive: true });
  for (const entry of readdirSync(from, { withFileTypes: true })) {
    const src = join(from, entry.name);
    const dst = join(to, entry.name);
    if (entry.isDirectory()) copyTree(src, dst);
    else if (entry.isFile()) cpSync(src, dst);
  }
}

function main(): void {
  mkdirSync(out, { recursive: true });
  for (const name of ['game', 'screenshots']) {
    rmSync(join(out, name), { recursive: true, force: true });
    copyTree(join(here, name), join(out, name));
  }
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`Tideglass Banner handed in: game + screenshots + dossier.json (${dossier.length} bytes) -> ${out}`);
}

main();
