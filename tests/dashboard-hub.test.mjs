/* 통합 업무 허브 — 한 번 고장 났던 세 가지가 다시 어긋나지 않게 지킨다(2026-12-31 · UI 개선 0단계).
   ① 항공 정보 표의 머리글 칸 수 = 내용 칸 수  ② 「출국 임박」 창이 실제로 있다  ③ 「표 보기」를 누르면 표를 다시 채운다 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../tools/dashboard/index.html', import.meta.url), 'utf8');
const fn = (name) => { const a = html.search(new RegExp('^(?:async )?function ' + name + '\\(', 'm')); assert.ok(a >= 0, name + ' 이 없다'); return html.slice(a, html.indexOf('\n}\n', a) + 3); };

test('항공 정보 — 머리글과 내용의 칸 수가 같고 「상품명」 머리글이 있다', () => {
  const body = fn('renderAir');
  const thead = body.slice(body.indexOf('const thead'), body.indexOf("getElementById('air-thead')"));
  const row = body.slice(body.indexOf('const headRow'), body.indexOf('</tr>`', body.indexOf('const headRow')));
  const heads = (thead.match(/<th\b|sortTh\(/g) || []).length;
  const cells = (row.match(/<td\b/g) || []).length;
  assert.ok(heads > 0 && cells > 0, '머리글이나 내용 칸을 못 찾았다');
  assert.equal(heads, cells, `머리글 ${heads}칸 · 내용 ${cells}칸`);
  assert.match(thead, /상품명/);
});

test('출국 임박 — 단추가 찾는 창(dday-modal-bg · dday-body)이 화면에 있다', () => {
  assert.equal((html.match(/id="dday-modal-bg"/g) || []).length, 1);
  assert.equal((html.match(/id="dday-body"/g) || []).length, 1);
  assert.match(fn('openDdayModal'), /classList\.add\('open'\)/);
});

test('요금 관리 — 「표 보기」로 바꾸면 표를 채우는 함수를 부른다', () => {
  assert.match(fn('setVerifyView'), /refreshVerifyView\(\)/);
  assert.match(html, /function refreshVerifyView\(\)[\s\S]{0,400}renderVerify\(/);
});
