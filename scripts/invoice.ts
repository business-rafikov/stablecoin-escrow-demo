import { readFileSync } from "node:fs";
import { generateInvoiceNumber, invoiceHash, invoiceKey, requireInvoiceNumber } from "../src/invoice.ts";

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
    console.log("npm run invoice -- generate PREFIX [YEAR]\nnpm run invoice -- check NUMBER [INVOICE_FILE]");
    process.exitCode = 1;
  }
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
}
