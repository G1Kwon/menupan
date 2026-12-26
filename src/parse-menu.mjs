import * as XLSX from 'xlsx';

export const SETTINGS_SHEET = '_설정';

export const THEMES = [
  'light-olive', 'deep-green', 'cream', 'beige',
  'cafe-dark', 'bistro-light', 'forest-dark', 'forest-light',
];
const DEFAULT_THEME = 'deep-green';

export const DEVICES = ['signage', 'tablet-land', 'tablet-port', 'mobile', 'auto'];
const DEFAULT_DEVICE = 'auto';

export function parseMenu(workbook, { onWarning = () => {} } = {}) {
  return {
    settings: parseSettings(workbook.Sheets[SETTINGS_SHEET], onWarning),
    pages: workbook.SheetNames
      .filter(isMenuSheet)
      .map((name) => ({ name, items: parseItems(workbook.Sheets[name], name, onWarning) })),
  };
}

function isMenuSheet(name) {
  return !name.startsWith('_');
}

function parseSettings(sheet, onWarning) {
  const values = readSettingValues(sheet);
  return {
    storeName: values['매장명'] || '',
    tagline: values['영문태그'] || '',
    theme: parseChoice(values, '테마', THEMES, DEFAULT_THEME, onWarning),
    device: parseChoice(values, '디바이스', DEVICES, DEFAULT_DEVICE, onWarning),
    autoRotateSeconds: parseAutoRotateSeconds(values['자동전환초']),
  };
}

function readSettingValues(sheet) {
  const rows = XLSX.utils.sheet_to_json(sheet);
  return Object.fromEntries(rows.map((row) => [row['항목'], row['값']]));
}

function parseChoice(values, key, choices, defaultChoice, onWarning) {
  const choice = values[key] || defaultChoice;
  if (choices.includes(choice)) return choice;

  onWarning(`${SETTINGS_SHEET} 시트: 알 수 없는 ${key}입니다: ${choice}`);
  return defaultChoice;
}

function parseAutoRotateSeconds(value) {
  return typeof value === 'number' && value > 0 ? value : 0;
}

function parseItems(sheet, sheetName, onWarning) {
  return XLSX.utils.sheet_to_json(sheet)
    .filter((row) => row['메뉴명'])
    .map((row) => parseItem(row, sheetName, onWarning));
}

function parseItem(row, sheetName, onWarning) {
  return {
    name: row['메뉴명'],
    price: parsePrice(row, sheetName, onWarning),
    description: row['설명'] ?? '',
    soldOut: row['품절'] === 'Y',
    category: row['카테고리'] ?? '',
  };
}

function parsePrice(row, sheetName, onWarning) {
  const price = row['가격'];
  if (typeof price === 'number') return price;

  onWarning(`${sheetName} 시트 ${excelRowNumber(row)}행: 가격이 숫자가 아닙니다`);
  return null;
}

// SheetJS의 __rowNum__은 0부터 시작하고, Excel 화면의 행 번호는 1부터 시작한다.
function excelRowNumber(row) {
  return row.__rowNum__ + 1;
}
