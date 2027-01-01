import assert from "node:assert/strict";
import { it } from "node:test";
import { Status } from "../../local/libs/abi.ts";
import { ARBITRATION, DAY, HASH, setup } from "../helpers.ts";
import { numberToHex } from "viem";

const RUNS = 12;
const STEPS = 150;

/** Small repeatable random generator, so that a failure can be replayed from its seed. */
function randomFrom(seed: number) {
  let x = (seed * 2654435761) >>> 0;
  return (limit: number) => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return (x >>> 0) % limit;
  };
}

const reachedOverall = new Set<number>();
let acceptedOverall = 0;

// Random callers try random actions at random times. Whatever happens, the escrow must hold exactly
// what it owes, no money may appear or vanish, and no supplier invoice may be awarded money twice.
for (let seed = 1; seed <= RUNS; seed++) {
  it(`stays solvent under random use (seed ${seed})`, async () => {
    const s = await setup();
    const random = randomFrom(seed);
    const wallets = [s.buyer, s.supplier, s.arbiter, s.stranger, s.supplier2];
    const supply = await s.token.read.totalSupply();
    const reached = new Set<number>();
    let accepted = 0;

    for (let step = 0; step < STEPS; step++) {
      const count = await s.escrow.read.orderCount();
      const id = count === 0n ? 1n : count - BigInt(random(Math.min(Number(count), 6)));
      const order = await s.order(id);
      // Mostly the rightful caller, sometimes anyone.
      const caller = (rightful: `0x${string}`) => ({
        account: random(8) === 0 ? s.addr(wallets[random(5)]) : rightful,
      });
      const args: [bigint] = [id];
      const w = s.escrow.write;
      const actions = [
        () =>
          w.createOrder([
            s.addr(random(2) ? s.supplier : s.supplier2),
            s.addr(s.arbiter),
            BigInt(random(1000) + 1),
            now + (random(60) + 1) * DAY,
            ARBITRATION,
          ]),
        () => w.fund(args, caller(order.buyer)),
        () => w.fund(args, caller(order.buyer)),
        () =>
          w.markDelivered(
            [id, numberToHex(random(6) + 1, { size: 32 }), HASH],
            caller(order.supplier),
          ),
        () =>
          w.markDelivered(
            [id, numberToHex(random(6) + 1, { size: 32 }), HASH],
            caller(order.supplier),
          ),
        () => w.recordReminder(args),
        () => w.recordReminder(args),
        () => w.releaseAfterReview(args),
        () => w.approve(args, caller(order.buyer)),
        () => w.openDispute(args, caller(order.buyer)),
        () =>
          w.resolveDispute(
            [id, BigInt(random(4) ? random(Number(order.amount) + 2) : 0)],
            caller(order.arbiter),
          ),
        () => w.settleExpiredDispute(args),
        () => w.refund(args, caller(order.buyer)),
        () => w.cancelOrder(args, caller(order.buyer)),
        () => w.withdraw(args, caller(random(2) ? order.supplier : order.buyer)),
      ];
      // Often jump to within a second of the order's next deadline, sometimes by any time.
      const jump = random(8);
      const moments: Record<number, number> = {
        [Status.Funded]: order.deliveryDeadline,
        [Status.Delivered]: order.lastNoticeAt + 7 * DAY,
        [Status.Disputed]: order.disputedAt + order.arbitrationPeriod,
      };
      const moment = moments[order.status];
      if (jump < 3 && moment !== undefined) {
        await s.time.increaseTo(Math.max(moment - 2 + random(4), (await s.time.latest()) + 1));
      } else if (jump === 3) {
        await s.time.increase(random(10) * DAY + 1);
      }
      const now = await s.time.latest();
      try {
        // Mostly pick an action that suits the order's state, otherwise any action.
        const fitting: Record<number, number[]> = {
          [Status.Created]: [1, 2, 13],
          [Status.Funded]: [3, 4, 3, 4, 12],
          [Status.Delivered]: [5, 6, 5, 6, 7, 7, 8, 9],
          [Status.Disputed]: [10, 11],
          [Status.Released]: [14, 0],
          [Status.Resolved]: [14, 14, 0],
        };
        const choices = random(4) ? fitting[order.status] : undefined;
        const chosen = choices ? choices[random(choices.length)]! : random(actions.length);
        await actions[count === 0n ? 0 : chosen]!();
        accepted++;
      } catch (error) {
        // Only the contract's own refusals are expected, never an arithmetic failure.
        assert.match(
          String(error),
          /custom error|reverted with|unknown account|zero address|invalid/i,
        );
        assert.doesNotMatch(String(error), /panic|InsufficientBalance|UnexpectedTokenAmount/i);
      }

      let owed = 0n;
      const paidInvoices = new Set<string>();
      for (let i = 1n; i <= (await s.escrow.read.orderCount()); i++) {
        const o = await s.order(i);
        reached.add(o.status);
        const holdsDeposit = (
          [Status.Funded, Status.Delivered, Status.Disputed] as number[]
        ).includes(o.status);
        owed += holdsDeposit ? o.amount : o.supplierDue + o.buyerDue;
        const claimed = ([Status.Delivered, Status.Disputed, Status.Released] as number[]).includes(
          o.status,
        );
        if (claimed || (o.status === Status.Resolved && o.supplierDue > 0n)) {
          const invoice = `${o.supplier}:${o.invoiceKey}`;
          assert.ok(!paidInvoices.has(invoice), `invoice used twice: ${invoice}`);
          paidInvoices.add(invoice);
        }
      }
      assert.equal(await s.token.read.balanceOf([s.escrow.address]), owed, `step ${step}`);
    }
    for (const status of reached) {
      reachedOverall.add(status);
    }
    const balances = await Promise.all(
      [...wallets.map(s.addr), s.escrow.address].map((a) => s.token.read.balanceOf([a])),
    );
    assert.equal(
      balances.reduce((a, b) => a + b),
      supply,
    );
    assert.equal(await s.token.read.balanceOf([s.addr(s.arbiter)]), 0n);
    assert.equal(await s.token.read.balanceOf([s.addr(s.stranger)]), 0n);
    acceptedOverall += accepted;
  });
}

it("random use reached every state and did enough", () => {
  assert.ok(acceptedOverall > (RUNS * STEPS) / 5, `only ${acceptedOverall} actions accepted`);
  assert.deepEqual(
    [...reachedOverall].sort(),
    Object.values(Status).filter((status) => status !== Status.None),
  );
});
