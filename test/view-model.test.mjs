import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fitScale, formatPrice, selectDevice, themeImagePaths } from '../public/view-model.mjs';

test('T25 가격 4500을 4,500원으로 표시한다', () => {
  assert.equal(formatPrice(4500), '4,500원');
});

test('T26 가격이 null이면 빈 문자열로 표시한다', () => {
  assert.equal(formatPrice(null), '');
});

test('T27 디바이스가 지정되어 있으면 화면 비율과 관계없이 그대로 사용한다', () => {
  assert.equal(selectDevice('mobile', { width: 1920, height: 1080 }), 'mobile');
});

test('T28 auto이면 가로 화면에서 tablet-land를 고른다', () => {
  assert.equal(selectDevice('auto', { width: 1920, height: 1080 }), 'tablet-land');
});

test('T29 auto이면 세로 화면에서 비율이 가장 가까운 디바이스를 고른다', () => {
  assert.equal(selectDevice('auto', { width: 1080, height: 1920 }), 'signage');
  assert.equal(selectDevice('auto', { width: 768, height: 1024 }), 'tablet-port');
  assert.equal(selectDevice('auto', { width: 390, height: 844 }), 'mobile');
});

test('T30 캔버스가 화면 안에 모두 들어오는 배율을 계산한다', () => {
  assert.equal(fitScale({ width: 1440, height: 1920 }, { width: 960, height: 960 }), 0.5);
});

test('T31 테마와 디바이스로 배경과 테두리 PNG 경로를 만든다', () => {
  assert.deepEqual(themeImagePaths('cream', 'signage'), {
    background: 'assets/cream/bg-signage.png',
    frame: 'assets/cream/frame-signage.png',
  });
});
