import {
  CANVAS_SIZES, fitScale, formatPrice, keepPage, nextPage, rotationInterval, selectDevice, themeImagePaths,
} from './view-model.mjs';

const byId = (id) => document.getElementById(id);

let menu = null;
let currentPage;
let rotationTimer;
let latestRequest = 0;
let appliedRequest = 0;

// 끊긴 동안의 알림은 다시 오지 않으므로 연결될 때마다 메뉴를 새로 조회한다.
const events = new EventSource('api/events');
events.addEventListener('open', refresh);
events.addEventListener('menu-updated', refresh);
window.addEventListener('resize', () => {
  if (menu) renderLayout();
});

async function refresh() {
  const request = ++latestRequest;
  try {
    const loaded = await fetchMenu();
    // 늦게 도착한 이전 응답이 최신 메뉴를 덮어쓰지 않게 한다.
    if (request < appliedRequest) return;
    appliedRequest = request;
    menu = loaded;
  } catch (error) {
    console.error(error);
    return;
  }
  currentPage = keepPage(menu.pages, currentPage?.name);
  render();
  restartRotation();
}

function restartRotation() {
  clearInterval(rotationTimer);
  const interval = rotationInterval(menu.settings.autoRotateSeconds);
  if (interval === null || menu.pages.length === 0) return;
  rotationTimer = setInterval(() => showPage(nextPage(menu.pages, currentPage.name)), interval);
}

async function fetchMenu() {
  const response = await fetch('api/menu');
  if (!response.ok) throw new Error(`메뉴를 불러오지 못했습니다: ${response.status}`);
  return response.json();
}

function render() {
  renderSettings();
  renderTabs();
  renderPage();
  renderLayout();
}

function renderSettings() {
  const { storeName, tagline, theme } = menu.settings;
  document.title = storeName || '메뉴판';
  byId('theme').href = `templates/${theme}.css`;
  byId('tagline').textContent = tagline;
  byId('store-name').textContent = storeName;
}

function renderTabs() {
  byId('tabs').replaceChildren(...menu.pages.map((page) => {
    const tab = createElement('button', '', page.name);
    tab.type = 'button';
    tab.addEventListener('click', () => showPage(page));
    return tab;
  }));
  markCurrentTab();
}

function markCurrentTab() {
  for (const [index, tab] of [...byId('tabs').children].entries()) {
    if (menu.pages[index] === currentPage) tab.setAttribute('aria-current', 'page');
    else tab.removeAttribute('aria-current');
  }
}

function showPage(page) {
  currentPage = page;
  markCurrentTab();
  renderPage();
}

function renderPage() {
  byId('page-name').textContent = currentPage?.name ?? '';
  byId('items').replaceChildren(...(currentPage?.items ?? []).map(createItem));
}

function createItem(item) {
  const row = createElement('div', 'item-row');
  row.append(createElement('span', 'item-name', item.name));
  if (item.soldOut) row.append(createElement('span', 'item-badge', '품절'));
  row.append(
    createElement('span', 'item-leader'),
    createElement('span', 'item-price', formatPrice(item.price)),
  );

  const element = createElement('li', item.soldOut ? 'item sold-out' : 'item');
  element.append(row, createElement('div', 'item-description', item.description));
  return element;
}

function createElement(tag, className, text = '') {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

function renderLayout() {
  const { theme, device: configuredDevice } = menu.settings;
  const device = selectDevice(configuredDevice, { width: window.innerWidth, height: window.innerHeight });
  const canvas = CANVAS_SIZES[device];
  const stage = byId('stage');
  const scale = fitScale(canvas, { width: stage.clientWidth, height: stage.clientHeight });

  stage.style.setProperty('--canvas-width', `${canvas.width}px`);
  stage.style.setProperty('--canvas-height', `${canvas.height}px`);
  stage.style.setProperty('--scale', scale);
  byId('board').dataset.device = device;

  renderThemeImages(theme, device);
}

function renderThemeImages(theme, device) {
  const images = themeImagePaths(theme, device);
  byId('background').src = images.background;
  byId('frame').src = images.frame;
}
