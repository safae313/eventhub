import { useEffect, useMemo, useState } from "react";
import api, { errorMessage } from "../api/client";
import EventCard from "../components/EventCard";
import { normalizeEvent } from "../data";

export default function EventsPage() {
  const [events, setEvents] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  const categories = ["All", ...new Set(events.map((event) => event.category))];

  useEffect(() => {
    api.get("/events")
      .then(({ data }) => setEvents(data.map(normalizeEvent)))
      .catch((requestError) => setError(errorMessage(requestError)))
      .finally(() => setLoading(false));
  }, []);

  const filteredEvents = useMemo(() => {
    const query = search.trim().toLowerCase();
    return events.filter((event) => {
      const matchesCategory = activeCategory === "All" || event.category === activeCategory;
      const matchesQuery = !query || [event.title, event.city, event.category]
        .some((value) => String(value || "").toLowerCase().includes(query));
      return matchesCategory && matchesQuery;
    });
  }, [activeCategory, events, search]);

  return (
    <section className="page">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Curated for curious minds</p>
          <h1>Upcoming Events</h1>
          <p className="secondary-text">Find the feeling, the sound, the work that stays with you.</p>
        </div>
        <span className="event-count">{filteredEvents.length} experiences</span>
      </div>
      <label className="search-field">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.5 4.5" /></svg>
        <input className="input" type="search" placeholder="Search events, cities, or moods" value={search} onChange={(event) => setSearch(event.target.value)} />
      </label>
      <div className="chip-row" aria-label="Filter by category">
        {categories.map((category) => (
          <button
            className={`chip${activeCategory === category ? " is-active" : ""}`}
            key={category}
            type="button"
            onClick={() => setActiveCategory(category)}
          >
            {category}
          </button>
        ))}
      </div>
      {loading && <p className="loading-state">Loading events...</p>}
      {error && <p className="form-message form-message--error" role="alert">{error}</p>}
      {loading || error ? null : filteredEvents.length ? (
        <div className="grid event-grid">
          {filteredEvents.map((event, index) => <EventCard key={event.id} event={event} index={index} />)}
        </div>
      ) : (
        <div className="empty-state card">
          <span className="empty-state-mark">✳</span>
          <h2>No events found</h2>
          <p>Try a different search or category.</p>
          <button className="btn-secondary" onClick={() => { setSearch(""); setActiveCategory("All"); }}>Clear filters</button>
        </div>
      )}
    </section>
  );
}
