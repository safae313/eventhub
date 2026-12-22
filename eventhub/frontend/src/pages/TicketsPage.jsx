import { useEffect, useState } from "react";
import api, { errorMessage } from "../api/client";
import { Link, useSearchParams } from "react-router-dom";
import TicketCard from "../components/TicketCard";
import { landingImage, normalizeEvent } from "../data";
import { useAuth } from "../context/AuthContext";

export default function TicketsPage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const orderId = searchParams.get("orderId");
  const [tickets, setTickets] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    let timer;
    // Tickets are issued asynchronously after payment: retry for a few seconds.
    async function load(attempt = 0) {
      try {
        const [{ data }, events] = await Promise.all([api.get("/tickets"), api.get("/events")]);
        if (!active) return;
        const byId = new Map(events.data.map((event) => [event.id, normalizeEvent(event)]));
        const mine = data.tickets.filter((ticket) => !orderId || ticket.orderId === orderId);
        setTickets(mine.map((ticket) => {
          const event = byId.get(ticket.eventId);
          return {
            ...ticket,
            eventTitle: event?.title,
            date: event?.date,
            category: event?.category,
            image: event?.image || landingImage,
            attendee: user.email,
          };
        }));
        if (orderId && !mine.length && attempt < 8) timer = setTimeout(() => load(attempt + 1), 1000);
      } catch (requestError) {
        if (active) setError(errorMessage(requestError, "Tickets could not be loaded."));
      }
    }
    load();
    return () => { active = false; clearTimeout(timer); };
  }, [orderId, user.email]);

  return (
    <section className="page">
      <div className="section-heading">
        <div><p className="eyebrow">Keep your plans close</p><h1>Your tickets</h1></div>
        <span className="event-count">{tickets.length} tickets</span>
      </div>
      {error && <p className="form-message form-message--error" role="alert">{error}</p>}
      {tickets.length ? (
        <>
          <div className="grid ticket-grid">
            {tickets.map((ticket) => (
              <TicketCard key={ticket.id} ticket={ticket} />
            ))}
          </div>
        </>
      ) : (
        <div className="empty-state card">
          <span className="empty-state-mark">◇</span>
          <h2>No tickets just yet</h2>
          <p>Once an order is paid, your ticket details will be gathered here.</p>
          <Link className="btn-primary" to="/events">Find an event</Link>
        </div>
      )}
    </section>
  );
}
