/* 공통 껍데기(shared/shell.js)와 홈(sales/) — 메뉴는 표 하나에서만 나오고, 보이는 것은 권한대로 거른다. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const require = createRequire(import.meta.url);
const SHELL = require('../shared/shell.js'), AUTH = require('../shared/access.js'), RES = require('../shared/resorts.js'), HOME = require('../sales/home-logic.js'), UI = require('../shared/ui.js');
const items = SHELL.MENU.flatMap(g => g.items);
const keysFor = u => SHELL.menuFor(u, AUTH.canReadArea).flatMap(g => g.items.map(i => i.key));
const user = (role, areas, read_areas = []) => ({ id: role, role, active: true, areas, read_areas });

test('메뉴 — 이름이 섹션 label 과 같고, 가리키는 화면이 실제로 있다', () => {
  assert.equal(new Set(items.map(i => i.key)).size, items.length, '메뉴 키가 겹친다');
  const dash = read('tools/dashboard/index.html');
  for (const it of items) {
    assert.ok(fs.existsSync(path.join(ROOT, it.path.split('#')[0], 'index.html')), it.label + ' 의 화면이 없다');
    assert.ok(UI.ICONS.includes(it.icon), it.label + ' 아이콘 ' + it.icon + ' 이 없다');
    if (it.tab) assert.ok(dash.includes('id="sec-' + it.tab + '"'), it.label + ' 탭이 없다');
    if (it.sec) assert.ok(AUTH.SECTIONS.some(s => s.key === it.sec), it.sec + ' 섹션이 없다');
    assert.ok(!/[①-⑳]|준비/.test(it.label), '메뉴 이름에 번호나 「준비중」을 붙이지 않는다');
  }
  for (const k of ['imgtoolkit', 'weather', 'insurance', 'library', 'resortinfo', 'nilai']) assert.equal(SHELL.find(k).label, AUTH.labelOf(k));
  assert.deepEqual([...dash.matchAll(/<div class="section[^"]*" id="sec-(\w+)"/g)].map(m => m[1]).sort(), items.filter(i => i.tab).map(i => i.tab).sort(), '통합 업무 허브의 화면이 메뉴에 빠졌다');
});

test('권한 — 없는 섹션은 숨기고, 통합 업무 허브와 권한 관리는 마스터에게만 보인다', () => {
  const owner = keysFor(user('owner', AUTH.defaultsFor('owner').areas));
  assert.equal(owner.length, items.length);
  const sales = keysFor(user('sales', AUTH.defaultsFor('sales').areas));
  assert.deepEqual(sales, ['home', 'imgtoolkit', 'weather', 'insurance', 'nilai', 'entry', 'resortinfo', 'library', 'archive']);
  assert.deepEqual(keysFor(user('air', ['air', 'weather'])), ['home', 'weather']);
  assert.deepEqual(keysFor(user('sales', [], ['resortinfo'])), ['home', 'entry', 'resortinfo'], '읽기 권한만 있어도 보인다');
  assert.ok(!keysFor(user('owner', ['sales'])).some(k => k.startsWith('hub-')), '마스터라도 섹션이 꺼져 있으면 숨긴다');
  assert.deepEqual(keysFor({ ...user('owner', ['sales']), active: false }), []);
});

test('화면 — 메뉴가 있어야 할 화면은 모두 data-shell 로 자기 자리를 밝히고, 따로 만든 머리·메뉴를 두지 않는다', () => {
  const pages = { 'sales/index.html': 'home', 'admin/users/index.html': 'users', 'tools/dashboard/index.html': 'hub-upload', 'tools/library/archive/index.html': 'archive' };
  for (const k of ['imgtoolkit', 'weather', 'insurance', 'library', 'resortinfo', 'nilai', 'entry']) pages['tools/' + k + '/index.html'] = k;
  for (const [f, k] of Object.entries(pages)) {
    const src = read(f);
    assert.match(src, new RegExp('guard\\.js(?:\\?v=\\d+)?"[^>]* data-shell="' + k + '"'), f + ' 에 data-shell 이 없다');
    assert.ok(SHELL.find(k), k);
    assert.ok(!/class="(?:mt-header|header|nav|brand-logo)"/.test(src), f + ' 에 화면만의 머리나 메뉴가 남아 있다');
  }
  assert.match(read('tools/dashboard/index.html'), /data-section="dashboard" data-wip/, '마스터 전용 표시를 뗄 때는 shell.js 의 HUB_WIP 도 같이');
  assert.match(read('shared/shell.js'), /HUB_WIP = true/);
});

test('홈 — 세 허브를 합쳤고 옛 주소는 홈으로 간다', () => {
  assert.match(read('sales/index.html'), /data-section="sales,manage,air"/);
  for (const h of ['manage', 'air']) assert.match(read(h + '/index.html'), /location\.replace\('\.\.\/sales\/'\)/);
  assert.match(read('index.html'), /HOME = \['sales', 'manage', 'air'\]/);
});

test('리조트 사본 — tools/resortinfo 의 목록·핵심 칸과 같다', () => {
  const src = read('tools/resortinfo/index.html');
  assert.deepEqual([...src.matchAll(/\{key:'([a-z0-9_]+)', name:'([^']+)', region:'([^']+)'\}/g)].map(m => [m[1], m[2], m[3]]), RES.LIST.map(r => [r.key, r.name, r.region]));
  const core = src.split('\n').filter(l => /core:true/.test(l) && /\{ k:'/.test(l)).map(l => [l.match(/k:'(\w+)'/)[1], l.match(/l:'([^']+)'/)[1], /po:true/.test(l)]);
  assert.deepEqual(core, RES.CORE.map(c => [c.k, c.l, !!c.po]));
  assert.match(src, new RegExp('STALE_DAYS = ' + RES.STALE_DAYS));
});

test('오늘 처리할 것 — 취소·빈 상태를 빼고, 겹친 예약은 나중에 올린 것으로 한 번만 센다', () => {
  const row = (eventSeq, o) => ({ eventSeq, 구분: '확정', 행사번호: 'S' + eventSeq, 대표고객: '견본', 출발일자: '2027-01-03', 예약: 4, 미수금액: 0, ...o });
  const regs = [
    { period: '2026-12', updatedAt: '2026-12-01T00:00:00Z', rows: [row('1', { 미수금액: '900,000' }), row('2', { 출발일자: '2026.12.31', 미수금액: 50 }), row('3', { cancCd: 'C', 미수금액: 10 }), row('4', { 구분: '취소', 미수금액: 10 })] },
    { period: '2027-01', updatedAt: '2026-12-20T00:00:00Z', rows: [row('1', { 미수금액: 0 }), row('5', { 출발일자: '2027-02-01', 미수금액: 10 }), row('6', { 출발일자: '2027-01-20', 미수금액: 700 })] }];
  const s = HOME.summary(regs, '2026-12-31');
  assert.deepEqual(HOME.periods('2026-12-31'), ['2026-11', '2026-12', '2027-01']);
  assert.deepEqual(s.months, [12, 1]);
  assert.deepEqual(s.due.map(t => t.no), ['S2', 'S6'], '이달·다음 달 출발만, 출발일 순');
  assert.deepEqual(s.soon.map(t => [t.no, t.d]), [['S2', 0], ['S1', 3]]);
  assert.equal(HOME.md('2026-12-30'), '12/30(수)');
  assert.equal(HOME.summary([], '2026-12-31').total, 0);
});

test('브라우저 기본 alert·confirm·prompt 를 쓰지 않는다 — 공통 창과 토스트(MT_UI)로', () => {
  const files = ['index.html', 'login/index.html', 'admin/users/index.html', 'sales/index.html', ...['dashboard', 'entry', 'imgtoolkit', 'insurance', 'library', 'library/archive', 'nilai', 'resortinfo', 'weather'].map(t => `tools/${t}/index.html`), ...fs.readdirSync(path.join(ROOT, 'shared')).filter(f => f.endsWith('.js')).map(f => 'shared/' + f)];
  const bad = files.flatMap(f => read(f).split('\n').map((l, i) => [f + ':' + (i + 1), l]).filter(([, l]) => /(?:window\.|(?:^|[^.\w$]))(?:alert|confirm|prompt)\(/.test(l.replace(/\/\*.*?\*\//g, '').replace(/^\s*(?:\*|\/\/).*/, '')) && !/^\s{5}(?:바꾸기|이름은)/.test(l))).map(([k]) => k);
  assert.deepEqual(bad.filter(k => !k.startsWith('shared/ui.js')), []);
});

test('예약 관리 — 보기 세 가지의 열이 모두 정의돼 있고, 왼쪽 네 열의 고정 자리가 폭의 합과 맞는다', () => {
  const src = read('tools/dashboard/index.html');
  const cols = [...src.slice(src.indexOf('const BK_COLS=['), src.indexOf('const BK_VIEWS=')).matchAll(/\{k:'(\w+)'/g)].map(m => m[1]);
  const views = src.slice(src.indexOf('const BK_VIEWS='), src.indexOf('const STORE_BKVIEW'));
  for (const k of ['basic', 'money', 'air']) {
    const list = views.match(new RegExp(k + ':\\s*\\{l:\'[^\']+\', cols:\\[([^\\]]+)\\]'))[1].match(/\w+/g);
    assert.deepEqual(list.filter(c => !cols.includes(c)), [], k + ' 보기에 없는 열');
  }
  let left = 0;
  for (let i = 1; i <= 4; i++) {
    const m = src.match(new RegExp(`#booking-table \\.p${i}\\{left:(\\d+)(?:px)?;width:(\\d+)px;min-width:(\\d+)px;max-width:(\\d+)px`));
    assert.ok(m, 'p' + i); assert.equal(+m[1], left); assert.ok(m[2] === m[3] && m[3] === m[4]); left += +m[2];
  }
});

test('공통 파일의 판 번호 — 모든 화면이 같은 ?v= 로 부른다(옛 파일과 새 파일이 섞이지 않게)', () => {
  const dirs = ['.', 'login', 'sales', 'manage', 'air', 'admin/users', 'tools', ...fs.readdirSync(path.join(ROOT, 'tools')).map(d => 'tools/' + d), 'tools/library/archive'];
  const refs = dirs.map(d => d + '/index.html').filter(f => fs.existsSync(path.join(ROOT, f)))
    .flatMap(f => [...read(f).matchAll(/(?:src|href)="((?:[./]*shared\/[a-z-]+\.(?:js|css)|home-logic\.js)[^"]*)"/g)].map(m => f + ' ' + m[1]));
  assert.ok(refs.length > 40);
  assert.equal(new Set(refs.map(r => (r.match(/\?v=(\d+)$/) || [])[1])).size, 1, refs.filter(r => !/\?v=\d+$/.test(r)).join('\n'));
  assert.match(read('shared/guard.js'), /loadScript\(SHARED \+ file \+ VER\)/);
});
