# EventHub — Cloud-Native Event Ticketing Platform

EventHub is a cloud-native event ticketing platform: organizers publish events, attendees search, reserve and pay for tickets, administrators moderate the platform, and tickets are checked at the entrance.

The project demonstrates a **microservices**, **hexagonal** and **event-driven** architecture with the mandatory patterns: **Saga**, **Event Sourcing**, **CQRS**, **Transactional Outbox**, **idempotent consumers**, **resilience**, **observability**, **BaaS** and **FaaS**.

---

## 1. Actors

| Actor | Role |
|---|---|
| **Attendee** | Searches events, reserves and pays, cancels orders, downloads tickets |
| **Organizer** | Creates and manages own events, follows sales, checks tickets |
| **Administrator** | Moderates events, manages users, supervises everything |
| **External systems** | Payment provider (simulated), email/SMS provider (simulated) |

---

## 2. Global Architecture
┌──────────────────────────────┐
Client ───────►│ API Gateway (8081) │
(React) │ JWT · RBAC · rate limit · │
│ tracing · routing │
└──┬──────┬──────┬──────┬──────┘
│ │ │ │
┌────────────┘ │ │ └─────────────┐
▼ ▼ ▼ ▼
┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐
│ Catalog │◄─────│ Booking │ │Ticketing │ │Analytics │
│ :3003 │ sync │ :3001 │ │ :3004 │ │ :3006 │
└────┬─────┘ └──┬───┬───┘ └────┬─────┘ └────▲─────┘
│ │ │ │ │
[DB catalog] │ ▼ ▼ │
│ ┌────────┐ ┌────────┐ │
│ │Payment │ │ FaaS QR│ │
│ │ :3002 │ └────────┘ │
│ └────────┘ │
│ publie (Outbox) │
▼ │
╔══════════════╗ │
║ RabbitMQ ║───────────────────────┘
║ eventhub.events
╚══╤════╤════╤═╝
│ │ │
┌─────────┘ │ └─────────┐
▼ ▼ ▼
┌──────────┐ ┌────────────┐ ┌──────────┐
│Ticketing │ │Notification│ │Analytics │
└──────────┘ │ :3005 │ │ (CQRS RM)│
└────────────┘ └──────────┘

- **1 API Gateway** (8081): single entry point, JWT auth, RBAC, rate limiting, routing, tracing.
- **6 microservices**: Catalog, Booking, Payment, Ticketing, Notification, Analytics.
- **Local infrastructure**: 6 PostgreSQL databases (one per service), RabbitMQ, Jaeger.
- **BaaS**: Supabase (Auth + Storage), Resend (email), Upstash Redis (cache/rate limit).
- **FaaS**: QR code generation.
- **Frontend**: React + Vite (purple theme, roles attendee/organizer/admin).

---

## 3. Communication Between Microservices

Communication is **mixed**: synchronous when the user waits for a response, asynchronous when the caller can continue without waiting.

### 3.1 Synchronous communication (REST)

| Interaction | Protocol | Justification |
|---|---|---|
| Client → Gateway | HTTPS / REST | Single entry point, auth, rate limit, tracing |
| Gateway → services | HTTP / REST | Routing to the right service |
| Booking → Catalog | HTTP / REST | Immediate need of capacity/price to decide |
| Booking → Payment | HTTP / REST + timeout/CB | Must know the result before issuing tickets; provider can fail |
| Organizer → Analytics | HTTP / REST | Fast read of the read model |
| Organizer/Admin → Ticketing | HTTP / REST | Ticket check-in |

### 3.2 Asynchronous communication (events via RabbitMQ)

Events are published on the `eventhub.events` exchange (topic). Each service has its own queues.

| Event | Producer | Consumers | Role |
|---|---|---|---|
| `OrderReserved` | Booking | Analytics | Update read model |
| `OrderPaid` | Booking | Ticketing, Notification, Analytics | Issue tickets, send email, update dashboard |
| `OrderCancelled` | Booking | Ticketing, Notification, Analytics | Cancel tickets, notify, update |
| `TicketIssued` | Ticketing | Analytics | Count issued tickets |

**Guarantees:**
- **Transactional Outbox**: event written in the `outbox` table in the same transaction as the business state; a relay publishes it afterwards.
- **Idempotent consumers**: each consumer stores processed `eventId`s (`processed_events`) and ignores duplicates.
- **DLQ (dead-letter queues)**: rejected messages go to `*.dead` for diagnosis.

### 3.3 Main flow (reservation → payment → ticket)

### 3.4 Saga (orchestration)

The reservation Saga is **orchestrated by Booking**:
1. Reserve (10-minute hold, `OrderReserved`).
2. Pay (call Payment).
3. Success: `OrderPaid`, ticket issuance.
4. Failure: compensation (release seats) + `OrderCancelled`.
5. Expiration (10 minutes): same compensation.

### 3.5 CQRS and Event Sourcing

- **Booking** and **Ticketing** are event-sourced (append-only event store, replay possible).
- **Analytics** is a CQRS read model built from events, rebuildable by replay.

---

## 4. Hexagonal Architecture (per service)

Each service follows hexagonal architecture:

- **Domain**: entities + business rules (zero framework/DB/network import).
- **Application**: use cases, orchestration.
- **Ports**: interfaces (what the service offers / what it needs).
- **Adapters**: REST controllers, RabbitMQ consumers, PostgreSQL repositories, HTTP clients, FaaS.

---

## 5. Patterns Used

- **State**: `OrderStatus` lifecycle (`RESERVED → PAID → CANCELLED/EXPIRED`).
- **Strategy**: refund policy.
- **Adapter**: payment provider, storage, email.
- **Repository**: persistence (PostgreSQL).
- **Observer**: RabbitMQ events.
- **Factory**: consistent domain event creation (`DomainEventFactory`).
- **Transactional Outbox**: reliable publishing.
- **Idempotent consumer**: duplicate tolerance.
- **Saga**: distributed consistency reservation/payment.
- **CQRS + Event Sourcing**: rebuildable dashboard, audit.
- **Resilience**: timeout, retry backoff, circuit breaker (Payment, Notification).

---

## 6. BaaS and FaaS

| Element | Type | Owner | Role |
|---|---|---|---|
| Supabase Auth | BaaS | Gateway | JWT auth, roles |
| Supabase Storage | BaaS | Catalog | Event image storage |
| Resend | BaaS | Notification | Transactional emails |
| Upstash Redis | BaaS | Gateway / Catalog | Rate limiting + search cache |
| QR Generator | FaaS | Ticketing | Event-driven, stateless QR generation |

---

## 7. Observability

- **Distributed tracing**: OpenTelemetry + Jaeger (end-to-end trace: Gateway → services → broker → FaaS).
- **Metrics**: Prometheus + Grafana.
- **SLOs**: reservation success rate, p95 latency, payment success rate.
- **Health**: `/health` on every service.

---

## 8. Security

- JWT auth via Gateway; RBAC (`attendee`, `organizer`, `admin`).
- `x-user-id` / `x-user-role` headers injected by the Gateway (non-forgeable).
- Input validation at boundaries.
- Secrets via environment variables (`.env.example` provided, no secret committed).

---

## 9. Resilience

- **Timeout** on external calls (Payment, Notification).
- **Retry with backoff** for transient failures.
- **Circuit breaker + fallback** if the provider is down.
- **Broker buffer**: events are kept if a consumer is down.

---

## 10. Run Locally

Prerequisites: Docker Desktop, Node.js 20.

```bash
# 1. Infrastructure (6 Postgres, RabbitMQ, Jaeger)
docker compose up -d

# 2. Each service (in separate terminals)
cd services/catalog      && npm install && npm run migrate && npm start
cd services/booking      && npm install && npm run migrate && npm start
cd services/payment      && npm install && npm run migrate && npm start
cd services/ticketing    && npm install && npm run migrate && npm start
cd services/notification && npm install && npm run migrate && npm start
cd services/analytics    && npm install && npm run migrate && npm start

# 3. Gateway
cd gateway && npm install && npm start   # port 8081

# 4. Frontend
cd frontend && npm install && npm run dev  # http://localhost:5173