const { Event } = require("../../src/domain/Event");
const { TicketType } = require("../../src/domain/TicketType");
const { EventStatus } = require("../../src/domain/EventStatus");

describe("Event", () => {
  it("cannot publish an event without ticket types", () => {
    const event = Event.create({
      id: "event-1",
      organizerId: "organizer-1",
      title: "Conference",
      date: new Date("2026-06-01T10:00:00Z"),
      city: "Paris",
      category: "conference",
    });

    expect(() => event.publish()).toThrow(
      "Cannot publish an event without ticket types",
    );
  });

  it("publishes an event with a ticket type", () => {
    const event = Event.create({
      id: "event-1",
      organizerId: "organizer-1",
      title: "Conference",
      date: new Date("2026-06-01T10:00:00Z"),
      city: "Paris",
      category: "conference",
    });
    event.addTicketType(
      new TicketType({
        id: "ticket-1",
        eventId: event.id,
        name: "Standard",
        priceAmount: 50,
        currency: "EUR",
        capacity: 100,
      }),
    );

    event.publish();

    expect(event.status).toBe(EventStatus.PUBLISHED);
  });

  it("throws when reserving more tickets than remaining", () => {
    const ticketType = new TicketType({
      id: "ticket-1",
      eventId: "event-1",
      name: "Standard",
      priceAmount: 50,
      currency: "EUR",
      capacity: 2,
    });

    expect(() => ticketType.reserve(3)).toThrow("Not enough tickets");
  });

  it("computes the remaining ticket count", () => {
    const ticketType = new TicketType({
      id: "ticket-1",
      eventId: "event-1",
      name: "Standard",
      priceAmount: 50,
      currency: "EUR",
      capacity: 10,
      sold: 3,
    });

    expect(ticketType.remaining).toBe(7);
  });
});
