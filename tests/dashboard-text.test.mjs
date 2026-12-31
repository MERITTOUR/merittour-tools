/* 통합 업무 허브 — 자료에서 온 글자는 esc()/escJs() 를 거쳐 화면에 넣는다.
   새 표를 만들 때 빠뜨리면 이름에 든 & · < · 따옴표가 화면을 깨뜨린다. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../tools/dashboard/index.html', import.meta.url), 'utf8');
const lines = html.split('\n');
const FIELDS = 'eventNo|repName|repPhone|memberType|prodName|origin|flight|period|remark|remarkLocal|remarkEtc|accom|roomType'
  + '|apisDepFlight|apisRetFlight|apisOrigin|engFull|passport|country|gender';

test('이름·상품명 같은 자료 값을 태그 속에 그대로 넣지 않는다', () => {
  const raw = new RegExp('\\$\\{(?:r\\.)?[tp]\\.(?:' + FIELDS + ')\\b(?!\\s*[?&=!.])');
  const bad = lines.map((l, i) => [i + 1, l]).filter(([, l]) => l.length < 5000 && /<[a-z/]/.test(l) && raw.test(l));
  assert.deepEqual(bad.map(([n, l]) => n + ': ' + l.trim().slice(0, 100)), []);
});

test('onclick 안의 행사 키는 escJs 를 거친다', () => {
  const bad = lines.map((l, i) => [i + 1, l]).filter(([, l]) => /\bon[a-z]+="[^"]*'\$\{(?:r\.)?t\.eventSeq\}'/.test(l));
  assert.deepEqual(bad.map(([n]) => n), []);
});

test('esc·escJs 는 공용 함수(shared/util.js)를 쓰고, util.js 는 판 번호를 붙여 부른다', () => {
  assert.match(html, /const esc=MT\.escAttr, escJs=MT\.escJs;/);
  assert.match(html, /shared\/util\.js\?v=\d+"/);
});
