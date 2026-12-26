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

export function rotationInterval(seconds) {
  if (seconds === 0) return null;
  return seconds * 1000;
}
