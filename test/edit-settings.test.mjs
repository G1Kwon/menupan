import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as XLSX from 'xlsx';
import { editSettings, validateSettings } from '../src/edit-settings.mjs';
import { parseMenu } from '../src/parse-menu.mjs';
import { MENU_HEADER, createWorkbook } from '../test-support/workbook.mjs';

const SETTINGS = {
  storeName: '새 매장', tagline: 'NEW COFFEE', theme: 'cream', device: 'signage', autoRotateSeconds: 10,
};
const ALL_ROWS = [
  ['항목', '값'],
  ['매장명', '빌런 커피'],
  ['테마', 'deep-green'],
  ['디바이스', 'auto'],
  ['영문태그', 'SPECIALTY COFFEE'],
  ['자동전환초', 0],
];

function createFile(settingRows) {
  const sheets = { 커피: [MENU_HEADER, ['아메리카노', 4500, '산미', '', '에스프레소']] };
  if (settingRows) sheets['_설정'] = settingRows;
  return XLSX.write(createWorkbook(sheets), { type: 'buffer', bookType: 'xlsx' });
}

function readSettings(file) {
  return parseMenu(XLSX.read(file)).settings;
}

function readPart(file, name) {
  return Buffer.from(XLSX.CFB.find(XLSX.CFB.read(file, { type: 'buffer' }), name).content).toString();
}

function replacePart(file, name, edit) {
  const zip = XLSX.CFB.read(file, { type: 'buffer' });
  XLSX.CFB.utils.cfb_add(zip, name, Buffer.from(edit(readPart(file, name))));
  return XLSX.CFB.write(zip, { type: 'buffer', fileType: 'zip' });
}

test('T61 설정 5개를 바꾸면 Excel에서 다시 읽은 설정이 같다', () => {
  assert.deepEqual(readSettings(editSettings(createFile(ALL_ROWS), SETTINGS)), SETTINGS);
});

test('T62 특수 문자와 앞뒤 공백이 있는 글자도 그대로 저장한다', () => {
  const settings = { ...SETTINGS, storeName: ' <b>A & "B"</b> $& ', tagline: "it's" };

  assert.deepEqual(readSettings(editSettings(createFile(ALL_ROWS), settings)), settings);
});

test('T63 메뉴 시트와 서식 파일은 그대로이고 바꾼 셀의 서식 번호를 유지한다', () => {
  const file = replacePart(createFile(ALL_ROWS), '/xl/worksheets/sheet2.xml', (xml) =>
    xml.replace('<c r="B3"', '<c r="B3" s="0"'));

  const edited = editSettings(file, SETTINGS);

  for (const part of ['/xl/worksheets/sheet1.xml', '/xl/styles.xml', '/xl/workbook.xml']) {
    assert.equal(readPart(edited, part), readPart(file, part), part);
  }
  assert.match(readPart(edited, '/xl/worksheets/sheet2.xml'), /<c r="B3" s="0"[^>]*>.*?cream/);
});

test('T64 _설정에 없는 항목은 행을 추가해 저장한다', () => {
  const file = createFile([['항목', '값'], ['매장명', '빌런 커피']]);

  assert.deepEqual(readSettings(editSettings(file, SETTINGS)), SETTINGS);
});

test('T65 값 셀이 비어 있거나 없어도 저장한다', () => {
  const rows = ALL_ROWS.map(([key, value]) => (key === '테마' ? [key] : [key, value]));
  const withoutCell = createFile(rows);
  const emptyCell = replacePart(createFile(ALL_ROWS), '/xl/worksheets/sheet2.xml', (xml) =>
    xml.replace(/<c r="B3".*?<\/c>/, '<c r="B3"/>'));

  assert.deepEqual(readSettings(editSettings(withoutCell, SETTINGS)), SETTINGS);
  assert.deepEqual(readSettings(editSettings(emptyCell, SETTINGS)), SETTINGS);
});

test('T66 _설정 시트가 없으면 이유를 담은 오류를 낸다', () => {
  assert.throws(() => editSettings(createFile(), SETTINGS), /_설정 시트가 없습니다/);
});

test('T67 올바른 설정을 받아들이고 모르는 항목은 버린다', () => {
  assert.deepEqual(validateSettings({ ...SETTINGS, unknown: 1 }), SETTINGS);
});

test('T68 잘못된 설정을 거부한다', () => {
  const invalid = [
    undefined,
    { ...SETTINGS, theme: 'neon' },
    { ...SETTINGS, device: 'watch' },
    { ...SETTINGS, autoRotateSeconds: -1 },
    { ...SETTINGS, autoRotateSeconds: 1.5 },
    { ...SETTINGS, autoRotateSeconds: 3601 },
    { ...SETTINGS, autoRotateSeconds: '5' },
    { ...SETTINGS, storeName: 5 },
    { ...SETTINGS, storeName: '가'.repeat(101) },
    { ...SETTINGS, tagline: 'a\u0000b' },
  ];
  for (const input of invalid) assert.equal(validateSettings(input), null, `${JSON.stringify(input)}`);
});
