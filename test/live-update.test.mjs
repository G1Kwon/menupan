import assert from 'node:assert/strict';
import { once } from 'node:events';
import { rename, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { describe, test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { createEventClients } from '../src/event-clients.mjs';
import {
  createMenuFile,
  startServerProcess,
  startTestServer,
  writeMenuFile,
} from '../test-support/server.mjs';

const UPDATE_TIMEOUT_MS = 3000;
const QUIET_PERIOD_MS = 1000;

async function connectEvents(t, url) {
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

async function waitUntil(condition) {
  const deadline = Date.now() + UPDATE_TIMEOUT_MS;
  while (!condition() && Date.now() < deadline) await sleep(20);
  return condition();
}

async function fetchPrice(url) {
  const response = await fetch(`${url}/api/menu`);
  assert.equal(response.status, 200);
  return (await response.json()).pages[0].items[0].price;
}

describe('실시간 갱신', { concurrency: true }, () => {
  test('T34 GET /api/events가 text/event-stream으로 연결을 유지한다', async (t) => {
    const url = await startServerProcess(t, await createMenuFile(t));
    const controller = new AbortController();
    t.after(() => controller.abort());

    const response = await fetch(`${url}/api/events`, { signal: controller.signal });

    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type'), /^text\/event-stream/);
    const ended = response.text().then(() => 'ended', () => 'aborted');
    assert.equal(await Promise.race([ended, sleep(200, 'open')]), 'open');
  });

  test('T35 Excel 파일이 바뀌면 menu-updated를 보낸다', async (t) => {
    const path = await createMenuFile(t);
    const events = await connectEvents(t, await startServerProcess(t, path));

    await writeMenuFile(path, 4800);

    assert.ok(await waitUntil(() => events.updates === 1));
  });

  test('T36 갱신 알림을 받은 뒤 GET /api/menu가 새 데이터를 반환한다', async (t) => {
    const path = await createMenuFile(t, 4500);
    const url = await startServerProcess(t, path);
    const events = await connectEvents(t, url);

    await writeMenuFile(path, 4800);
    await waitUntil(() => events.updates > 0);

    assert.equal(await fetchPrice(url), 4800);
  });

  test('T37 300ms 안에 이어진 변경에는 menu-updated를 한 번만 보낸다', async (t) => {
    const path = await createMenuFile(t);
    const events = await connectEvents(t, await startServerProcess(t, path));

    for (const price of [4600, 4700, 4800]) {
      await writeMenuFile(path, price);
      await sleep(100);
    }
    await waitUntil(() => events.updates > 0);
    await sleep(QUIET_PERIOD_MS);

    assert.equal(events.updates, 1);
  });

  test('T38 파일이 임시 파일로 교체되는 방식으로 저장되어도 갱신한다', async (t) => {
    const path = await createMenuFile(t);
    const url = await startServerProcess(t, path);
    const events = await connectEvents(t, url);

    for (const [count, price] of [[1, 4800], [2, 4900]]) {
      await writeMenuFile(`${path}.tmp`, price);
      await rename(`${path}.tmp`, path);

      assert.ok(await waitUntil(() => events.updates === count), `${count}번째 저장`);
      assert.equal(await fetchPrice(url), price);
    }
  });

  for (const [kind, content] of [['잘린 xlsx', 'PK\u0003\u0004'], ['일반 텍스트', 'broken'], ['빈 파일', '']]) {
    test(`T39 손상된 파일(${kind})로 바뀌면 이전 데이터를 유지하고 알림을 보내지 않는다`, async (t) => {
      const path = await createMenuFile(t, 4500);
      const url = await startServerProcess(t, path);
      const events = await connectEvents(t, url);

      await writeFile(path, content);
      await sleep(QUIET_PERIOD_MS);

      assert.equal(events.updates, 0);
      assert.equal(await fetchPrice(url), 4500);

      await writeMenuFile(path, 4800);
      assert.ok(await waitUntil(() => events.updates === 1), '복구된 파일을 다시 읽는다');
    });
  }

  test('T40 파일이 삭제되어도 이전 데이터를 유지한다', async (t) => {
    const path = await createMenuFile(t, 4500);
    const url = await startServerProcess(t, path);
    const events = await connectEvents(t, url);

    await rm(path);
    await sleep(QUIET_PERIOD_MS);

    assert.equal(await fetchPrice(url), 4500);

    await writeMenuFile(path, 4800);
    assert.ok(await waitUntil(() => events.updates === 1), '다시 생긴 파일을 읽는다');
  });

  test('T41 연결이 끊긴 클라이언트를 목록에서 제거한다', async (t) => {
    const clients = createEventClients();
    const server = createServer((req, res) => clients.connect(res)).listen(0);
    t.after(() => {
      server.close();
      server.closeAllConnections();
    });
    await once(server, 'listening');
    const controller = new AbortController();

    await fetch(`http://localhost:${server.address().port}`, { signal: controller.signal });
    assert.equal(clients.size, 1);
    controller.abort();

    assert.ok(await waitUntil(() => clients.size === 0));
  });
});

test('T50 파싱 경고를 서버 로그에 남긴다', async (t) => {
  const path = await createMenuFile(t, '시가');
  const warn = t.mock.method(console, 'warn', () => {});

  await startTestServer(t, path);

  const messages = warn.mock.calls.map((call) => call.arguments.join(' '));
  assert.equal(messages.length, 1);
  assert.match(messages[0], /커피.*2/);
});
