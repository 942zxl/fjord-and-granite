// Fjord & Granite — deterministic make.fun dossier packager (Node 22+, stdlib only).
// Copies static offline browser game assets (game/) and browser captures (screenshots/)
// into MAKEFUN_OUTPUT_DIR (default /output) and emits canonical dossier.json via vendor/makefun-game.ts.

import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const REPO_ROOT = fileURLToPath(new URL('.', import.meta.url));
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const BOUNTY_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Ensure every output directory (0755) and file (0644) is world-readable for the grader user. */
function normalizePermissions(dir: string): void {
  try {
    chmodSync(dir, 0o755);
  } catch {
    // Windows ignores POSIX chmod bits; safe to skip.
  }
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      normalizePermissions(full);
    } else if (entry.isFile()) {
      try {
        chmodSync(full, 0o644);
      } catch {
        // Ignore on platforms without POSIX mode bits.
      }
    }
  }
}

function packageEntry(): void {
  mkdirSync(OUTPUT_DIR, { recursive: true, mode: 0o755 });

  const gameSrc = join(REPO_ROOT, 'game');
  const gameDst = join(OUTPUT_DIR, 'game');
  cpSync(gameSrc, gameDst, { recursive: true });

  const shotsSrc = join(REPO_ROOT, 'screenshots');
  const shotsDst = join(OUTPUT_DIR, 'screenshots');
  mkdirSync(shotsDst, { recursive: true, mode: 0o755 });
  if (existsSync(shotsSrc) && statSync(shotsSrc).isDirectory()) {
    cpSync(shotsSrc, shotsDst, { recursive: true });
  }

  try {
    const dossierBytes = buildDossier(OUTPUT_DIR, BOUNTY_CAPS);
    writeFileSync(join(OUTPUT_DIR, 'dossier.json'), dossierBytes, { mode: 0o644 });
    normalizePermissions(OUTPUT_DIR);
  } catch (error) {
    if (error instanceof DossierError) {
      console.error(`Fjord & Granite packager refused (${error.limit ?? 'validation'}): ${error.message}`);
      process.exitCode = 1;
      return;
    }
    throw error;
  }
}

packageEntry();
