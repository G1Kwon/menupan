import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  canvasSize, fitLayout, fitScale, fitUnit, formatPrice, keepPage, layoutCandidates, nextPage, previousPage,
  rotationInterval, selectDevice, swipeTarget, themeImagePaths, unitRange,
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

const STANDARD = { denseColumns: 0, range: { min: 600, max: 1000 } };
const DENSE = { denseColumns: 2, range: { min: 600, max: 800 } };

test('T81 글자를 줄여서 들어가면 기본 배치를 유지한다', () => {
  const fits = ({ denseColumns }, unit) => denseColumns > 0 || unit <= 700;

  assert.deepEqual(fitLayout([STANDARD, DENSE], fits), { denseColumns: 0, unit: 700 });
});

test('T82 기본 배치에서 가장 작은 글자로도 넘치면 촘촘한 배치를 쓴다', () => {
  const fits = ({ denseColumns }, unit) => denseColumns > 0 && unit <= 750;

  assert.deepEqual(fitLayout([STANDARD, DENSE], fits), { denseColumns: 2, unit: 750 });
});

test('T83 어느 배치로도 넘치면 마지막 배치의 가장 작은 글자를 쓴다', () => {
  assert.deepEqual(fitLayout([STANDARD, DENSE], () => false), { denseColumns: 2, unit: 600 });
});

test('T84 촘촘한 배치는 세로 캔버스에서 2열, 가로 캔버스에서 3열이다', () => {
  const columns = (device, canvas) => layoutCandidates(device, canvas, 1).map(({ denseColumns }) => denseColumns);

  assert.deepEqual(columns('tablet-port', { width: 1440, height: 1920 }), [0, 2]);
  assert.deepEqual(columns('tablet-land', { width: 1920, height: 1440 }), [0, 3]);
});

test('T85 촘촘한 배치의 글자는 열 너비의 두 배를 넘지 않는다', () => {
  const [, dense] = layoutCandidates('tablet-port', { width: 1440, height: 1920 }, 1);

  assert.equal(dense.range.min, 864);
  assert.equal(Math.round(dense.range.max), 1195);
});

test('T86 휴대폰처럼 열이 너무 좁아지는 화면에서는 촘촘한 배치를 쓰지 않는다', () => {
  assert.equal(layoutCandidates('auto', { width: 1080, height: 2160 }, 0.36).length, 1);
});

test('T88 이전 페이지를 고르고 첫 페이지 이전에는 마지막 페이지를 고른다', () => {
  assert.equal(previousPage(PAGES, '디저트')?.name, '커피');
  assert.equal(previousPage(PAGES, '커피')?.name, '음료');
});

test('T89 왼쪽으로 밀면 다음, 오른쪽으로 밀면 이전 페이지다', () => {
  assert.equal(swipeTarget(PAGES, '커피', { x: -80, y: 10 })?.name, '디저트');
  assert.equal(swipeTarget(PAGES, '커피', { x: 80, y: 10 })?.name, '음료');
});

test('T90 짧게 밀거나 세로로 밀면 페이지를 바꾸지 않는다', () => {
  assert.equal(swipeTarget(PAGES, '커피', { x: -20, y: 0 }), null);
  assert.equal(swipeTarget(PAGES, '커피', { x: -80, y: 120 }), null);
});
