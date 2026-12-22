const {
  InvalidDomainEventError,
} = require("../../../application/usecases/InvalidDomainEventError");

class RabbitEventConsumer {
  constructor({ channel, eventHandler, queue = "analytics.events", exchange = "eventhub.events" }) {
    this.channel = channel;
    this.eventHandler = eventHandler;
    this.queue = queue;
    this.exchange = exchange;
    this.consumerTag = null;
  }

  async start({ prefetch = 20 } = {}) {
    await this.channel.assertExchange(this.exchange, "topic", { durable: true });
    const deadLetterExchange = `${this.exchange}.dead`;
    const deadLetterQueue = `${this.queue}.dead`;
    await this.channel.assertExchange(deadLetterExchange, "topic", {
      durable: true,
    });
    await this.channel.assertQueue(deadLetterQueue, { durable: true });
    await this.channel.bindQueue(
      deadLetterQueue,
      deadLetterExchange,
      this.queue,
    );
    await this.channel.assertQueue(this.queue, {
      durable: true,
      arguments: {
        "x-dead-letter-exchange": deadLetterExchange,
        "x-dead-letter-routing-key": this.queue,
      },
    });
    for (const eventType of ["OrderReserved", "OrderPaid", "OrderCancelled"]) {
      await this.channel.bindQueue(this.queue, this.exchange, eventType);
    }
    await this.channel.prefetch(prefetch);

    const result = await this.channel.consume(
      this.queue,
      async (message) => {
        if (!message) return;
        try {
          let event;
          try {
            event = JSON.parse(message.content.toString("utf8"));
          } catch (error) {
            throw new InvalidDomainEventError("Event payload is not valid JSON");
          }
          await this.eventHandler.handle(event, message.properties.messageId);
          this.channel.ack(message);
        } catch (error) {
          console.error("Analytics event processing failed:", error.message);
          this.channel.nack(
            message,
            false,
            !(error instanceof InvalidDomainEventError),
          );
        }
      },
      { noAck: false },
    );
    this.consumerTag = result.consumerTag;
    return this;
  }

  async stop() {
    if (this.consumerTag) {
      const tag = this.consumerTag;
      this.consumerTag = null;
      await this.channel.cancel(tag);
    }
  }
}

module.exports = { RabbitEventConsumer };
