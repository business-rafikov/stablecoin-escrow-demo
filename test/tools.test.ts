import assert from "node:assert/strict";
import { mkdtempSync, statSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import { artifacts } from "hardhat";
import { TransactionReceiptNotFoundError } from "viem";
import { escrowAbi } from "../src/abi.ts";
import { ContactBook, requireContacts } from "../src/contacts.ts";
import { generateInvoiceNumber, invoiceKey, requireInvoiceNumber } from "../src/invoice.ts";
import { mailerFromEnv, printEmail } from "../src/mailer.ts";
import { createOrder } from "../src/orders.ts";
import { AMOUNT, ARBITRATION, DAY, setup } from "./helpers.ts";

const NUMBER = "ACME-2027-7K9M-X2QT-4HWD-R8VB";
const EMAILS = { buyer: "b@rafikov.com", supplier: "s@rafikov.com", arbiter: "a@rafikov.com" };
const tempFile = (name: string) => join(mkdtempSync(join(tmpdir(), "escrow-")), name);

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

describe("contacts and order creation", () => {
  it("requires all three emails", () => {
    assert.deepEqual(requireContacts(EMAILS), EMAILS);
    for (const bad of [
      undefined,
      {},
      { ...EMAILS, arbiter: "" },
      { ...EMAILS, buyer: "no-at-sign" },
      { ...EMAILS, buyer: "a@b.com, c@d.com" },
      { ...EMAILS, buyer: "a@b.com\nBcc: c@d.com" },
    ]) {
      assert.throws(() => requireContacts(bad), /valid email address is required/);
    }
  });

  it("creates no order without emails, and stores them privately otherwise", async () => {
    const s = await setup();
    const path = tempFile("contacts.json");
    const book = new ContactBook(path, 31337, s.escrow.address);
    const request = {
      supplier: s.addr(s.supplier),
      arbiter: s.addr(s.arbiter),
      amount: AMOUNT,
      deliveryDeadline: (await s.time.latest()) + DAY,
      arbitrationPeriod: ARBITRATION,
    };
    const create = (emails: Partial<typeof EMAILS>) =>
      createOrder(
        { publicClient: s.client as never, walletClient: s.buyer as never },
        s.escrow.address,
        s.buyer.account,
        book,
        { ...request, emails },
      );

    await assert.rejects(
      create({ buyer: EMAILS.buyer, supplier: EMAILS.supplier }),
      /required for the arbiter/,
    );
    assert.equal(await s.escrow.read.orderCount(), 0n);
    const id = await create(EMAILS);
    assert.deepEqual(book.get(id), EMAILS);
    assert.equal(statSync(path).mode & 0o777, 0o600);
    assert.equal(new ContactBook(path, 1, s.escrow.address).get(id), undefined);
  });
});

describe("order number on a shared blockchain", () => {
  async function prepare() {
    const s = await setup();
    s.client.pollingInterval = 20;
    const book = new ContactBook(tempFile("contacts.json"), 31337, s.escrow.address);
    const deliveryDeadline = (await s.time.latest()) + DAY;
    const create = (client: unknown, wait: { confirmations: bigint; timeoutMs?: number }) =>
      createOrder(
        { publicClient: client as never, walletClient: s.buyer as never },
        s.escrow.address,
        s.buyer.account,
        book,
        {
          supplier: s.addr(s.supplier),
          arbiter: s.addr(s.arbiter),
          amount: AMOUNT,
          deliveryDeadline,
          arbitrationPeriod: ARBITRATION,
          emails: EMAILS,
        },
        wait,
      );
    return { s, book, create };
  }

  it("stores emails only after the configured number of further blocks", async () => {
    const { s, book, create } = await prepare();
    const pending = create(s.client, { confirmations: 3n });
    while ((await s.escrow.read.orderCount()) === 0n) {
      await sleep(10);
    }
    await s.connection.networkHelpers.mine(2);
    await sleep(150);
    assert.equal(book.get(1n), undefined);
    await s.connection.networkHelpers.mine(1);
    assert.equal(await pending, 1n);
    assert.deepEqual(book.get(1n), EMAILS);
  });

  it("uses the new number when the network replaces a block", async () => {
    const { s, book, create } = await prepare();
    const early = await s.create();
    const earlyReceipt = await s.client.getTransactionReceipt({
      hash: (await s.client.getBlock()).transactions[0]!,
    });
    // First the order appears as number 1, then it vanishes, then it returns as number 2.
    let reads = 0;
    const client = new Proxy(s.client, {
      get(target, key) {
        if (key !== "getTransactionReceipt") {
          return Reflect.get(target, key);
        }
        return async (args: { hash: `0x${string}` }) => {
          reads++;
          if (reads === 1) {
            return { ...earlyReceipt, blockNumber: await target.getBlockNumber() };
          }
          if (reads === 2) {
            throw new TransactionReceiptNotFoundError(args);
          }
          await s.connection.networkHelpers.mine(1);
          return target.getTransactionReceipt(args);
        };
      },
    });
    assert.equal(await create(client, { confirmations: 2n }), 2n);
    assert.equal(book.get(early.id), undefined);
    assert.deepEqual(book.get(2n), EMAILS);
  });

  it("gives up with a clear message and stores nothing", async () => {
    const { s, book, create } = await prepare();
    await assert.rejects(
      create(s.client, { confirmations: 3n, timeoutMs: 50 }),
      /not confirmed yet.*may still be created/,
    );
    assert.equal(book.get(1n), undefined);
  });
});

describe("email provider", () => {
  const env = {
    SMTP_HOST: "127.0.0.1",
    SMTP_PORT: "1",
    SMTP_USER: "user",
    SMTP_PASSWORD: "secret",
    SMTP_FROM: "escrow@rafikov.com",
  };

  it("prints without configuration and refuses half a configuration", () => {
    assert.equal(mailerFromEnv({}), printEmail);
    assert.throws(() => mailerFromEnv({ ...env, SMTP_PASSWORD: "" }), /Missing: SMTP_PASSWORD/);
    assert.throws(() => mailerFromEnv({ ...env, SMTP_PORT: "x" }), /valid port/);
  });

  it("logs in and delivers to a simulated mailbox, and reports a refusal", async () => {
    const lines: string[] = [];
    let refuse = false;
    const server = createServer((socket) => {
      let buffer = "",
        inData = false;
      const reply = (text: string) => socket.write(`${text}\r\n`);
      reply("220 test");
      socket.on("error", () => {});
      socket.on("data", (chunk) => {
        buffer += chunk;
        for (let end; (end = buffer.indexOf("\r\n")) >= 0;) {
          const line = buffer.slice(0, end);
          buffer = buffer.slice(end + 2);
          lines.push(line);
          if (inData) {
            if (line === ".") {
              inData = false;
              reply("250 stored");
            }
            continue;
          }
          if (/^EHLO/i.test(line)) {
            reply("250-test\r\n250 AUTH PLAIN");
          } else if (/^AUTH/i.test(line)) {
            reply("235 ok");
          } else if (/^RCPT/i.test(line)) {
            reply(refuse ? "550 refused" : "250 ok");
          } else if (/^DATA/i.test(line)) {
            inData = true;
            reply("354 go");
          } else if (/^QUIT/i.test(line)) {
            reply("221 bye");
            socket.end();
          } else {
            reply("250 ok");
          }
        }
      });
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    try {
      const send = mailerFromEnv({
        ...env,
        SMTP_PORT: String((server.address() as { port: number }).port),
      });
      await send({ to: EMAILS.arbiter, subject: "Order 1", text: "Hello arbiter" });
      assert.ok(lines.includes(`AUTH PLAIN ${Buffer.from("\0user\0secret").toString("base64")}`));
      assert.ok(lines.includes("RCPT TO:<a@rafikov.com>"));
      assert.ok(lines.includes("Subject: Order 1") && lines.includes("Hello arbiter"));
      refuse = true;
      await assert.rejects(send({ to: EMAILS.buyer, subject: "x", text: "y" }), /refused|rejected/);
    } finally {
      server.close();
    }
  });
});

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
