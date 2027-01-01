import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  generateInvoiceNumber,
  invoiceKey,
  requireInvoiceNumber,
} from "../../local/libs/invoice.ts";

const NUMBER = "ACME-2027-7K9M-X2QT-4HWD-R8VB";

describe("invoice numbers", () => {
  it("gives every spelling of a number the same fingerprint", () => {
    for (const spelling of [
      ` ${NUMBER.toLowerCase()} `,
      NUMBER.replaceAll("-", " - "),
      NUMBER.replaceAll("-", "–"),
    ]) {
      assert.equal(requireInvoiceNumber(spelling), NUMBER);
      assert.equal(invoiceKey(spelling), invoiceKey(NUMBER));
    }
    assert.notEqual(invoiceKey(NUMBER), invoiceKey(NUMBER.replace("R8VB", "R8VC")));
  });

  it("rejects short, guessable or misreadable numbers", () => {
    for (const bad of [
      "",
      "INV-1",
      "ACME-2027-0001",
      NUMBER.replace("7K9M", "7K9O"),
      `${NUMBER}-X`,
      `A${NUMBER.slice(4)}`,
    ]) {
      assert.throws(() => requireInvoiceNumber(bad), /not a valid invoice number/);
    }
  });

  it("generates valid, distinct numbers", () => {
    const numbers = Array.from({ length: 2000 }, () => generateInvoiceNumber("acme", 2027));
    assert.equal(new Set(numbers).size, numbers.length);
    for (const number of numbers) {
      assert.match(number, /^ACME-2027-/);
    }
    assert.throws(() => generateInvoiceNumber("too long a prefix"));
  });
});
