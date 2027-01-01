import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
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

  it("has the original licence text of every direct component", () => {
    const linked = [...document.matchAll(/\(\.\.\/legal\/([\w-]+\.txt)\)/g)].map(
      ([, file]) => file,
    );
    assert.deepEqual([...new Set(linked)].sort(), readdirSync("legal").sort());
    for (const { name } of direct) {
      const file = /\(\.\.\/(legal\/[\w-]+\.txt)\)/.exec(rowOf(name)[5]!)?.[1];
      assert.ok(file, `${name} has no licence text`);
      const original = `node_modules/${name}/LICENSE`;
      // OpenZeppelin's package has no licence file, so its text comes from the official repository.
      if (existsSync(original)) {
        assert.equal(readFileSync(file, "utf8"), readFileSync(original, "utf8"), name);
      } else {
        assert.equal(name, "@openzeppelin/contracts");
        assert.match(readFileSync(file, "utf8"), /MIT License[^]*Zeppelin Group Ltd/);
      }
    }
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
