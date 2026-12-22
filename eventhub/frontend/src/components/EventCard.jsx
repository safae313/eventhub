import { Link } from "react-router-dom";
import { fallbackEvents, formatDate, formatMoney, normalizeEvent } from "../data";

export default function EventCard({ event: eventInput, index = 0 }) {
  const event = normalizeEvent(eventInput);
  const fallbackIndex = fallbackEvents.findIndex((item) => item.id === event.id);
  const visualIndex = fallbackIndex >= 0 ? fallbackIndex : index % 6;
  const lowestTicket = event.ticketTypes?.[0];
  const startingPrice = lowestTicket?.priceAmount ?? event.price;
  const currency = lowestTicket?.currency || event.currency || "USD";

  return (
    <Link
      className="event-card card"
      to={`/events/${event.id}`}
      state={{ event }}
      aria-label={`View ${event.title}`}
    >
      <div className={`event-image-wrap event-image-wrap--${visualIndex + 1} img-overlay`}>
        <img
          src={event.image}
          alt={`${event.title} art event in ${event.city}`}
          loading="lazy"
        />
        <span className="art-label">{event.category}</span>
      </div>
      <div className="event-card-content">
        <div className="event-card-meta">
          <span>{event.category}</span>
          <span>{formatDate(event.date)}</span>
        </div>
        <h2>{event.title}</h2>
        <p className="event-location">{event.city}</p>
        <div className="event-card-footer">
          <span>From <strong>{formatMoney(startingPrice, currency)}</strong></span>
          <span className="arrow-link" aria-hidden="true">↗</span>
        </div>
      </div>
    </Link>
  );
}
