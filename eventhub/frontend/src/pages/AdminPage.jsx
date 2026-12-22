import { useEffect, useState } from "react";
import api, { errorMessage } from "../api/client";
import { formatDate, normalizeEvent } from "../data";

export default function AdminPage() {
  const [events, setEvents] = useState([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    try {
      const { data } = await api.get("/events", { params: { all: 1 } });
      setEvents(data.map(normalizeEvent));
    } catch (requestError) {
      setError(errorMessage(requestError));
    }
  }
  useEffect(() => { load(); }, []);

  async function act(request, success) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await request();
      setMessage(success);
      await load();
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setBusy(false);
    }
  }
  const setStatus = (event, status) => act(
    () => api.patch(`/events/${event.id}/status`, { status }),
    `"${event.title}" is now ${status.toLowerCase()}.`,
  );
  const remove = (event) => window.confirm(`Delete "${event.title}" permanently?`)
    && act(() => api.delete(`/events/${event.id}`), `"${event.title}" was deleted.`);

  return (
    <section className="page">
      <div className="section-heading">
        <div><p className="eyebrow">Platform controls</p><h1>Event moderation</h1></div>
        <span className="staff-mark">ADMIN</span>
      </div>
      {message && <p className="notice" role="status">{message}</p>}
      {error && <p className="form-message form-message--error" role="alert">{error}</p>}
      <div className="admin-list">
        {events.map((event) => (
          <article className="card admin-event" key={event.id}>
            <div className="admin-event-info">
              <span className="event-category-label">{event.category}</span>
              <h2>{event.title}</h2>
              <p>{event.city} · {formatDate(event.date)}</p>
              <span className={`status-badge status-badge--${event.status.toLowerCase()}`}>{event.status}</span>
            </div>
            <div className="admin-actions">
              <button className="btn-secondary btn-small" disabled={busy || event.status === "PUBLISHED"} onClick={() => setStatus(event, "PUBLISHED")}>Approve</button>
              <button className="btn-secondary btn-small" disabled={busy || event.status === "SUSPENDED"} onClick={() => setStatus(event, "SUSPENDED")}>Suspend</button>
              <button className="btn-danger btn-small" disabled={busy} onClick={() => remove(event)}>Delete</button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
