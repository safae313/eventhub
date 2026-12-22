import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import api, { errorMessage } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { formatDate, formatMoney, normalizeEvent } from "../data";

export default function EventDetailPage() {
  const { id } = useParams();
  const location = useLocation();
  const { user, token } = useAuth();
  const navigate = useNavigate();
  const [event, setEvent] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [ticketTypeId, setTicketTypeId] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    api.get(`/events/${id}`)
      .then(({ data }) => active && setEvent(normalizeEvent(data)))
      .catch((requestError) => active && setError(errorMessage(requestError, "Event could not be loaded.")))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [id]);

  useEffect(() => {
    if (event?.ticketTypes?.length && !event.ticketTypes.some((ticket) => ticket.id === ticketTypeId)) {
      setTicketTypeId(event.ticketTypes[0].id);
    }
  }, [event, ticketTypeId]);

  const ticketType = event?.ticketTypes?.find((ticket) => ticket.id === ticketTypeId);
  const total = Number(ticketType?.priceAmount || 0) * quantity;

  async function reserve() {
    if (!token || !user) {
      navigate("/login", { state: { from: location } });
      return;
    }
    if (!ticketTypeId || submitting) return;
    setSubmitting(true);
    setError("");
    try {
      await api.post("/orders", { eventId: id, ticketTypeId, quantity: Number(quantity) });
      navigate("/orders");
    } catch (requestError) {
      setError(errorMessage(requestError, "Unable to reserve tickets."));
    } finally {
      setSubmitting(false);
    }
  }

  if (loading && !event) return <main className="page"><p className="loading-state">Finding the details...</p></main>;
  if (error && !event) return <main className="page"><p className="form-message form-message--error">{error}</p><Link className="btn-secondary" to="/events">Back to events</Link></main>;
  if (!event) return null;

  return (
    <section className="page detail-page">
      <Link className="back-link" to="/events">← All events</Link>
      <div className="detail-art img-overlay">
        <img src={event.image} alt={`${event.title} artwork`} loading="lazy" />
        <div className="detail-image-copy">
          <span>{event.category} · {event.city}</span>
          <h1>{event.title}</h1>
        </div>
      </div>
      <div className="detail-layout">
        <div className="detail-copy">
          <p className="detail-description">{event.description}</p>
          <div className="detail-facts">
            <span><strong>When</strong><span>◷ &nbsp;{formatDate(event.date, { dateStyle: "full" })}</span></span>
            <span><strong>Where</strong><span>⌖ &nbsp;{event.city}</span></span>
          </div>
        </div>
        <aside className="booking-card card">
          <p className="eyebrow">Make it yours</p>
          <h2>Choose your ticket</h2>
          {event.ticketTypes?.length ? (
            <div className="ticket-type-list">
              {event.ticketTypes.map((ticket) => (
                <label className={`ticket-type-option${ticketTypeId === ticket.id ? " is-selected" : ""}`} key={ticket.id}>
                  <input type="radio" name="ticketType" value={ticket.id} checked={ticketTypeId === ticket.id} onChange={() => setTicketTypeId(ticket.id)} />
                  <span className="ticket-type-copy">
                    <strong>{ticket.name}</strong>
                    <small>{ticket.capacity ? `${Math.max(0, ticket.capacity - ticket.sold)} available` : "Limited availability"}</small>
                  </span>
                  <strong className="ticket-price">{formatMoney(ticket.priceAmount, ticket.currency)}</strong>
                </label>
              ))}
            </div>
          ) : (
            <p className="notice">Ticket types are not available for this event yet.</p>
          )}
          <div className="quantity-row">
            <span>Quantity</span>
            <div className="quantity-control">
              <button type="button" aria-label="Decrease quantity" disabled={quantity <= 1} onClick={() => setQuantity((value) => Math.max(1, value - 1))}>−</button>
              <span>{quantity}</span>
              <button type="button" aria-label="Increase quantity" disabled={quantity >= 8} onClick={() => setQuantity((value) => Math.min(8, value + 1))}>+</button>
            </div>
          </div>
          <div className="total-row"><span>Total</span><strong>{formatMoney(total, ticketType?.currency || "USD")}</strong></div>
          {error && <p className="form-message form-message--error" role="alert">{error}</p>}
          <button className="btn-primary btn-full" disabled={!ticketTypeId || submitting || event.status !== "PUBLISHED"} onClick={reserve}>
            {submitting ? "Reserving..." : "Buy ticket"}
          </button>
          <p className="secure-note">Seats are held for 10 minutes until payment.</p>
        </aside>
      </div>
    </section>
  );
}
