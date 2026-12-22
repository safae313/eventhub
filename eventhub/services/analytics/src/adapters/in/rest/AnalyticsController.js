const express = require("express");

function createAnalyticsRouter({ summaryUseCase, eventUseCase }) {
  const router = express.Router();

  router.get("/analytics/summary", async (request, response, next) => {
    try {
      response.status(200).json(await summaryUseCase.execute());
    } catch (error) {
      next(error);
    }
  });

  router.get("/analytics/events/:eventId", async (request, response, next) => {
    try {
      const result = await eventUseCase.execute(request.params.eventId);
      if (!result) {
        response.status(404).json({ error: "Event analytics not found" });
        return;
      }
      response.status(200).json(result);
    } catch (error) {
      next(error);
    }
  });

  return router;
}

module.exports = { createAnalyticsRouter };
