/**
 * Invoice numbers, their standard form and their fingerprints.
 *
 * The contract compares only fingerprints, so "acme-1" and "ACME-1" would look like different
 * invoices. This file converts every number to one standard form first, and refuses short numbers
 * that could be guessed from their public fingerprint.
 */

import { randomBytes } from "node:crypto";
import { keccak256, stringToBytes, type Hex } from "viem";

/** Digits and capitals without I, L, O and U, which are easy to misread. */
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const FORMAT = /^[A-Z0-9]{2,10}-\d{4}(-[0-9A-HJKMNP-TV-Z]{4}){4}$/;

/** One standard spelling: capitals, no spaces, plain hyphens. */
export function normalizeInvoiceNumber(input: string): string {
  return input
    .normalize("NFKC")
    .replace(/\s+/gu, "")
    .replace(/[\u2010-\u2015\u2212]/gu, "-")
    .toUpperCase();
}

/** Returns the standard spelling, or throws if the number is not in the required format. */
export function requireInvoiceNumber(input: string): string {
  const number = normalizeInvoiceNumber(input);
  if (!FORMAT.test(number)) {
    throw new Error(
      `"${input}" is not a valid invoice number. Expected PREFIX-YEAR-XXXX-XXXX-XXXX-XXXX, ` +
        "with no I, L, O or U in the last four groups.",
    );
  }
  return number;
}

/** Creates a readable prefix and year followed by 80 random bits. */
export function generateInvoiceNumber(prefix: string, year = new Date().getUTCFullYear()): string {
  // 256 is a multiple of 32, so every character is equally likely.
  const random = Array.from(randomBytes(16), (byte) => ALPHABET[byte % 32]).join("");
  return requireInvoiceNumber(`${prefix}-${year}-${random.match(/.{4}/g)!.join("-")}`);
}

/** The invoice number's fingerprint, as stored on the blockchain. */
export function invoiceKey(input: string): Hex {
  return keccak256(stringToBytes(requireInvoiceNumber(input)));
}

/** The invoice document's hash, as stored on the blockchain. */
export function invoiceHash(document: Uint8Array): Hex {
  return keccak256(document);
}
