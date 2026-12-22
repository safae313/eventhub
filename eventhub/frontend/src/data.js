import eventData from "./data/events.json";

export const landingImage = eventData.landingImage;
export const landingSecondaryImage = eventData.landingSecondaryImage;
export const fallbackEvents = eventData.events;

export function normalizeEvent(event) {
  const ticketTypes = event.ticketTypes || event.ticket_types || [];
  const fallback = fallbackEvents.find((item) => item.id === (event.id || event.eventId || event.event_id));
  return {
    ...event,
    id: event.id || event.eventId || event.event_id,
    title: event.title || "Untitled event",
    category: event.category || "Event",
    city: event.city || event.location || "Location to be announced",
    date: event.date || event.startsAt || event.starts_at,
    description: event.description || "A memorable EventHub experience.",
    image: event.image || fallback?.image || landingImage,
    ticketTypes: ticketTypes.map((ticket) => ({
      ...ticket,
      id: ticket.id || ticket.ticketTypeId || ticket.ticket_type_id,
      name: ticket.name || "Standard",
      priceAmount: Number(
        ticket.priceAmount ?? ticket.price_amount ?? ticket.price?.amount ?? ticket.price ?? 0,
      ),
      currency: ticket.currency || ticket.price?.currency || "USD",
      capacity: Number(ticket.capacity || 0),
      sold: Number(ticket.sold || 0),
    })),
  };
}

export function formatDate(value, options = { dateStyle: "medium" }) {
  if (!value) return "Date to be announced";
  const date = new Date(`${String(value).slice(0, 10)}T12:00:00`);
  if (Number.isNaN(date.getTime())) return "Date to be announced";
  return new Intl.DateTimeFormat("en-US", options).format(date);
}

export function formatMoney(amount, currency = "USD") {
  const numericAmount = Number(amount);
  if (!Number.isFinite(numericAmount)) return "Price unavailable";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency || "USD",
  }).format(numericAmount);
}
