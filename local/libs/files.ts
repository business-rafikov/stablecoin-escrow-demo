/**
 * Reads and writes the small local data files.
 *
 * Used for the contact list and the notifier's progress. Files are readable by their owner only,
 * and are replaced in one step so that a crash cannot damage them.
 */

import { chmodSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

export function readJson<T>(path: string, fallback: T): T {
  return existsSync(path) ? (JSON.parse(readFileSync(path, "utf8")) as T) : fallback;
}

/** Replaces the whole file in one step, readable by its owner only. */
export function writeJson(path: string, value: unknown): void {
  mkdirSync(dirname(path), { recursive: true });
  // A temporary file left by a crash keeps its old permissions, so they are set before writing.
  writeFileSync(`${path}.tmp`, "", { mode: 0o600 });
  chmodSync(`${path}.tmp`, 0o600);
  writeFileSync(`${path}.tmp`, `${JSON.stringify(value, null, 2)}\n`);
  renameSync(`${path}.tmp`, path);
}
