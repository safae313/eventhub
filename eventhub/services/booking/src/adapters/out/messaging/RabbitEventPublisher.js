const { randomUUID } = require("node:crypto");
const { EventPublisher } = require("../../../application/ports/out/EventPublisher");

class RabbitEventPublisher extends EventPublisher {
  constructor({ channel, exchange = "eventhub.events" }) {
    super();
    this.channel = channel;
    this.exchange = exchange;
  }

  async publish(event) {
    this.channel.publish(
      this.exchange,
      event.type,
      Buffer.from(JSON.stringify(event)),
      {
        contentType: "application/json",
        persistent: true,
        messageId: event.id || event.eventId || randomUUID(),
      },
    );
  }
}

module.exports = { RabbitEventPublisher };
