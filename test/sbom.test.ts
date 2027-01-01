import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { indirectTable, readComponents } from "../local/libs/sbom.ts";

const APPROVED = ["MIT", "MIT-0", "ISC", "Apache-2.0"];

const components = readComponents();
const document = readFileSync("claude/sbom.md", "utf8");
const direct = components.filter((component) => component.direct);

/** The document's row of a direct component, split into its cells. */
function rowOf(name: string): string[] {
  const row = document.split("\n").find((line) => line.startsWith(`| ${name} | `));
  assert.ok(row, `${name} is missing`);
  return row.split("|").map((cell) => cell.trim());
}

describe("software bill of materials", () => {
  it("allows only approved licences", () => {
    assert.ok(components.length > 100);
    const others = components.filter(({ licence }) => !APPROVED.includes(licence));
    assert.deepEqual(others, []);
  });

  it("lists every direct component with its version and licence", () => {
    const { dependencies, devDependencies } = JSON.parse(readFileSync("package.json", "utf8"));
    assert.equal(direct.length, Object.keys({ ...dependencies, ...devDependencies }).length);
    for (const { name, version, licence } of direct) {
      const [, , listedVersion, , listedLicence] = rowOf(name);
      assert.deepEqual([listedVersion, listedLicence], [version, licence], name);
    }
    assert.equal(rowOf("Solidity compiler")[2], rowOf("solc")[2]);
  });

  it("lists every indirect component", () => {
    assert.ok(document.endsWith(`## Indirect components\n${indirectTable(components)}`));
  });

  it("keeps the licence text of OpenZeppelin, whose code becomes part of the contract", () => {
    const text = readFileSync("legal/openzeppelin-contracts.txt", "utf8");
    assert.match(text, /MIT License[^]*Zeppelin Group Ltd[^]*Permission is hereby granted/);
  });

  it("keeps licence texts out of the documentation", () => {
    for (const file of [
      "README.md",
      "CLAUDE.md",
      ...readdirSync("claude").map((f) => `claude/${f}`),
    ]) {
      assert.doesNotMatch(readFileSync(file, "utf8"), /permission is hereby granted/i, file);
    }
  });
});
