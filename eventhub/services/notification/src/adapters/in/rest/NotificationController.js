const express = require("express");

function createNotificationRouter({ listNotificationsUseCase, markReadUseCase, notificationRepository }) {
  const router = express.Router();

  router.get("/notifications", async (request, response) => {
    try {
      const notifications = await listNotificationsUseCase.execute({
        status: request.query.status,
        limit: request.query.limit,
        attendeeId: request.get("x-user-id"),
      });
      response.status(200).json(notifications);
    } catch (error) {
      response.status(400).json({ error: error.message });
    }
  });

  router.use("/notifications/:id", async (request, response, next) => {
    const userId = request.get("x-user-id");
    if (!userId) return next();
    const found = await notificationRepository.findById(request.params.id).catch(() => null);
    if (!found || found.attendeeId !== userId) return response.status(404).json({ error: "Notification not found" });
    return next();
  });

  router.get("/notifications/:id", async (request, response) => {
    try {
      const notification = await notificationRepository.findById(request.params.id);
      if (!notification) return response.status(404).json({ error: "Notification not found" });
      response.status(200).json(notification);
    } catch (error) {
      response.status(500).json({ error: "Unable to retrieve notification" });
    }
  });

  router.patch("/notifications/:id/read", async (request, response) => {
    try {
      const notification = await markReadUseCase.execute(request.params.id);
      if (!notification) return response.status(404).json({ error: "Notification not found" });
      response.status(200).json(notification);
    } catch (error) {
      response.status(400).json({ error: error.message });
    }
  });

  return router;
}

module.exports = { createNotificationRouter };
