import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import express from 'express';
import * as XLSX from 'xlsx';
import { parseMenu } from './src/parse-menu.mjs';

const PUBLIC_DIR = fileURLToPath(new URL('./public', import.meta.url));

export async function startServer({ dataPath, port }) {
  const menu = await loadMenu(dataPath);
  const server = createApp(menu).listen(port);
  await once(server, 'listening');
  return server;
}

async function loadMenu(dataPath) {
  try {
    return parseMenu(XLSX.read(await readFile(dataPath)));
  } catch (error) {
    console.error(`메뉴 파일을 읽지 못했습니다: ${error.message}`);
    return null;
  }
}

function createApp(menu) {
  const app = express();
  app.use(express.static(PUBLIC_DIR));
  app.get('/api/menu', (req, res) => {
    if (!menu) {
      res.sendStatus(503);
      return;
    }
    res.json(menu);
  });
  return app;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await startServer({
    dataPath: fileURLToPath(new URL('./data/menu.xlsx', import.meta.url)),
    port: 3000,
  });
  console.log('메뉴판: http://localhost:3000');
}
