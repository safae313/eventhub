const express = require("express");
const jwt = require("jsonwebtoken");
const { randomBytes } = require("node:crypto");
const { createProxyMiddleware, fixRequestBody } = require("http-proxy-middleware");
const { createUserStore } = require("./users");

const ANY = ["attendee", "organizer", "admin"];
const STAFF = ["organizer", "admin"];
const ADMIN = ["admin"];

// Only the routes listed here are reachable from the outside (payments stay internal).
const ROUTES = [
  ["GET", /^\/api\/events(\/[^/]+)?$/, ANY, "catalog"],
  ["POST", /^\/api\/events$/, STAFF, "catalog"],
  ["PATCH", /^\/api\/events\/[^/]+\/status$/, ADMIN, "catalog"],
  ["DELETE", /^\/api\/events\/[^/]+$/, STAFF, "catalog"],
  ["PUT", /^\/api\/events\/[^/]+$/, STAFF, "catalog"],
  ["POST", /^\/api\/events\/[^/]+\/(publish|cancel)$/, STAFF, "catalog"],
  ["GET", /^\/api\/orders$/, ANY, "booking"],
  ["POST", /^\/api\/orders(\/[^/]+\/pay)?$/, ANY, "booking"],
  ["DELETE", /^\/api\/orders\/[^/]+$/, ANY, "booking"],
  ["GET", /^\/api\/tickets$/, ANY, "ticketing"],
  ["POST", /^\/api\/tickets\/checkin$/, STAFF, "ticketing"],
  ["GET", /^\/api\/dashboard$/, STAFF, "analytics"],
  ["POST", /^\/api\/dashboard\/rebuild$/, STAFF, "analytics"],
  ["GET", /^\/api\/notifications$/, ANY, "notification"],
  ["PATCH", /^\/api\/notifications\/[^/]+\/read$/, ANY, "notification"],
];

function loadSecret() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  console.warn("JWT_SECRET is not set: using a random secret (sessions end on restart).");
  return randomBytes(32).toString("hex");
}

function createApp({ userStore } = {}) {
  const app = express();
  const secret = loadSecret();
  const attempts = new Map();
  app.use(express.json({ limit: "100kb" }));
  app.get("/health", (request, response) => response.json({ status: "ok" }));

  function throttle(request, response, next) {
    const now = Date.now();
    const entry = attempts.get(request.ip);
    const current = entry && entry.reset > now ? entry : { count: 0, reset: now + 60_000 };
    current.count += 1;
    attempts.set(request.ip, current);
    if (current.count > Number(process.env.AUTH_RATE_LIMIT || 20)) {
      return response.status(429).json({ error: "Too many attempts, try again in a minute" });
    }
    return next();
  }

  function session(response, user, status = 200) {
    const token = jwt.sign(user, secret, { expiresIn: "8h" });
    return response.status(status).json({ token, user });
  }

  function credentials(request) {
    const { email, password } = request.body || {};
    if (typeof email !== "string" || !/^\S+@\S+\.\S+$/.test(email)) return null;
    if (typeof password !== "string" || !password) return null;
    return { email: email.trim().toLowerCase(), password };
  }

  app.post("/api/auth/register", throttle, async (request, response, next) => {
    try {
      const input = credentials(request);
      if (!input) return response.status(400).json({ error: "A valid email and a password are required" });
      if (input.password.length < 8) return response.status(400).json({ error: "Password must be at least 8 characters" });
      const role = request.body.role || "attendee";
      if (!["attendee", "organizer"].includes(role)) return response.status(403).json({ error: "This role cannot be self-assigned" });
      const user = await userStore.create(input.email, input.password, role);
      if (!user) return response.status(409).json({ error: "An account already exists for this email" });
      return session(response, user, 201);
    } catch (error) {
      return next(error);
    }
  });

  app.post("/api/auth/login", throttle, async (request, response, next) => {
    try {
      const input = credentials(request);
      const user = input && (await userStore.authenticate(input.email, input.password));
      if (!user) return response.status(401).json({ error: "Incorrect email or password" });
      return session(response, user);
    } catch (error) {
      return next(error);
    }
  });

  const proxy = (target) => createProxyMiddleware({ target, changeOrigin: true, on: { proxyReq: fixRequestBody } });
  const targets = {
    catalog: proxy(process.env.CATALOG_URL || "http://localhost:3003"),
    booking: proxy(process.env.BOOKING_URL || "http://localhost:3001"),
    ticketing: proxy(process.env.TICKETING_URL || "http://localhost:3004"),
    analytics: proxy(process.env.ANALYTICS_URL || "http://localhost:3006"),
    notification: proxy(process.env.NOTIFICATION_URL || "http://localhost:3005"),
  };

  app.use((request, response, next) => {
    if (!request.path.startsWith("/api/")) return next();
    const match = (request.get("authorization") || "").match(/^Bearer\s+(.+)$/i);
    if (!match) return response.status(401).json({ error: "Authentication required" });
    let user;
    try {
      user = jwt.verify(match[1], secret, { algorithms: ["HS256"] });
    } catch {
      return response.status(401).json({ error: "Invalid or expired token" });
    }
    const route = ROUTES.find(([method, pattern]) => method === request.method && pattern.test(request.path));
    if (!route) return response.status(404).json({ error: "Not found" });
    if (!route[2].includes(user.role)) return response.status(403).json({ error: "You are not allowed to do this" });
    // Identity headers are always overwritten: clients cannot forge them.
    request.headers["x-user-id"] = user.id;
    request.headers["x-user-role"] = user.role;
    delete request.headers.authorization;
    return targets[route[3]](request, response, next);
  });

  app.use((error, request, response, next) => {
    console.error(error.message);
    response.status(error.status || 500).json({ error: error.status ? error.message : "Internal server error" });
  });
  return app;
}

async function main() {
  const userStore = createUserStore(process.env.AUTH_DB_URL || "postgresql://eventhub:eventhub@localhost:5439/auth");
  await userStore.init({ adminEmail: process.env.ADMIN_EMAIL, adminPassword: process.env.ADMIN_PASSWORD });
  const port = Number(process.env.PORT || 8081);
  const server = createApp({ userStore }).listen(port, () => console.log(`API Gateway listening on port ${port}`));
  for (const signal of ["SIGTERM", "SIGINT"]) {
    process.once(signal, () => server.close(() => userStore.close().then(() => process.exit(0))));
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}

module.exports = { createApp };
