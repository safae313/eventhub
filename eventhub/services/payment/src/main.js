const express = require("express");
const { Pool } = require("pg");
const { createPaymentRouter } = require("./adapters/in/rest/PaymentController");
const { PostgresTransactionRepository } = require("./adapters/out/persistence/PostgresTransactionRepository");
const { SimulatedPaymentProvider } = require("./adapters/out/provider/SimulatedPaymentProvider");
const { AuthorizePaymentService } = require("./application/usecases/AuthorizePaymentService");
const { RefundPaymentService } = require("./application/usecases/RefundPaymentService");

async function main() {
  const pool = new Pool({
    connectionString: process.env.PAYMENT_DB_URL,
  });
  const transactionRepository = new PostgresTransactionRepository({ pool });
  const paymentProvider = new SimulatedPaymentProvider();

  const authorizeUseCase = new AuthorizePaymentService({
    transactionRepository,
    paymentProvider,
  });
  const refundUseCase = new RefundPaymentService({
    transactionRepository,
    paymentProvider,
  });

  const app = express();
  app.use(express.json());
  app.get("/health", (request, response) => {
    response.status(200).json({ status: "ok" });
  });
  app.use(
    "/api",
    createPaymentRouter({ authorizeUseCase, refundUseCase }),
  );

  const port = Number(process.env.PORT || 3002);
  const server = app.listen(port, () => {
    console.log(`Payment service listening on port ${port}`);
  });

  let shuttingDown = false;
  async function shutdown() {
    if (shuttingDown) return;
    shuttingDown = true;
    await new Promise((resolve) => server.close(resolve));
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

  return { app, server, pool };
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}

module.exports = { main };
