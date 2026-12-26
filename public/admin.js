import { DEVICE_OPTIONS, THEME_OPTIONS, previewDevice, previewSize } from './admin-options.mjs';
import { fitScale, themeImagePaths } from './view-model.mjs';

const PREVIEW_MAX_HEIGHT = 660;

const byId = (id) => document.getElementById(id);
const settingsForm = byId('settings');
const board = byId('board');

// 저장하지 않은 입력이 있으면 Excel 쪽 변경이 입력을 덮어쓰지 않게 한다.
let dirty = false;

byId('themes').append(...THEME_OPTIONS.map(createThemeOption));
byId('devices').append(...DEVICE_OPTIONS.map(createDeviceOption));

byId('login').addEventListener('submit', login);
byId('logout').addEventListener('click', logout);
settingsForm.addEventListener('submit', save);
settingsForm.addEventListener('input', () => {
  dirty = true;
  showMessage('save-message', '저장하지 않은 변경이 있습니다');
  renderPreview();
});
board.addEventListener('load', renderPreview);
new ResizeObserver(renderPreview).observe(byId('stage'));

await openEditor();
new EventSource('/api/events').addEventListener('menu-updated', () => {
  if (!dirty && !byId('editor').hidden) openEditor();
});

function request(method, path, body) {
  return fetch(`/api/admin/${path}`, {
    method,
    headers: body && { 'content-type': 'application/json' },
    body: body && JSON.stringify(body),
  });
}

async function openEditor() {
  const response = await request('GET', 'settings');
  if (response.status === 401) {
    showLogin();
    return;
  }
  const result = await response.json();
  byId('login').hidden = true;
  byId('editor').hidden = false;
  byId('save').disabled = !response.ok;
  if (!response.ok) {
    showMessage('save-message', result.error, true);
    return;
  }
  for (const [name, value] of Object.entries(result)) settingsForm.elements[name].value = value;
  dirty = false;
  if (!board.src) board.src = '/';
  renderPreview();
}

function showLogin(message = '') {
  byId('editor').hidden = true;
  byId('login').hidden = false;
  showMessage('login-message', message, true);
}

async function login(event) {
  event.preventDefault();
  const response = await request('POST', 'login', Object.fromEntries(new FormData(byId('login'))));
  if (!response.ok) {
    showMessage('login-message', '아이디 또는 비밀번호가 올바르지 않습니다', true);
    return;
  }
  byId('login').reset();
  showMessage('save-message', '');
  await openEditor();
}

async function logout() {
  await request('POST', 'logout');
  showLogin();
}

async function save(event) {
  event.preventDefault();
  byId('save').disabled = true;
  // 저장하는 동안 입력하면 다시 true가 되어 새 입력이 유지된다.
  dirty = false;
  let saved = false;
  try {
    const response = await request('PUT', 'settings', readForm());
    if (response.status === 401) {
      showLogin('로그인이 만료되었습니다. 다시 로그인해 주세요');
      return;
    }
    if (!response.ok) {
      showMessage('save-message', `저장하지 못했습니다: ${(await response.json()).error}`, true);
      return;
    }
    saved = true;
    if (!dirty) showMessage('save-message', '저장했습니다. 메뉴판에 반영됩니다');
  } catch {
    showMessage('save-message', '서버에 연결하지 못해 저장하지 못했습니다', true);
  } finally {
    if (!saved) dirty = true;
    byId('save').disabled = false;
  }
}

function readForm() {
  const values = Object.fromEntries(new FormData(settingsForm));
  return { ...values, autoRotateSeconds: Number(values.autoRotateSeconds) };
}

function renderPreview() {
  const settings = readForm();
  if (!settings.device || byId('editor').hidden) return;

  const size = previewSize(settings.device);
  const stage = getComputedStyle(byId('stage'));
  const width = byId('stage').clientWidth - parseFloat(stage.paddingLeft) - parseFloat(stage.paddingRight);
  const scale = fitScale(size, { width, height: PREVIEW_MAX_HEIGHT });
  Object.assign(byId('preview').style, { width: `${size.width * scale}px`, height: `${size.height * scale}px` });
  Object.assign(board.style, {
    width: `${size.width}px`, height: `${size.height}px`, transform: `scale(${scale})`,
  });
  board.contentWindow.postMessage({ previewSettings: settings }, location.origin);

  const images = themeImagePaths(settings.theme, previewDevice(settings.device));
  byId('background-path').textContent = images.background;
  byId('frame-path').textContent = images.frame;
  byId('dimensions').textContent = `${size.width} × ${size.height}px`;
}

function showMessage(id, text, isError = false) {
  byId(id).textContent = text;
  byId(id).classList.toggle('error', isError);
}

function createThemeOption({ value, label, korean, accent }) {
  const option = createOption('theme', value);
  option.style.setProperty('--accent', accent);
  option.append(createSpan('theme-label', label), createSpan('theme-korean', korean));
  return option;
}

function createDeviceOption({ value, label }) {
  const option = createOption('device', value);
  option.append(label);
  return option;
}

function createOption(name, value) {
  const option = document.createElement('label');
  option.className = `option ${name}-option`;
  const input = document.createElement('input');
  Object.assign(input, { type: 'radio', name, value });
  option.append(input);
  return option;
}

function createSpan(className, text) {
  const span = document.createElement('span');
  span.className = className;
  span.textContent = text;
  return span;
}
