import { parseAbi } from "viem";

/** The parts of the contracts that the tools use. A test checks them against the compiled contract. */
export const escrowAbi = parseAbi([
  "struct Order { address buyer; uint40 deliveryDeadline; uint40 arbitrationPeriod; uint8 status; address supplier; uint40 lastNoticeAt; uint40 disputedAt; uint8 reminders; address arbiter; uint128 amount; uint128 supplierDue; uint128 buyerDue; bytes32 invoiceKey; bytes32 invoiceHash; }",
  "function token() view returns (address)",
  "function orderCount() view returns (uint256)",
  "function getOrder(uint256 orderId) view returns (Order)",
  "function createOrder(address supplier, address arbiter, uint128 amount, uint40 deliveryDeadline, uint40 arbitrationPeriod) returns (uint256 orderId)",
  "function recordReminder(uint256 orderId)",
  "event OrderCreated(uint256 indexed orderId, address indexed buyer, address indexed supplier, address arbiter, uint256 amount, uint256 deliveryDeadline, uint256 arbitrationPeriod)",
  "event OrderFunded(uint256 indexed orderId, uint256 amount)",
  "event DeliveryMarked(uint256 indexed orderId, bytes32 indexed invoiceKey, bytes32 invoiceHash)",
  "event ReminderRecorded(uint256 indexed orderId, uint256 number)",
  "event DisputeOpened(uint256 indexed orderId, uint256 arbitrationEndsAt)",
  "event DisputeSettled(uint256 indexed orderId, uint256 supplierAmount, uint256 buyerAmount, bool byArbiter)",
]);

/** Freeze and pause events as published by USDC-style and USDT-style coins. */
export const freezeAbi = parseAbi([
  "event Blacklisted(address indexed account)",
  "event UnBlacklisted(address indexed account)",
  "event AddedBlackList(address account)",
  "event RemovedBlackList(address account)",
  "event Pause()",
  "event Unpause()",
]);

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
