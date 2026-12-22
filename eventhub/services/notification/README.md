# Notification Service

Consumes EventHub order events, stores one notification per processed event, and
provides a small API for retrieving notifications and marking them as read.

## Requirements and setup

- Node.js 20+
- PostgreSQL
- RabbitMQ

Copy `.env.example` to `.env` and set `NOTIFICATION_DB_URL` and `RABBITMQ_URL`.
Install dependencies with `npm install`; apply the schema with `npm run migrate`;
start the service with `npm start`.

The service listens on `PORT` (default `3005`), consuming `OrderPaid` and
`OrderCancelled` on separate durable queues from the `eventhub.events` topic
exchange. Each event creates at most one delivery record using its unique `id`
(falling back to the AMQP message ID), not its business `eventId`.

Email and SMS delivery are simulated and logged by default. Set `RESEND_API_KEY`
to enable optional email delivery through Resend; `EMAIL_FROM` configures the
sender. Set `notificationChannel` to `sms` on an order event to select SMS;
otherwise delivery defaults to email.

## API

- `GET /health`
- `GET /api/notifications` (newest first; supports `?status=unread|read`)
- `GET /api/notifications/:id`
- `PATCH /api/notifications/:id/read`

Notifications and delivery status are persisted in PostgreSQL. Repeated broker
delivery of an event already being sent or marked sent is acknowledged without
creating or dispatching a second notification.

## Tests

Run `npm test`. Tests use in-memory fakes and do not require PostgreSQL or
RabbitMQ.
