const express = require("express");
const amqp = require("amqplib");
const { Pool } = require("pg");
const { createTicketRouter } = require("./adapters/in/rest/TicketController");
const { OrderPaidConsumer } = require("./adapters/in/messaging/OrderPaidConsumer");
const { QrFunctionClient } = require("./adapters/out/qr/QrFunctionClient");
const { RabbitEventPublisher } = require("./adapters/out/messaging/RabbitEventPublisher");
const { PostgresReservationRepository } = require("./adapters/out/persistence/PostgresReservationRepository");
const { PostgresTicketRepository } = require("./adapters/out/persistence/PostgresTicketRepository");
const { PostgresProcessedEventRepository } = require("./adapters/out/persistence/PostgresProcessedEventRepository");
const { runMigrations } = require("./adapters/out/persistence/migrate");
const { IssueTicketsService } = require("./application/usecases/IssueTicketsService");
const { CheckInTicketService } = require("./application/usecases/CheckInTicketService");
const { GetTicketsService } = require("./application/usecases/GetTicketsService");
const { ValidateTicketService } = require("./application/usecases/ValidateTicketService");

async function createApp({ pool, reservationRepository, ticketRepository, qrGenerator, eventPublisher }) {
  const issueTickets = new IssueTicketsService({ reservationRepository, ticketRepository, qrGenerator, eventPublisher });
  const getTickets = new GetTicketsService({ ticketRepository });
  const checkInTicket = new CheckInTicketService({ ticketRepository });
  const validateTicket = new ValidateTicketService({ ticketRepository });

  const app = express();
  app.use(express.json());
  app.get("/health", async (request, response) => {
    try {
      await pool.query("SELECT 1");
      return response.status(200).json({ status: "ok" });
    } catch (error) {
      return response.status(503).json({ status: "unavailable" });
    }
  });
  app.use("/api", createTicketRouter({
    getTicketsUseCase: getTickets,
    checkInTicketUseCase: checkInTicket,
    validateTicketUseCase: validateTicket,
    canCheckIn: async (qrCode, userId, role) => {
      if (role === "admin") return true;
      if (role !== "organizer") return false;
      const ticket = qrCode && (await ticketRepository.findByQrCode(qrCode));
      if (!ticket) return true; // the use case answers "Ticket not found"
      const catalog = process.env.CATALOG_URL || "http://localhost:3003";
      const found = await fetch(`${catalog}/internal/events/${ticket.eventId}`);
      return found.ok && (await found.json()).organizerId === userId;
    },
  }));
  return {
    app,
    issueTicketsUseCase: issueTickets,
    checkInTicketUseCase: checkInTicket,
  };
}

async function main() {
  const pool = new Pool({ connectionString: process.env.TICKETING_DB_URL });
  let connection;
  let channel;
  let server;
  try {
    await runMigrations(pool);
    connection = await amqp.connect(process.env.RABBITMQ_URL);
    channel = await connection.createChannel();

    const reservationRepository = new PostgresReservationRepository({ pool });
    const ticketRepository = new PostgresTicketRepository({ pool });
    const processedEventRepository = new PostgresProcessedEventRepository({ pool });
    const eventPublisher = new RabbitEventPublisher({
      channel,
      exchange: process.env.EVENT_EXCHANGE || "eventhub.events",
    });
    const qrGenerator = new QrFunctionClient({ functionUrl: process.env.QR_FUNCTION_URL });
    const services = await createApp({ pool, reservationRepository, ticketRepository, qrGenerator, eventPublisher });
    const consumer = new OrderPaidConsumer({
      channel,
      queue: "ticketing.order_paid",
      exchange: process.env.EVENT_EXCHANGE || "eventhub.events",
      issueTicketsUseCase: services.issueTicketsUseCase,
      processedEventRepository,
    });
    await consumer.start();

    const port = Number(process.env.PORT || 3004);
    server = await new Promise((resolve, reject) => {
      const listener = services.app.listen(port, () => resolve(listener));
      listener.once("error", reject);
    });
    console.log(`Ticketing service listening on port ${port}`);

    let shuttingDown = false;
    async function shutdown() {
      if (shuttingDown) return;
      shuttingDown = true;
      const closeServer = server
        ? new Promise((resolve) => server.close(resolve))
        : Promise.resolve();
      await closeServer;
      if (channel) await channel.close();
      if (connection) await connection.close();
      await pool.end();
    }
    for (const signal of ["SIGTERM", "SIGINT"]) {
      process.once(signal, () => {
        shutdown().then(() => process.exit(0)).catch((error) => {
          console.error(error);
          process.exit(1);
        });
      });
    }
    return { app: services.app, server, pool, connection, channel, consumer, shutdown };
  } catch (error) {
    if (channel) await channel.close().catch(() => {});
    if (connection) await connection.close().catch(() => {});
    await pool.end().catch(() => {});
    throw error;
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}

module.exports = { main, createApp };
