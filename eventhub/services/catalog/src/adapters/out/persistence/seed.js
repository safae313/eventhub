const path = require("node:path");
const { Pool } = require("pg");

const seedData = require(process.env.SEED_FILE || path.resolve(
  __dirname,
  "../../../../../../frontend/src/data/events.json",
));
const DEFAULT_ORGANIZER_ID = "99999999-9999-4999-8999-999999999999";

async function seedCatalog(pool, events = seedData.events) {
  const client = await pool.connect();
  let insertedEvents = 0;
  let insertedTicketTypes = 0;
  let transactionStarted = false;

  try {
    await client.query("BEGIN");
    transactionStarted = true;

    for (const event of events) {
      const eventResult = await client.query(
        `INSERT INTO events
         (id, organizer_id, title, description, date, city, category, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (id) DO NOTHING`,
        [
          event.id,
          DEFAULT_ORGANIZER_ID,
          event.title,
          event.description,
          event.date,
          event.city,
          event.category,
          event.status,
        ],
      );
      insertedEvents += eventResult.rowCount;

      for (const ticketType of event.ticketTypes) {
        const ticketResult = await client.query(
          `INSERT INTO ticket_types
           (id, event_id, name, price_amount, currency, capacity, sold)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           ON CONFLICT (id) DO NOTHING`,
          [
            ticketType.id,
            event.id,
            ticketType.name,
            ticketType.priceAmount,
            ticketType.currency,
            ticketType.capacity,
            ticketType.sold,
          ],
        );
        insertedTicketTypes += ticketResult.rowCount;
      }
    }

    await client.query("COMMIT");
    transactionStarted = false;
    return { insertedEvents, insertedTicketTypes };
  } catch (error) {
    if (transactionStarted) await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function main() {
  if (!process.env.CATALOG_DB_URL) {
    throw new Error("CATALOG_DB_URL must be set to seed the Catalog database.");
  }

  const pool = new Pool({ connectionString: process.env.CATALOG_DB_URL });
  try {
    const counts = await seedCatalog(pool);
    console.log(
      `Catalog seed complete: ${counts.insertedEvents} events and ${counts.insertedTicketTypes} ticket types inserted.`,
    );
  } finally {
    await pool.end();
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error("Catalog seed failed:", error);
    process.exitCode = 1;
  });
}

module.exports = { DEFAULT_ORGANIZER_ID, seedCatalog };
