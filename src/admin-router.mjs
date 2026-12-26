import { randomBytes, randomUUID } from 'node:crypto';
import { readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import express from 'express';
import { editSettings, validateSettings } from './edit-settings.mjs';

const USERNAME = 'admin';
const PASSWORD = '1234';
const COOKIE_NAME = 'session';
const COOKIE_OPTIONS = { httpOnly: true, sameSite: 'strict', path: '/api/admin' };

// 세션은 메모리에만 둔다. 서버를 다시 시작하면 다시 로그인해야 한다.
export function createAdminRouter({ dataPath, getMenu }) {
  const sessions = new Set();
  const router = express.Router();
  router.use(express.json());

  router.post('/login', (req, res) => {
    const { username, password } = req.body ?? {};
    if (username !== USERNAME || password !== PASSWORD) {
      res.sendStatus(401);
      return;
    }
    const session = randomBytes(32).toString('hex');
    sessions.add(session);
    res.cookie(COOKIE_NAME, session, COOKIE_OPTIONS).sendStatus(204);
  });

  router.use((req, res, next) => {
    if (sessions.has(readSession(req))) next();
    else res.sendStatus(401);
  });

  router.post('/logout', (req, res) => {
    sessions.delete(readSession(req));
    res.clearCookie(COOKIE_NAME, COOKIE_OPTIONS).sendStatus(204);
  });

  router.get('/settings', (req, res) => {
    const menu = getMenu();
    if (menu) res.json(menu.settings);
    else res.status(503).json({ error: '메뉴 파일을 읽지 못했습니다' });
  });

  router.put('/settings', async (req, res) => {
    const settings = validateSettings(req.body);
    if (!settings) {
      res.status(400).json({ error: '설정 값이 올바르지 않습니다' });
      return;
    }
    try {
      await saveSettings(dataPath, settings);
      res.sendStatus(204);
    } catch (error) {
      console.error(`설정을 저장하지 못했습니다: ${error.message}`);
      res.status(500).json({ error: error.message });
    }
  });

  return router;
}

function readSession(req) {
  const cookies = (req.headers.cookie ?? '').split(';').map((cookie) => cookie.trim());
  return cookies.find((cookie) => cookie.startsWith(`${COOKIE_NAME}=`))?.slice(COOKIE_NAME.length + 1);
}

// 저장 도중 멈춰도 원본이 깨지지 않도록 임시 파일을 완성한 뒤 교체한다.
async function saveSettings(dataPath, settings) {
  const edited = editSettings(await readFile(dataPath), settings);
  const temporaryPath = `${dataPath}.${randomUUID()}.tmp`;
  try {
    await writeFile(temporaryPath, edited, { mode: (await stat(dataPath)).mode });
    await rename(temporaryPath, dataPath);
  } catch (error) {
    await rm(temporaryPath, { force: true });
    throw error;
  }
}
