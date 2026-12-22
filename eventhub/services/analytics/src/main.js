const express = require("express");
const amqp = require("amqplib");
const { createScopeDashboard } = require("./application/usecases/ScopeDashboardService");
const { runMigrations } = require("./adapters/out/persistence/migrate");
const { Pool } = require("pg");
const { createDashboardRouter } = require("./adapters/in/rest/DashboardController");
const { OrderPaidConsumer } = require("./adapters/in/messaging/OrderPaidConsumer");
const { OrderCancelledConsumer } = require("./adapters/in/messaging/OrderCancelledConsumer");
const { TicketIssuedConsumer } = require("./adapters/in/messaging/TicketIssuedConsumer");
const { PostgresDashboardRepository } = require("./adapters/out/persistence/PostgresDashboardRepository");
const { PostgresEventStoreReplay } = require("./adapters/out/persistence/PostgresEventStoreReplay");
const { GetDashboardService } = require("./application/usecases/GetDashboardService");
const { ProjectEventHandlerService } = require("./application/usecases/ProjectEventHandlerService");
const { RebuildReadModelService } = require("./application/usecases/RebuildReadModelService");

async function main() {
  const pool = new Pool({
    connectionString:
      process.env.ANALYTICS_DB_URL ||
      "postgresql://eventhub:eventhub@localhost:5438/analytics",
  });
  let connection;
  let channel;
  let server;
  let consumers = [];
  let shuttingDown = false;

  try {
    await runMigrations(pool);
    connection = await amqp.connect(
      process.env.RABBITMQ_URL || "amqp://eventhub:eventhub@localhost:5672",
    );
    channel = await connection.createChannel();

    const dashboardRepository = new PostgresDashboardRepository({ pool });
    const eventStoreReplay = new PostgresEventStoreReplay({ pool });
    const getDashboardUseCase = new GetDashboardService({ dashboardRepository });
    const rebuildReadModelUseCase = new RebuildReadModelService({
      dashboardRepository,
      eventStoreReplay,
    });
    const eventHandler = new ProjectEventHandlerService({ dashboardRepository });
    const consumerOptions = {
      channel,
      eventHandler,
      exchange: process.env.EVENTS_EXCHANGE || "eventhub.events",
    };
    consumers = [
      new OrderPaidConsumer({
        ...consumerOptions,
        queue: process.env.ANALYTICS_ORDER_PAID_QUEUE,
      }),
      new OrderCancelledConsumer({
        ...consumerOptions,
        queue: process.env.ANALYTICS_ORDER_CANCELLED_QUEUE,
      }),
      new TicketIssuedConsumer({
        ...consumerOptions,
        queue: process.env.ANALYTICS_TICKET_ISSUED_QUEUE,
      }),
    ];
    await Promise.all(
      consumers.map((consumer) =>
        consumer.start({
          prefetch: Number(process.env.ANALYTICS_PREFETCH || 20),
        }),
      ),
    );

    const dashboardRouter = createDashboardRouter({
      getDashboardUseCase,
      rebuildReadModelUseCase,
      scopeDashboard: createScopeDashboard({ pool, catalogUrl: process.env.CATALOG_URL || "http://localhost:3003" }),
    });

    const app = express();
    app.use(express.json());
    app.get("/health", async (request, response) => {
      try {
        await pool.query("SELECT 1");
        if (
          !connection ||
          connection.connection.stream.destroyed
        ) {
          throw new Error("RabbitMQ connection is unavailable");
        }
        response.status(200).json({ status: "ok" });
      } catch (error) {
        response.status(503).json({ status: "unavailable", error: error.message });
      }
    });
    app.use("/api", dashboardRouter);
    app.use((error, request, response, next) => {
      if (response.headersSent) return next(error);
      console.error("Analytics request failed:", error.message);
      response
        .status(error.statusCode || 500)
        .json({ error: error.statusCode ? error.message : "Internal server error" });
    });

    const port = Number(process.env.ANALYTICS_PORT || process.env.PORT || 3006);
    server = app.listen(port, () => {
      console.log(`Analytics service listening on port ${port}`);
    });

    async function shutdown() {
      if (shuttingDown) return;
      shuttingDown = true;
      await Promise.all(consumers.map((consumer) => consumer.stop()));
      if (server) {
        await new Promise((resolve, reject) => {
          server.close((error) => (error ? reject(error) : resolve()));
        });
      }
      if (channel) await channel.close();
      if (connection) await connection.close();
      await pool.end();
    }

    return {
      app,
      server,
      pool,
      connection,
      channel,
      consumers,
      dashboardRepository,
      eventStoreReplay,
      eventHandler,
      shutdown,
    };
  } catch (error) {
    await Promise.all(consumers.map((consumer) => consumer.stop().catch(() => {})));
    if (channel) await channel.close().catch(() => {});
    if (connection) await connection.close().catch(() => {});
    await pool.end().catch(() => {});
    throw error;
  }
}

if (require.main === module) {
  main()
    .then(({ shutdown }) => {
      let shuttingDown = false;
      for (const signal of ["SIGTERM", "SIGINT"]) {
        process.once(signal, () => {
          if (shuttingDown) return;
          shuttingDown = true;
          shutdown().catch((error) => {
            console.error("Analytics shutdown failed:", error);
            process.exitCode = 1;
          });
        });
      }
    })
    .catch((error) => {
      console.error("Analytics service failed to start:", error);
      process.exitCode = 1;
    });
}

module.exports = { main };
