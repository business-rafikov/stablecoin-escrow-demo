/**
 * The interface between the tools and the blockchain.
 *
 * Describes the functions and events of the escrow contract that the tools use, the freeze events
 * of common stablecoins, and the contract's states and reminder rules. The functions and events
 * must match contracts/SupplierEscrow.sol. A test compares them.
 */

import type { Abi } from "viem";

/** The parts of the escrow contract that the tools use. */
export const escrowAbi = [
  {
    type: "function",
    name: "token",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "address" }],
  },
  {
    type: "function",
    name: "getOrder",
    stateMutability: "view",
    inputs: [{ name: "orderId", type: "uint256" }],
    outputs: [
      {
        name: "",
        type: "tuple",
        components: [
          { name: "buyer", type: "address" },
          { name: "deliveryDeadline", type: "uint40" },
          { name: "arbitrationPeriod", type: "uint40" },
          { name: "status", type: "uint8" },
          { name: "supplier", type: "address" },
          { name: "lastNoticeAt", type: "uint40" },
          { name: "disputedAt", type: "uint40" },
          { name: "reminders", type: "uint8" },
          { name: "arbiter", type: "address" },
          { name: "amount", type: "uint128" },
          { name: "supplierDue", type: "uint128" },
          { name: "buyerDue", type: "uint128" },
          { name: "invoiceKey", type: "bytes32" },
          { name: "invoiceHash", type: "bytes32" },
        ],
      },
    ],
  },
  {
    type: "function",
    name: "createOrder",
    stateMutability: "nonpayable",
    inputs: [
      { name: "supplier", type: "address" },
      { name: "arbiter", type: "address" },
      { name: "amount", type: "uint128" },
      { name: "deliveryDeadline", type: "uint40" },
      { name: "arbitrationPeriod", type: "uint40" },
    ],
    outputs: [{ name: "orderId", type: "uint256" }],
  },
  {
    type: "function",
    name: "recordReminder",
    stateMutability: "nonpayable",
    inputs: [{ name: "orderId", type: "uint256" }],
    outputs: [],
  },
  {
    type: "event",
    name: "OrderCreated",
    inputs: [
      { name: "orderId", type: "uint256", indexed: true },
      { name: "buyer", type: "address", indexed: true },
      { name: "supplier", type: "address", indexed: true },
      { name: "arbiter", type: "address", indexed: false },
      { name: "amount", type: "uint256", indexed: false },
      { name: "deliveryDeadline", type: "uint256", indexed: false },
      { name: "arbitrationPeriod", type: "uint256", indexed: false },
    ],
  },
  {
    type: "event",
    name: "OrderFunded",
    inputs: [
      { name: "orderId", type: "uint256", indexed: true },
      { name: "amount", type: "uint256", indexed: false },
    ],
  },
  {
    type: "event",
    name: "DeliveryMarked",
    inputs: [
      { name: "orderId", type: "uint256", indexed: true },
      { name: "invoiceKey", type: "bytes32", indexed: true },
      { name: "invoiceHash", type: "bytes32", indexed: false },
    ],
  },
  {
    type: "event",
    name: "ReminderRecorded",
    inputs: [
      { name: "orderId", type: "uint256", indexed: true },
      { name: "number", type: "uint256", indexed: false },
    ],
  },
  {
    type: "event",
    name: "DisputeOpened",
    inputs: [
      { name: "orderId", type: "uint256", indexed: true },
      { name: "arbitrationEndsAt", type: "uint256", indexed: false },
    ],
  },
  {
    type: "event",
    name: "DisputeSettled",
    inputs: [
      { name: "orderId", type: "uint256", indexed: true },
      { name: "supplierAmount", type: "uint256", indexed: false },
      { name: "buyerAmount", type: "uint256", indexed: false },
      { name: "byArbiter", type: "bool", indexed: false },
    ],
  },
  {
    type: "event",
    name: "PaymentReleased",
    inputs: [
      { name: "orderId", type: "uint256", indexed: true },
      { name: "approvedByBuyer", type: "bool", indexed: false },
    ],
  },
  {
    type: "event",
    name: "Withdrawn",
    inputs: [
      { name: "orderId", type: "uint256", indexed: true },
      { name: "recipient", type: "address", indexed: true },
      { name: "amount", type: "uint256", indexed: false },
    ],
  },
  {
    type: "event",
    name: "OrderRefunded",
    inputs: [
      { name: "orderId", type: "uint256", indexed: true },
      { name: "amount", type: "uint256", indexed: false },
    ],
  },
] as const satisfies Abi;

/** Freeze and pause events as published by USDC-style and USDT-style coins. */
export const freezeAbi = [
  {
    type: "event",
    name: "Blacklisted",
    inputs: [{ name: "account", type: "address", indexed: true }],
  },
  {
    type: "event",
    name: "UnBlacklisted",
    inputs: [{ name: "account", type: "address", indexed: true }],
  },
  {
    type: "event",
    name: "AddedBlackList",
    inputs: [{ name: "account", type: "address", indexed: false }],
  },
  {
    type: "event",
    name: "RemovedBlackList",
    inputs: [{ name: "account", type: "address", indexed: false }],
  },
  {
    type: "event",
    name: "Pause",
    inputs: [],
  },
  {
    type: "event",
    name: "Unpause",
    inputs: [],
  },
] as const satisfies Abi;

/** Same order as the contract's Status enum. */
export const Status = {
  None: 0,
  Created: 1,
  Funded: 2,
  Delivered: 3,
  Disputed: 4,
  Released: 5,
  Resolved: 6,
  Refunded: 7,
  Cancelled: 8,
} as const;

export const REQUIRED_REMINDERS = 2;
export const REMINDER_INTERVAL = 7 * 24 * 60 * 60;
