/**
 * Updates the list of indirect components in the Software Bill of Materials, claude/sbom.md.
 *
 * Takes the exact versions and licences from package-lock.json. Run it after any change of a
 * library. The table of direct components and the files in the legal folder are maintained by hand.
 * test/sbom.test.ts reports anything that is missing or outdated.
 *
 * Usage: npm run sbom
 * Needs: the libraries installed with "npm ci".
 */

import { readFileSync, writeFileSync } from "node:fs";
import { indirectTable, readComponents } from "../libs/sbom.ts";

const PATH = "claude/sbom.md";
const HEADING = "## Indirect components\n";

const text = readFileSync(PATH, "utf8");
const start = text.indexOf(HEADING);
if (start < 0) {
  throw new Error(`${PATH} has no heading "${HEADING.trim()}".`);
}
writeFileSync(PATH, text.slice(0, start) + HEADING + indirectTable(readComponents()));
console.log(`${PATH} updated.`);
