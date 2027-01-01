// SPDX-License-Identifier: UNLICENSED
// Proprietary, all rights reserved. See LICENSE.
pragma solidity 0.8.39;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @title Escrow for supplier payments in one stablecoin
/// @notice Holds a buyer's deposit until delivery is approved, reviewed, disputed or missed.
/// @dev There is no owner, fee, pause or upgrade.
/// Money can only reach an order's buyer or supplier.
contract SupplierEscrow is ReentrancyGuard {
    using SafeERC20 for IERC20;

    enum Status {
        None,
        Created,
        Funded,
        Delivered,
        Disputed,
        Released,
        Resolved,
        Refunded,
        Cancelled
    }

    struct Order {
        address buyer;
        uint40 deliveryDeadline;
        uint40 arbitrationPeriod;
        Status status;
        address supplier;
        /// Time of delivery, then of the latest reminder.
        uint40 lastNoticeAt;
        uint40 disputedAt;
        uint8 reminders;
        address arbiter;
        uint128 amount;
        /// Amounts awarded but not yet withdrawn.
        uint128 supplierDue;
        uint128 buyerDue;
        /// Fingerprint of the normalised invoice number.
        bytes32 invoiceKey;
        /// Hash of the invoice document.
        bytes32 invoiceHash;
    }

    uint8 public constant REQUIRED_REMINDERS = 2;
    uint40 public constant REMINDER_INTERVAL = 7 days;
    uint40 public constant MAX_DELIVERY_TIME = 365 days;
    uint40 public constant MIN_ARBITRATION_PERIOD = 7 days;
    uint40 public constant MAX_ARBITRATION_PERIOD = 90 days;

    /// @notice The only coin this contract handles.
    IERC20 public immutable token;

    /// @notice Number of orders created. Order numbers start at 1.
    uint256 public orderCount;

    mapping(uint256 orderId => Order) private _orders;
    mapping(address supplier => mapping(bytes32 invoiceKey => uint256 orderId))
        private _invoiceOrder;

    event OrderCreated(
        uint256 indexed orderId,
        address indexed buyer,
        address indexed supplier,
        address arbiter,
        uint256 amount,
        uint256 deliveryDeadline,
        uint256 arbitrationPeriod
    );
    event OrderCancelled(uint256 indexed orderId);
    event OrderFunded(uint256 indexed orderId, uint256 amount);
    event DeliveryMarked(uint256 indexed orderId, bytes32 indexed invoiceKey, bytes32 invoiceHash);
    event ReminderRecorded(uint256 indexed orderId, uint256 number);
    event PaymentReleased(uint256 indexed orderId, bool approvedByBuyer);
    event DisputeOpened(uint256 indexed orderId, uint256 arbitrationEndsAt);
    event DisputeSettled(
        uint256 indexed orderId,
        uint256 supplierAmount,
        uint256 buyerAmount,
        bool byArbiter
    );
    event Withdrawn(uint256 indexed orderId, address indexed recipient, uint256 amount);
    event OrderRefunded(uint256 indexed orderId, uint256 amount);

    error InvalidToken();
    error InvalidParties();
    error InvalidAmount();
    error InvalidDeliveryDeadline();
    error InvalidArbitrationPeriod();
    error InvalidInvoice();
    error WrongStatus(Status current);
    error NotAuthorized();
    error DeadlinePassed();
    error TooEarly();
    error DuplicateInvoice(uint256 existingOrderId);
    error UnexpectedTokenAmount();
    error NothingToWithdraw();
    error AllRemindersRecorded();

    constructor(IERC20 token_) {
        if (address(token_).code.length == 0) {
            revert InvalidToken();
        }
        token = token_;
    }

    // ---------------------------------------------------------------- Order and deposit

    /// @notice Creates an unfunded order. The caller becomes the buyer.
    function createOrder(
        address supplier,
        address arbiter,
        uint128 amount,
        uint40 deliveryDeadline,
        uint40 arbitrationPeriod
    ) external returns (uint256 orderId) {
        if (
            supplier == address(0) || arbiter == address(0) || supplier == arbiter
                || supplier == msg.sender || arbiter == msg.sender
        ) {
            revert InvalidParties();
        }
        if (amount == 0) {
            revert InvalidAmount();
        }
        if (
            deliveryDeadline <= block.timestamp
                || deliveryDeadline > block.timestamp + MAX_DELIVERY_TIME
        ) {
            revert InvalidDeliveryDeadline();
        }
        if (
            arbitrationPeriod < MIN_ARBITRATION_PERIOD
                || arbitrationPeriod > MAX_ARBITRATION_PERIOD
        ) {
            revert InvalidArbitrationPeriod();
        }

        orderId = ++orderCount;
        Order storage order = _orders[orderId];
        order.buyer = msg.sender;
        order.supplier = supplier;
        order.arbiter = arbiter;
        order.amount = amount;
        order.deliveryDeadline = deliveryDeadline;
        order.arbitrationPeriod = arbitrationPeriod;
        order.status = Status.Created;

        emit OrderCreated(
            orderId,
            msg.sender,
            supplier,
            arbiter,
            amount,
            deliveryDeadline,
            arbitrationPeriod
        );
    }

    /// @notice Cancels an order that has no deposit yet.
    function cancelOrder(uint256 orderId) external {
        Order storage order = _inStatus(orderId, Status.Created);
        _onlyParty(order.buyer);
        order.status = Status.Cancelled;
        emit OrderCancelled(orderId);
    }

    /// @notice Locks the buyer's deposit.
    /// The buyer must first allow this contract to take the amount.
    function fund(uint256 orderId) external nonReentrant {
        Order storage order = _inStatus(orderId, Status.Created);
        _onlyParty(order.buyer);
        if (block.timestamp > order.deliveryDeadline) {
            revert DeadlinePassed();
        }

        uint256 amount = order.amount;
        order.status = Status.Funded;
        emit OrderFunded(orderId, amount);

        // Coins that deduct a fee would leave the escrow short, so the exact amount must arrive.
        uint256 balanceBefore = token.balanceOf(address(this));
        token.safeTransferFrom(msg.sender, address(this), amount);
        if (token.balanceOf(address(this)) != balanceBefore + amount) {
            revert UnexpectedTokenAmount();
        }
    }

    // ---------------------------------------------------------------- Delivery and review

    /// @notice The supplier declares delivery and claims the invoice number.
    /// @param invoiceKey Fingerprint of the normalised invoice number.
    /// @param invoiceHash Hash of the invoice document.
    function markDelivered(uint256 orderId, bytes32 invoiceKey, bytes32 invoiceHash) external {
        Order storage order = _inStatus(orderId, Status.Funded);
        _onlyParty(order.supplier);
        if (block.timestamp > order.deliveryDeadline) {
            revert DeadlinePassed();
        }
        if (invoiceKey == 0 || invoiceHash == 0) {
            revert InvalidInvoice();
        }

        // Claimed here, by the supplier, so that nobody else can use up their invoice numbers.
        uint256 existing = _invoiceOrder[msg.sender][invoiceKey];
        if (existing != 0) {
            revert DuplicateInvoice(existing);
        }
        _invoiceOrder[msg.sender][invoiceKey] = orderId;

        order.invoiceKey = invoiceKey;
        order.invoiceHash = invoiceHash;
        order.lastNoticeAt = uint40(block.timestamp);
        order.status = Status.Delivered;
        emit DeliveryMarked(orderId, invoiceKey, invoiceHash);
    }

    /// @notice Records a reminder to the buyer. Anyone may call this once a reminder is due.
    function recordReminder(uint256 orderId) external {
        Order storage order = _inStatus(orderId, Status.Delivered);
        if (order.reminders == REQUIRED_REMINDERS) {
            revert AllRemindersRecorded();
        }
        if (block.timestamp < order.lastNoticeAt + REMINDER_INTERVAL) {
            revert TooEarly();
        }

        order.lastNoticeAt = uint40(block.timestamp);
        emit ReminderRecorded(orderId, ++order.reminders);
    }

    /// @notice The buyer accepts the delivery.
    function approve(uint256 orderId) external {
        Order storage order = _inStatus(orderId, Status.Delivered);
        _onlyParty(order.buyer);
        _release(orderId, order, true);
    }

    /// @notice Releases the payment when the review ended without a dispute. Anyone may call this.
    function releaseAfterReview(uint256 orderId) external {
        Order storage order = _inStatus(orderId, Status.Delivered);
        if (block.timestamp <= _reviewEndsAt(order)) {
            revert TooEarly();
        }
        _release(orderId, order, false);
    }

    /// @notice The buyer takes the deposit back if nothing was delivered by the deadline.
    function refund(uint256 orderId) external nonReentrant {
        Order storage order = _inStatus(orderId, Status.Funded);
        _onlyParty(order.buyer);
        if (block.timestamp <= order.deliveryDeadline) {
            revert TooEarly();
        }

        uint256 amount = order.amount;
        order.status = Status.Refunded;
        emit OrderRefunded(orderId, amount);
        token.safeTransfer(msg.sender, amount);
    }

    // ---------------------------------------------------------------- Dispute

    /// @notice The buyer disputes the delivery before the review ends.
    function openDispute(uint256 orderId) external {
        Order storage order = _inStatus(orderId, Status.Delivered);
        _onlyParty(order.buyer);
        if (block.timestamp > _reviewEndsAt(order)) {
            revert DeadlinePassed();
        }

        order.disputedAt = uint40(block.timestamp);
        order.status = Status.Disputed;
        emit DisputeOpened(orderId, block.timestamp + order.arbitrationPeriod);
    }

    /// @notice The arbiter sets the supplier's share. The buyer gets the rest.
    function resolveDispute(uint256 orderId, uint128 supplierAmount) external {
        Order storage order = _inStatus(orderId, Status.Disputed);
        _onlyParty(order.arbiter);
        if (block.timestamp > order.disputedAt + order.arbitrationPeriod) {
            revert DeadlinePassed();
        }
        if (supplierAmount > order.amount) {
            revert InvalidAmount();
        }
        _settleDispute(orderId, order, supplierAmount, true);
    }

    /// @notice Splits the amount equally if the arbiter never decided. Anyone may call this.
    /// @dev An odd smallest unit goes to the buyer.
    function settleExpiredDispute(uint256 orderId) external {
        Order storage order = _inStatus(orderId, Status.Disputed);
        if (block.timestamp <= order.disputedAt + order.arbitrationPeriod) {
            revert TooEarly();
        }
        _settleDispute(orderId, order, order.amount / 2, false);
    }

    // ---------------------------------------------------------------- Payout

    /// @notice Pays the caller what an order awarded to them.
    /// @dev Each side withdraws separately, so one blocked wallet cannot hold up the other.
    function withdraw(uint256 orderId) external nonReentrant {
        Order storage order = _orders[orderId];
        uint256 amount;
        if (msg.sender == order.supplier) {
            amount = order.supplierDue;
            order.supplierDue = 0;
        } else if (msg.sender == order.buyer) {
            amount = order.buyerDue;
            order.buyerDue = 0;
        } else {
            revert NotAuthorized();
        }
        if (amount == 0) {
            revert NothingToWithdraw();
        }

        emit Withdrawn(orderId, msg.sender, amount);
        token.safeTransfer(msg.sender, amount);
    }

    // ---------------------------------------------------------------- Views

    function getOrder(uint256 orderId) external view returns (Order memory) {
        return _orders[orderId];
    }

    /// @notice End of the review, or 0 while it is still unknown because reminders are missing.
    function reviewEndsAt(uint256 orderId) external view returns (uint256) {
        Order storage order = _orders[orderId];
        return order.reminders == REQUIRED_REMINDERS ? _reviewEndsAt(order) : 0;
    }

    /// @notice The order that uses a supplier's invoice number, or 0 if it is free.
    function invoiceOrder(address supplier, bytes32 invoiceKey) external view returns (uint256) {
        return _invoiceOrder[supplier][invoiceKey];
    }

    // ---------------------------------------------------------------- Internal

    function _inStatus(
        uint256 orderId,
        Status expected
    ) private view returns (Order storage order) {
        order = _orders[orderId];
        if (order.status != expected) {
            revert WrongStatus(order.status);
        }
    }

    function _onlyParty(address party) private view {
        if (msg.sender != party) {
            revert NotAuthorized();
        }
    }

    /// @dev Without all reminders the review stays open, however much time has passed.
    function _reviewEndsAt(Order storage order) private view returns (uint256) {
        if (order.reminders < REQUIRED_REMINDERS) {
            return type(uint256).max;
        }
        return order.lastNoticeAt + REMINDER_INTERVAL;
    }

    function _release(uint256 orderId, Order storage order, bool approvedByBuyer) private {
        order.status = Status.Released;
        order.supplierDue = order.amount;
        emit PaymentReleased(orderId, approvedByBuyer);
    }

    function _settleDispute(
        uint256 orderId,
        Order storage order,
        uint128 supplierAmount,
        bool byArbiter
    ) private {
        uint128 buyerAmount = order.amount - supplierAmount;
        order.status = Status.Resolved;
        order.supplierDue = supplierAmount;
        order.buyerDue = buyerAmount;
        // An unpaid invoice may be submitted again with a new order.
        if (supplierAmount == 0) {
            delete _invoiceOrder[order.supplier][order.invoiceKey];
        }
        emit DisputeSettled(orderId, supplierAmount, buyerAmount, byArbiter);
    }
}
