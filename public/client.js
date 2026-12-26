import {
  canvasSize, fitLayout, fitScale, formatPrice, keepPage, layoutCandidates, nextPage, previousPage,
  rotationInterval, selectDevice, swipeTarget, themeImagePaths,
} from './view-model.mjs';

const byId = (id) => document.getElementById(id);

let menu = null;
let previewSettings = null;
let currentPage;
let rotationTimer;
let swipeStart = null;
let latestRequest = 0;
let appliedRequest = 0;

// 끊긴 동안의 알림은 다시 오지 않으므로 연결될 때마다 메뉴를 새로 조회한다.
const events = new EventSource('api/events');
events.addEventListener('open', refresh);
events.addEventListener('menu-updated', refresh);
// 화면 크기나 글꼴이 바뀌면 메뉴가 차지하는 크기도 달라진다.
new ResizeObserver(updateLayout).observe(byId('stage'));
document.fonts.addEventListener('loadingdone', updateLayout);

// 관리자 화면의 미리보기는 저장하기 전의 설정을 보내 준다.
window.addEventListener('message', (event) => {
  if (event.origin !== location.origin || !event.data?.previewSettings) return;
  previewSettings = event.data.previewSettings;
  if (!menu) return;
  render();
  restartRotation();
});

byId('previous-page').addEventListener('click', () => movePage(previousPage));
byId('next-page').addEventListener('click', () => movePage(nextPage));
document.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowLeft') movePage(previousPage);
  if (event.key === 'ArrowRight') movePage(nextPage);
});

byId('stage').addEventListener('pointerdown', (event) => {
  // 마우스로 끄는 동작은 글자 선택에 쓴다.
  swipeStart = event.isPrimary && event.pointerType !== 'mouse' ? { x: event.clientX, y: event.clientY } : null;
});
byId('stage').addEventListener('pointercancel', () => {
  swipeStart = null;
});
byId('stage').addEventListener('pointerup', (event) => {
  if (!swipeStart) return;
  const distance = { x: event.clientX - swipeStart.x, y: event.clientY - swipeStart.y };
  swipeStart = null;
  movePage((pages, currentName) => swipeTarget(pages, currentName, distance));
});

function currentSettings() {
  return previewSettings ?? menu.settings;
}

function updateLayout() {
  if (menu) renderLayout();
}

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
  const interval = rotationInterval(currentSettings().autoRotateSeconds);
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
  byId('content').scrollTop = 0;
}

function renderSettings() {
  const { storeName, tagline, theme } = currentSettings();
  document.title = storeName || '메뉴판';
  byId('theme').href = `templates/${theme}.css`;
  byId('tagline').textContent = tagline;
  byId('store-name').textContent = storeName;
}

function renderTabs() {
  byId('tabs').replaceChildren(...menu.pages.map((page) => {
    const tab = createElement('button', '', page.name);
    tab.type = 'button';
    tab.addEventListener('click', () => selectPage(page));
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

function movePage(choosePage) {
  if (!menu || menu.pages.length < 2) return;
  const page = choosePage(menu.pages, currentPage.name);
  if (page) selectPage(page);
}

// 직접 고른 페이지가 곧바로 넘어가지 않게 자동 전환 시간을 처음부터 다시 센다.
function selectPage(page) {
  showPage(page);
  restartRotation();
}

function showPage(page) {
  currentPage = page;
  markCurrentTab();
  renderPage();
  renderLayout();
  byId('content').scrollTop = 0;
}

function renderPage() {
  byId('page-name').textContent = currentPage?.name ?? '';
  byId('items').replaceChildren(...(currentPage?.items ?? []).map(createItem));
  renderPager();
}

function renderPager() {
  const { pages } = menu;
  byId('pager').hidden = pages.length < 2;
  if (pages.length < 2) return;
  const previous = previousPage(pages, currentPage.name).name;
  const next = nextPage(pages, currentPage.name).name;
  byId('previous-page').textContent = `‹ ${previous}`;
  byId('previous-page').setAttribute('aria-label', `이전 페이지 ${previous}`);
  byId('next-page').textContent = `${next} ›`;
  byId('next-page').setAttribute('aria-label', `다음 페이지 ${next}`);
  byId('page-position').textContent = `${pages.indexOf(currentPage) + 1} / ${pages.length}`;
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
  const { theme, device: configuredDevice } = currentSettings();
  const stage = byId('stage');
  const screen = { width: stage.clientWidth, height: stage.clientHeight };
  const device = selectDevice(configuredDevice, screen);
  const canvas = canvasSize(configuredDevice, screen);
  const scale = fitScale(canvas, screen);

  stage.style.setProperty('--canvas-width', `${canvas.width}px`);
  stage.style.setProperty('--canvas-height', `${canvas.height}px`);
  stage.style.setProperty('--scale', scale);
  byId('board').dataset.device = device;
  byId('board').toggleAttribute('data-auto', configuredDevice === 'auto');
  renderThemeImages(theme, device);

  const content = byId('content');
  const applyLayout = ({ denseColumns }, unit) => {
    byId('board').toggleAttribute('data-dense', denseColumns > 0);
    stage.style.setProperty('--dense-columns', denseColumns);
    stage.style.setProperty('--u', `${unit}px`);
  };
  const layout = fitLayout(layoutCandidates(configuredDevice, canvas, scale), (candidate, unit) => {
    applyLayout(candidate, unit);
    return content.scrollHeight <= content.clientHeight;
  });
  applyLayout(layout, layout.unit);
}

function renderThemeImages(theme, device) {
  const images = themeImagePaths(theme, device);
  byId('background').src = images.background;
  byId('frame').src = images.frame;
}
