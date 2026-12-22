const express = require("express");
const http = require("node:http");
const { createDashboardRouter } = require("../../src/adapters/in/rest/DashboardController");

function request(port, method, path) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      { hostname: "127.0.0.1", port, method, path },
      (response) => {
        let body = "";
        response.setEncoding("utf8");
        response.on("data", (chunk) => {
          body += chunk;
        });
        response.on("end", () => {
          resolve({ status: response.statusCode, body: JSON.parse(body) });
        });
      },
    );
    req.on("error", reject);
    req.end();
  });
}

describe("DashboardController", () => {
  let server;
  let port;

  beforeAll(async () => {
    const app = express();
    app.use(
      createDashboardRouter({
        getDashboardUseCase: {
          execute: jest.fn().mockResolvedValue({ sales: { paidOrders: 2 } }),
        },
        rebuildReadModelUseCase: {
          execute: jest.fn().mockResolvedValue({ sales: { paidOrders: 3 } }),
        },
      }),
    );
    server = app.listen(0, "127.0.0.1");
    await new Promise((resolve) => server.once("listening", resolve));
    port = server.address().port;
  });

  afterAll(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  test("serves dashboard and rebuild routes", async () => {
    await expect(request(port, "GET", "/dashboard")).resolves.toEqual({
      status: 200,
      body: { sales: { paidOrders: 2 } },
    });
    await expect(request(port, "POST", "/dashboard/rebuild")).resolves.toEqual({
      status: 200,
      body: { sales: { paidOrders: 3 } },
    });
  });
});
