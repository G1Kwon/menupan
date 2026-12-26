import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  canvasSize, fitScale, fitUnit, formatPrice, keepPage, nextPage, rotationInterval, selectDevice, themeImagePaths,
  unitRange,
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

test('T52 auto이면 캔버스는 화면에 맞는 디바이스의 기준 해상도다', () => {
  assert.deepEqual(canvasSize('auto', { width: 1080, height: 1920 }), { width: 1080, height: 1920 });
  assert.deepEqual(canvasSize('auto', { width: 1024, height: 768 }), { width: 1920, height: 1440 });
  assert.deepEqual(canvasSize('auto', { width: 768, height: 1024 }), { width: 1440, height: 1920 });
  assert.deepEqual(canvasSize('auto', { width: 390, height: 844 }), { width: 1080, height: 2160 });
});

test('T53 디바이스가 지정되어 있으면 캔버스는 그 디바이스의 기준 해상도다', () => {
  assert.deepEqual(canvasSize('tablet-port', { width: 390, height: 795 }), { width: 1440, height: 1920 });
});

test('T54 auto이면 축소된 화면에서도 글자 단위를 읽을 수 있는 크기로 유지한다', () => {
  assert.deepEqual(unitRange('auto', { width: 1080, height: 2160 }, 0.25), { min: 2400, max: 2600 });
});

test('T55 auto이면 큰 화면의 글자 단위는 짧은 변을 따르고 60%까지 줄일 수 있다', () => {
  assert.deepEqual(unitRange('auto', { width: 1080, height: 1920 }, 1), { min: 648, max: 1080 });
});

test('T56 디바이스가 지정되어 있으면 글자 단위는 배율과 관계없이 짧은 변이고 60%까지 줄일 수 있다', () => {
  assert.deepEqual(unitRange('tablet-port', { width: 1440, height: 1920 }, 0.25), { min: 864, max: 1440 });
});

test('T57 메뉴가 넘치지 않으면 가장 큰 글자 단위를 쓴다', () => {
  assert.equal(fitUnit({ min: 600, max: 1000 }, () => true), 1000);
});

test('T58 메뉴가 넘치면 넘치지 않는 가장 큰 글자 단위를 쓴다', () => {
  assert.equal(fitUnit({ min: 600, max: 1000 }, (unit) => unit <= 730), 730);
});

test('T59 가장 작은 글자 단위로도 넘치면 가장 작은 값을 쓴다', () => {
  assert.equal(fitUnit({ min: 600, max: 1000 }, () => false), 600);
});
