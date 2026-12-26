import { setTimeout as sleep } from 'node:timers/promises';

const UPDATE_TIMEOUT_MS = 3000;

export async function connectEvents(t, url) {
  const controller = new AbortController();
  t.after(() => controller.abort());
  const response = await fetch(`${url}/api/events`, { signal: controller.signal });
  const events = { response, updates: 0 };
  readUpdates(events).catch(() => {});
  return events;
}

async function readUpdates(events) {
  const decoder = new TextDecoder();
  let text = '';
  for await (const chunk of events.response.body) {
    text += decoder.decode(chunk, { stream: true });
    events.updates = text.split('event: menu-updated\n').length - 1;
  }
}

export async function waitUntil(condition) {
  const deadline = Date.now() + UPDATE_TIMEOUT_MS;
  while (!condition() && Date.now() < deadline) await sleep(20);
  return condition();
}
