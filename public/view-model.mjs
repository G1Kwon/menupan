export const CANVAS_SIZES = {
  'signage': { width: 1080, height: 1920 },
  'tablet-land': { width: 1920, height: 1440 },
  'tablet-port': { width: 1440, height: 1920 },
  'mobile': { width: 1080, height: 2160 },
};

export function formatPrice(price) {
  if (price === null) return '';
  return `${price.toLocaleString('ko-KR')}원`;
}

export function selectDevice(device, screen) {
  if (device !== 'auto') return device;

  const screenRatio = screen.width / screen.height;
  const distance = ({ width, height }) => Math.abs(width / height - screenRatio);
  return Object.keys(CANVAS_SIZES).reduce((nearest, name) =>
    (distance(CANVAS_SIZES[name]) < distance(CANVAS_SIZES[nearest]) ? name : nearest));
}

export function fitScale(canvas, screen) {
  return Math.min(screen.width / canvas.width, screen.height / canvas.height);
}

export function canvasSize(device, screen) {
  return CANVAS_SIZES[selectDevice(device, screen)];
}

// 화면에서 읽을 수 있는 글자 단위(px). 설명 글자가 약 11px, 12px이 된다.
const READABLE_UNIT = { min: 600, max: 650 };

export function unitRange(device, canvas, scale) {
  const shortSide = Math.min(canvas.width, canvas.height);
  const range = { min: shortSide * 0.6, max: shortSide };
  if (device !== 'auto') return range;
  return {
    min: Math.max(range.min, READABLE_UNIT.min / scale),
    max: Math.max(range.max, READABLE_UNIT.max / scale),
  };
}

export function fitUnit({ min, max }, fits) {
  if (fits(max)) return max;
  let low = Math.ceil(min);
  let high = Math.floor(max);
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (fits(middle)) low = middle;
    else high = middle - 1;
  }
  return low;
}

// 사진 슬롯을 숨기고 열을 하나 늘린 배치. 열 너비가 글자 단위의 절반보다 좁으면 메뉴명을 읽기 어렵다.
const MIN_COLUMN_UNITS = 0.5;
// board-grid.css의 .layout 안쪽 여백과 같은 값이다.
const CONTENT_INSET = 0.085;

export function layoutCandidates(device, canvas, scale) {
  const range = unitRange(device, canvas, scale);
  const denseColumns = canvas.width > canvas.height ? 3 : 2;
  const contentWidth = canvas.width - 2 * CONTENT_INSET * Math.min(canvas.width, canvas.height);
  const denseMax = Math.min(range.max, contentWidth / denseColumns / MIN_COLUMN_UNITS);

  const standard = { denseColumns: 0, range };
  if (denseMax < range.min) return [standard];
  return [standard, { denseColumns, range: { min: range.min, max: denseMax } }];
}

export function fitLayout(candidates, fits) {
  let layout;
  for (const { denseColumns, range } of candidates) {
    const fitsUnit = (unit) => fits({ denseColumns }, unit);
    layout = { denseColumns, unit: fitUnit(range, fitsUnit) };
    if (fitsUnit(layout.unit)) break;
  }
  return layout;
}

export function themeImagePaths(theme, device) {
  return {
    background: `assets/${theme}/bg-${device}.png`,
    frame: `assets/${theme}/frame-${device}.png`,
  };
}

export function keepPage(pages, currentName) {
  return pages.find((page) => page.name === currentName) ?? pages[0];
}

export function nextPage(pages, currentName) {
  const currentIndex = pages.findIndex((page) => page.name === currentName);
  return pages[(currentIndex + 1) % pages.length];
}

export function previousPage(pages, currentName) {
  const currentIndex = pages.findIndex((page) => page.name === currentName);
  return pages.at(currentIndex - 1);
}

const MIN_SWIPE_DISTANCE = 50;

export function swipeTarget(pages, currentName, { x, y }) {
  if (Math.abs(x) < MIN_SWIPE_DISTANCE || Math.abs(x) <= Math.abs(y)) return null;
  return x < 0 ? nextPage(pages, currentName) : previousPage(pages, currentName);
}

export function rotationInterval(seconds) {
  if (seconds === 0) return null;
  return seconds * 1000;
}
