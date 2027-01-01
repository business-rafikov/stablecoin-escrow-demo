/**
 * Checks the project's own code rules from CLAUDE.md: brackets around every control statement, and
 * which folders may use each other.
 */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { createRequire, stripTypeScriptTypes } from "node:module";
import { dirname, join, normalize, relative } from "node:path";
import { describe, it } from "node:test";
import { parse } from "acorn";

const ROOT = join(import.meta.dirname, "..");
const LOOPS = [
  "ForStatement",
  "ForInStatement",
  "ForOfStatement",
  "WhileStatement",
  "DoWhileStatement",
];

const filesIn = (folder: string, extension: string) =>
  readdirSync(join(ROOT, folder), { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(extension))
    .map((file) => join(folder, file));
const read = (file: string) => readFileSync(join(ROOT, file), "utf8");

type Node = Record<string, any>;

/** Calls the function for every node of a syntax tree. */
function visit(value: unknown, onNode: (node: Node) => void): void {
  if (Array.isArray(value)) {
    value.forEach((item) => visit(item, onNode));
  } else if (value && typeof value === "object") {
    onNode(value);
    Object.values(value).forEach((child) => visit(child, onNode));
  }
}

/** Returns the line numbers of control statements that break the brackets rule. */
function bracketProblems(
  tree: unknown,
  code: Buffer,
  type: (node: Node) => string,
  range: (node: Node) => [number, number],
): { checked: number; problems: number[] } {
  let checked = 0;
  const problems: number[] = [];
  const check = (body: Node | null | undefined) => {
    if (!body) {
      return;
    }
    checked++;
    const [start, end] = range(body);
    const text = code.subarray(start, end).toString();
    const isBlock = ["Block", "UncheckedBlock", "BlockStatement"].includes(type(body));
    const ownLine = /^\{[ \t]*(\/\/.*)?\r?\n/.test(text) || /^\{\s*\}$/.test(text);
    if (!isBlock || !ownLine) {
      problems.push(code.subarray(0, start).toString().split("\n").length);
    }
  };
  visit(tree, (node) => {
    if (type(node) === "IfStatement") {
      const otherwise = node.alternate ?? node.falseBody;
      check(node.consequent ?? node.trueBody);
      // "else if" may follow "else" directly.
      check(otherwise && type(otherwise) === "IfStatement" ? undefined : otherwise);
    } else if (LOOPS.includes(type(node))) {
      check(node.body);
    }
  });
  return { checked, problems };
}

function checkTypeScript(source: string) {
  // Types are replaced by spaces, so that line numbers stay the same.
  const code = stripTypeScriptTypes(source, { mode: "strip" });
  const tree = parse(code, { ecmaVersion: "latest", sourceType: "module" });
  const prefix = (position: number) => Buffer.byteLength(code.slice(0, position));
  return bracketProblems(
    tree,
    Buffer.from(code),
    (node) => node.type,
    (node) => [prefix(node.start), prefix(node.end)],
  );
}

function checkSolidity(source: string) {
  const solc = createRequire(import.meta.url)("solc");
  const input = {
    language: "Solidity",
    sources: { "file.sol": { content: source } },
    settings: { stopAfter: "parsing", outputSelection: { "*": { "": ["ast"] } } },
  };
  const output = JSON.parse(solc.compile(JSON.stringify(input)));
  const tree = output.sources?.["file.sol"]?.ast;
  assert.ok(tree, JSON.stringify(output.errors));
  return bracketProblems(
    tree,
    Buffer.from(source),
    (node) => node.nodeType,
    (node) => {
      const [start, length] = node.src.split(":").map(Number);
      return [start, start + length];
    },
  );
}

describe("brackets rule", () => {
  it("is followed in all code", () => {
    const files = [
      ...filesIn("contracts", ".sol"),
      ...filesIn("local", ".ts"),
      ...filesIn("test", ".ts"),
      "hardhat.config.ts",
    ];
    let checked = 0;
    const problems: string[] = [];
    for (const file of files) {
      const result = file.endsWith(".sol")
        ? checkSolidity(read(file))
        : checkTypeScript(read(file));
      checked += result.checked;
      problems.push(...result.problems.map((line) => `${file}:${line}`));
    }
    assert.ok(checked > 50, `only ${checked} statements found`);
    assert.deepEqual(problems, []);
  });

  it("is broken by every kind of statement without proper brackets", () => {
    const typescript = [
      "if (a) b();",
      "if (a) {\n  b();\n} else c();",
      "for (;;) b();",
      "for (const x of y) b(x);",
      "for (const x in y) b(x);",
      "while (a) b();",
      "do b(); while (a);",
      "if (a) { b(); }",
    ];
    for (const code of typescript) {
      assert.deepEqual(checkTypeScript(code).problems.length, 1, code);
    }
    assert.deepEqual(checkTypeScript("if (a) {\n  b();\n} else if (c) {\n  d();\n}").problems, []);

    const solidity = (body: string) => `contract C { function f(bool a) public {\n${body}\n} }`;
    const statements = [
      "if (a) a = false;",
      "if (a) {\n} else a = true;",
      "for (;;) a = false;",
      "while (a) a = false;",
      "do a = false; while (a);",
      "if (a) { a = false; }",
    ];
    for (const code of statements) {
      assert.deepEqual(checkSolidity(solidity(code)).problems.length, 1, code);
    }
  });
});

it("folders use only what they are allowed to use", () => {
  const allowed: Record<string, string[]> = {
    "local/server": ["local/server", "local/libs"],
    "local/tools": ["local/tools", "local/libs"],
    "local/libs": ["local/libs"],
    "local/demo": ["local/demo", "local/server", "local/tools", "local/libs"],
  };
  const problems: string[] = [];
  let found = 0;
  for (const [folder, targets] of Object.entries(allowed)) {
    for (const file of filesIn(folder, ".ts")) {
      for (const [, path] of read(file).matchAll(/(?:from|import)\s*\(?\s*["'](\.[^"']+)["']/g)) {
        found++;
        const target = normalize(join(dirname(file), path!));
        if (!targets.some((allowedFolder) => !relative(allowedFolder, target).startsWith(".."))) {
          problems.push(`${file} must not use ${target}`);
        }
      }
    }
  }
  assert.ok(found > 15, `only ${found} imports found`);
  assert.deepEqual(problems, []);
});
