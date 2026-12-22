const fs = require("node:fs");
const path = require("node:path");
const { Pool } = require("pg");

async function runMigrations(pool) {
  const migrationsDirectory = path.join(__dirname, "migrations");
  const files = fs
    .readdirSync(migrationsDirectory)
    .filter((file) => file.endsWith(".sql"))
    .sort();

  const client = await pool.connect();
  await client.query("BEGIN");
  try {
    for (const file of files) {
      const sql = fs.readFileSync(
        path.join(migrationsDirectory, file),
        "utf8",
      );
      await client.query(sql);
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }

  console.log("Migrations applied");
}

async function main() {
  const pool = new Pool({
    connectionString: process.env.BOOKING_DB_URL,
  });

  try {
    await runMigrations(pool);
  } finally {
    await pool.end();
  }
}

if (require.main === module) {
  main()
    .then(() => process.exit(0))
    .catch((error) => {
      console.error(error);
      process.exit(1);
    });
}

module.exports = { runMigrations };
