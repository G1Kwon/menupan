export function createEventClients() {
  const responses = new Set();
  return {
    get size() {
      return responses.size;
    },
    connect(res) {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' });
      res.flushHeaders();
      responses.add(res);
      res.on('close', () => responses.delete(res));
    },
    notifyMenuUpdated() {
      for (const res of responses) res.write('event: menu-updated\ndata:\n\n');
    },
  };
}
