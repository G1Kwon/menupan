import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { DEVICE_OPTIONS, THEME_OPTIONS, previewSize } from '../public/admin-options.mjs';
import { DEVICES, THEMES } from '../src/parse-menu.mjs';

test('T78 테마와 디바이스 선택지가 서버가 지원하는 값과 같다', () => {
  assert.deepEqual(THEME_OPTIONS.map(({ value }) => value), THEMES);
  assert.deepEqual(DEVICE_OPTIONS.map(({ value }) => value), DEVICES);
});

test('T79 테마 선택지의 색상이 테마 CSS의 --accent와 같다', () => {
  const accents = THEMES.map((theme) => {
    const css = readFileSync(new URL(`../public/templates/${theme}.css`, import.meta.url), 'utf8');
    return css.match(/--accent:\s*(#[0-9a-f]{6})/i)[1];
  });
  assert.deepEqual(THEME_OPTIONS.map(({ accent }) => accent), accents);
});

test('T80 미리보기 크기는 디바이스의 기준 해상도이고 auto이면 태블릿 가로다', () => {
  assert.deepEqual(previewSize('signage'), { width: 1080, height: 1920 });
  assert.deepEqual(previewSize('mobile'), { width: 1080, height: 2160 });
  assert.deepEqual(previewSize('auto'), { width: 1920, height: 1440 });
});
