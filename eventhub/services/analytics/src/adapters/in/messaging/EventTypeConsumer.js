const {
  InvalidDomainEventError,
} = require("../../../application/usecases/InvalidDomainEventError");

class EventTypeConsumer {
  constructor({ channel, eventHandler, eventType, queue, exchange = "eventhub.events" }) {
    this.channel = channel;
    this.eventHandler = eventHandler;
    this.eventType = eventType;
    this.queue = queue;
    this.exchange = exchange;
    this.consumerTag = null;
  }

  async start({ prefetch = 20 } = {}) {
    const deadLetterExchange = `${this.exchange}.dead`;
    const deadLetterQueue = `${this.queue}.dead`;
    await this.channel.assertExchange(this.exchange, "topic", { durable: true });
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
    await this.channel.bindQueue(this.queue, this.exchange, this.eventType);
    await this.channel.prefetch(prefetch);

    const result = await this.channel.consume(
      this.queue,
      async (message) => {
        if (!message) return;
        let event;
        try {
          try {
            event = JSON.parse(message.content.toString("utf8"));
          } catch (_error) {
            throw new InvalidDomainEventError("Event payload is not valid JSON");
          }
          if (!event || event.type !== this.eventType) {
            throw new InvalidDomainEventError(
              `Expected ${this.eventType} message`,
            );
          }
          const messageId = message.properties && message.properties.messageId;
          await this.eventHandler.handle(event, messageId);
          this.channel.ack(message);
        } catch (error) {
          const payload = event || message.content.toString("utf8");
          console.error(`${this.eventType} processing failed:`, {
            message: error.message,
            stack: error.stack,
            code: error.code,
            payload,
          });
          if (error.code === "23505") {
            this.channel.ack(message);
            return;
          }
          const permanent = error instanceof InvalidDomainEventError
            || error.permanent === true;
          this.channel.nack(message, false, !permanent);
        }
      },
      { noAck: false },
    );
    this.consumerTag = result.consumerTag;
    return this;
  }

  async stop() {
    if (!this.consumerTag) return;
    const tag = this.consumerTag;
    this.consumerTag = null;
    await this.channel.cancel(tag);
  }
}

module.exports = { EventTypeConsumer };
