const express = require("express");
const amqp = require("amqplib");
const { Pool } = require("pg");
const { migrate } = require("./adapters/out/persistence/migrate");
const { PostgresNotificationRepository } = require("./adapters/out/persistence/PostgresNotificationRepository");
const { OrderPaidConsumer } = require("./adapters/in/messaging/OrderPaidConsumer");
const { OrderCancelledConsumer } = require("./adapters/in/messaging/OrderCancelledConsumer");
const { SimulatedEmailAdapter } = require("./adapters/out/email/SimulatedEmailAdapter");
const { SimulatedSmsAdapter } = require("./adapters/out/sms/SimulatedSmsAdapter");
const { createNotificationRouter } = require("./adapters/in/rest/NotificationController");
const { SendNotificationService } = require("./application/usecases/SendNotificationService");
const { ListNotificationsService } = require("./application/usecases/ListNotificationsService");
const { MarkNotificationReadService } = require("./application/usecases/MarkNotificationReadService");

async function main() {
  if (!process.env.NOTIFICATION_DB_URL) throw new Error("NOTIFICATION_DB_URL is required");
  if (!process.env.RABBITMQ_URL) throw new Error("RABBITMQ_URL is required");

  const pool = new Pool({ connectionString: process.env.NOTIFICATION_DB_URL });
  let connection;
  let channel;
  let server;
  const consumers = [];
  try {
    await migrate(pool);
    connection = await amqp.connect(process.env.RABBITMQ_URL);
    channel = await connection.createChannel();

    const notificationRepository = new PostgresNotificationRepository({ pool });
    const sendNotificationUseCase = new SendNotificationService({
      notificationRepository,
      emailProvider: new SimulatedEmailAdapter(),
      smsProvider: new SimulatedSmsAdapter(),
    });
    const listNotificationsUseCase = new ListNotificationsService({ notificationRepository });
    const markReadUseCase = new MarkNotificationReadService({ notificationRepository });

    const app = express();
    app.use(express.json());
    app.get("/health", (request, response) => response.status(200).json({ status: "ok" }));
    app.use("/api", createNotificationRouter({
      listNotificationsUseCase,
      markReadUseCase,
      notificationRepository,
    }));

    const port = Number(process.env.PORT || 3005);
    server = await new Promise((resolve, reject) => {
      const listener = app.listen(port, () => resolve(listener));
      listener.once("error", reject);
    });

    const exchange = process.env.RABBITMQ_EXCHANGE || "eventhub.events";
    const orderPaidConsumer = new OrderPaidConsumer({
      channel,
      sendNotificationUseCase,
      exchange,
      queue: process.env.ORDER_PAID_QUEUE || "notification.order-paid",
    });
    const orderCancelledConsumer = new OrderCancelledConsumer({
      channel,
      sendNotificationUseCase,
      exchange,
      queue: process.env.ORDER_CANCELLED_QUEUE || "notification.order-cancelled",
    });
    consumers.push(orderPaidConsumer, orderCancelledConsumer);
    for (const consumer of consumers) await consumer.start();

    let shuttingDown = false;
    async function shutdown() {
      if (shuttingDown) return;
      shuttingDown = true;
      for (const consumer of consumers) await consumer.stop();
      if (server) await new Promise((resolve) => server.close(resolve));
      if (channel) await channel.close();
      if (connection) await connection.close();
      await pool.end();
    }

    for (const signal of ["SIGTERM", "SIGINT"]) {
      process.once(signal, () => {
        shutdown().catch((error) => {
          console.error(error);
          process.exitCode = 1;
        });
      });
    }

    console.log(`Notification service listening on port ${port}`);
    return {
      app,
      server,
      pool,
      connection,
      channel,
      consumers,
      sendNotificationUseCase,
      shutdown,
    };
  } catch (error) {
    if (server) await new Promise((resolve) => server.close(resolve));
    if (channel) await channel.close().catch(() => {});
    if (connection) await connection.close().catch(() => {});
    await pool.end();
    throw error;
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}

module.exports = { main };
