const express = require("express");

function createDashboardRouter({ getDashboardUseCase, rebuildReadModelUseCase, scopeDashboard }) {
  const router = express.Router();
  const send = async (request, response, dashboard) => {
    const view = typeof dashboard.toJSON === "function" ? dashboard.toJSON() : dashboard;
    response.status(200).json(scopeDashboard
      ? await scopeDashboard(view, { id: request.get("x-user-id"), role: request.get("x-user-role") })
      : view);
  };

  router.get("/dashboard", async (request, response, next) => {
    try {
      await send(request, response, await getDashboardUseCase.execute());
    } catch (error) {
      next(error);
    }
  });

  router.post("/dashboard/rebuild", async (request, response, next) => {
    try {
      await send(request, response, await rebuildReadModelUseCase.execute());
    } catch (error) {
      next(error);
    }
  });

  return router;
}

module.exports = { createDashboardRouter };
