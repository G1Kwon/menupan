import * as XLSX from 'xlsx';

export function parseMenu(workbook, { onWarning = () => {} } = {}) {
  return {
    pages: workbook.SheetNames
      .filter(isMenuSheet)
      .map((name) => ({ name, items: parseItems(workbook.Sheets[name], name, onWarning) })),
  };
}

function isMenuSheet(name) {
  return !name.startsWith('_');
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
    category: row['카테고리'],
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
