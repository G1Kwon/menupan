import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { CANVAS_SIZES, themeImagePaths } from '../public/view-model.mjs';

const THEME_COLORS = {
  'light-olive': { text: '#33381f', sub: '#6e7350', accent: '#6f7637' },
  'deep-green': { text: '#f0ecd8', sub: '#a9bcab', accent: '#c8a24a' },
  'cream': { text: '#3c3120', sub: '#897354', accent: '#b5602f' },
  'beige': { text: '#352a1a', sub: '#827049', accent: '#7a8246' },
  'cafe-dark': { text: '#f5e9d6', sub: '#cdb595', accent: '#e0b066' },
  'bistro-light': { text: '#33241c', sub: '#604c3d', accent: '#8c2c1f' },
  'forest-dark': { text: '#eef0e2', sub: '#a3b8a6', accent: '#d0a84d' },
  'forest-light': { text: '#1f3329', sub: '#44574b', accent: '#2f4a3a' },
};

function publicFile(path) {
  return new URL(`../public/${path}`, import.meta.url);
}

function readColors(theme) {
  const file = publicFile(`templates/${theme}.css`);
  if (!existsSync(file)) return null;

  const css = readFileSync(file, 'utf8');
  const color = (name) => css.match(new RegExp(`--${name}:\\s*(#[0-9a-f]{6})\\s*;`))?.[1];
  return { text: color('text'), sub: color('sub'), accent: color('accent') };
}

test('T32 지원 테마 8종 모두 디바이스 4종의 배경과 테두리 PNG가 public/assets/에 있다', () => {
  const paths = Object.keys(THEME_COLORS).flatMap((theme) =>
    Object.keys(CANVAS_SIZES).flatMap((device) => Object.values(themeImagePaths(theme, device))));

  const missing = paths.filter((path) => !existsSync(publicFile(path)));

  assert.equal(paths.length, 64);
  assert.deepEqual(missing, []);
});

test('T33 지원 테마 8종 모두 text, sub, accent 색상을 정의한 CSS가 있다', () => {
  const colors = Object.fromEntries(
    Object.keys(THEME_COLORS).map((theme) => [theme, readColors(theme)]),
  );

  assert.deepEqual(colors, THEME_COLORS);
});
