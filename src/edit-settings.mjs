import { isDeepStrictEqual } from 'node:util';
import * as XLSX from 'xlsx';
import { DEVICES, SETTINGS_SHEET, THEMES, parseMenu } from './parse-menu.mjs';

const SETTING_KEYS = {
  storeName: '매장명',
  tagline: '영문태그',
  theme: '테마',
  device: '디바이스',
  autoRotateSeconds: '자동전환초',
};
const MAX_TEXT_LENGTH = 100;
const MAX_AUTO_ROTATE_SECONDS = 3600;

// 올바른 설정이면 알려진 항목만 담아 반환하고, 아니면 null을 반환한다.
export function validateSettings(input) {
  const { storeName, tagline, theme, device, autoRotateSeconds } = input ?? {};
  const valid = isText(storeName) && isText(tagline)
    && THEMES.includes(theme) && DEVICES.includes(device)
    && Number.isInteger(autoRotateSeconds)
    && autoRotateSeconds >= 0 && autoRotateSeconds <= MAX_AUTO_ROTATE_SECONDS;
  return valid ? { storeName, tagline, theme, device, autoRotateSeconds } : null;
}

function isText(value) {
  return typeof value === 'string' && value.length <= MAX_TEXT_LENGTH
    && value.isWellFormed() && !/\p{Cc}/u.test(value);
}

// SheetJS로 파일 전체를 다시 쓰면 점주가 꾸민 서식이 사라지므로 _설정 시트의 XML에서 값 셀만 바꾼다.
export function editSettings(file, settings) {
  const workbook = XLSX.read(file);
  const sheet = workbook.Sheets[SETTINGS_SHEET];
  if (!sheet) throw new Error(`${SETTINGS_SHEET} 시트가 없습니다`);

  const zip = XLSX.CFB.read(file, { type: 'buffer' });
  const sheetPath = findSheetPath(zip, workbook.SheetNames.indexOf(SETTINGS_SHEET));
  const { keyColumn, valueColumn, rowNumbers } = locateSettings(sheet);
  let xml = readPart(zip, sheetPath);
  for (const [name, key] of Object.entries(SETTING_KEYS)) {
    xml = rowNumbers.has(key)
      ? setCell(xml, rowNumbers.get(key), valueColumn, settings[name])
      : appendRow(xml, [[keyColumn, key], [valueColumn, settings[name]]]);
  }
  XLSX.CFB.utils.cfb_add(zip, sheetPath, Buffer.from(xml));

  const edited = XLSX.CFB.write(zip, { type: 'buffer', fileType: 'zip', compression: true });
  if (!isDeepStrictEqual(parseMenu(XLSX.read(edited)).settings, settings)) {
    throw new Error(`${SETTINGS_SHEET} 시트의 형식을 처리할 수 없습니다`);
  }
  return edited;
}

function readPart(zip, path) {
  const part = XLSX.CFB.find(zip, path);
  if (!part) throw new Error(`Excel 파일에 ${path}가 없습니다`);
  return Buffer.from(part.content).toString();
}

function findSheetPath(zip, sheetIndex) {
  const sheetTag = readPart(zip, '/xl/workbook.xml').match(/<sheet\s[^>]*>/g)[sheetIndex];
  const id = attribute(sheetTag, 'r:id');
  const relationship = readPart(zip, '/xl/_rels/workbook.xml.rels')
    .match(/<Relationship\s[^>]*>/g)
    .find((tag) => attribute(tag, 'Id') === id);
  return new URL(attribute(relationship, 'Target'), 'file:///xl/').pathname;
}

function attribute(tag, name) {
  return tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];
}

function locateSettings(sheet) {
  const range = XLSX.utils.decode_range(sheet['!ref'] ?? 'A1');
  const valueAt = (r, c) => sheet[XLSX.utils.encode_cell({ r, c })]?.v;
  const findColumn = (header) => {
    for (let c = range.s.c; c <= range.e.c; c++) if (valueAt(range.s.r, c) === header) return c;
    throw new Error(`${SETTINGS_SHEET} 시트에 ${header} 열이 없습니다`);
  };
  const keyColumn = findColumn('항목');
  const valueColumn = findColumn('값');
  const rowNumbers = new Map();
  for (let r = range.s.r + 1; r <= range.e.r; r++) rowNumbers.set(valueAt(r, keyColumn), r + 1);
  return { keyColumn, valueColumn, rowNumbers };
}

function setCell(xml, rowNumber, column, value) {
  const reference = XLSX.utils.encode_col(column) + rowNumber;
  return xml.replace(elementPattern('row', rowNumber), (row) => {
    const cell = row.match(elementPattern('c', reference))?.[0];
    if (cell) {
      // 수식을 값으로 바꾸면 Excel의 계산 목록과 어긋나 파일이 손상된 것으로 보일 수 있다.
      if (/<f[\s>/]/.test(cell)) throw new Error(`${SETTINGS_SHEET} 시트 ${reference}에 수식이 있습니다`);
      return row.replace(cell, () => createCell(reference, value, attribute(cell, 's')));
    }
    return insertCell(row, column, createCell(reference, value));
  });
}

function elementPattern(tag, reference) {
  return new RegExp(`<${tag}(?=[^>]*\\sr="${reference}")\\s[^>]*?(?:/>|>[\\s\\S]*?</${tag}>)`);
}

// 셀은 열 순서대로 있어야 Excel이 파일을 정상으로 연다.
function insertCell(row, column, cell) {
  const next = [...row.matchAll(/<c\s[^>]*>/g)]
    .find(([tag]) => XLSX.utils.decode_cell(attribute(tag, 'r')).c > column);
  const index = next?.index ?? row.lastIndexOf('</row>');
  return row.slice(0, index) + cell + row.slice(index);
}

function appendRow(xml, cells) {
  const rowNumber = 1 + Math.max(...[...xml.matchAll(/<row\s[^>]*>/g)].map(([tag]) => Number(attribute(tag, 'r'))));
  const content = cells
    .toSorted(([a], [b]) => a - b)
    .map(([column, value]) => createCell(XLSX.utils.encode_col(column) + rowNumber, value))
    .join('');
  // 사용 범위는 생략할 수 있는 정보다. 옛 범위가 남으면 추가한 행을 읽지 못한다.
  return xml
    .replace(/<dimension\s[^>]*\/>/, '')
    .replace('</sheetData>', () => `<row r="${rowNumber}">${content}</row></sheetData>`);
}

function createCell(reference, value, style) {
  const attributes = `r="${reference}"${style === undefined ? '' : ` s="${style}"`}`;
  if (typeof value === 'number') return `<c ${attributes}><v>${value}</v></c>`;
  return `<c ${attributes} t="inlineStr"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`;
}

function escapeXml(text) {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}
