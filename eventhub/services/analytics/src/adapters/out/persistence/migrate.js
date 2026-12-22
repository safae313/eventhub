const fs = require("node:fs");
const path = require("node:path");
const { Pool } = require("pg");

async function runMigrations(pool) {
  const directory = path.join(__dirname, "migrations");
  const files = fs
    .readdirSync(directory)
    .filter((file) => file.endsWith(".sql"))
    .sort();
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    for (const file of files) {
      await client.query(fs.readFileSync(path.join(directory, file), "utf8"));
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function main() {
  const pool = new Pool({
    connectionString:
      process.env.ANALYTICS_DB_URL ||
      "postgresql://eventhub:eventhub@localhost:5438/analytics",
  });
  try {
    await runMigrations(pool);
    console.log("Analytics migrations applied");
  } finally {
    await pool.end();
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}

module.exports = { runMigrations };
