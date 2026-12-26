import assert from 'node:assert/strict';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { test } from 'node:test';
import * as XLSX from 'xlsx';
import { parseMenu } from '../src/parse-menu.mjs';
import { connectEvents, waitUntil } from '../test-support/events.mjs';
import { createMenuFile, startServerProcess, startTestServer } from '../test-support/server.mjs';
import { MENU_HEADER, createWorkbook } from '../test-support/workbook.mjs';

const SETTINGS = {
  storeName: '새 매장', tagline: 'NEW COFFEE', theme: 'cream', device: 'signage', autoRotateSeconds: 10,
};

async function createSettingsFile(t) {
  const path = await createMenuFile(t);
  const workbook = createWorkbook({
    커피: [MENU_HEADER, ['아메리카노', 4500, '산미', '', '에스프레소']],
    _설정: [['항목', '값'], ['매장명', '빌런 커피'], ['테마', 'deep-green'], ['디바이스', 'auto']],
  });
  await writeFile(path, XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' }));
  return path;
}

function login(url, username = 'admin', password = '1234') {
  return send(url, 'POST', 'login', undefined, { username, password });
}

async function loginCookie(url) {
  const response = await login(url);
  assert.equal(response.status, 204);
  return response.headers.get('set-cookie').split(';')[0];
}

function send(url, method, path, cookie, body) {
  return fetch(`${url}/api/admin/${path}`, {
    method,
    headers: { ...(cookie && { cookie }), ...(body && { 'content-type': 'application/json' }) },
    body: body && JSON.stringify(body),
  });
}

test('T69 admin/1234로 로그인하면 HttpOnly 세션 쿠키를 준다', async (t) => {
  const response = await login(await startTestServer(t, await createSettingsFile(t)));

  assert.equal(response.status, 204);
  assert.match(response.headers.get('set-cookie'), /^session=[^;]{20,};.*HttpOnly/);
  assert.match(response.headers.get('set-cookie'), /SameSite=Strict/);
});

test('T70 아이디나 비밀번호가 틀리면 401이고 쿠키를 주지 않는다', async (t) => {
  const url = await startTestServer(t, await createSettingsFile(t));

  for (const [username, password] of [['admin', '12345'], ['root', '1234'], [{}, ['1234']]]) {
    const response = await login(url, username, password);
    assert.equal(response.status, 401);
    assert.equal(response.headers.get('set-cookie'), null);
  }
});

test('T71 로그인하지 않으면 설정 조회와 저장이 401이고 파일이 바뀌지 않는다', async (t) => {
  const path = await createSettingsFile(t);
  const url = await startTestServer(t, path);
  const before = await readFile(path);

  for (const cookie of [undefined, 'session=guess', 'session=']) {
    assert.equal((await send(url, 'GET', 'settings', cookie)).status, 401);
    assert.equal((await send(url, 'PUT', 'settings', cookie, SETTINGS)).status, 401);
  }
  assert.deepEqual(await readFile(path), before);
});

test('T72 로그인하면 현재 설정을 조회한다', async (t) => {
  const url = await startTestServer(t, await createSettingsFile(t));

  const response = await send(url, 'GET', 'settings', await loginCookie(url));

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    storeName: '빌런 커피', tagline: '', theme: 'deep-green', device: 'auto', autoRotateSeconds: 0,
  });
});

test('T73 설정을 저장하면 Excel과 열려 있는 메뉴판에 반영된다', async (t) => {
  const path = await createSettingsFile(t);
  const url = await startServerProcess(t, path);
  const events = await connectEvents(t, url);

  const response = await send(url, 'PUT', 'settings', await loginCookie(url), SETTINGS);

  assert.equal(response.status, 204);
  const saved = parseMenu(XLSX.read(await readFile(path)));
  assert.deepEqual(saved.settings, SETTINGS);
  assert.equal(saved.pages[0].items[0].name, '아메리카노');
  assert.deepEqual(await readdir(dirname(path)), ['menu.xlsx']);
  assert.ok(await waitUntil(() => events.updates > 0), '갱신 알림이 오지 않았다');
  assert.deepEqual((await (await fetch(`${url}/api/menu`)).json()).settings, SETTINGS);
});

test('T74 잘못된 설정은 400이고 파일이 바뀌지 않는다', async (t) => {
  const path = await createSettingsFile(t);
  const url = await startTestServer(t, path);
  const before = await readFile(path);

  const response = await send(url, 'PUT', 'settings', await loginCookie(url), { ...SETTINGS, theme: 'neon' });

  assert.equal(response.status, 400);
  assert.deepEqual(await readFile(path), before);
});

test('T75 저장할 수 없으면 500과 이유를 반환하고 파일이 바뀌지 않는다', async (t) => {
  const path = await createMenuFile(t);
  const url = await startTestServer(t, path);
  const before = await readFile(path);

  const response = await send(url, 'PUT', 'settings', await loginCookie(url), SETTINGS);

  assert.equal(response.status, 500);
  assert.deepEqual(await response.json(), { error: '_설정 시트가 없습니다' });
  assert.deepEqual(await readFile(path), before);
});

test('T76 로그아웃하면 이전 쿠키로 접근할 수 없다', async (t) => {
  const url = await startTestServer(t, await createSettingsFile(t));
  const cookie = await loginCookie(url);

  assert.equal((await send(url, 'POST', 'logout', cookie)).status, 204);

  assert.equal((await send(url, 'GET', 'settings', cookie)).status, 401);
});

test('T77 GET /admin이 관리자 HTML을 반환한다', async (t) => {
  const response = await fetch(`${await startTestServer(t, await createSettingsFile(t))}/admin`);

  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /^text\/html/);
  assert.match(await response.text(), /<title>메뉴판 관리자<\/title>/);
});
