const fs = require("node:fs");
const path = require("node:path");
const { Pool } = require("pg");

async function migrate(pool) {
  const migrationDirectory = path.join(__dirname, "../../../../migrations");
  const migrations = fs.readdirSync(migrationDirectory)
    .filter((name) => name.endsWith(".sql"))
    .sort();
  for (const migrationName of migrations) {
    const migration = fs.readFileSync(path.join(migrationDirectory, migrationName), "utf8");
    await pool.query(migration);
  }
}

async function main() {
  if (!process.env.NOTIFICATION_DB_URL) {
    throw new Error("NOTIFICATION_DB_URL is required");
  }
  const pool = new Pool({ connectionString: process.env.NOTIFICATION_DB_URL });
  try {
    await migrate(pool);
    console.log("Notification database migration completed");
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

module.exports = { migrate };
