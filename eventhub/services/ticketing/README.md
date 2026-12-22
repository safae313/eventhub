# Ticketing Service

EventHub ticket issuance and check-in service. Requires Node.js 20+, PostgreSQL, and RabbitMQ.

```powershell
npm install
npm test
npm start
```

Configure the service with `.env` values based on `.env.example`. The service consumes `OrderPaid` messages from the durable `eventhub.events` topic exchange on the `ticketing.order_paid` queue. Messages are deduplicated using their unique event ID, falling back to the AMQP message ID. Ticket creation is idempotent.

Tickets are available at `GET /api/orders/:orderId/tickets` and `GET /api/tickets/:id`. Check in an unused ticket with `POST /api/tickets/checkin` and a JSON `qrCode` value. QR generation uses `QR_FUNCTION_URL` when configured and falls back to `EVH-<ticketId>`.

Run SQL migrations with `npm run migrate`. The service also applies migrations on startup.

Inbound RabbitMQ events are deduplicated by their unique `id`, falling back to the AMQP `messageId` (never the business `eventId`). `OrderPaid` can issue tickets from its included reservation data if the earlier reservation projection is unavailable.

The code is organized into domain, application ports/use cases, and REST, PostgreSQL, RabbitMQ, and QR-client adapters.
