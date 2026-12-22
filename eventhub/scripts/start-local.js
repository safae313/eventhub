// Starts every service without Docker for the apps (Postgres and RabbitMQ must be running).
const { spawn, spawnSync } = require("node:child_process");
const { existsSync } = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
if (existsSync(path.join(root, ".env")) && process.loadEnvFile) process.loadEnvFile(path.join(root, ".env"));
const db = (name, port) => (process.env.PG_BASE
  ? `${process.env.PG_BASE}/${name}`
  : `postgresql://eventhub:eventhub@localhost:${port}/${name}`);
const env = {
  ...process.env,
  RABBITMQ_URL: process.env.RABBITMQ_URL || "amqp://eventhub:eventhub@localhost:5672",
  AUTH_DB_URL: db("auth", 5439),
  BOOKING_DB_URL: db("booking", 5433),
  CATALOG_DB_URL: db("catalog", 5434),
  PAYMENT_DB_URL: db("payment", 5435),
  TICKETING_DB_URL: db("ticketing", 5436),
  NOTIFICATION_DB_URL: db("notification", 5437),
  ANALYTICS_DB_URL: db("analytics", 5438),
  CATALOG_URL: "http://localhost:3003",
  PAYMENT_URL: "http://localhost:3002",
  GATEWAY_URL: "http://localhost:8081",
  ADMIN_EMAIL: process.env.ADMIN_EMAIL || "admin@eventhub.local",
  ADMIN_PASSWORD: process.env.ADMIN_PASSWORD || "ChangeMe123!",
};
delete env.PORT;

const npm = process.platform === "win32" ? "npm.cmd" : "npm";
const options = (directory) => ({ cwd: path.join(root, directory), env, stdio: "inherit", shell: process.platform === "win32" });
const directories = ["services/catalog", "services/payment", "services/booking", "services/ticketing",
  "services/notification", "services/analytics", "gateway", "frontend"];

function run(directory, args) {
  if (spawnSync(npm, args, options(directory)).status !== 0) process.exit(1);
}
for (const directory of directories) run(directory, ["install", "--no-audit", "--no-fund"]);
run("services/catalog", ["run", "migrate"]);
run("services/catalog", ["run", "seed"]);
run("services/payment", ["run", "migrate"]);
const children = directories.map((directory) =>
  spawn(npm, ["run", directory === "frontend" ? "dev" : "start"], options(directory)));
process.on("SIGINT", () => {
  children.forEach((child) => child.kill());
  process.exit(0);
});
