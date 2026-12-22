class OrderNotificationConsumer {
  constructor({ channel, sendNotificationUseCase, exchange, queue, routingKey, type }) {
    this.channel = channel;
    this.sendNotificationUseCase = sendNotificationUseCase;
    this.exchange = exchange;
    this.queue = queue;
    this.routingKey = routingKey;
    this.type = type;
    this.consumerTag = null;
    this.inFlight = new Set();
  }

  async start() {
    await this.channel.assertExchange(this.exchange, "topic", { durable: true });
    await this.channel.assertQueue(this.queue, { durable: true });
    await this.channel.bindQueue(this.queue, this.exchange, this.routingKey);
    await this.channel.prefetch(10);
    const result = await this.channel.consume(this.queue, (message) => {
      if (message) {
        const processing = this.handle(message)
          .catch((error) => {
            console.error(`${this.routingKey} notification failed:`, error.message);
          })
          .finally(() => this.inFlight.delete(processing));
        this.inFlight.add(processing);
      }
    });
    this.consumerTag = result.consumerTag;
    return this.consumerTag;
  }

  async handle(message) {
    let event;
    try {
      event = JSON.parse(message.content.toString("utf8"));
    } catch (error) {
      this.channel.nack(message, false, false);
      return;
    }

    if (!event || typeof event !== "object" || Array.isArray(event)) {
      this.channel.nack(message, false, false);
      return;
    }
    if (event.type !== this.routingKey) {
      this.channel.ack(message);
      return;
    }

    const messageId = message.properties && message.properties.messageId;
    const eventId = event.id || messageId;
    if (!eventId || !event.orderId) {
      this.channel.nack(message, false, false);
      return;
    }

    try {
      await this.sendNotificationUseCase.execute({
        eventId,
        messageId,
        event,
        type: this.type,
      });
      this.channel.ack(message);
    } catch (error) {
      this.channel.nack(message, false, true);
      throw error;
    }
  }

  async stop() {
    if (this.consumerTag) {
      await this.channel.cancel(this.consumerTag);
      this.consumerTag = null;
    }
    await Promise.allSettled(Array.from(this.inFlight));
  }
}

module.exports = { OrderNotificationConsumer };
