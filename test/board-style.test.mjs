import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

function rule(selector) {
  const css = readFileSync(new URL('../public/templates/board-grid.css', import.meta.url), 'utf8');
  const start = css.indexOf(`\n${selector} {`);
  assert.notEqual(start, -1, `${selector} 규칙이 없다`);
  return css.slice(start, css.indexOf('}', start));
}

test('T51 사진 슬롯, 품절 배지, 메뉴판 그림자가 시안의 값을 사용한다', () => {
  assert.match(rule('.photo'), /repeating-linear-gradient\(\s*135deg/);
  assert.match(rule('.item-badge'), /border-radius: 999px;/);
  assert.match(rule('.board-clip'), /box-shadow: 0 24px 64px rgba\(0, 0, 0, 0\.3\);/);
});

test('T60 페이지 탭이 메뉴판 안의 시트명 줄에 있어 메뉴판이 화면 전체를 쓴다', () => {
  const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
  assert.match(html, /<div class="page-row">\s*<h2[^>]*id="page-name"><\/h2>\s*<nav[^>]*id="tabs"/);
  assert.match(html, /<body>\s*<main[^>]*id="stage">[\s\S]*<\/main>\s*<\/body>/);
});
