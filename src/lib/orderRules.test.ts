import { describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  allowedNextStatuses,
  countsAsRevenue,
  deleteBlockReason,
  fulfillmentOf,
  orderPaymentState,
  FULFILLMENT_LABELS,
  FULFILLMENT_STATUSES,
  statusHint,
} from "./orderRules";
import type { Order } from "../types/order";
import type { Transaction } from "../types/transaction";

const NOW = Date.parse("2026-12-11T12:00:00Z");
const inMinutes = (m: number) => new Date(NOW + m * 60_000).toISOString();

const payment = (over: Partial<Transaction> = {}): Transaction => ({
  _id: "p1",
  paymentProvider: "Razorpay",
  status: "Initiated",
  createdAt: "2026-12-11T11:50:00Z",
  ...over,
});

const order = (over: Partial<Order> = {}): Order => ({
  _id: "o1",
  fulfillmentStatus: "Pending",
  paymentStatus: "Unpaid",
  payments: [payment()],
  ...over,
});

describe("allowedNextStatuses", () => {
  const paid = order({ fulfillmentStatus: "Placed", paymentStatus: "Paid", payments: [payment({ status: "Success" })] });
  const cod = order({ payments: [payment({ paymentProvider: "COD" })] });

  test("an unpaid online order can only be cancelled", () => {
    assert.deepEqual(allowedNextStatuses(order()), ["Cancelled"]);
    assert.match(statusHint(order()) ?? "", /Not paid yet/);
  });

  test("a paid order can move to any stage back or forward, or Delivered, and can't be cancelled", () => {
    assert.deepEqual(allowedNextStatuses(paid), ["Processing", "Shipped", "Delivered"]);
    assert.deepEqual(allowedNextStatuses({ ...paid, fulfillmentStatus: "Processing" }), ["Placed", "Shipped", "Delivered"]);
    assert.deepEqual(allowedNextStatuses({ ...paid, fulfillmentStatus: "Shipped" }), ["Placed", "Processing", "Delivered"]);
    assert.match(statusHint(paid) ?? "", /refund the payment in the Razorpay dashboard/);
  });

  test("every status is shown by the exact name the backend stores", () => {
    for (const s of FULFILLMENT_STATUSES) assert.equal(FULFILLMENT_LABELS[s], s);
  });

  test("an unpaid stage before Delivered can be cancelled", () => {
    for (const status of ["Pending", "Placed", "Processing", "Shipped"] as const) {
      assert.ok(allowedNextStatuses(order({ fulfillmentStatus: status })).includes("Cancelled"), status);
      assert.ok(allowedNextStatuses({ ...cod, fulfillmentStatus: status }).includes("Cancelled"), status);
    }
  });

  test("a fully refunded online order can only be cancelled", () => {
    const refunded = { ...paid, paymentStatus: "Refunded" as const, fulfillmentStatus: "Processing" };
    assert.deepEqual(allowedNextStatuses(refunded), ["Cancelled"]);
    assert.match(statusHint(refunded) ?? "", /Refunded in full/);
  });

  test("an older cash-on-delivery order can be placed and moved forward while unpaid", () => {
    assert.deepEqual(allowedNextStatuses(cod), ["Placed", "Cancelled"]);
    assert.deepEqual(allowedNextStatuses({ ...cod, fulfillmentStatus: "Placed" }), ["Processing", "Shipped", "Delivered", "Cancelled"]);
    assert.deepEqual(allowedNextStatuses({ ...cod, fulfillmentStatus: "Shipped" }), ["Placed", "Processing", "Delivered", "Cancelled"]);
    assert.equal(statusHint(cod), null);
  });

  test("uses the newest payment record, as the backend does", () => {
    const o = order({
      payments: [
        payment({ _id: "old", paymentProvider: "COD", createdAt: "2026-01-01T00:00:00Z" }),
        payment({ _id: "new", paymentProvider: "Razorpay", createdAt: "2026-02-01T00:00:00Z" }),
      ],
    });
    assert.deepEqual(allowedNextStatuses(o), ["Cancelled"]);
  });

  test("Delivered and Cancelled are final", () => {
    assert.deepEqual(allowedNextStatuses(order({ fulfillmentStatus: "Delivered", paymentStatus: "Paid" })), []);
    assert.deepEqual(allowedNextStatuses(order({ fulfillmentStatus: "Cancelled" })), []);
    assert.deepEqual(allowedNextStatuses({ ...cod, fulfillmentStatus: "Delivered" }), []);
    assert.match(statusHint(order({ fulfillmentStatus: "Delivered" })) ?? "", /final/);
  });

  test("reads the status virtual and treats unknown values as Pending", () => {
    assert.equal(fulfillmentOf({ status: "Shipped" }), "Shipped");
    assert.equal(fulfillmentOf({ fulfillmentStatus: "Out for delivery" }), "Pending");
    assert.equal(fulfillmentOf(null), "Pending");
  });
});

describe("orderPaymentState", () => {
  test("open payment window reads as awaiting payment", () => {
    const state = orderPaymentState(order({ reservationExpiresAt: inMinutes(10) }), NOW);
    assert.equal(state.label, "Awaiting payment");
    assert.equal(state.tone, "warning");
  });

  test("a partial refund stays Paid and is shown as a hint; a full refund reads as Refunded", () => {
    const partly = order({ paymentStatus: "Paid", payments: [payment({ status: "Success", amountRefunded: 250 })] });
    assert.equal(orderPaymentState(partly, NOW).label, "Paid");
    assert.match(orderPaymentState(partly, NOW).hint ?? "", /Partially refunded ₹250/);
    assert.equal(orderPaymentState(order({ paymentStatus: "Refunded" }), NOW).label, "Refunded");
  });

  test("expired window and cancelled orders are not 'pending'", () => {
    assert.equal(orderPaymentState(order({ reservationExpiresAt: inMinutes(-5) }), NOW).label, "Not paid");
    assert.equal(orderPaymentState(order({ fulfillmentStatus: "Cancelled" }), NOW).hint, "Cancelled before payment");
  });
});

describe("deleteBlockReason", () => {
  test("paid orders and orders with money history are kept", () => {
    assert.ok(deleteBlockReason(order({ paymentStatus: "Paid" }), NOW));
    assert.ok(deleteBlockReason(order({ payments: [payment({ status: "Success" })] }), NOW));
    assert.ok(deleteBlockReason(order({ paymentStatus: "Refunded", payments: [payment({ status: "Refunded" })] }), NOW));
  });

  test("an open payment window with a live payment blocks deletion", () => {
    assert.ok(deleteBlockReason(order({ reservationExpiresAt: inMinutes(5) }), NOW));
  });

  test("an abandoned order whose window closed can be deleted", () => {
    assert.equal(deleteBlockReason(order({ reservationExpiresAt: inMinutes(-5) }), NOW), null);
    assert.equal(
      deleteBlockReason(order({ fulfillmentStatus: "Cancelled", payments: [payment({ status: "Failed" })] }), NOW),
      null,
    );
  });
});

describe("countsAsRevenue", () => {
  test("paid orders count; unpaid, cancelled and fully refunded orders don't", () => {
    assert.equal(countsAsRevenue(order({ fulfillmentStatus: "Placed", paymentStatus: "Paid" })), true);
    assert.equal(countsAsRevenue(order()), false);
    assert.equal(countsAsRevenue(order({ fulfillmentStatus: "Cancelled" })), false);
    assert.equal(countsAsRevenue(order({ fulfillmentStatus: "Cancelled", paymentStatus: "Paid", requiresRefund: true })), false);
    assert.equal(countsAsRevenue(order({ fulfillmentStatus: "Delivered", paymentStatus: "Refunded" })), false);
  });

  test("a cash-on-delivery order counts once delivered", () => {
    const cod = (status: Order["fulfillmentStatus"]) => order({ fulfillmentStatus: status, payments: [payment({ paymentProvider: "COD" })] });
    assert.equal(countsAsRevenue(cod("Shipped")), false);
    assert.equal(countsAsRevenue(cod("Delivered")), true);
  });
});
