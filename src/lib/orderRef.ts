/** The order fields that can identify an order to admins, customers and support. */
export interface OrderRefFields {
  _id?: string;
  razorpayOrderId?: string | null;
  orderNumber?: string;
}

/**
 * The order's reference as the backend defines it:
 * - new orders: Razorpay's order id (order_…), set at checkout, also what the customer sees;
 * - older orders: their generated ORD-… number;
 * - anything else: a short form of the database id.
 */
export const orderRef = (order?: OrderRefFields | null, fallback = 'N/A'): string => {
  if (!order) return fallback;
  if (order.razorpayOrderId) return order.razorpayOrderId;
  if (order.orderNumber) return order.orderNumber;
  if (order._id) return `#${order._id.slice(-6).toUpperCase()}`;
  return fallback;
};
