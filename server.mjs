import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { watch } from 'chokidar';
import express from 'express';
import * as XLSX from 'xlsx';
import { createAdminRouter } from './src/admin-router.mjs';
import { createEventClients } from './src/event-clients.mjs';
import { parseMenu } from './src/parse-menu.mjs';

const PUBLIC_DIR = fileURLToPath(new URL('./public', import.meta.url));

const RELOAD_DEBOUNCE_MS = 300;

export async function startServer({ dataPath, port }) {
  const clients = createEventClients();
  let menu = null;
  const stopWatching = await watchFile(dataPath, async () => {
    const loaded = await loadMenu(dataPath);
    if (!loaded) return;
    menu = loaded;
    clients.notifyMenuUpdated();
  });
  // 감시를 시작한 뒤에 읽어야 그 사이의 저장을 놓치지 않는다.
  menu = await loadMenu(dataPath);

  const server = createApp({ dataPath, getMenu: () => menu, clients }).listen(port);
  server.on('close', stopWatching);
  await once(server, 'listening');
  return server;
}

// Excel은 임시 파일로 교체하며 저장할 수 있으므로 파일이 아니라 폴더를 감시한다.
async function watchFile(filePath, onChange) {
  let timer;
  const watcher = watch(dirname(filePath), { ignoreInitial: true, depth: 0 });
  watcher.on('all', (event, path) => {
    if (path !== filePath || (event !== 'add' && event !== 'change')) return;
    clearTimeout(timer);
    timer = setTimeout(onChange, RELOAD_DEBOUNCE_MS);
  });
  await once(watcher, 'ready');
  return () => {
    clearTimeout(timer);
    return watcher.close();
  };
}

async function loadMenu(dataPath) {
  try {
    const file = await readFile(dataPath);
    // SheetJS는 xlsx가 아닌 내용도 CSV로 읽으므로 zip 서명을 먼저 확인한다.
    if (file.toString('latin1', 0, 2) !== 'PK') throw new Error('xlsx 파일이 아닙니다');
    return parseMenu(XLSX.read(file), { onWarning: (message) => console.warn(message) });
  } catch (error) {
    console.error(`메뉴 파일을 읽지 못했습니다: ${error.message}`);
    return null;
  }
}

function createApp({ dataPath, getMenu, clients }) {
  const app = express();
  app.use(express.static(PUBLIC_DIR));
  app.get('/api/menu', (req, res) => {
    const menu = getMenu();
    if (!menu) {
      res.sendStatus(503);
      return;
    }
    res.json(menu);
  });
  app.get('/api/events', (req, res) => clients.connect(res));
  app.get('/admin', (req, res) => res.sendFile(join(PUBLIC_DIR, 'admin.html')));
  app.use('/api/admin', createAdminRouter({ dataPath, getMenu }));
  return app;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await startServer({
    dataPath: fileURLToPath(new URL('./data/menu.xlsx', import.meta.url)),
    port: 3000,
  });
  console.log('메뉴판: http://localhost:3000');
  console.log('관리자: http://localhost:3000/admin');
}
