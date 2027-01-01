import assert from "node:assert/strict";
import { mkdtempSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import { TransactionReceiptNotFoundError } from "viem";
import { ContactBook, requireContacts } from "../../local/libs/contacts.ts";
import { writeJson } from "../../local/libs/files.ts";
import { createOrder } from "../../local/libs/orders.ts";
import { AMOUNT, ARBITRATION, DAY, setup } from "../helpers.ts";

const EMAILS = { buyer: "b@rafikov.com", supplier: "s@rafikov.com", arbiter: "a@rafikov.com" };
const tempFile = (name: string) => join(mkdtempSync(join(tmpdir(), "escrow-")), name);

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

  it("keeps files private even if a crash left a readable temporary file", () => {
    const path = tempFile("contacts.json");
    writeFileSync(`${path}.tmp`, "old", { mode: 0o644 });
    writeJson(path, EMAILS);
    assert.equal(statSync(path).mode & 0o777, 0o600);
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
