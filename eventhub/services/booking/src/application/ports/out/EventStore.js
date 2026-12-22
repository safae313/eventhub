class EventStore {
  async append(streamId, event) {
    throw new Error("Not implemented");
  }

  async load(streamId) {
    throw new Error("Not implemented");
  }

  async replayAll() {
    throw new Error("Not implemented");
  }
}

module.exports = { EventStore };
