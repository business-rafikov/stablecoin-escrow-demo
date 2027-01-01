import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { artifacts } from "hardhat";
import { encodeFunctionData, toFunctionSelector, zeroAddress, zeroHash } from "viem";
import { Status } from "../../local/libs/abi.ts";
import { AMOUNT, ARBITRATION, DAY, HASH, KEY, KEY_2, setup } from "../helpers.ts";

describe("order and deposit", () => {
  it("stores the agreed terms", async () => {
    const s = await setup();
    const { id, deadline } = await s.create();
    const order = await s.order(id);
    assert.equal(id, 1n);
    assert.equal(order.buyer.toLowerCase(), s.addr(s.buyer));
    assert.equal(order.supplier.toLowerCase(), s.addr(s.supplier));
    assert.equal(order.arbiter.toLowerCase(), s.addr(s.arbiter));
    assert.equal(order.amount, AMOUNT);
    assert.equal(order.deliveryDeadline, deadline);
    assert.equal(order.arbitrationPeriod, ARBITRATION);
    assert.equal(order.status, Status.Created);
  });

  it("rejects invalid terms", async () => {
    const s = await setup();
    const { assertions } = s.viem;
    const [b, sup, arb] = [s.addr(s.buyer), s.addr(s.supplier), s.addr(s.arbiter)];
    const now = await s.time.latest();
    const late = now + 30 * DAY;
    const rejects = async (
      args: [`0x${string}`, `0x${string}`, bigint, number, number],
      error: any,
    ) => assertions.revertWithCustomError(s.escrow.write.createOrder(args), s.escrow, error);

    for (const [supplier, arbiter] of [
      [zeroAddress, arb],
      [sup, zeroAddress],
      [sup, sup],
      [b, arb],
      [sup, b],
    ] as const) {
      await rejects([supplier, arbiter, AMOUNT, late, ARBITRATION], "InvalidParties");
    }
    await rejects([sup, arb, 0n, late, ARBITRATION], "InvalidAmount");
    await rejects([sup, arb, AMOUNT, now, ARBITRATION], "InvalidDeliveryDeadline");
    await rejects([sup, arb, AMOUNT, now + 366 * DAY, ARBITRATION], "InvalidDeliveryDeadline");
    await rejects([sup, arb, AMOUNT, late, 7 * DAY - 1], "InvalidArbitrationPeriod");
    await rejects([sup, arb, AMOUNT, late, 90 * DAY + 1], "InvalidArbitrationPeriod");
    await s.escrow.write.createOrder([sup, arb, AMOUNT, late, 7 * DAY]);
    await s.escrow.write.createOrder([sup, arb, AMOUNT, late, 90 * DAY]);
  });

  it("locks the exact deposit once, from the buyer only", async () => {
    const s = await setup();
    const { id } = await s.create();
    await s.viem.assertions.revertWithCustomError(
      s.escrow.write.fund([id], s.by(s.stranger)),
      s.escrow,
      "NotAuthorized",
    );
    await s.escrow.write.fund([id]);
    assert.equal(await s.token.read.balanceOf([s.escrow.address]), AMOUNT);
    await s.viem.assertions.revertWithCustomError(
      s.escrow.write.fund([id]),
      s.escrow,
      "WrongStatus",
    );
  });

  it("accepts a deposit at the deadline but not after it", async () => {
    const s = await setup();
    const first = await s.create();
    await s.at(first.deadline);
    await s.escrow.write.fund([first.id]);
    const second = await s.create();
    await s.at(second.deadline + 1);
    await s.viem.assertions.revertWithCustomError(
      s.escrow.write.fund([second.id]),
      s.escrow,
      "DeadlinePassed",
    );
  });

  it("lets only the buyer cancel, and only before the deposit", async () => {
    const s = await setup();
    const { id } = await s.create();
    await s.viem.assertions.revertWithCustomError(
      s.escrow.write.cancelOrder([id], s.by(s.supplier)),
      s.escrow,
      "NotAuthorized",
    );
    await s.escrow.write.cancelOrder([id]);
    await s.viem.assertions.revertWithCustomError(
      s.escrow.write.fund([id]),
      s.escrow,
      "WrongStatus",
    );
    const other = await s.funded();
    await s.viem.assertions.revertWithCustomError(
      s.escrow.write.cancelOrder([other.id]),
      s.escrow,
      "WrongStatus",
    );
  });
});

describe("delivery and refund", () => {
  it("records the invoice at the deadline, from the supplier only", async () => {
    const s = await setup();
    const { id, deadline } = await s.funded();
    await s.viem.assertions.revertWithCustomError(
      s.escrow.write.markDelivered([id, KEY, HASH]),
      s.escrow,
      "NotAuthorized",
    );
    await s.viem.assertions.revertWithCustomError(
      s.escrow.write.markDelivered([id, zeroHash, HASH], s.by(s.supplier)),
      s.escrow,
      "InvalidInvoice",
    );
    await s.viem.assertions.revertWithCustomError(
      s.escrow.write.markDelivered([id, KEY, zeroHash], s.by(s.supplier)),
      s.escrow,
      "InvalidInvoice",
    );
    await s.at(deadline);
    await s.escrow.write.markDelivered([id, KEY, HASH], s.by(s.supplier));
    const order = await s.order(id);
    assert.deepEqual(
      [order.status, order.invoiceKey, order.invoiceHash],
      [Status.Delivered, KEY, HASH],
    );
    await s.at(deadline + 1);
    await s.viem.assertions.revertWithCustomError(
      s.escrow.write.refund([id]),
      s.escrow,
      "WrongStatus",
    );
  });

  it("refunds the buyer only after the deadline, and then blocks delivery", async () => {
    const s = await setup();
    const { id, deadline } = await s.funded();
    await s.at(deadline);
    await s.viem.assertions.revertWithCustomError(
      s.escrow.write.refund([id]),
      s.escrow,
      "TooEarly",
    );
    await s.at(deadline + 1);
    await s.viem.assertions.revertWithCustomError(
      s.escrow.write.markDelivered([id, KEY, HASH], s.by(s.supplier)),
      s.escrow,
      "DeadlinePassed",
    );
    await s.viem.assertions.revertWithCustomError(
      s.escrow.write.refund([id], s.by(s.stranger)),
      s.escrow,
      "NotAuthorized",
    );
    const before = await s.token.read.balanceOf([s.addr(s.buyer)]);
    await s.escrow.write.refund([id]);
    assert.equal(await s.token.read.balanceOf([s.addr(s.buyer)]), before + AMOUNT);
    await s.viem.assertions.revertWithCustomError(
      s.escrow.write.refund([id]),
      s.escrow,
      "WrongStatus",
    );
  });
});

describe("duplicate invoices", () => {
  it("rejects the same supplier and number, and accepts another number or supplier", async () => {
    const s = await setup();
    const first = await s.delivered();
    const second = await s.funded();
    await s.viem.assertions.revertWithCustomErrorWithArgs(
      s.escrow.write.markDelivered([second.id, KEY, HASH], s.by(s.supplier)),
      s.escrow,
      "DuplicateInvoice",
      [first.id],
    );
    await s.escrow.write.markDelivered([second.id, KEY_2, HASH], s.by(s.supplier));
    const third = await s.funded({ supplier: s.addr(s.supplier2) });
    await s.escrow.write.markDelivered([third.id, KEY, HASH], s.by(s.supplier2));
    assert.equal(await s.escrow.read.invoiceOrder([s.addr(s.supplier), KEY]), first.id);
  });

  it("frees the number only when the supplier was awarded nothing", async () => {
    for (const [award, free] of [
      [0n, true],
      [1n, false],
    ] as const) {
      const s = await setup();
      const first = await s.disputed();
      await s.escrow.write.resolveDispute([first.id, award], s.by(s.arbiter));
      const second = await s.funded();
      const again = s.escrow.write.markDelivered([second.id, KEY, HASH], s.by(s.supplier));
      if (free) {
        await again;
      } else {
        await s.viem.assertions.revertWithCustomError(again, s.escrow, "DuplicateInvoice");
      }
    }
  });
});

describe("review", () => {
  it("lets only the buyer approve, then pays the supplier once", async () => {
    const s = await setup();
    const { id } = await s.delivered();
    for (const wallet of [s.supplier, s.arbiter, s.stranger]) {
      await s.viem.assertions.revertWithCustomError(
        s.escrow.write.approve([id], s.by(wallet)),
        s.escrow,
        "NotAuthorized",
      );
    }
    await s.viem.assertions.revertWithCustomError(
      s.escrow.write.withdraw([id], s.by(s.supplier)),
      s.escrow,
      "NothingToWithdraw",
    );
    await s.escrow.write.approve([id]);
    await s.viem.assertions.revertWithCustomError(
      s.escrow.write.withdraw([id], s.by(s.arbiter)),
      s.escrow,
      "NotAuthorized",
    );
    await s.viem.assertions.revertWithCustomError(
      s.escrow.write.withdraw([id]),
      s.escrow,
      "NothingToWithdraw",
    );
    await s.escrow.write.withdraw([id], s.by(s.supplier));
    assert.equal(await s.token.read.balanceOf([s.addr(s.supplier)]), AMOUNT);
    await s.viem.assertions.revertWithCustomError(
      s.escrow.write.withdraw([id], s.by(s.supplier)),
      s.escrow,
      "NothingToWithdraw",
    );
  });

  it("spaces both reminders 7 days apart and allows no third", async () => {
    const s = await setup();
    const { id, deliveredAt } = await s.delivered();
    const remind = () => s.escrow.write.recordReminder([id], s.by(s.stranger));
    await s.at(deliveredAt + 7 * DAY - 1);
    await s.viem.assertions.revertWithCustomError(remind(), s.escrow, "TooEarly");
    await s.at(deliveredAt + 9 * DAY);
    await remind();
    await s.at(deliveredAt + 16 * DAY - 1);
    await s.viem.assertions.revertWithCustomError(remind(), s.escrow, "TooEarly");
    assert.equal(await s.escrow.read.reviewEndsAt([id]), 0n);
    await s.at(deliveredAt + 16 * DAY);
    await remind();
    assert.equal(await s.escrow.read.reviewEndsAt([id]), BigInt(deliveredAt + 23 * DAY));
    await s.at(deliveredAt + 40 * DAY);
    await s.viem.assertions.revertWithCustomError(remind(), s.escrow, "AllRemindersRecorded");
  });

  it("never releases without both reminders, however late", async () => {
    const s = await setup();
    const { id, deliveredAt } = await s.delivered();
    await s.at(deliveredAt + 1000 * DAY);
    await s.viem.assertions.revertWithCustomError(
      s.escrow.write.releaseAfterReview([id]),
      s.escrow,
      "TooEarly",
    );
    await s.escrow.write.recordReminder([id]);
    await s.at(deliveredAt + 2000 * DAY);
    await s.viem.assertions.revertWithCustomError(
      s.escrow.write.releaseAfterReview([id]),
      s.escrow,
      "TooEarly",
    );
    await s.escrow.write.openDispute([id]);
  });

  it("switches from dispute to release exactly when the review ends", async () => {
    const a = await setup();
    const first = await a.reminded();
    await a.at(first.reviewEnd);
    await a.viem.assertions.revertWithCustomError(
      a.escrow.write.releaseAfterReview([first.id]),
      a.escrow,
      "TooEarly",
    );

    const b = await setup();
    const second = await b.reminded();
    await b.at(second.reviewEnd);
    await b.escrow.write.openDispute([second.id]);

    const c = await setup();
    const third = await c.reminded();
    await c.at(third.reviewEnd + 1);
    await c.viem.assertions.revertWithCustomError(
      c.escrow.write.openDispute([third.id]),
      c.escrow,
      "DeadlinePassed",
    );
    await c.escrow.write.releaseAfterReview([third.id], c.by(c.stranger));
    await c.escrow.write.withdraw([third.id], c.by(c.supplier));
    assert.equal(await c.token.read.balanceOf([c.addr(c.supplier)]), AMOUNT);
  });
});

describe("dispute", () => {
  it("can be opened by the buyer only, and only after delivery", async () => {
    const s = await setup();
    const { id } = await s.funded();
    await s.viem.assertions.revertWithCustomError(
      s.escrow.write.openDispute([id]),
      s.escrow,
      "WrongStatus",
    );
    await s.escrow.write.markDelivered([id, KEY, HASH], s.by(s.supplier));
    await s.viem.assertions.revertWithCustomError(
      s.escrow.write.openDispute([id], s.by(s.supplier)),
      s.escrow,
      "NotAuthorized",
    );
    await s.escrow.write.openDispute([id]);
    for (const action of [
      s.escrow.write.approve,
      s.escrow.write.releaseAfterReview,
      s.escrow.write.recordReminder,
    ]) {
      await s.viem.assertions.revertWithCustomError(action([id]), s.escrow, "WrongStatus");
    }
  });

  it("lets only the arbiter split the amount, up to the last moment", async () => {
    const s = await setup();
    const { id, arbitrationEnd } = await s.disputed();
    for (const wallet of [s.buyer, s.supplier, s.stranger]) {
      await s.viem.assertions.revertWithCustomError(
        s.escrow.write.resolveDispute([id, 1n], s.by(wallet)),
        s.escrow,
        "NotAuthorized",
      );
    }
    await s.viem.assertions.revertWithCustomError(
      s.escrow.write.resolveDispute([id, AMOUNT + 1n], s.by(s.arbiter)),
      s.escrow,
      "InvalidAmount",
    );
    await s.at(arbitrationEnd);
    await s.escrow.write.resolveDispute([id, 300n], s.by(s.arbiter));
    await s.escrow.write.withdraw([id], s.by(s.supplier));
    assert.equal(await s.token.read.balanceOf([s.addr(s.supplier)]), 300n);
    assert.equal(await s.token.read.balanceOf([s.escrow.address]), AMOUNT - 300n);
    await s.escrow.write.withdraw([id]);
    assert.equal(await s.token.read.balanceOf([s.escrow.address]), 0n);
    assert.equal(await s.token.read.balanceOf([s.addr(s.arbiter)]), 0n);
  });

  it("splits equally when the arbiter stays silent, with the odd unit to the buyer", async () => {
    const s = await setup();
    const { id, arbitrationEnd } = await s.disputed();
    await s.at(arbitrationEnd);
    await s.viem.assertions.revertWithCustomError(
      s.escrow.write.settleExpiredDispute([id]),
      s.escrow,
      "TooEarly",
    );
    await s.at(arbitrationEnd + 1);
    await s.viem.assertions.revertWithCustomError(
      s.escrow.write.resolveDispute([id, 0n], s.by(s.arbiter)),
      s.escrow,
      "DeadlinePassed",
    );
    await s.escrow.write.settleExpiredDispute([id], s.by(s.stranger));
    const order = await s.order(id);
    assert.deepEqual([order.supplierDue, order.buyerDue], [AMOUNT / 2n, AMOUNT / 2n + 1n]);
  });
});

describe("coin behaviour", () => {
  it("lets one side withdraw while the other is frozen, and pays the other later", async () => {
    const s = await setup();
    const { id } = await s.disputed();
    await s.escrow.write.resolveDispute([id, 500n], s.by(s.arbiter));
    await s.token.write.setFrozen([s.addr(s.supplier), true]);
    await s.viem.assertions.revertWithCustomError(
      s.escrow.write.withdraw([id], s.by(s.supplier)),
      s.token,
      "AccountFrozen",
    );
    await s.escrow.write.withdraw([id]);
    await s.token.write.setFrozen([s.addr(s.supplier), false]);
    await s.escrow.write.withdraw([id], s.by(s.supplier));
    assert.equal(await s.token.read.balanceOf([s.addr(s.supplier)]), 500n);
  });

  it("keeps a refund available while the buyer is frozen", async () => {
    const s = await setup();
    const { id, deadline } = await s.funded();
    await s.token.write.setFrozen([s.addr(s.buyer), true]);
    await s.at(deadline + 1);
    await s.viem.assertions.revertWithCustomError(
      s.escrow.write.refund([id]),
      s.token,
      "AccountFrozen",
    );
    await s.token.write.setFrozen([s.addr(s.buyer), false]);
    await s.escrow.write.refund([id]);
  });

  it("rejects coins that deduct a fee, and addresses that are not contracts", async () => {
    const s = await setup();
    const bad = await s.viem.deployContract("HostileToken");
    const escrow = await s.viem.deployContract("SupplierEscrow", [bad.address]);
    await bad.write.mint([s.addr(s.buyer), AMOUNT]);
    await bad.write.approve([escrow.address, AMOUNT]);
    await bad.write.setFee([1n]);
    await escrow.write.createOrder([
      s.addr(s.supplier),
      s.addr(s.arbiter),
      AMOUNT,
      (await s.time.latest()) + DAY,
      ARBITRATION,
    ]);
    await s.viem.assertions.revertWithCustomError(
      escrow.write.fund([1n]),
      escrow,
      "UnexpectedTokenAmount",
    );
    await s.viem.assertions.revertWithCustomError(
      s.viem.deployContract("SupplierEscrow", [s.addr(s.stranger)]) as never,
      escrow,
      "InvalidToken",
    );
  });

  it("blocks a hostile coin that calls back during a payout", async () => {
    const s = await setup();
    const bad = await s.viem.deployContract("HostileToken");
    const escrow = await s.viem.deployContract("SupplierEscrow", [bad.address]);
    const call = (functionName: string, args: unknown[]) =>
      encodeFunctionData({ abi: escrow.abi, functionName, args } as never);
    const act = (functionName: string, args: unknown[]) =>
      bad.write.execute([escrow.address, call(functionName, args)]);
    const deadline = (await s.time.latest()) + DAY;

    // The coin is the buyer of two orders, so a nested refund would pass every other check.
    await bad.write.mint([bad.address, AMOUNT * 2n]);
    await bad.write.execute([
      bad.address,
      encodeFunctionData({
        abi: bad.abi,
        functionName: "approve",
        args: [escrow.address, AMOUNT * 2n],
      }),
    ]);
    for (const id of [1n, 2n]) {
      await act("createOrder", [
        s.addr(s.supplier),
        s.addr(s.arbiter),
        AMOUNT,
        deadline,
        ARBITRATION,
      ]);
      await act("fund", [id]);
    }
    await s.time.increaseTo(deadline + 1);
    await bad.write.setCallback([escrow.address, call("refund", [2n])]);
    await act("refund", [1n]);
    assert.equal(await bad.read.callSucceeded(), false);
    assert.equal(await bad.read.callResult(), toFunctionSelector("ReentrancyGuardReentrantCall()"));
    assert.equal(await bad.read.balanceOf([escrow.address]), AMOUNT);
    await act("refund", [2n]);
  });
});

it("offers exactly the expected actions and no administrator functions", async () => {
  const { abi } = await artifacts.readArtifact("SupplierEscrow");
  const actions = abi.flatMap((item) =>
    item.type === "function" && !["view", "pure"].includes(item.stateMutability)
      ? [item.name as string]
      : [],
  );
  assert.deepEqual(actions.sort(), [
    "approve",
    "cancelOrder",
    "createOrder",
    "fund",
    "markDelivered",
    "openDispute",
    "recordReminder",
    "refund",
    "releaseAfterReview",
    "resolveDispute",
    "settleExpiredDispute",
    "withdraw",
  ]);
});
