import assert from "node:assert/strict";
import { it } from "node:test";
import { artifacts } from "hardhat";
import { escrowAbi } from "../../local/libs/abi.ts";

it("the tools' description of the contract matches the compiled contract", async () => {
  const { abi } = await artifacts.readArtifact("SupplierEscrow");
  // Names and types of all fields, ignoring details that only the compiler adds.
  const fields = (list: readonly any[] = []): unknown[] =>
    list.map((f) => [f.name ?? "", f.type, f.indexed ?? false, fields(f.components)]);
  const shape = (name: string, list: readonly any[]) => {
    const item = list.find((i) => i.name === name);
    return item && [item.type, item.stateMutability, fields(item.inputs), fields(item.outputs)];
  };
  for (const { name } of escrowAbi) {
    assert.deepEqual(shape(name, escrowAbi), shape(name, abi), name);
  }
});
