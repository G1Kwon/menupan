import assert from 'node:assert/strict';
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
