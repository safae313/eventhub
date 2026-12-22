import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api, { errorMessage } from "../api/client";
import OrderCard from "../components/OrderCard";

export default function OrdersPage() {
  const [orders, setOrders] = useState([]);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");

  async function load() {
    try {
      const [{ data }, events] = await Promise.all([api.get("/orders"), api.get("/events")]);
      const titles = new Map(events.data.map((event) => [event.id, event.title]));
      setOrders(data.map((order) => ({ ...order, eventTitle: titles.get(order.eventId) })));
    } catch (requestError) {
      setError(errorMessage(requestError, "Orders could not be loaded."));
    }
  }
  useEffect(() => { load(); }, []);

  async function act(id, request) {
    setBusyId(id);
    setError("");
    try {
      await request();
    } catch (requestError) {
      setError(errorMessage(requestError));
    }
    await load();
    setBusyId("");
  }
  const pay = (id) => act(id, () => api.post(`/orders/${id}/pay`));
  const cancel = (id) => act(id, () => api.delete(`/orders/${id}`));

  return (
    <section className="page">
      <div className="section-heading">
        <div><p className="eyebrow">Your plans, all in one place</p><h1>Your orders</h1></div>
        <span className="event-count">{orders.length} orders</span>
      </div>
      {error && <p className="form-message form-message--error" role="alert">{error}</p>}
      {orders.length ? (
        <div className="grid order-grid">
          {orders.map((order) => {
            const id = order.id || order.orderId;
            return <OrderCard key={id} order={{ ...order, id }} onPay={pay} onCancel={cancel} paying={busyId === id} />;
          })}
        </div>
      ) : (
        <div className="empty-state card">
          <span className="empty-state-mark">✳</span>
          <h2>Your next plan starts here</h2>
          <p>Once you reserve an event, your order will show up right here.</p>
          <Link className="btn-primary" to="/events">Explore events</Link>
        </div>
      )}
    </section>
  );
}
