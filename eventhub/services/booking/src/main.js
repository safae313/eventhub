const express = require("express");
const { runMigrations } = require("./adapters/out/persistence/migrate");
const amqp = require("amqplib");
const { Pool } = require("pg");
const { createBookingRouter } = require("./adapters/in/rest/BookingController");
const { PostgresOrderRepository } = require("./adapters/out/persistence/PostgresOrderRepository");
const { PostgresEventStore } = require("./adapters/out/persistence/PostgresEventStore");
const { PostgresOutboxRepository } = require("./adapters/out/persistence/PostgresOutboxRepository");
const { RabbitEventPublisher } = require("./adapters/out/messaging/RabbitEventPublisher");
const { HttpPaymentGateway } = require("./adapters/out/payment/HttpPaymentGateway");
const { HttpCatalogGateway } = require("./adapters/out/catalog/HttpCatalogGateway");
const { ReserveTicketsService } = require("./application/usecases/ReserveTicketsService");
const { PayOrderService } = require("./application/usecases/PayOrderService");
const { CancelOrderService } = require("./application/usecases/CancelOrderService");
const { OutboxRelayService } = require("./application/usecases/OutboxRelayService");

async function main() {
  const pool = new Pool({ connectionString: process.env.BOOKING_DB_URL });
  await runMigrations(pool);

  const connection = await amqp.connect(process.env.RABBITMQ_URL);
  const channel = await connection.createChannel();
  await channel.assertExchange("eventhub.events", "topic", { durable: true });

  const orderRepository = new PostgresOrderRepository({ pool });
  const eventStore = new PostgresEventStore({ pool });
  const outboxRepository = new PostgresOutboxRepository({ pool });
  const eventPublisher = new RabbitEventPublisher({
    channel,
    exchange: "eventhub.events",
  });
  const paymentGateway = new HttpPaymentGateway({
    baseUrl: process.env.PAYMENT_URL,
  });
  const catalogGateway = new HttpCatalogGateway({
    baseUrl: process.env.CATALOG_URL,
  });

  const reserveUseCase = new ReserveTicketsService({
    orderRepository,
    catalogGateway,
    eventStore,
    outboxRepository,
  });
  const payUseCase = new PayOrderService({
    orderRepository,
    paymentGateway,
    eventStore,
    outboxRepository,
    catalogGateway,
  });
  const cancelUseCase = new CancelOrderService({
    orderRepository,
    eventStore,
    outboxRepository,
    catalogGateway,
  });
  // Unpaid orders expire after 10 minutes and give their seats back.
  const sweep = setInterval(async () => {
    try {
      await orderRepository.recoverStaleClaims();
      for (const order of await orderRepository.findExpired(new Date())) {
        await cancelUseCase.execute({ orderId: order.id, reason: "Reservation expired" });
      }
    } catch (error) {
      console.error("Expiry sweep failed:", error.message);
    }
  }, 30_000);
  const outboxRelay = new OutboxRelayService({
    outboxRepository,
    eventPublisher,
  });
  outboxRelay.start();

  const app = express();
  app.use(express.json());
  app.get("/health", (request, response) => {
    response.status(200).json({ status: "ok" });
  });
  app.use("/api", createBookingRouter({
    reserveUseCase,
    payUseCase,
    cancelUseCase,
    orderRepository,
  }));

  const port = Number(process.env.PORT || 3001);
  const server = app.listen(port, () => {
    console.log(`Booking service listening on port ${port}`);
  });

  let shuttingDown = false;
  async function shutdown() {
    if (shuttingDown) return;
    shuttingDown = true;
    outboxRelay.stop();
    clearInterval(sweep);
    await new Promise((resolve) => server.close(resolve));
    await channel.close();
    await connection.close();
    await pool.end();
    process.exit(0);
  }

  for (const signal of ["SIGTERM", "SIGINT"]) {
    process.once(signal, () => {
      shutdown().catch((error) => {
        console.error(error);
        process.exit(1);
      });
    });
  }

  return { app, server, pool, connection, channel, outboxRelay };
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}

module.exports = { main };
