const express = require("express");
const { Pool } = require("pg");
const { createEventRouter, createInternalRouter } = require("./adapters/in/rest/EventController");
const { PostgresEventRepository } = require("./adapters/out/persistence/PostgresEventRepository");
const { CreateEventService } = require("./application/usecases/CreateEventService");
const { SearchEventsService } = require("./application/usecases/SearchEventsService");
const { GetEventService } = require("./application/usecases/GetEventService");
const { GetTicketTypeAvailabilityService } = require("./application/usecases/GetTicketTypeAvailabilityService");

async function main() {
  const pool = new Pool({
    connectionString: process.env.CATALOG_DB_URL,
  });
  const eventRepository = new PostgresEventRepository({ pool });

  const createUseCase = new CreateEventService({ eventRepository });
  const searchUseCase = new SearchEventsService({ eventRepository });
  const getUseCase = new GetEventService({ eventRepository });
  const availabilityUseCase = new GetTicketTypeAvailabilityService({
    eventRepository,
  });

  const app = express();
  app.use(express.json());
  app.get("/health", (request, response) => {
    response.status(200).json({ status: "ok" });
  });
  app.use(
    "/api",
    createEventRouter({
      createUseCase,
      searchUseCase,
      getUseCase,
      availabilityUseCase,
      eventRepository,
    }),
  );
  app.use("/internal", createInternalRouter({ eventRepository }));

  const port = Number(process.env.PORT || 3003);
  const server = app.listen(port, () => {
    console.log(`Catalog service listening on port ${port}`);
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
