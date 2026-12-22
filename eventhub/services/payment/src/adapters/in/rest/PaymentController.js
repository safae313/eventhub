const express = require("express");

function createPaymentRouter({ authorizeUseCase, refundUseCase }) {
  const router = express.Router();

  router.post("/payments/authorize", async (request, response) => {
    try {
      const result = await authorizeUseCase.execute(request.body);
      response.status(result.approved ? 200 : 402).json({
        approved: result.approved,
        transactionId: result.transactionId,
        ...(result.reason ? { reason: result.reason } : {}),
      });
    } catch (error) {
      response.status(400).json({ error: error.message });
    }
  });

  router.post("/payments/refund", async (request, response) => {
    try {
      const result = await refundUseCase.execute(request.body);
      response.status(200).json(result);
    } catch (error) {
      response.status(400).json({ error: error.message });
    }
  });

  return router;
}

module.exports = { createPaymentRouter };
