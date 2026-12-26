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
