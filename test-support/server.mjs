import { fork } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as XLSX from 'xlsx';
import { startServer } from '../server.mjs';
import { MENU_HEADER, createWorkbook } from './workbook.mjs';

export async function createTempDir(t) {
  const dir = await mkdtemp(join(tmpdir(), 'menupan-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}

export async function createMenuFile(t, price = 4500) {
  const path = join(await createTempDir(t), 'menu.xlsx');
  await writeMenuFile(path, price);
  return path;
}

export async function writeMenuFile(path, price) {
  const workbook = createWorkbook({
    커피: [
      MENU_HEADER,
      ['아메리카노', price, '깔끔한 산미', '', '에스프레소'],
    ],
  });
  await writeFile(path, XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' }));
}

export async function startTestServer(t, dataPath) {
  const server = await startServer({ dataPath, port: 0 });
  t.after(() => {
    server.close();
    server.closeAllConnections();
  });
  return `http://localhost:${server.address().port}`;
}

// 한 프로세스에서 파일 감시를 여러 번 열고 닫으면 macOS에서 변경 이벤트가 가끔 누락된다.
// 파일 변경을 검증하는 테스트는 서버를 별도 프로세스로 실행한다.
export async function startServerProcess(t, dataPath) {
  const child = fork(new URL('./server-process.mjs', import.meta.url), [dataPath], {
    execArgv: [],
    stdio: ['ignore', 'ignore', 'inherit', 'ipc'],
  });
  t.after(() => child.kill());
  const [port] = await once(child, 'message');
  return `http://localhost:${port}`;
}
