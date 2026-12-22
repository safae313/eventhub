class OrderPaidConsumer {
  constructor({
    channel,
    issueTicketsUseCase,
    processedEventRepository,
    queue = "ticketing.order_paid",
    exchange = "eventhub.events",
  }) {
    this.channel = channel;
    this.issueTicketsUseCase = issueTicketsUseCase;
    this.processedEventRepository = processedEventRepository;
    this.queue = queue;
    this.exchange = exchange;
  }

  async start() {
    await this.channel.assertExchange(this.exchange, "topic", { durable: true });
    const deadLetterExchange = `${this.exchange}.dead`;
    const deadLetterQueue = `${this.queue}.dead`;
    await this.channel.assertExchange(deadLetterExchange, "topic", { durable: true });
    await this.channel.assertQueue(deadLetterQueue, { durable: true });
    await this.channel.bindQueue(deadLetterQueue, deadLetterExchange, "#");
    await this.channel.assertQueue(this.queue, {
      durable: true,
      arguments: { "x-dead-letter-exchange": deadLetterExchange },
    });
    await this.channel.bindQueue(this.queue, this.exchange, "OrderPaid");
    await this.channel.prefetch(1);
    await this.channel.consume(this.queue, (message) => this.handle(message), { noAck: false });
  }

  async handle(message) {
    if (!message) return;
    let event;
    try {
      event = JSON.parse(message.content.toString("utf8"));
      if (!event || typeof event !== "object" || Array.isArray(event)) {
        throw permanentError("OrderPaid payload must be an object");
      }
      if (event.type && event.type !== "OrderPaid") {
        throw permanentError(`Expected OrderPaid event, received ${event.type}`);
      }
      if (typeof event.orderId !== "string" || !event.orderId) {
        throw permanentError("OrderPaid event must include an orderId");
      }

      const messageId = event.id || (message.properties && message.properties.messageId);
      if (!messageId) {
        throw permanentError("Event id or AMQP messageId is required");
      }
      const seats = Array.isArray(event.seats)
        ? event.seats.map((seat) => (
          typeof seat === "string"
            ? seat
            : seat && typeof seat === "object"
              ? seat.id || seat.seatId
              : null
        ))
        : undefined;
      if (seats && seats.some((seatId) => typeof seatId !== "string" || !seatId)) {
        throw permanentError("OrderPaid event contains an invalid seat");
      }
      const quantity = event.quantity !== undefined
        ? Number(event.quantity)
        : seats !== undefined
          ? seats.length
          : 1;
      if (!Number.isInteger(quantity) || quantity <= 0) {
        throw permanentError("OrderPaid event must include a positive quantity or seats");
      }

      await this.processedEventRepository.runOnce(messageId, "OrderPaid", () => (
        this.issueTicketsUseCase.execute({
          orderId: event.orderId,
          eventId: event.eventId,
          attendeeId: event.attendeeId,
          ...(seats !== undefined ? { seats } : {}),
          quantity,
        })
      ));
      this.channel.ack(message);
    } catch (error) {
      console.error("OrderPaid processing failed:", {
        message: error.message,
        stack: error.stack,
        code: error.code,
        payload: event || message.content.toString("utf8"),
      });
      if (error.code === "23505") {
        this.channel.ack(message);
        return;
      }
      const permanent = error.permanent === true || error instanceof SyntaxError;
      this.channel.nack(message, false, !permanent);
    }
  }
}

function permanentError(message) {
  const error = new Error(message);
  error.permanent = true;
  return error;
}

module.exports = { OrderPaidConsumer };
