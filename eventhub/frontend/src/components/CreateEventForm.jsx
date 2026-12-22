import { useState } from "react";
import api, { errorMessage } from "../api/client";

const fields = [
  ["title", "Title", "text"],
  ["city", "City", "text"],
  ["category", "Category", "text"],
  ["date", "Date", "date"],
  ["description", "Description", "text"],
  ["ticketName", "Ticket name", "text"],
  ["price", "Price (USD)", "number"],
  ["capacity", "Capacity", "number"],
];

export default function CreateEventForm({ onCreated }) {
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(formEvent) {
    formEvent.preventDefault();
    const form = formEvent.currentTarget;
    const { ticketName, price, capacity, ...event } = Object.fromEntries(new FormData(form));
    setSaving(true);
    setError("");
    setMessage("");
    try {
      await api.post("/events", {
        ...event,
        ticketTypes: [{ name: ticketName, priceAmount: Number(price), capacity: Number(capacity) }],
      });
      form.reset();
      setMessage("Event created. Press Publish to put it on sale.");
      onCreated();
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="card auth-card form-stack" onSubmit={submit}>
      <h2>Create an event</h2>
      {fields.map(([name, label, type]) => (
        <label className="field-label" key={name}>
          {label}
          <input className="input" name={name} type={type} required={name !== "description"} min={type === "number" ? (name === "price" ? 0 : 1) : undefined} step={name === "price" ? "0.01" : undefined} />
        </label>
      ))}
      {message && <p className="notice" role="status">{message}</p>}
      {error && <p className="form-message form-message--error" role="alert">{error}</p>}
      <button className="btn-primary btn-full" type="submit" disabled={saving}>{saving ? "Creating..." : "Create event"}</button>
    </form>
  );
}
