import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { it } from "node:test";
import { ContactBook } from "../../local/libs/contacts.ts";
import type { Email } from "../../local/server/mailer.ts";
import { Notifier } from "../../local/server/notifier.ts";
import { DAY, KEY_2, setup } from "../helpers.ts";

const EMAILS = { buyer: "b@rafikov.com", supplier: "s@rafikov.com", arbiter: "a@rafikov.com" };
const EVERYONE = Object.values(EMAILS);

async function start(
  options: { contacts?: boolean; confirmations?: bigint; reminderCheckMs?: number } = {},
) {
  const s = await setup();
  const dir = mkdtempSync(join(tmpdir(), "escrow-"));
  const contacts = new ContactBook(join(dir, "contacts.json"), 31337, s.escrow.address);
  if (options.contacts !== false) {
    for (const id of [1n, 2n]) {
      contacts.set(id, EMAILS);
    }
  }
  const sent: Email[] = [];
  const requests: string[] = [];
  const client = new Proxy(s.client, {
    get(target, key) {
      const value = Reflect.get(target, key);
      if (typeof value !== "function") {
        return value;
      }
      return (...args: unknown[]) => {
        requests.push(String(key));
        return value(...args);
      };
    },
  });
  const logs: string[] = [];
  const mail = { down: false };
  const recorder = { down: false };
  const statePath = join(dir, "state.json");
  const open = () =>
    new Notifier({
      client: client as never,
      escrow: s.escrow.address,
      contacts,
      statePath,
      confirmations: options.confirmations,
      reminderCheckMs: options.reminderCheckMs ?? 0,
      send: async (email) => {
        if (mail.down) {
          throw new Error("mailbox unavailable");
        }
        sent.push(email);
      },
      recordReminder: async (id) => {
        if (recorder.down) {
          throw new Error("network busy");
        }
        await s.escrow.write.recordReminder([id], s.by(s.stranger));
      },
      log: (message) => logs.push(message),
    });
  const notifier = open();
  /** Runs one round and returns the new emails. */
  const round = async (n = notifier) => {
    sent.length = 0;
    await n.run();
    return [...sent];
  };
  return { s, requests, contacts, logs, mail, recorder, statePath, open, notifier, round };
}

const expectAll = (emails: Email[], subject: RegExp, text = /./) => {
  assert.deepEqual(
    emails.map((e) => e.to),
    EVERYONE,
  );
  for (const email of emails) {
    assert.match(email.subject, subject);
    assert.match(email.text, text);
  }
};

/** Deposit and delivery happened since the last round. */
const expectDepositAndDelivery = (emails: Email[]) => {
  expectAll(emails.slice(0, 3), /deposit locked/);
  expectAll(emails.slice(3), /supplier marked delivery/);
};

it("tells everyone the order's terms and the contract address when the deposit is locked", async () => {
  const { s, round } = await start();
  await s.create();
  assert.deepEqual(await round(), []);
  const { id, deadline } = await s.funded();
  const emails = await round();
  expectAll(emails, /^Order 2: deposit locked$/, /Amount: 1000\.000001 dUSD\n/);
  const text = emails[1]!.text.toLowerCase();
  for (const expected of [
    `contract address: ${s.escrow.address}`,
    `order number: ${id}`,
    `coin address: ${s.token.address}`,
    `delivery deadline: ${new Date(deadline * 1000).toISOString().slice(0, 16).replace("T", " ")}`,
    "time to decide a dispute: 14 days",
    `buyer wallet: ${s.addr(s.buyer)}`,
    `supplier wallet: ${s.addr(s.supplier)}`,
    `arbiter wallet: ${s.addr(s.arbiter)}`,
  ]) {
    assert.ok(text.includes(expected.toLowerCase()), expected);
  }
  assert.deepEqual(await round(), []);
});

it("emails buyer, supplier and arbiter about delivery and both reminders, once each", async () => {
  const { s, round } = await start();
  const { deliveredAt } = await s.delivered();
  expectDepositAndDelivery(await round());
  assert.deepEqual(await round(), []);
  await s.time.increaseTo(deliveredAt + 7 * DAY);
  expectAll(await round(), /reminder 1 of 2/);
  assert.deepEqual(await round(), []);
  await s.time.increaseTo(deliveredAt + 15 * DAY);
  expectAll(await round(), /reminder 2 of 2/, /Final reminder/);
  await s.time.increaseTo(deliveredAt + 40 * DAY);
  assert.deepEqual(await round(), []);
});

it("emails everyone about a dispute and its result", async () => {
  const { s, round } = await start();
  const { id } = await s.disputed();
  await round();
  await s.escrow.write.resolveDispute([id, 400_000_000n], s.by(s.arbiter));
  expectAll(await round(), /dispute settled/, /Supplier: 400 dUSD\nBuyer: 600\.000001 dUSD/);
});

it("warns all parties of affected open orders about a freeze", async () => {
  const { s, round } = await start();
  await s.delivered();
  const second = await s.funded({ supplier: s.addr(s.supplier2) });
  await round();

  await s.token.write.setFrozen([s.addr(s.supplier2), true]);
  const one = await round();
  expectAll(one, /^Order 2: coin freeze$/, /was frozen by the issuer.*belongs to the supplier/s);
  await s.token.write.setFrozen([s.addr(s.supplier2), false]);
  expectAll(await round(), /^Order 2: coin freeze lifted$/);

  await s.token.write.setFrozen([s.escrow.address, true]);
  const all = await round();
  assert.deepEqual(
    all.map((e) => e.subject.slice(0, 7)),
    [...Array(3).fill("Order 1"), ...Array(3).fill("Order 2")],
  );
  await s.token.write.setFrozen([s.escrow.address, false]);
  await round();

  await s.token.write.setFrozen([s.addr(s.stranger), true]);
  assert.deepEqual(await round(), []);

  // A finished order is no longer affected.
  await s.escrow.write.markDelivered([second.id, KEY_2, KEY_2], s.by(s.supplier2));
  await s.escrow.write.approve([second.id]);
  await s.escrow.write.withdraw([second.id], s.by(s.supplier2));
  await round();
  await s.token.write.setFrozen([s.addr(s.supplier2), true]);
  assert.deepEqual(await round(), []);
});

it("retries failed emails, also after a restart, and keeps no address in its state", async () => {
  const { s, mail, logs, notifier, open, round, statePath } = await start();
  await s.delivered();
  mail.down = true;
  assert.deepEqual(await round(), []);
  assert.equal(notifier.pendingCount, 6);
  assert.match(logs.join("\n"), /will retry. mailbox unavailable/);
  assert.doesNotMatch(readFileSync(statePath, "utf8"), /@rafikov/);
  mail.down = false;
  const restarted = open();
  expectDepositAndDelivery(await round(restarted));
  assert.equal(restarted.pendingCount, 0);
});

it("keeps messages for an order without contacts until they are added", async () => {
  const { s, contacts, logs, round } = await start({ contacts: false });
  await s.delivered();
  assert.deepEqual(await round(), []);
  assert.match(logs.join("\n"), /no email for the arbiter/);
  contacts.set(1n, EMAILS);
  expectDepositAndDelivery(await round());
});

it("waits for the configured number of confirmations", async () => {
  const { s, round } = await start({ confirmations: 3n });
  await s.delivered();
  assert.deepEqual(await round(), []);
  await s.connection.networkHelpers.mine(3);
  expectDepositAndDelivery(await round());
});

it("asks the network only about orders that still wait for the buyer", async () => {
  const { s, requests, round } = await start();
  for (let i = 0; i < 5; i++) {
    await s.create();
  }
  const finished = await s.delivered();
  await s.escrow.write.approve([finished.id]);
  await s.escrow.write.withdraw([finished.id], s.by(s.supplier));
  await round();

  await s.connection.networkHelpers.mine(1);
  requests.length = 0;
  await round();
  assert.deepEqual(requests, ["getBlockNumber", "getContractEvents", "getContractEvents"]);

  const { id } = await s.funded();
  await s.escrow.write.markDelivered([id, KEY_2, KEY_2], s.by(s.supplier));
  await round();
  requests.length = 0;
  await round();
  assert.deepEqual(requests, ["getBlockNumber", "getBlock", "readContract"]);
});

it("searches for due reminders at the set interval, also after a restart", async () => {
  const { s, open, round } = await start({ reminderCheckMs: 60 * 60 * 1000 });
  const { deliveredAt } = await s.delivered();
  assert.equal((await round()).length, 6);
  await s.time.increaseTo(deliveredAt + 7 * DAY);
  assert.deepEqual(await round(), []);
  expectAll(await round(open()), /reminder 1 of 2/);
});

it("retries a reminder in the next round when recording it failed", async () => {
  const { s, recorder, logs, round } = await start({ reminderCheckMs: 60 * 60 * 1000 });
  const { deliveredAt } = await s.delivered();
  await s.time.increaseTo(deliveredAt + 7 * DAY);
  recorder.down = true;
  assert.equal((await round()).length, 6);
  assert.match(logs.join("\n"), /reminder not recorded, will retry. network busy/);
  recorder.down = false;
  expectAll(await round(), /reminder 1 of 2/);
});

it("treats an order as open until both sides have their money", async () => {
  const { s, round } = await start();
  const { id } = await s.disputed();
  await s.escrow.write.resolveDispute([id, 100n], s.by(s.arbiter));
  await s.escrow.write.withdraw([id]);
  await round();
  await s.token.write.setFrozen([s.escrow.address, true]);
  expectAll(await round(), /^Order 1: coin freeze$/);
  await s.token.write.setFrozen([s.escrow.address, false]);
  await s.escrow.write.withdraw([id], s.by(s.supplier));
  // The last withdrawal closed the order, so nobody is told about later freezes.
  await round();
  await s.token.write.setFrozen([s.escrow.address, true]);
  assert.deepEqual(await round(), []);

  const refunded = await s.create();
  await s.token.write.setFrozen([s.escrow.address, false]);
  await s.escrow.write.fund([refunded.id]);
  await round();
  await s.time.increaseTo(refunded.deadline + 1);
  await s.escrow.write.refund([refunded.id]);
  await s.token.write.setFrozen([s.addr(s.buyer), true]);
  assert.deepEqual(await round(), []);
});

it("warns when the saved progress belongs to a longer blockchain", async () => {
  const { logs, statePath, open, round } = await start();
  writeFileSync(statePath, JSON.stringify({ nextBlock: "5000", openOrders: {}, pending: [] }));
  assert.deepEqual(await round(open()), []);
  assert.match(logs.join("\n"), /ahead of the blockchain.*was restarted, delete/);
  const fresh = await start();
  await fresh.round();
  await fresh.round();
  assert.deepEqual(fresh.logs, []);
});
