import { useEffect, useState } from "react";
import api, { errorMessage } from "../api/client";

export default function NotificationsPage() {
  const [items, setItems] = useState([]);
  const [error, setError] = useState("");

  async function load() {
    try {
      setItems((await api.get("/notifications")).data);
    } catch (requestError) {
      setError(errorMessage(requestError));
    }
  }
  useEffect(() => { load(); }, []);

  async function markRead(id) {
    try {
      await api.patch(`/notifications/${id}/read`);
      await load();
    } catch (requestError) {
      setError(errorMessage(requestError));
    }
  }

  return (
    <section className="page">
      <div className="section-heading"><div><p className="eyebrow">Stay in the loop</p><h1>Notifications</h1></div></div>
      {error && <p className="form-message form-message--error" role="alert">{error}</p>}
      {!items.length && <p className="notice">No notifications yet.</p>}
      <div className="admin-list">
        {items.map((item) => (
          <article className="card admin-event" key={item.id}>
            <div className="admin-event-info">
              <h2>{item.subject || item.message}</h2>
              <p>{item.message}</p>
              <p>{new Date(item.createdAt).toLocaleString("en-US")}</p>
            </div>
            <div className="admin-actions">
              {item.status === "read"
                ? <span className="status-badge">READ</span>
                : <button className="btn-secondary btn-small" onClick={() => markRead(item.id)}>Mark as read</button>}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
