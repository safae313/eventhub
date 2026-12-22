const { EventStatus } = require("./EventStatus");

class Event {
  constructor({
    id,
    organizerId,
    title,
    description,
    date,
    city,
    category,
    status,
    ticketTypes = [],
  }) {
    this.id = id;
    this.organizerId = organizerId;
    this.title = title;
    this.description = description;
    this.date = date;
    this.city = city;
    this.category = category;
    this.status = status;
    this.ticketTypes = ticketTypes;
  }

  static create({ id, organizerId, title, date, city, category }) {
    return new Event({
      id,
      organizerId,
      title,
      description: "",
      date,
      city,
      category,
      status: EventStatus.DRAFT,
      ticketTypes: [],
    });
  }

  static fromPersistence(row, ticketTypes = []) {
    return new Event({
      id: row.id,
      organizerId: row.organizer_id,
      title: row.title,
      description: row.description,
      date: row.date,
      city: row.city,
      category: row.category,
      status: row.status,
      ticketTypes,
    });
  }

  addTicketType(ticketType) {
    this.ticketTypes.push(ticketType);
  }

  publish() {
    if (this.ticketTypes.length === 0) {
      throw new Error("Cannot publish an event without ticket types");
    }
    this.status = EventStatus.PUBLISHED;
  }

  cancel() {
    this.status = EventStatus.CANCELLED;
  }

  get isPublished() {
    return this.status === EventStatus.PUBLISHED;
  }
}

module.exports = { Event };
