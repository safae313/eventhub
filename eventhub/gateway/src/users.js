const { randomUUID, randomBytes, scrypt, timingSafeEqual } = require("node:crypto");
const { promisify } = require("node:util");
const { Pool } = require("pg");

const derive = promisify(scrypt);

async function hashPassword(password, salt = randomBytes(16).toString("hex")) {
  const key = await derive(password, salt, 64);
  return `${salt}:${key.toString("hex")}`;
}

async function verifyPassword(password, stored) {
  const [salt, key] = String(stored).split(":");
  const candidate = await derive(password, salt, 64);
  return timingSafeEqual(candidate, Buffer.from(key, "hex"));
}

function createUserStore(connectionString) {
  const pool = new Pool({ connectionString });
  return {
    async init({ adminEmail, adminPassword } = {}) {
      await pool.query(`CREATE TABLE IF NOT EXISTS users (
        id UUID PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL CHECK (role IN ('attendee','organizer','admin')),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
      if (adminEmail && adminPassword) {
        await this.create(adminEmail.toLowerCase(), adminPassword, "admin");
      }
    },
    /** Returns null when the email is already taken. */
    async create(email, password, role) {
      const result = await pool.query(
        `INSERT INTO users (id, email, password_hash, role) VALUES ($1,$2,$3,$4)
         ON CONFLICT (email) DO NOTHING RETURNING id, email, role`,
        [randomUUID(), email, await hashPassword(password), role],
      );
      return result.rows[0] || null;
    },
    async authenticate(email, password) {
      const { rows } = await pool.query("SELECT * FROM users WHERE email = $1", [email]);
      if (!rows[0] || !(await verifyPassword(password, rows[0].password_hash))) return null;
      return { id: rows[0].id, email: rows[0].email, role: rows[0].role };
    },
    close: () => pool.end(),
  };
}

module.exports = { createUserStore };
