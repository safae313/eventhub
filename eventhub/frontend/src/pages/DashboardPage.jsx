import { useCallback, useEffect, useState } from "react";
import api, { errorMessage } from "../api/client";
import CreateEventForm from "../components/CreateEventForm";
import { useAuth } from "../context/AuthContext";
import { formatDate, formatMoney } from "../data";

function dashboardValues(data) {
  const sales = data.sales || {};
  const revenue = Object.entries(sales.revenueByCurrency || {})
    .map(([currency, amount]) => formatMoney(amount, currency));
  return {
    ticketsSold: Number(sales.ticketsSold || 0),
    revenue: revenue.join(" + ") || formatMoney(0, "USD"),
    remainingCapacity: Number(data.remainingCapacity || 0),
  };
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [events, setEvents] = useState([]);
  const [rebuilding, setRebuilding] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const [dashboard, mine] = await Promise.all([
        api.get("/dashboard"),
        api.get("/events", { params: user.role === "admin" ? { all: 1 } : { mine: 1 } }),
      ]);
      setStats(dashboardValues(dashboard.data));
      setEvents(mine.data);
      setError("");
    } catch (requestError) {
      setError(errorMessage(requestError, "Analytics could not be loaded."));
    }
  }, [user.role]);

  useEffect(() => { load(); }, [load]);

  const [editing, setEditing] = useState(null);

  async function act(request) {
    setError("");
    try {
      await request();
      setEditing(null);
      await load();
    } catch (requestError) {
      setError(errorMessage(requestError));
    }
  }

  function save(formEvent) {
    formEvent.preventDefault();
    const changes = Object.fromEntries(new FormData(formEvent.currentTarget));
    act(() => api.put(`/events/${editing}`, changes));
  }

  async function rebuild() {
    setRebuilding(true);
    setError("");
    try {
      await api.post("/dashboard/rebuild");
      await load();
    } catch (requestError) {
      setError(errorMessage(requestError, "The read model could not be rebuilt."));
    } finally {
      setRebuilding(false);
    }
  }

  return (
    <section className="page">
      <div className="section-heading dashboard-heading">
        <div><p className="eyebrow">Your events, at a glance</p><h1>Organizer dashboard</h1></div>
        <button className="btn-secondary" type="button" onClick={rebuild} disabled={rebuilding}>
          {rebuilding ? "Rebuilding..." : "Rebuild read model"}
        </button>
      </div>
      {error && <p className="form-message form-message--error" role="alert">{error}</p>}
      <div className="grid stats-grid">
        <article className="stat-card card">
          <span className="stat-icon">↗</span>
          <p>Tickets sold</p>
          <strong>{stats ? stats.ticketsSold.toLocaleString("en-US") : "—"}</strong>
          <small>Across your events</small>
        </article>
        <article className="stat-card card">
          <span className="stat-icon">$</span>
          <p>Revenue</p>
          <strong>{stats ? stats.revenue : "—"}</strong>
          <small>Recorded sales</small>
        </article>
        <article className="stat-card card">
          <span className="stat-icon">⌁</span>
          <p>Remaining capacity</p>
          <strong>{stats ? stats.remainingCapacity.toLocaleString("en-US") : "—"}</strong>
          <small>Available tickets</small>
        </article>
      </div>
      <h2>{user.role === "admin" ? "All events" : "Your events"}</h2>
      <div className="admin-list">
        {events.map((event) => (
          <article className="card admin-event" key={event.id}>
            <div className="admin-event-info">
              <h2>{event.title}</h2>
              <p>{event.city} · {formatDate(event.date)} · {event.ticketTypes.reduce((sum, t) => sum + t.sold, 0)} reserved or sold</p>
              <span className={`status-badge status-badge--${event.status.toLowerCase()}`}>{event.status}</span>
              {editing === event.id && (
                <form className="form-stack" onSubmit={save}>
                  <input className="input" name="title" aria-label="Title" defaultValue={event.title} required />
                  <input className="input" name="city" aria-label="City" defaultValue={event.city} required />
                  <input className="input" name="date" aria-label="Date" type="date" defaultValue={String(event.date).slice(0, 10)} required />
                  <input className="input" name="description" aria-label="Description" defaultValue={event.description || ""} />
                  <button className="btn-primary btn-small" type="submit">Save</button>
                </form>
              )}
            </div>
            <div className="admin-actions">
              {event.status !== "CANCELLED" && (
                <button className="btn-secondary btn-small" onClick={() => setEditing(editing === event.id ? null : event.id)}>Edit</button>
              )}
              {event.status === "DRAFT" && (
                <>
                  <button className="btn-secondary btn-small" onClick={() => act(() => api.post(`/events/${event.id}/publish`))}>Publish</button>
                  <button className="btn-danger btn-small" onClick={() => window.confirm("Delete this draft?") && act(() => api.delete(`/events/${event.id}`))}>Delete</button>
                </>
              )}
              {event.status === "PUBLISHED" && (
                <button className="btn-danger btn-small" onClick={() => window.confirm("Cancel this event?") && act(() => api.post(`/events/${event.id}/cancel`))}>Cancel event</button>
              )}
            </div>
          </article>
        ))}
      </div>
      <CreateEventForm onCreated={load} />
    </section>
  );
}
