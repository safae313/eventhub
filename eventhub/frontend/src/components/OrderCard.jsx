import { Link } from "react-router-dom";
import { formatMoney } from "../data";

export default function OrderCard({ order, onPay, onCancel, paying = false }) {
  const status = String(order.status || "RESERVED").toUpperCase();
  const amount = order.total?.amount
    ?? order.totalAmount
    ?? order.total_amount
    ?? 0;
  const currency = order.total?.currency || order.currency || "USD";

  return (
    <article className="card order-card">
      <div className="order-card-top">
        <span className={`badge status-badge status-badge--${status.toLowerCase()}`}>{status}</span>
        <span className="order-reference">#{String(order.id || order.orderId).slice(0, 8)}</span>
      </div>
      <h2>{order.eventTitle || "EventHub experience"}</h2>
      <p className="order-card-detail">{order.quantity || order.seats?.length || 1} ticket(s) · {formatMoney(amount, currency)}</p>
      <div className="order-card-footer">
        <span className="secondary-text">Order total</span>
        <strong className="order-total">{formatMoney(amount, currency)}</strong>
      </div>
      {status === "RESERVED" && (
        <button className="btn-primary btn-full" onClick={() => onPay(order.id || order.orderId)} disabled={paying}>
          {paying ? "Processing..." : "Pay now"}
        </button>
      )}
      {status === "RESERVED" && (
        <button className="btn-secondary btn-full" onClick={() => onCancel(order.id)} disabled={paying}>
          Cancel order
        </button>
      )}
      {status === "PAID" && (
        <Link className="btn-secondary btn-full" to={`/tickets?orderId=${encodeURIComponent(order.id || order.orderId)}`}>
          View tickets
        </Link>
      )}
    </article>
  );
}
