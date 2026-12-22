const { SUPPORTED_EVENT_TYPES } = require("../../../domain/Notification");

class RabbitEventConsumer {
  constructor({ channel, processEvent, exchange = "eventhub.events", queue = "notification.events" }) {
    this.channel = channel;
    this.processEvent = processEvent;
    this.exchange = exchange;
    this.queue = queue;
    this.consumerTag = null;
  }

  async start() {
    await this.channel.assertExchange(this.exchange, "topic", { durable: true });
    await this.channel.assertQueue(this.queue, { durable: true });
    for (const eventType of SUPPORTED_EVENT_TYPES) {
      await this.channel.bindQueue(this.queue, this.exchange, eventType);
    }
    await this.channel.prefetch(10);
    const result = await this.channel.consume(this.queue, (message) => {
      if (message) this.handle(message).catch((error) => {
        console.error("Notification event processing failed:", error.message);
      });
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
    if (!SUPPORTED_EVENT_TYPES.has(event.type)) {
      this.channel.ack(message);
      return;
    }
    const messageId = message.properties && message.properties.messageId;
    if ((!event.id && !messageId) || !event.orderId) {
      this.channel.nack(message, false, false);
      return;
    }

    try {
      await this.processEvent.execute(event, {
        messageId,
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
  }
}

module.exports = { RabbitEventConsumer };
