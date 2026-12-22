class OutboxRelayService {
  constructor({ outboxRepository, eventPublisher, intervalMs = 1000 }) {
    this.outboxRepository = outboxRepository;
    this.eventPublisher = eventPublisher;
    this.intervalMs = intervalMs;
    this.timer = null;
  }

  start() {
    const relay = async () => {
      try {
        const pending = await this.outboxRepository.findPending(50);
        for (const event of pending) {
          await this.eventPublisher.publish(event);
          await this.outboxRepository.markPublished(event.id || event.eventId);
        }
      } catch (error) {
        console.error("Outbox relay error:", error.message);
      }
    };

    this.timer = setInterval(relay, this.intervalMs);
    relay();
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}

module.exports = { OutboxRelayService };
