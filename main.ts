// Build and package NEON VOID — Star Salvage into MAKEFUN_OUTPUT_DIR (default /output)
// and emit dossier.json using make.fun's vendored buildDossier library.

import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyEntryDirectory(srcDir: string, outDir: string, name: string, refusals: string[]): void {
  const from = join(srcDir, name);
  const to = join(outDir, name);
  if (!existsSync(from)) {
    refusals.push(`Missing required source directory: ${from}`);
    return;
  }
  if (resolve(from) === resolve(to)) {
    return;
  }
  rmSync(to, { recursive: true, force: true });
  cpSync(from, to, { recursive: true, verbatimSymlinks: false });
}

function main(): void {
  const srcDir = dirname(fileURLToPath(import.meta.url));
  const outDir = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');
  const refusals: string[] = [];

  mkdirSync(outDir, { recursive: true });
  copyEntryDirectory(srcDir, outDir, 'game', refusals);
  copyEntryDirectory(srcDir, outDir, 'screenshots', refusals);

  if (refusals.length > 0) {
    for (const msg of refusals) {
      console.error(`Refusal: ${msg}`);
    }
    process.exit(1);
  }

  try {
    const dossierBytes = buildDossier(outDir, DOSSIER_CAPS);
    writeFileSync(join(outDir, 'dossier.json'), dossierBytes);
    console.log(`Wrote dossier.json (${dossierBytes.length} bytes) to ${outDir}`);
  } catch (err: unknown) {
    if (err instanceof DossierError) {
      const limitTag = err.limit ? ` [limit: ${err.limit}]` : '';
      console.error(`Dossier refusal${limitTag}: ${err.message}`);
    } else if (err instanceof Error) {
      console.error(`Dossier refusal: ${err.message}`);
    } else {
      console.error(`Dossier refusal: ${String(err)}`);
    }
    process.exit(1);
  }
}

main();
