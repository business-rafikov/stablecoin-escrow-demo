/**
 * Turns blockchain events into emails for the buyer, supplier and arbiter.
 *
 * Each round reads new events from the escrow and its coin and sends the waiting emails. Once an
 * hour, it also records due reminders. From the events it keeps a list of the orders that still
 * hold money, so that it never has to ask the network about all orders.
 *
 * Progress and unsent messages are saved, so nothing is lost when the program stops or the email
 * provider fails. local/server/index.ts runs these rounds.
 */

import { erc20Abi, formatUnits, isAddressEqual, type Address, type PublicClient } from "viem";
import {
  escrowAbi,
  freezeAbi,
  REMINDER_INTERVAL,
  REQUIRED_REMINDERS,
  Status,
} from "../libs/abi.ts";
import { ROLES, type ContactBook, type Role } from "../libs/contacts.ts";
import { readJson, writeJson } from "../libs/files.ts";
import type { SendEmail } from "./mailer.ts";

interface PendingMessage {
  /** Transaction, event and recipient: the same event never queues twice. */
  id: string;
  orderId: string;
  role: Role;
  subject: string;
  text: string;
}

/** An order whose money is still in the escrow. */
interface OpenOrder extends Record<Role, Address> {
  /** Delivered, and the buyer may still need a reminder. */
  needsReminder: boolean;
}

interface State {
  nextBlock: string;
  openOrders: Record<string, OpenOrder>;
  /** Emails are looked up when sending, so this file holds no addresses. */
  pending: PendingMessage[];
}

export interface NotifierOptions {
  client: PublicClient;
  escrow: Address;
  contacts: ContactBook;
  send: SendEmail;
  statePath: string;
  /** First block to read when there is no saved state. */
  startBlock?: bigint;
  /** Blocks to wait before trusting an event. Use more than 0 on public networks. */
  confirmations?: bigint;
  /** Records due reminders on the blockchain. Without it, the notifier only sends emails. */
  recordReminder?: (orderId: bigint) => Promise<void>;
  /** Time between two searches for due reminders. One hour by default. */
  reminderCheckMs?: number;
  log?: (message: string) => void;
}

const BLOCKS_PER_REQUEST = 1000n;

const formatTime = (seconds: bigint | number) =>
  `${new Date(Number(seconds) * 1000).toISOString().slice(0, 16).replace("T", " ")} UTC`;

const errorText = (error: unknown) =>
  error instanceof Error ? error.message.split("\n")[0]! : String(error);

export class Notifier {
  readonly #options: NotifierOptions;
  readonly #log: (message: string) => void;
  #state: State;
  #nextReminderCheck = 0;
  #coin?: { address: Address; symbol: string; decimals: number };

  constructor(options: NotifierOptions) {
    this.#options = options;
    this.#log = options.log ?? console.log;
    this.#state = readJson(options.statePath, {
      nextBlock: String(options.startBlock ?? 0n),
      openOrders: {},
      pending: [],
    });
  }

  get pendingCount(): number {
    return this.#state.pending.length;
  }

  /** One round: read new events, record due reminders, send what is waiting. */
  async run(): Promise<void> {
    await this.#readEvents();
    if (await this.#recordDueReminders()) {
      await this.#readEvents();
    }
    await this.#sendPending();
  }

  /** Returns whether any reminder was recorded. */
  async #recordDueReminders(): Promise<boolean> {
    const { client, recordReminder, reminderCheckMs = 60 * 60 * 1000 } = this.#options;
    const startedAt = Date.now();
    const waiting = Object.keys(this.#state.openOrders).filter(
      (orderId) => this.#state.openOrders[orderId]!.needsReminder,
    );
    if (!recordReminder || startedAt < this.#nextReminderCheck || waiting.length === 0) {
      return false;
    }

    const { timestamp } = await client.getBlock();
    let recorded = false;
    let failed = false;
    for (const orderId of waiting.map(BigInt)) {
      const order = await this.#readOrder(orderId);
      const due =
        order.status === Status.Delivered &&
        order.reminders < REQUIRED_REMINDERS &&
        timestamp >= BigInt(order.lastNoticeAt + REMINDER_INTERVAL);
      if (!due) {
        continue;
      }
      try {
        await recordReminder(orderId);
        recorded = true;
      } catch (error) {
        failed = true;
        this.#log(`Order ${orderId}: reminder not recorded, will retry. ${errorText(error)}`);
      }
    }
    // After a failure, the next round tries again instead of waiting for the full interval.
    this.#nextReminderCheck = failed ? 0 : startedAt + reminderCheckMs;
    return recorded;
  }

  async #readEvents(): Promise<void> {
    const { client, escrow, confirmations = 0n } = this.#options;
    const coin = await this.#loadCoin();
    const latest = await client.getBlockNumber({ cacheTime: 0 });
    const last = latest - confirmations;
    if (BigInt(this.#state.nextBlock) > latest + 1n) {
      this.#log(
        `The saved progress is ahead of the blockchain, which ends at block ${latest}. ` +
          "If the local blockchain was restarted, delete the data folder.",
      );
    }

    for (
      let from = BigInt(this.#state.nextBlock);
      from <= last;
      from = BigInt(this.#state.nextBlock)
    ) {
      const to = from + BLOCKS_PER_REQUEST - 1n < last ? from + BLOCKS_PER_REQUEST - 1n : last;
      const range = { fromBlock: from, toBlock: to, strict: true } as const;
      const escrowEvents = await client.getContractEvents({
        address: escrow,
        abi: escrowAbi,
        ...range,
      });
      const coinEvents = await client.getContractEvents({
        address: coin.address,
        abi: freezeAbi,
        ...range,
      });

      const messages: PendingMessage[] = [];
      const add = (
        log: { transactionHash: string; logIndex: number },
        orderId: bigint,
        subject: string,
        text: string,
      ) => {
        for (const role of ROLES) {
          messages.push({
            id: `${log.transactionHash}:${log.logIndex}:${orderId}:${role}`,
            orderId: String(orderId),
            role,
            subject: `Order ${orderId}: ${subject}`,
            text: `${text}\n\nYou receive this as the ${role} of order ${orderId} in escrow ${escrow}.`,
          });
        }
      };

      for (const log of escrowEvents) {
        await this.#track(log.eventName, log.args.orderId, log.args);
        const content = await this.#describe(log, coin);
        if (content) {
          add(log, log.args.orderId, content.subject, content.text);
        }
      }
      for (const log of coinEvents) {
        const account =
          log.eventName === "Pause" || log.eventName === "Unpause" ? undefined : log.args.account;
        const affectsAll = !account || isAddressEqual(account, escrow);
        const lifted = ["UnBlacklisted", "RemovedBlackList", "Unpause"].includes(log.eventName);
        const scope = !account
          ? `All ${coin.symbol} transfers`
          : affectsAll
            ? "The escrow contract's funds"
            : `The wallet ${account}`;
        for (const [orderId, order] of Object.entries(this.#state.openOrders)) {
          const party = ROLES.find((role) => account && isAddressEqual(order[role], account));
          if (!affectsAll && !party) {
            continue;
          }
          const who = party && !affectsAll ? ` It belongs to the ${party}.` : "";
          add(
            log,
            BigInt(orderId),
            lifted ? "coin freeze lifted" : "coin freeze",
            lifted
              ? `${scope} can move again.${who}`
              : `${scope} ${account && !affectsAll ? "was" : "were"} frozen by the issuer of ${coin.symbol}.${who} ` +
                  "Deposits or withdrawals for this order may fail until the issuer lifts the freeze. " +
                  "The escrow contract cannot prevent or reverse this, and its deadlines keep running.",
          );
        }
      }

      const known = new Set(this.#state.pending.map((message) => message.id));
      this.#state.pending.push(...messages.filter((message) => !known.has(message.id)));
      this.#state.nextBlock = String(to + 1n);
      this.#save();
    }
  }

  /** Keeps the list of open orders up to date. Reading the same event twice is harmless. */
  async #track(eventName: string, orderId: bigint, args: object): Promise<void> {
    const { openOrders } = this.#state;
    const id = String(orderId);
    const setNeedsReminder = (needsReminder: boolean) => {
      if (openOrders[id]) {
        openOrders[id].needsReminder = needsReminder;
      }
    };

    switch (eventName) {
      case "OrderFunded": {
        const { buyer, supplier, arbiter } = await this.#readOrder(orderId);
        openOrders[id] = { buyer, supplier, arbiter, needsReminder: false };
        break;
      }
      case "DeliveryMarked":
        setNeedsReminder(true);
        break;
      case "ReminderRecorded":
        setNeedsReminder("number" in args && Number(args.number) < REQUIRED_REMINDERS);
        break;
      case "PaymentReleased":
      case "DisputeOpened":
        setNeedsReminder(false);
        break;
      case "OrderRefunded":
        delete openOrders[id];
        break;
      case "Withdrawn": {
        const { supplierDue, buyerDue } = await this.#readOrder(orderId);
        if (supplierDue + buyerDue === 0n) {
          delete openOrders[id];
        }
        break;
      }
    }
  }

  async #describe(
    log: { eventName: string; args: Record<string, unknown>; blockNumber: bigint },
    coin: { address: Address; symbol: string; decimals: number },
  ): Promise<{ subject: string; text: string } | undefined> {
    const money = (value: unknown) =>
      `${formatUnits(value as bigint, coin.decimals)} ${coin.symbol}`;
    const eventTime = async () =>
      (await this.#options.client.getBlock({ blockNumber: log.blockNumber })).timestamp;

    switch (log.eventName) {
      case "OrderFunded": {
        const { escrow } = this.#options;
        const order = await this.#readOrder(log.args.orderId as bigint);
        return {
          subject: "deposit locked",
          text:
            "The buyer's deposit is locked in the escrow contract.\n\n" +
            `Contract address: ${escrow}\n` +
            `Order number: ${log.args.orderId}\n` +
            `Amount: ${money(log.args.amount)}\n` +
            `Coin address: ${coin.address}\n` +
            `Delivery deadline: ${formatTime(order.deliveryDeadline)}\n` +
            `Arbiter's time to decide a dispute: ${order.arbitrationPeriod / (24 * 60 * 60)} days\n` +
            `Buyer wallet: ${order.buyer}\n` +
            `Supplier wallet: ${order.supplier}\n` +
            `Arbiter wallet: ${order.arbiter}\n\n` +
            "Supplier: before shipping, compare the contract and coin addresses with a source you trust, not with " +
            "this email alone. Look up the order in the contract, and check that the supplier wallet is yours and " +
            "that you accept the arbiter and the deadlines. " +
            "Mark delivery by the deadline, or the buyer can take the deposit back.",
        };
      }
      case "DeliveryMarked":
        return {
          subject: "supplier marked delivery",
          text:
            "The supplier declared this order delivered. Buyer: check the goods and compare the invoice with " +
            "the blockchain record.\n" +
            `Invoice number fingerprint: ${log.args.invoiceKey}\n` +
            `Invoice document hash: ${log.args.invoiceHash}\n` +
            "Then approve the payment or open a dispute. Without either, the supplier can be paid " +
            "7 days after the second reminder.",
        };
      case "ReminderRecorded": {
        const next = formatTime((await eventTime()) + BigInt(REMINDER_INTERVAL));
        const final = Number(log.args.number) === REQUIRED_REMINDERS;
        return {
          subject: `reminder ${log.args.number} of ${REQUIRED_REMINDERS}, buyer has not answered`,
          text: final
            ? `Final reminder. If the buyer does not open a dispute by ${next}, the supplier can be paid.`
            : `The buyer has neither approved nor disputed the delivery. The final reminder can follow from ${next}.`,
        };
      }
      case "DisputeOpened":
        return {
          subject: "dispute opened",
          text:
            "The buyer disputed the delivery. The arbiter can decide until " +
            `${formatTime(log.args.arbitrationEndsAt as bigint)}. ` +
            "After that, the amount is split equally.",
        };
      case "DisputeSettled": {
        const decision = log.args.byArbiter
          ? "The arbiter decided the dispute."
          : "The arbiter did not decide in time, so the amount was split equally.";
        return {
          subject: "dispute settled",
          text:
            `${decision}\n` +
            `Supplier: ${money(log.args.supplierAmount)}\n` +
            `Buyer: ${money(log.args.buyerAmount)}\n` +
            "Each side withdraws its own share.",
        };
      }
      default:
        return undefined;
    }
  }

  /** A message leaves the list only after the provider accepted it. */
  async #sendPending(): Promise<void> {
    for (const message of [...this.#state.pending]) {
      const to = this.#options.contacts.get(message.orderId)?.[message.role];
      if (!to) {
        this.#log(`Order ${message.orderId}: no email for the ${message.role}, message kept.`);
        continue;
      }
      try {
        await this.#options.send({ to, subject: message.subject, text: message.text });
      } catch (error) {
        this.#log(
          `Order ${message.orderId}: email to the ${message.role} failed, will retry. ${errorText(error)}`,
        );
        continue;
      }
      this.#state.pending = this.#state.pending.filter((other) => other.id !== message.id);
      this.#save();
    }
  }

  async #readOrder(orderId: bigint) {
    return this.#options.client.readContract({
      address: this.#options.escrow,
      abi: escrowAbi,
      functionName: "getOrder",
      args: [orderId],
    });
  }

  async #loadCoin() {
    if (this.#coin) {
      return this.#coin;
    }
    const { client, escrow } = this.#options;
    const address = await client.readContract({
      address: escrow,
      abi: escrowAbi,
      functionName: "token",
    });
    const symbol = await client.readContract({ address, abi: erc20Abi, functionName: "symbol" });
    const decimals = await client.readContract({
      address,
      abi: erc20Abi,
      functionName: "decimals",
    });
    return (this.#coin = { address, symbol, decimals });
  }

  #save(): void {
    writeJson(this.#options.statePath, this.#state);
  }
}
