// End-to-end check of every button of the frontend, through the same /api routes.
const assert = require("node:assert");
const BASE = process.env.GATEWAY_URL || "http://localhost:8081";
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || "admin@eventhub.local";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "ChangeMe123!";

async function call(method, url, token, body, expected = 200) {
  const response = await fetch(`${BASE}/api${url}`, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  assert.strictEqual(response.status, expected, `${method} ${url} -> ${response.status} ${text}`);
  return text ? JSON.parse(text) : null;
}
async function eventually(check) {
  for (let i = 0; ; i += 1) {
    try { return await check(); } catch (error) {
      if (i > 20) throw error;
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }
}
const pass = (label) => console.log(`[PASS] ${label}`);

async function main() {
  const stamp = Date.now();
  const password = "Passw0rd!123";
  const register = async (role) => (await call("POST", "/auth/register", null,
    { email: `${role}-${stamp}@test.dev`, password, role }, 201)).token;
  const attendee = await register("attendee");
  const organizer = await register("organizer");
  const other = (await call("POST", "/auth/register", null, { email: `other-${stamp}@test.dev`, password }, 201)).token;
  await call("POST", "/auth/login", null, { email: `attendee-${stamp}@test.dev`, password });
  await call("POST", "/auth/login", null, { email: `attendee-${stamp}@test.dev`, password: "wrong" }, 401);
  await call("POST", "/auth/register", null, { email: `x-${stamp}@test.dev`, password, role: "admin" }, 403);
  const admin = (await call("POST", "/auth/login", null, { email: ADMIN_EMAIL, password: ADMIN_PASSWORD })).token;
  pass("register, sign in, wrong password refused, admin cannot be self-assigned");

  const { eventId } = await call("POST", "/events", organizer, {
    title: `Test ${stamp}`, city: "Rabat", category: "Concert", date: "2027-03-01",
    ticketTypes: [{ name: "Standard", priceAmount: 19.99, capacity: 3 }],
  }, 201);
  const event = await call("GET", `/events/${eventId}`, organizer);
  const ticketTypeId = event.ticketTypes[0].id;
  const listed = async () => (await call("GET", "/events", attendee)).some((e) => e.id === eventId);
  assert.ok(!(await listed()));
  await call("PATCH", `/events/${eventId}/status`, organizer, { status: "PUBLISHED" }, 403);
  await call("PATCH", `/events/${eventId}/status`, admin, { status: "PUBLISHED" });
  assert.ok(await listed());
  pass("create event, approve, visible in the list");

  const order = { eventId, ticketTypeId, quantity: 2 };
  await call("POST", "/orders", attendee, { ...order, quantity: 4 }, 400);
  const { orderId } = await call("POST", "/orders", attendee, order, 201);
  await call("POST", "/orders", other, order, 400);
  await call("POST", `/orders/${orderId}/pay`, other, undefined, 404);
  assert.strictEqual((await call("GET", "/orders", other)).length, 0);
  await call("POST", "/payments/refund", attendee, { orderId }, 404);
  pass("buy ticket, no overselling, orders are private, payments API not exposed");

  await call("POST", `/orders/${orderId}/pay`, attendee);
  await call("POST", `/orders/${orderId}/pay`, attendee, undefined, 400);
  assert.strictEqual((await call("GET", "/orders", attendee))[0].status, "PAID");
  const tickets = await eventually(async () => {
    const { tickets: found } = await call("GET", "/tickets", attendee);
    assert.strictEqual(found.length, 2);
    return found;
  });
  pass("pay now (once only) and tickets issued");

  const { orderId: second } = await call("POST", "/orders", other, { ...order, quantity: 1 }, 201);
  await call("DELETE", `/orders/${second}`, other, undefined, 204);
  assert.strictEqual((await call("GET", `/events/${eventId}`, admin)).ticketTypes[0].sold, 2);
  pass("cancel order releases the seats");

  const qrCode = tickets[0].qrCode;
  await call("POST", "/tickets/checkin", attendee, { qrCode }, 403);
  const stranger = (await call("POST", "/auth/register", null, { email: `org2-${stamp}@test.dev`, password, role: "organizer" }, 201)).token;
  await call("POST", "/tickets/checkin", stranger, { qrCode }, 403);
  await call("POST", "/tickets/checkin", organizer, { qrCode });
  await call("POST", "/tickets/checkin", organizer, { qrCode }, 409);
  await call("POST", "/tickets/checkin", organizer, { qrCode: "nope" }, 404);
  pass("check-in: staff only, own events, single use");

  await eventually(async () => {
    const dashboard = await call("GET", "/dashboard", organizer);
    assert.strictEqual(dashboard.sales.ticketsSold, 2);
    assert.strictEqual(dashboard.sales.revenueByCurrency.USD, 39.98);
    assert.strictEqual(dashboard.remainingCapacity, 1);
  });
  assert.strictEqual((await call("POST", "/dashboard/rebuild", organizer)).sales.ticketsSold, 2);
  assert.strictEqual((await call("GET", "/dashboard", stranger)).sales.ticketsSold, 0);
  pass("dashboard and rebuild button, scoped per organizer");

  const [note] = await eventually(async () => {
    const notes = await call("GET", "/notifications", attendee);
    assert.ok(notes.length);
    return notes;
  });
  await call("PATCH", `/notifications/${note.id}/read`, other, undefined, 404);
  await call("PATCH", `/notifications/${note.id}/read`, attendee);
  pass("notifications and mark as read");

  await call("DELETE", `/events/${eventId}`, admin, undefined, 409);
  await call("PATCH", `/events/${eventId}/status`, admin, { status: "SUSPENDED" });
  assert.ok(!(await listed()));
  await call("POST", "/orders", other, { ...order, quantity: 1 }, 400);
  const draft = await call("POST", "/events", organizer, { title: "Draft", city: "Fes", date: "2027-04-01" }, 201);
  await call("DELETE", `/events/${draft.eventId}`, admin, undefined, 204);
  pass("suspend and delete");

  const mine = await call("POST", "/events", organizer, {
    title: "Mine", city: "Fes", date: "2027-05-01",
    ticketTypes: [{ name: "Std", priceAmount: 5, capacity: 5 }],
  }, 201);
  const url = `/events/${mine.eventId}`;
  await call("PUT", url, stranger, { title: "Hack" }, 403);
  await call("POST", `${url}/publish`, stranger, undefined, 403);
  await call("PUT", url, organizer, { title: "Renamed" });
  await call("POST", `${url}/publish`, organizer);
  await call("DELETE", url, organizer, undefined, 409);
  await call("POST", `${url}/cancel`, organizer);
  await call("POST", `/events/${eventId}/cancel`, organizer, undefined, 409);
  pass("organizer: edit, publish, cancel, ownership enforced");
}

main().catch((error) => {
  console.error(`[FAIL] ${error.message}`);
  process.exit(1);
});
