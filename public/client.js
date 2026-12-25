import { CANVAS_SIZES, fitScale, formatPrice, selectDevice, themeImagePaths } from './view-model.mjs';

const byId = (id) => document.getElementById(id);

const menu = await fetchMenu();
let currentPage = menu.pages[0];

render();
window.addEventListener('resize', renderLayout);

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
