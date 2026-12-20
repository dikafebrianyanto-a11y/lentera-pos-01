// Lentera Pos hand-in program.
//
// Copies the playable game and its screenshots into the output directory and
// writes dossier.json with the kit library, exactly as the grader rebuilds it.
// MAKEFUN_OUTPUT_DIR stands in for /output outside the grader.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const root = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
const gameSource = join(root, "game");
const shotsSource = join(root, "screenshots");

function requireDirectory(path: string, label: string): void {
  if (!existsSync(path)) {
    throw new Error(`Lentera Pos: missing ${label} directory at ${path}`);
  }
}

function clearOutputFiles(dir: string): void {
  // Delete only the files inside the output directory, never the directory
  // itself: the grader mounts it as a volume.
  for (const entry of readdirSync(dir)) {
    rmSync(join(dir, entry), { recursive: true, force: true });
  }
}

function copyTree(source: string, destination: string): void {
  cpSync(source, destination, { recursive: true, dereference: false });
}

function main(): void {
  requireDirectory(gameSource, "game");
  requireDirectory(shotsSource, "screenshots");
  mkdirSync(outputDir, { recursive: true });
  clearOutputFiles(outputDir);
  copyTree(gameSource, join(outputDir, "game"));
  copyTree(shotsSource, join(outputDir, "screenshots"));
  const dossier = buildDossier(outputDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
  });
  writeFileSync(join(outputDir, "dossier.json"), dossier);
  console.log(`Lentera Pos dossier written to ${join(outputDir, "dossier.json")}`);
}

main();
