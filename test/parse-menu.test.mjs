import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as XLSX from 'xlsx';
import { parseMenu } from '../src/parse-menu.mjs';

const MENU_HEADER = ['메뉴명', '가격', '설명', '품절', '카테고리'];

function createWorkbook(sheets) {
  const workbook = XLSX.utils.book_new();
  for (const [name, rows] of Object.entries(sheets)) {
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(rows), name);
  }
  return workbook;
}

function createSettingsWorkbook(settings) {
  return createWorkbook({
    커피: [MENU_HEADER],
    _설정: [['항목', '값'], ...Object.entries(settings)],
  });
}

function assertOnlyAmericano(items) {
  assert.deepEqual(
    items.map(({ name, price, description, category }) => ({ name, price, description, category })),
    [{ name: '아메리카노', price: 4500, description: '깔끔한 산미', category: '에스프레소' }],
  );
}

test('T01 시트 1개를 같은 이름의 페이지 1개로 변환한다', () => {
  const workbook = createWorkbook({
    커피: [
      MENU_HEADER,
      ['아메리카노', 4500, '깔끔한 산미', '', '에스프레소'],
    ],
  });

  const menu = parseMenu(workbook);

  assert.deepEqual(menu.pages.map((page) => page.name), ['커피']);
});

test('T02 여러 시트를 Excel의 시트 순서대로 변환한다', () => {
  const workbook = createWorkbook({
    커피: [MENU_HEADER],
    디저트: [MENU_HEADER],
    음료: [MENU_HEADER],
  });

  const menu = parseMenu(workbook);

  assert.deepEqual(menu.pages.map((page) => page.name), ['커피', '디저트', '음료']);
});

test('T03 _로 시작하는 시트를 페이지에서 제외한다', () => {
  const workbook = createWorkbook({
    커피: [MENU_HEADER],
    _설정: [MENU_HEADER],
    _메모: [MENU_HEADER],
  });

  const menu = parseMenu(workbook);

  assert.deepEqual(menu.pages.map((page) => page.name), ['커피']);
});

test('T04 헤더만 있는 시트를 항목이 없는 페이지로 변환한다', () => {
  const workbook = createWorkbook({
    커피: [MENU_HEADER],
  });

  const menu = parseMenu(workbook);

  assert.deepEqual(menu.pages[0].items, []);
});

test('T05 한 행을 이름, 가격, 설명, 카테고리를 가진 항목으로 변환한다', () => {
  const workbook = createWorkbook({
    커피: [
      MENU_HEADER,
      ['아메리카노', 4500, '깔끔한 산미', '', '에스프레소'],
    ],
  });

  const menu = parseMenu(workbook);

  assertOnlyAmericano(menu.pages[0].items);
});

test('T06 열 순서가 바뀌어도 헤더 이름으로 값을 찾는다', () => {
  const workbook = createWorkbook({
    커피: [
      ['가격', '카테고리', '메뉴명', '설명'],
      [4500, '에스프레소', '아메리카노', '깔끔한 산미'],
    ],
  });

  const menu = parseMenu(workbook);

  assertOnlyAmericano(menu.pages[0].items);
});

test('T07 품절이 Y이면 soldOut이 true다', () => {
  const workbook = createWorkbook({
    커피: [
      MENU_HEADER,
      ['아메리카노', 4500, '깔끔한 산미', 'Y', '에스프레소'],
    ],
  });

  const menu = parseMenu(workbook);

  assert.deepEqual(menu.pages[0].items.map((item) => item.soldOut), [true]);
});

test('T08 품절이 빈 문자열 셀이면 soldOut이 false다', () => {
  const workbook = createWorkbook({
    커피: [
      MENU_HEADER,
      ['아메리카노', 4500, '깔끔한 산미', '', '에스프레소'],
    ],
  });
  assert.equal(workbook.Sheets['커피'].D2.v, '');

  const menu = parseMenu(workbook);

  assert.deepEqual(menu.pages[0].items.map((item) => item.soldOut), [false]);
});

test('T09 품절 셀이 아예 없어도 soldOut이 false다', () => {
  const workbook = createWorkbook({
    커피: [
      MENU_HEADER,
      ['아메리카노', 4500, '깔끔한 산미', null, '에스프레소'],
    ],
  });
  assert.equal(workbook.Sheets['커피'].D2, undefined);

  const menu = parseMenu(workbook);

  assert.deepEqual(menu.pages[0].items.map((item) => item.soldOut), [false]);
});

test('T10 설명이 비어 있으면 빈 문자열로 변환한다', () => {
  const workbook = createWorkbook({
    커피: [
      MENU_HEADER,
      ['아메리카노', 4500, null, '', '에스프레소'],
    ],
  });
  assert.equal(workbook.Sheets['커피'].C2, undefined);

  const menu = parseMenu(workbook);

  assert.deepEqual(menu.pages[0].items.map((item) => item.description), ['']);
});

test('T11 메뉴명이 빈 행을 건너뛴다', () => {
  const workbook = createWorkbook({
    커피: [
      MENU_HEADER,
      ['아메리카노', 4500, '깔끔한 산미', '', '에스프레소'],
      ['', 5000, '이름 없는 메뉴', '', '에스프레소'],
      ['카푸치노', 5000, '풍성한 우유 거품', '', '에스프레소'],
    ],
  });

  const menu = parseMenu(workbook);

  assert.deepEqual(menu.pages[0].items.map((item) => item.name), ['아메리카노', '카푸치노']);
});

test('T12 가격이 숫자가 아니면 null로 변환하고 시트와 행을 경고로 알린다', () => {
  const workbook = createWorkbook({
    커피: [
      MENU_HEADER,
      ['아메리카노', '시가', '깔끔한 산미', '', '에스프레소'],
    ],
  });
  const warnings = [];

  const menu = parseMenu(workbook, { onWarning: (message) => warnings.push(message) });

  assert.deepEqual(menu.pages[0].items.map((item) => item.price), [null]);
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /커피/);
  assert.match(warnings[0], /2/);
});

test('T13 _설정에서 매장명과 영문태그를 읽는다', () => {
  const workbook = createSettingsWorkbook({ 매장명: '빌런 커피', 영문태그: 'SPECIALTY COFFEE' });

  const menu = parseMenu(workbook);

  assert.equal(menu.settings.storeName, '빌런 커피');
  assert.equal(menu.settings.tagline, 'SPECIALTY COFFEE');
});

test('T14 _설정에서 테마와 디바이스를 읽는다', () => {
  const workbook = createSettingsWorkbook({ 테마: 'cream', 디바이스: 'signage' });

  const menu = parseMenu(workbook);

  assert.equal(menu.settings.theme, 'cream');
  assert.equal(menu.settings.device, 'signage');
});

test('T15 _설정에서 자동전환초를 숫자로 읽는다', () => {
  const workbook = createSettingsWorkbook({ 자동전환초: 5 });

  const menu = parseMenu(workbook);

  assert.equal(menu.settings.autoRotateSeconds, 5);
});

test('T16 _설정 시트가 없으면 기본값을 사용한다', () => {
  const workbook = createWorkbook({
    커피: [MENU_HEADER],
  });

  const menu = parseMenu(workbook);

  assert.deepEqual(menu.settings, {
    storeName: '',
    tagline: '',
    theme: 'deep-green',
    device: 'auto',
    autoRotateSeconds: 0,
  });
});

test('T17 알 수 없는 테마는 deep-green으로 바꾸고 경고로 알린다', () => {
  const workbook = createSettingsWorkbook({ 테마: '../secret' });
  const warnings = [];

  const menu = parseMenu(workbook, { onWarning: (message) => warnings.push(message) });

  assert.equal(menu.settings.theme, 'deep-green');
  assert.equal(warnings.length, 1);
});

test('T18 알 수 없는 디바이스는 auto로 바꾸고 경고로 알린다', () => {
  const workbook = createSettingsWorkbook({ 디바이스: 'watch' });
  const warnings = [];

  const menu = parseMenu(workbook, { onWarning: (message) => warnings.push(message) });

  assert.equal(menu.settings.device, 'auto');
  assert.equal(warnings.length, 1);
});

test('T19 자동전환초가 음수이거나 숫자가 아니면 0을 사용한다', () => {
  const autoRotateSecondsFor = (value) => {
    const workbook = createSettingsWorkbook({ 자동전환초: value });
    return parseMenu(workbook).settings.autoRotateSeconds;
  };

  assert.equal(autoRotateSecondsFor(-1), 0);
  assert.equal(autoRotateSecondsFor('빠르게'), 0);
});

test('T48 카테고리가 비어 있으면 빈 문자열로 변환한다', () => {
  const workbook = createWorkbook({
    커피: [
      MENU_HEADER,
      ['아메리카노', 4500, '깔끔한 산미', '', null],
    ],
  });
  assert.equal(workbook.Sheets['커피'].E2, undefined);

  const menu = parseMenu(workbook);

  assert.deepEqual(menu.pages[0].items.map((item) => item.category), ['']);
});

test('T20 data/menu.xlsx를 읽기 전용으로 파싱하면 메뉴 페이지가 하나 이상 나온다', () => {
  const workbook = XLSX.read(readFileSync(new URL('../data/menu.xlsx', import.meta.url)));

  const menu = parseMenu(workbook);

  assert.ok(menu.pages.length >= 1);
});
