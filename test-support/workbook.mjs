import * as XLSX from 'xlsx';

export const MENU_HEADER = ['메뉴명', '가격', '설명', '품절', '카테고리'];

export function createWorkbook(sheets) {
  const workbook = XLSX.utils.book_new();
  for (const [name, rows] of Object.entries(sheets)) {
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(rows), name);
  }
  return workbook;
}
