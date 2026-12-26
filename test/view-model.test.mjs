import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  fitScale, formatPrice, keepPage, nextPage, rotationInterval, selectDevice, themeImagePaths,
} from '../public/view-model.mjs';

const PAGES = [{ name: '커피' }, { name: '디저트' }, { name: '음료' }];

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

test('T42 갱신 후 보고 있던 페이지를 이름으로 찾아 유지한다', () => {
  const pages = [{ name: '신메뉴' }, ...PAGES];

  assert.equal(keepPage(pages, '디저트')?.name, '디저트');
});

test('T43 보고 있던 페이지가 사라지면 첫 페이지를 고른다', () => {
  assert.equal(keepPage(PAGES, '신메뉴')?.name, '커피');
});

test('T44 다음 페이지를 고른다', () => {
  assert.equal(nextPage(PAGES, '커피')?.name, '디저트');
});

test('T45 마지막 페이지 다음에는 첫 페이지를 고른다', () => {
  assert.equal(nextPage(PAGES, '음료')?.name, '커피');
});

test('T46 자동전환초가 0이면 전환 간격이 없다', () => {
  assert.equal(rotationInterval(0), null);
});

test('T47 자동전환초가 양수이면 밀리초 간격으로 바꾼다', () => {
  assert.equal(rotationInterval(5), 5000);
});
