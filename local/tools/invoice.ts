/**
 * Creates and checks invoice numbers. Works offline, without a blockchain.
 *
 * - generate: the supplier creates a readable number with a long random part.
 * - check: shows a number's standard form and fingerprint, and the hash of the invoice document if
 *   a file is given. The buyer compares both codes with those in the delivery email.
 *
 * Usage: npm run invoice -- generate PREFIX [YEAR]
 *        npm run invoice -- check NUMBER [INVOICE_FILE]
 */
import { readFileSync } from "node:fs";
import {
  generateInvoiceNumber,
  invoiceHash,
  invoiceKey,
  requireInvoiceNumber,
} from "../libs/invoice.ts";

const [command, value, extra] = process.argv.slice(2);
try {
  if (command === "generate" && value) {
    console.log(generateInvoiceNumber(value, extra ? Number(extra) : undefined));
  } else if (command === "check" && value) {
    console.log(`Standard form:        ${requireInvoiceNumber(value)}`);
    console.log(`Number fingerprint:   ${invoiceKey(value)}`);
    if (extra) {
      console.log(`Document hash:        ${invoiceHash(readFileSync(extra))}`);
    }
  } else {
    console.log(
      "npm run invoice -- generate PREFIX [YEAR]\nnpm run invoice -- check NUMBER [INVOICE_FILE]",
    );
    process.exitCode = 1;
  }
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
}
