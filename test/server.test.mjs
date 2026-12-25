import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import * as XLSX from 'xlsx';
import { startServer } from '../server.mjs';
import { MENU_HEADER, createWorkbook } from '../test-support/workbook.mjs';

async function createTempDir(t) {
  const dir = await mkdtemp(join(tmpdir(), 'menupan-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}

async function createMenuFile(t) {
  const workbook = createWorkbook({
    커피: [
      MENU_HEADER,
      ['아메리카노', 4500, '깔끔한 산미', '', '에스프레소'],
    ],
  });

  const path = join(await createTempDir(t), 'menu.xlsx');
  await writeFile(path, XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' }));
  return path;
}

async function startTestServer(t, dataPath) {
  const server = await startServer({ dataPath, port: 0 });
  t.after(() => {
    server.close();
    server.closeAllConnections();
  });
  return `http://localhost:${server.address().port}`;
}

test('T21 GET /api/menu가 파싱한 메뉴를 JSON으로 반환한다', async (t) => {
  const url = await startTestServer(t, await createMenuFile(t));

  const response = await fetch(`${url}/api/menu`);

  assert.equal(response.status, 200);
  const menu = await response.json();
  assert.equal(menu.pages[0].name, '커피');
});

test('T22 정상 데이터를 한 번도 읽지 못했으면 GET /api/menu가 503을 반환한다', async (t) => {
  const url = await startTestServer(t, join(await createTempDir(t), 'missing.xlsx'));

  const response = await fetch(`${url}/api/menu`);

  assert.equal(response.status, 503);
});

test('T23 GET /가 메뉴판 HTML을 반환한다', async (t) => {
  const url = await startTestServer(t, await createMenuFile(t));

  const response = await fetch(`${url}/`);

  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /^text\/html/);
});

test('T24 data/menu.xlsx를 HTTP로 내려받을 수 없다', async (t) => {
  const url = await startTestServer(t, await createMenuFile(t));

  const response = await fetch(`${url}/data/menu.xlsx`);

  assert.equal(response.status, 404);
});
