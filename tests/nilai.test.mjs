/* 닐라이 견적·확정서(tools/nilai) — 계산 · 문서 · 알림톡 문안 · 섹션 배선이 서로 어긋나지 않게 묶어 둔다.
 *
 * 손님에게 나가는 숫자(박수 · 총액 · 예약금 · 잔금 기한)와 알림톡 문안(Edge Function 의 buildMessage 와
 * 글자 단위로 같아야 발송된다)은 화면이 아니라 여기서 잡는다. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const N = createRequire(import.meta.url)(path.join(ROOT, 'tools/nilai/nilai-logic.js'));
const SHELL = createRequire(import.meta.url)(path.join(ROOT, 'shared/shell.js'));

const sample = () => Object.assign(N.blank('confirm', new Date(2026, 9, 1)), {
  eventNo: '24-0001', repName: '홍길동', phone: '010-1234-5678', pax: 4,
  dep: '2027-03-10', ret: '2027-03-14',
  fares: [{ label: '투어비(항공료 포함)', amount: 1890000, qty: '' }, { label: '싱글룸 추가', amount: 200000, qty: 1 }], discount: 100000
});

test('계산 — 3박 5일(밤 비행 귀국) · 2인 1실 · 라운딩 = 박수 · 총합계 · 예약금 · 잔금 기한(출발 30일 전) · 체크인/아웃 · 상품명', () => {
  const c = N.calc(sample());
  assert.equal(c.days, 5); assert.equal(c.nights, 3); assert.equal(c.stay, '3박 5일');
  assert.equal(c.rooms, 2); assert.equal(c.rounds, 3);
  assert.deepEqual(c.fares.map(f => [f.label, f.amount, f.qty]), [['투어비(항공료 포함)', 1890000, 4], ['싱글룸 추가', 200000, 1]]);
  assert.equal(c.total, 1890000 * 4 + 200000 - 100000);
  assert.equal(c.deposit, 300000 * 4);
  assert.equal(c.balance, c.total - c.deposit);
  assert.equal(N.ymd(c.dueDate), '2027-02-08');
  assert.equal(N.ymd(c.checkIn), '2027-03-10'); assert.equal(N.ymd(c.checkOut), '2027-03-13'); assert.equal(N.ymd(c.inDepDate), '2027-03-13');
  assert.equal(c.productName, '[3박 5일] 닐라이스프링스CC 골프 투어 - 대한항공');
  assert.equal(c.period, '2027.03.10 ~ 2027.03.14 (3박 5일)');
});

test('계산 — 엠클릭 예약 30003171 과 같은 값(6박 8일 · 요금 두 줄 · 총합계 20,760,000)', () => {
  const d = Object.assign(N.blank('confirm'), { repName: 'x', phone: '010', pax: 12, dep: '2026-11-25', ret: '2026-12-02',
    fares: [{ label: '투어비(항공료117만원 포함)', amount: 2120000, qty: 8 }, { label: '투어비(항공료 불포함)', amount: 950000, qty: 4 }] });
  const c = N.calc(d);
  assert.equal(c.stay, '6박 8일'); assert.equal(c.total, 20760000); assert.equal(c.productName, '[6박 8일] 닐라이스프링스CC 골프 투어 - 대한항공');
  assert.deepEqual(N.flights(d).map(f => [f.no, f.depDate, f.depTime, f.from, f.to, f.arrDate, f.arrTime]),
    [['KE427', '2026-11-25', '16:40', 'ICN', 'KUL', '2026-11-25', '22:25'], ['KE428', '2026-12-01', '23:55', 'KUL', 'ICN', '2026-12-02', '07:15']]);
  const it = N.itinerary(d);
  assert.equal(it.length, 8);
  assert.equal(it[0].lines[0], '인천국제공항 2터미널 출국장, 대한항공 카운터 개별수속'); assert.equal(it[0].meals, '석식 : 불포함'); assert.equal(it[0].hotel, '닐라이스프링스 리조트 호텔');
  assert.match(it[6].lines.join(' / '), /쿠알라룸푸르 국제공항에서 인천국제공항으로 출발 \(KE428 23:55\)/); assert.equal(it[6].hotel, '');
  assert.deepEqual(it[7].lines, ['인천국제공항 도착 (07:15)']);
  assert.equal(it.filter(r => /라운딩/.test(r.lines[0])).length, 6, '라운딩 날 = 박수');
});

test('계산 — 담당자가 적은 박수·방수·라운딩이 자동값을 이긴다 · 당일 도착이면 박수 = 일수 − 1 · 빈 입력은 0 으로 죽지 않는다', () => {
  const c = N.calc(Object.assign(sample(), { nights: 4, rooms: 3, rounds: 2 }));
  assert.equal(c.nights, 4); assert.equal(c.rooms, 3); assert.equal(c.rounds, 2);
  assert.equal(N.calc(Object.assign(sample(), { inDepOffset: '0' })).nights, 4, '당일 출발이면 박수 = 일수 − 1');
  assert.equal(N.calc(Object.assign(sample(), { outArrOffset: '1' })).nights, 2, '출발편 1일후도착이면 체크인이 하루 늦다');
  assert.equal(N.calc(Object.assign(sample(), { inDepOffset: undefined, inNextDay: false })).nights, 4, '옛 저장분(보정 칸 없음)의 체크박스 값도 읽는다');
  const same = Object.assign(sample(), { inDepOffset: '0' });
  assert.equal(N.flights(same)[1].depDate, '2027-03-14'); assert.equal(N.flights(same)[1].depNote, '');
  assert.equal(N.flights(sample())[1].depNote, '1일전출발'); assert.equal(N.flights(Object.assign(sample(), { outArrOffset: '1' }))[0].arrNote, '1일후도착');
  const itSame = N.itinerary(same);
  assert.match(itSame[itSame.length - 1].lines.join(' / '), /인천국제공항으로 출발.*인천국제공항 도착/, '당일 출발이면 마지막 날에 출발과 도착이 같이');
  const itLate = N.itinerary(Object.assign(sample(), { outArrOffset: '1' }));
  assert.equal(itLate[0].lines.length, 2); assert.match(itLate[1].lines[0], /^쿠알라룸푸르공항 도착/); assert.equal(itLate[0].meals, '불포함');
  const z = N.calc(N.blank('quote'));
  assert.equal(z.total, 0); assert.equal(z.days, 0); assert.equal(z.period, ''); assert.equal(z.productName, '닐라이스프링스CC 골프 투어 - 대한항공');
});

test('행사번호 — 담당자가 적는 선택 항목 · 비우면 문서·알림톡에 공란 · 새 문서 기본 종류는 견적서', () => {
  assert.equal(N.blank().kind, 'quote');
  assert.equal(N.blank().eventNo, '');
  const blank = Object.assign(sample(), { eventNo: '' });
  assert.ok(N.buildHtml(blank).includes('<th>행사번호</th><td></td>'), '행사번호 칸이 공란으로 남아야 한다');
  assert.match(N.alimtalk(blank), /\n· 행사번호 : \n/);
  assert.ok(!/행사번호/.test(N.smsText(blank, '')), '수동 문자는 행사번호가 없으면 그 줄을 뺀다');
  assert.ok(!/NS-\d{6}/.test(N.buildHtml(sample())), '자동 번호(NS-…)는 더 쓰지 않는다');
  assert.equal(typeof N.docNo, 'undefined');
});

test('일정 — 직접 입력이 있으면 그 줄', () => {
  const d = sample(); d.itin = '출발\n라운딩 A\n라운딩 B\n출국\n귀국';
  assert.deepEqual(N.itinerary(d).map(r => r.lines[0]), ['출발', '라운딩 A', '라운딩 B', '출국', '귀국']);
});

test('빠진 값 — 대표자 · 휴대폰 · 인원 · 출발일 · 귀국일 · 요금', () => {
  assert.deepEqual(N.validate(N.blank('confirm')), ['대표자 성함', '휴대폰 번호', '인원', '출발일', '귀국일', '요금']);
  assert.deepEqual(N.validate(sample()), []);
  assert.deepEqual(N.validate(Object.assign(sample(), { ret: '2027-03-01' })), ['귀국일이 출발일보다 앞섭니다']);
});

test('문서 HTML — 엠클릭 확정서 구성(회사 정보 · 발신 · 여행정보 · 요금안내 · 상품정보 · 항공정보 · 숙박정보 · 상세일정 · 미팅 · 취소 · 유의사항) · 이스케이프 · undefined 없음', () => {
  const d = sample();
  const h = N.buildHtml(d, { logoSrc: 'data:image/svg+xml;base64,PHN2Zy8+' });
  for (const s of ['확 정 서', 'TEL : 02-365-9800', 'FAX : 02-365-9801', '서울특별시 마포구 월드컵북로 15', '<th>발신</th>', '[3박 5일] 닐라이스프링스CC 골프 투어 - 대한항공', '<th>행사번호</th><td>24-0001</td>', '홍길동 님 / 4명 (성인 4)',
    '판매항목', '투어비(항공료 포함)', '1,890,000', '>7,660,000<', '1,200,000원', '6,460,000원', '2027.02.08', '하나은행 109-890042-62004 (주)메리트투어', '선납하신 예약금',
    '숙박비, 라운딩비(1일 18홀)', '캐디피+캐디팁, 개인비용', '캐디피+캐디팁 비용', 'imigresen-online.imi.gov.my', 'KE427', 'KE428', '닐라이스프링스 리조트 호텔', '트윈 (TWN)',
    '상세일정', '피켓을 든 현지(말레이시아) 직원', '국외여행 표준약관', '환율 변동에 따른 추가 청구나 차액 정산은 없습니다']) {
    assert.ok(h.includes(s), '문서에 없다: ' + s);
  }
  assert.ok(!/undefined|NaN/.test(h));
  assert.ok(h.includes('class="doc"'), 'html2canvas 대상 .doc 이 없다');
  const q = N.buildHtml(Object.assign(sample(), { kind: 'quote' }));
  assert.ok(q.includes('견 적 서') && q.includes('본 견적은 발행일 기준'));
  assert.ok(!q.includes('<script'), '손님 문서에 스크립트가 들어가면 안 된다');
  const x = N.buildHtml(Object.assign(sample(), { repName: '<b>x</b>' }));
  assert.ok(x.includes('&lt;b&gt;x&lt;/b&gt;'), '입력값은 이스케이프한다');
});

test('알림톡 문안 = Edge Function send-alimtalk 의 buildMessage 와 글자 단위로 같다', () => {
  const ts = read('supabase/functions/send-alimtalk/index.ts');
  const body = ts.match(/function buildMessage[\s\S]*?return \[([\s\S]*?)\]\.join\("\\n"\)/);
  assert.ok(body, 'index.ts 의 buildMessage 를 못 읽었다');
  const lines = [...body[1].matchAll(/`([^`]*)`/g)].map(m => m[1]);
  const d = sample();
  const label = '확정서', r = N.recipient(d, 'https://x/y');
  const expect = lines.map(l => l.replace('${label}', label).replace('${r.name}', r.name).replace('${r.eventNo}', r.eventNo).replace('${r.dep}', r.dep).replace('${r.prod}', r.prod)).join('\n');
  assert.equal(N.alimtalk(d), expect);
  assert.deepEqual(r, { phone: '01012345678', name: '홍길동', eventNo: '24-0001', dep: '2027-03-10', prod: '[3박 5일] 닐라이스프링스CC 골프 투어 - 대한항공', link: 'https://x/y' });
  assert.match(N.smsText(d, 'https://x/y'), /행사번호 24-0001 · 출발 2027\.03\.10/);
  assert.match(N.smsText(d, 'https://x/y'), /확정서 확인: https:\/\/x\/y/);
});

test('발송 기록 — 누구에게 · 어떻게 · 어떤 문안 · 그때의 입력 스냅샷(뒤에 고쳐도 안 바뀐다)', () => {
  const d = sample();
  const e = N.sendEntry(d, 'kakao', { by: '직원', memo: '메일로도', link: 'https://x/y', at: '2026-10-01T09:00:00.000Z' });
  assert.equal(e.via, 'kakao'); assert.equal(e.to, '01012345678'); assert.equal(e.name, '홍길동'); assert.equal(e.kind, 'confirm');
  assert.equal(e.by, '직원'); assert.equal(e.memo, '메일로도'); assert.equal(e.link, 'https://x/y'); assert.equal(e.at, '2026-10-01T09:00:00.000Z');
  assert.equal(e.message, N.smsText(d, 'https://x/y'));
  assert.equal(N.sendEntry(d, 'alimtalk').message, N.alimtalk(d));
  assert.equal(N.sendEntry(d, '???').via, 'other');
  d.fares[0].amount = 1; d.fares.push({ label: 'x', amount: 1 });
  assert.equal(e.data.fares[0].amount, 1890000); assert.equal(e.data.fares.length, 2, '스냅샷은 원본과 떨어져 있어야 한다');
  assert.deepEqual(Object.keys(N.VIA_LABEL), ['alimtalk', 'kakao', 'sms', 'other']);
});

test('섹션 배선 — access.js(SECTIONS · 역할 기본값 sales·manage) · 허브 카드 이름 · 화면 가드 · 34·35 의 정책', () => {
  const acc = read('shared/access.js');
  const sec = acc.match(/key: 'nilai',\s*label: '([^']+)',\s*path: 'tools\/nilai\/'/);
  assert.ok(sec, 'SECTIONS 에 nilai 가 없다');
  assert.match(acc, /ALL_KEYS = \[[^\]]*'nilai'/);
  for (const role of ['manage', 'sales']) {
    assert.match(acc, new RegExp(role + ':\\s*\\{ areas: \\[[^\\]]*\'nilai\''), role + ' 기본 섹션에 nilai 가 없다');
  }
  assert.ok(!/air:\s*\{ areas: \[[^\]]*'nilai'/.test(acc), '항공팀 기본 섹션에는 넣지 않는다');
  const item = SHELL.find('nilai');
  assert.ok(item && item.sec === 'nilai', '왼쪽 메뉴에 닐라이가 없다');
  assert.equal(item.label, sec[1], '메뉴 이름과 섹션 label 이 다르다');
  const page = read('tools/nilai/index.html');
  assert.match(page, /guard\.js(?:\?v=\d+)?" data-section="nilai"/, '화면이 섹션 가드를 안 건다');
  assert.match(page, /<script src="nilai-logic\.js"><\/script>/, '화면이 계산 모듈을 안 부른다');
  assert.match(page, /id="nlKind">\s*<label class="on"><input type="radio" name="kind" value="quote" checked> 견적서<\/label>\s*<label><input type="radio" name="kind" value="confirm"> 확정서/, '토글은 견적서가 먼저(2026-10-01 · Min)');
  assert.match(page, /data-k="eventNo"/, '행사번호 입력 칸이 없다');
  assert.ok(!/docNo|NS-연월일|pricePP|nlExtras/.test(page), '옛 입력(자동 번호 · 1인 요금 한 칸)이 남아 있다');
  for (const k of ['airline', 'flightOut', 'flightOutFrom', 'flightOutDep', 'flightOutArr', 'flightOutTo', 'flightIn', 'flightInFrom', 'flightInDep', 'flightInArr', 'flightInTo', 'outArrOffset', 'inDepOffset', 'hotel', 'incl', 'excl', 'ref', 'meeting', 'cancel']) assert.match(page, new RegExp('data-k="' + k + '"'), '입력 칸이 없다: ' + k);
  assert.match(page, /data-k="outArrOffset"><option value="0">_선택_<\/option><option value="1">1일후도착<\/option>/, '출발편 도착 보정은 엠클릭 표현(1일후도착)');
  assert.match(page, /data-k="inDepOffset"><option value="-1">1일전출발<\/option><option value="0">_선택_<\/option>/, '도착편 출발 보정은 엠클릭 표현(1일전출발 · 기본)');
  assert.ok(!/inNextDay|outNextDay|밤 비행이라/.test(page), '헷갈리던 체크박스 표현이 남아 있다');
  assert.ok(!/type="date"/.test(page), '브라우저 date 칸은 쓰지 않는다(연도 칸이 6자리를 받아 「202701-05-일」이 된다)');
  for (const k of ['dep', 'ret', 'issueDate', 'depositPaid']) { assert.match(page, new RegExp('class="nl-date" data-k="' + k + '"'), '날짜 글자 칸이 없다: ' + k); assert.match(page, new RegExp('data-dow="' + k + '"'), '요일 칩이 없다: ' + k); }
  assert.match(page, /function normDate|N\.parseLoose\(/, '날짜 칸 정리(normDate)가 없다');
  assert.match(page, /var VIEW_URL = 'https:\/\/merittour\.github\.io\/doc\/';/, '손님 열람 페이지 주소');
  assert.match(page, /'\/nilai-' \+ state\.id \+ '\.html'/, '열람 조각을 .html 로 올린다');
  assert.match(page, /'Content-Type': 'text\/html; charset=utf-8', 'x-upsert': 'true'/, 'text/html 로 올린다');
  assert.match(page, /N\.buildHtml\(state\.doc, \{ logoSrc: state\.logo, view: true, until: exp \}\)/, '열람 조각(view · 만료일)');
  assert.match(page, /state\.link = VIEW_URL \+ '\?d=' \+ encodeURIComponent\(/, '링크 = 열람 페이지 + 서명 링크');
  assert.ok(!/nilai-' \+ state\.id \+ '\.jpg/.test(page), 'JPG 링크는 더 쓰지 않는다');
  assert.match(page, /<div class="nl-to" id="nlTo"><\/div>/, '받는 분 상자');
  assert.match(page, /function renderTo\(\)[\s\S]*N\.recipientsOf\(state\.doc\)/, '받는 분은 recipientsOf 로 그린다');
  assert.match(page, /recipients: rs \}/, '알림톡은 체크한 분 전부에게');
  assert.match(page, /return recordSend\('alimtalk', '', link, tos\);/, '내역은 받는 분마다');
  assert.match(page, /N\.alimtalk\(state\.doc, null, t\)/, '문안 복사는 받는 분 성함');
  for (const id of ['btnRecord', 'recVia', 'recSave', 'nlHist', 'nlFilter']) assert.match(page, new RegExp('id="' + id + '"'), '없다: ' + id + ' (발송 기록 버튼 · 방법 선택 · 내역 패널 · 찾기)');
  for (const id of ['btnJpg1', 'btnJpg2', 'nlImgFrame']) assert.match(page, new RegExp('id="' + id + '"'), '없다: ' + id + ' (1페이지 저장 · 2페이지 저장 · 이미지용 프레임)');
  assert.ok(!/btnCopyImg|btnCopyCore|btnCopyNotes|btnPrint|printDoc|copyImage|navigator\.clipboard\.write\(/.test(page), '옛 「이미지 복사」·클립보드 복사·「인쇄」 버튼은 더 쓰지 않는다(2026-10-07 · Min)');
  assert.match(page, /N\.buildHtml\(state\.doc, \{ logoSrc: state\.logo, page: page \}\)/, '이미지는 page 로 나눠 그린다');
  assert.match(page, /downloadJpg\('core'\)[\s\S]*downloadJpg\('notes'\)/, '1페이지 · 2페이지 저장 버튼');
  assert.match(page, /N\.KIND_LABEL\[state\.doc\.kind\] \+ ' 1페이지 저장'/, '버튼 이름은 종류를 따른다(견적서 1페이지 저장 / 확정서 1페이지 저장)');
  assert.match(page, /\.nl-imgframe \{ position: fixed; left: -20000px;/, '이미지용 프레임은 화면 밖(display:none 이면 html2canvas 가 못 그린다)');
  const sql = read('supabase/migrations/34_nilai_docs.sql');
  assert.match(sql, /array_append\(areas, 'nilai'\)[\s\S]*role in \('owner', 'admin', 'manage', 'sales'\)/);
  for (const p of ['nd_select', 'nd_insert', 'nd_update']) assert.match(sql, new RegExp('create policy ' + p + ' on public\\.nilai_docs[\\s\\S]*?mt_has_role\\(array\\[\'admin\',\'sales\',\'manage\'\\]\\)'));
  assert.match(sql, /revoke all on public\.nilai_docs from anon/);
  assert.ok(!/create policy nd_delete/.test(sql), '삭제 정책은 두지 않는다');
  const sql35 = read('supabase/migrations/35_nilai_docs_sends.sql');
  assert.match(sql35, /drop constraint if exists nilai_docs_doc_no_key/);
  assert.match(sql35, /alter column doc_no drop not null/);
  assert.match(sql35, /add column if not exists sends jsonb not null default '\[\]'::jsonb/);
});

test('날짜 — 숫자만 쳐도 읽는다(엠클릭 식 20270105) · 월·일만 치면 기준일의 해 · 틀린 날짜는 빈 값 · 요일', () => {
  for (const t of ['20270105', '2027-01-05', '2027.1.5', '2027.1.5.', '2027/01/05', '27.1.5', '27/1/5', '270105', ' 2027-01-05 ']) assert.equal(N.parseLoose(t), '2027-01-05', t);
  assert.equal(N.parseLoose('0112', '2027-01-05'), '2027-01-12', '귀국일 월·일만 — 출발일의 해');
  assert.equal(N.parseLoose('1/3', '2027-12-28'), '2028-01-03', '기준일보다 앞서면 다음 해');
  assert.equal(N.parseLoose('0930', '2026-10-01', 'prev'), '2026-09-30', '입금 확인일은 지난 쪽');
  assert.equal(N.parseLoose('1002', '2026-10-01', 'prev'), '2025-10-02');
  assert.equal(N.parseLoose('1001', '2026-10-01'), '2026-10-01', '기준일 당일은 그 해');
  for (const t of ['2027-02-30', '2027105', '202701', '20271301', '1', 'abc', '']) assert.equal(N.parseLoose(t), '', '틀린 꼴: ' + JSON.stringify(t));
  assert.equal(N.dowOf('2027-01-05'), '화'); assert.equal(N.dowOf('202701'), '');
});

test('손님 열람 조각(view) — 절마다 접고 펼 수 있고 참고 사항·취소 규정만 접힌 채 · 스타일은 .doc 아래로만 · 스크립트 없음 · 미리보기용 문서는 그대로', () => {
  const d = sample(), c = N.calc(d);
  const v = N.buildHtml(d, { view: true, until: '2027-01-05T10:00:00.000Z' });
  assert.ok(!/<html|<body|<!doctype|<script|<link /i.test(v), '조각이어야 한다(문서 틀·스크립트·외부 링크 없음)');
  assert.match(v, /<div class="doc" data-kind="확정서" data-until="2027-01-05">/, '뷰어가 읽는 종류·열람 기한');
  const secs = [...v.matchAll(/<details class="sec"( open)?><summary><h2>([^<]+)<span class="tg"><\/span><\/h2><\/summary>/g)].map(m => [m[2], !!m[1]]);
  assert.deepEqual(secs.map(s => s[0]), ['여행정보', '요금안내', '상품정보', '항공정보', '숙박정보', '상세일정', '미팅장소및시간', '취소및환불정보', '유의사항']);
  assert.deepEqual(secs.filter(s => !s[1]).map(s => s[0]), ['취소및환불정보'], '취소및환불정보만 접힌 채 시작');
  assert.match(v, /<\/table>\n<details class="sub"><summary>참고 사항<span class="tg"><\/span><\/summary><div class="pre">■ 항공 수하물 안내/, '참고 사항은 상품정보 표 아래 접힌 상자');
  assert.ok(!/<th>참고 사항<\/th>/.test(v), '열람 조각에서는 참고 사항 표 행이 없다');
  const css = v.match(/<style>([\s\S]*?)<\/style>/)[1].split('\n');
  assert.ok(css.every(l => !l || l.startsWith('.doc') || l.startsWith('@')), 'body·* 규칙 없이 전부 .doc 아래: ' + css.find(l => l && !l.startsWith('.doc') && !l.startsWith('@')));
  for (const t of [c.productName, c.period, d.flightOut, c.total.toLocaleString('en-US'), '<div class="tw wide"><table class="gd">']) assert.ok(v.includes(t), '내용 그대로: ' + t);
  const plain = N.buildHtml(d);
  assert.ok(!/<details|data-kind|\.tg\{/.test(plain) && /<!doctype html>/.test(plain) && /<h2>참고 사항<\/h2>|<th>참고 사항<\/th>/.test(plain), '미리보기·JPG 용 문서는 접는 상자 없이 그대로');
  assert.match(plain, /<h2>취소및환불정보<\/h2><div class="pre">/);
});

test('JPG 두 장(2026-10-07 · Min) — 1페이지(요금·일정·항공·숙박·미팅·안내 사항 · 참고·취소·유의 없음 · ※ 별도 안내문) · 2페이지(「안 내 사 항」 · 문서·고객명·여행기간 · 참고 사항·취소·유의) · 전체 문서는 그대로', () => {
  const d = Object.assign(sample(), { memo: '공항 미팅 장소는 3번 출구' });
  const core = N.buildHtml(d, { page: 'core', logoSrc: 'data:image/svg+xml;base64,PHN2Zy8+' });
  for (const s of ['확 정 서', '<h2>여행정보</h2>', '<h2>요금안내</h2>', '>7,660,000<', '하나은행 109-890042-62004', '<h2>상품정보</h2>', '숙박비, 라운딩비(1일 18홀)', '캐디피+캐디팁, 개인비용', '<h2>항공정보</h2>', 'KE427', '<h2>숙박정보</h2>', '<h2>상세일정</h2>', '<h2>미팅장소및시간</h2>', '<h2>안내 사항</h2>', '공항 미팅 장소는 3번 출구',
    '<div class="more">※ 참고 사항 · 취소 및 환불 규정 · 유의사항은 별도 안내문에서 확인해 주세요.</div>', 'class="ft"', '<title>확정서 1페이지 24-0001</title>']) assert.ok(core.includes(s), '1페이지에 없다: ' + s);
  for (const s of ['참고 사항</th>', '<h2>참고 사항</h2>', '취소및환불정보', '<h2>유의사항</h2>', '캐디피+캐디팁 비용', 'imigresen-online', '국외여행 표준약관', '환율 변동에 따른', '안 내 사 항']) assert.ok(!core.includes(s), '1페이지에 있으면 안 된다: ' + s);
  const notes = N.buildHtml(d, { page: 'notes' });
  for (const s of ['<b>안 내 사 항</b>', '확정서 안내 · 발행', '<th>발신</th>', '<th>문서</th><td>확정서 · 행사번호 24-0001</td>', '<th>고객명/인원</th><td>홍길동 님 / 4명</td>', '<th>여행기간</th>', '<h2>참고 사항</h2><div class="pre">■ 항공 수하물 안내', '캐디피+캐디팁 비용', 'imigresen-online',
    '<h2>취소및환불정보</h2>', '국외여행 표준약관', '<h2>유의사항</h2>', '환율 변동에 따른 추가 청구나 차액 정산은 없습니다', 'class="ft"', '<title>확정서 2페이지 24-0001</title>']) assert.ok(notes.includes(s), '2페이지에 없다: ' + s);
  for (const s of ['확 정 서', '<h2>여행정보</h2>', '<h2>요금안내</h2>', '7,660,000', '<h2>상품정보</h2>', '<h2>항공정보</h2>', 'KE427', '<h2>숙박정보</h2>', '<h2>상세일정</h2>', '공항 미팅 장소는 3번 출구', 'class="more"']) assert.ok(!notes.includes(s), '2페이지에 있으면 안 된다: ' + s);
  const qn = N.buildHtml(Object.assign(sample(), { kind: 'quote' }), { page: 'notes' });
  assert.ok(qn.includes('견적서 안내 · 발행') && qn.includes('본 견적은 발행일 기준'), '견적서 2페이지는 견적서 첫 줄');
  const vc = N.buildHtml(d, { page: 'core', view: true });
  assert.ok(!/<details|data-kind/.test(vc) && /<!doctype html>/.test(vc), 'page 가 있으면 view 는 무시(이미지는 접지 않는다)');
  const full = N.buildHtml(d);
  assert.ok(full.includes('<th>참고 사항</th>') && full.includes('<h2>취소및환불정보</h2>') && full.includes('<h2>유의사항</h2>') && !full.includes('class="more"') && !full.includes('안 내 사 항') && !/<th>문서<\/th>/.test(full), '전체 문서(미리보기 · 링크 · 인쇄)는 그대로');
  assert.ok(!/class="more"|안 내 사 항/.test(N.buildHtml(d, { view: true })), '열람 조각도 그대로');
  assert.deepEqual(N.PAGE_LABEL, { core: '1페이지', notes: '2페이지' });
  assert.ok(N.buildHtml(d, { page: 'bogus' }).includes('<th>참고 사항</th>'), '모르는 page 값은 전체 문서');
  for (const h of [core, notes]) assert.ok(!/undefined|NaN/.test(h));
});

test('상세일정 묶기(2026-10-07 · Min) — 1일차 · 귀국일 전날 · 귀국일은 따로, 그 사이 같은 체류일은 한 행 · 내용이 다른 날은 안 묶인다', () => {
  const d = Object.assign(sample(), { dep: '2027-03-10', ret: '2027-03-25' });
  const c = N.calc(d); assert.equal(c.stay, '14박 16일');
  const g = N.groupItinerary(N.itinerary(d, c));
  assert.deepEqual(g.map(r => [r.day, r.dayTo, r.count]), [[1, 1, 1], [2, 14, 13], [15, 15, 1], [16, 16, 1]]);
  for (const h of [N.buildHtml(d), N.buildHtml(d, { view: true }), N.buildHtml(d, { page: 'core' })]) {
    assert.equal((h.match(/<td class="d">/g) || []).length, 4, '일정표 행 4개');
    assert.ok(h.includes('2 ~ 14일차') && h.includes('2027.03.11 (목)<br>~ 2027.03.23 (화)<br>13일간 동일 일정') && h.includes('15일차') && h.includes('16일차') && !h.includes('>3일차'), '묶인 행 표기');
  }
  const d2 = Object.assign(sample(), { itin: '출발\n라운딩 A\n라운딩 B\n출국\n귀국' });
  assert.equal(N.groupItinerary(N.itinerary(d2, N.calc(d2))).length, 5, '날마다 다른 직접 입력 일정은 안 묶인다');
  const g3 = N.groupItinerary(N.itinerary(sample(), N.calc(sample())));
  assert.deepEqual(g3.map(r => [r.day, r.dayTo]), [[1, 1], [2, 3], [4, 4], [5, 5]], '3박 5일도 2~3일차가 한 행');
  assert.ok(N.buildHtml(sample()).includes('2 ~ 3일차') && N.buildHtml(sample()).includes('2일간 동일 일정'));
  assert.deepEqual(N.groupItinerary([]), []);
});

test('받는 분 — 동행 칸의 「이름 번호」를 읽고 · 대표자+동행 목록 · 알림톡·문자·내역·수신자는 받는 분 성함 · 문서에는 이름만', () => {
  const d = Object.assign(sample(), { companions: '김영희 010-2222-3333 · 이수진, 박철수(01033334444); 최민호 010 4444 5555' });
  assert.deepEqual(N.companionsOf(d), [{ name: '김영희', phone: '01022223333' }, { name: '이수진', phone: '' }, { name: '박철수', phone: '01033334444' }, { name: '최민호', phone: '01044445555' }]);
  assert.deepEqual(N.companionsOf({ companions: '' }), []); assert.deepEqual(N.companionsOf({}), []);
  const rs = N.recipientsOf(d);
  assert.deepEqual(rs.map(r => [r.key, r.role, r.name, r.phone]), [['rep', '대표자', '홍길동', '01012345678'], ['c0', '동행', '김영희', '01022223333'], ['c1', '동행', '이수진', ''], ['c2', '동행', '박철수', '01033334444'], ['c3', '동행', '최민호', '01044445555']]);
  assert.match(N.alimtalk(d, null, rs[1]), /^\[메리트투어\] 김영희님 확정서 안내\n/);
  assert.match(N.alimtalk(d), /^\[메리트투어\] 홍길동님 확정서 안내\n/, '받는 분을 안 주면 대표자');
  assert.match(N.smsText(d, 'https://x/y', rs[2]), /^\[메리트투어\] 이수진님 확정서 안내\n/);
  const r = N.recipient(d, 'https://x/y', rs[1]); assert.equal(r.name, '김영희'); assert.equal(r.phone, '01022223333'); assert.equal(r.link, 'https://x/y');
  const e = N.sendEntry(d, 'alimtalk', { by: '직원', link: 'https://x/y', to: rs[1] });
  assert.equal(e.to, '01022223333'); assert.equal(e.name, '김영희'); assert.equal(e.role, '동행'); assert.match(e.message, /^\[메리트투어\] 김영희님/);
  assert.equal(N.sendEntry(d, 'kakao', {}).name, '홍길동', '받는 분을 안 주면 대표자');
  const html = N.buildHtml(d);
  assert.ok(html.includes('홍길동 님 / 4명 (성인 4) · 김영희 · 이수진 · 박철수 · 최민호'), '문서에는 이름만');
  assert.ok(!/2222|3333|4444|5555/.test(html), '동행 번호는 문서에 찍지 않는다');
});

test('말레이시아항공 — 엠클릭 예약 화면의 편(MH067 11:05→16:45 당일 · MH066 23:15→06:30 다음 날) · 10박 12일 · 상품명 꼬리 · 화면 선택지', () => {
  const a = N.AIRLINES['말레이시아항공'];
  assert.deepEqual([a.out, a.outDep, a.outArr, a.inn, a.inDep, a.inArr], ['MH067', '11:05', '16:45', 'MH066', '23:15', '06:30']);
  const d = Object.assign(sample(), { airline: '말레이시아항공', flightOut: a.out, flightOutDep: a.outDep, flightOutArr: a.outArr, flightIn: a.inn, flightInDep: a.inDep, flightInArr: a.inArr, dep: '2026-01-11', ret: '2026-01-22' });
  const c = N.calc(d);
  assert.equal(c.stay, '10박 12일'); assert.equal(c.productName, '[10박 12일] 닐라이스프링스CC 골프 투어 - 말레이시아항공');
  const f = N.flights(d, c);
  assert.deepEqual([f[0].airline, f[0].no, f[0].depDate, f[0].depTime, f[0].arrDate, f[0].arrTime, f[0].arrNote], ['말레이시아항공', 'MH067', '2026-01-11', '11:05', '2026-01-11', '16:45', '']);
  assert.deepEqual([f[1].no, f[1].depDate, f[1].depTime, f[1].depNote, f[1].arrDate, f[1].arrTime], ['MH066', '2026-01-21', '23:15', '1일전출발', '2026-01-22', '06:30']);
  const it = N.itinerary(d, c);
  assert.equal(it.length, 12); assert.equal(it[0].lines[0], '인천국제공항 출국장, 말레이시아항공 카운터 개별수속'); assert.match(it[10].lines[it[10].lines.length - 1], /MH066 23:15/); assert.equal(it[11].lines[0], '인천국제공항 도착 (06:30)');
  assert.match(read('tools/nilai/index.html'), /<option value="말레이시아항공">말레이시아항공<\/option><option value="">직접 입력<\/option>/, '항공사 선택지(직접 입력 앞)');
});

test('출발지·도착지 입력(2026-10-08 · Min 「출발지, 도착지도 항공편처럼 수정할 수 있게」) — 기본 ICN/KUL · 코드별 이름으로 일정표 · 빈 값·옛 문서는 기본값 · 화면 칸', () => {
  const b = N.blank('quote');
  assert.deepEqual([b.flightOutFrom, b.flightOutTo, b.flightInFrom, b.flightInTo], ['ICN', 'KUL', 'KUL', 'ICN']);
  assert.equal(N.AIRPORTS.PUS, '김해국제공항');
  const d = Object.assign(sample(), { flightOutFrom: 'pus', flightOutTo: 'kul ', flightInFrom: 'KUL', flightInTo: 'PUS' });
  const f = N.flights(d);
  assert.deepEqual([f[0].from, f[0].to, f[1].from, f[1].to], ['PUS', 'KUL', 'KUL', 'PUS'], '소문자·공백도 코드로');
  const it = N.itinerary(d), all = it.map(r => r.lines.join(' / ')).join(' | ');
  assert.equal(it[0].lines[0], '김해국제공항 출국장, 대한항공 카운터 개별수속', '2터미널은 대한항공 + 인천일 때만');
  assert.match(all, /쿠알라룸푸르공항 도착/); assert.match(all, /쿠알라룸푸르 국제공항에서 김해국제공항으로 출발/); assert.match(it[it.length - 1].lines[0], /^김해국제공항 도착/);
  const old = sample(); delete old.flightOutFrom; delete old.flightOutTo; delete old.flightInFrom; delete old.flightInTo;
  assert.deepEqual(N.flights(old).map(x => x.from + '>' + x.to), ['ICN>KUL', 'KUL>ICN'], '옛 문서(칸 없음)는 기본값');
  assert.deepEqual(N.flights(Object.assign(sample(), { flightOutFrom: '', flightOutTo: ' ', flightInFrom: '', flightInTo: '' })).map(x => x.from + '>' + x.to), ['ICN>KUL', 'KUL>ICN'], '비우면 기본값');
  const itOld = N.itinerary(old), allOld = itOld.map(r => r.lines.join(' / ')).join(' | ');
  assert.equal(itOld[0].lines[0], '인천국제공항 2터미널 출국장, 대한항공 카운터 개별수속'); assert.match(allOld, /쿠알라룸푸르공항 도착/); assert.match(allOld, /쿠알라룸푸르 국제공항에서 인천국제공항으로 출발/); assert.match(itOld[itOld.length - 1].lines[0], /^인천국제공항 도착/);
  const unk = N.itinerary(Object.assign(sample(), { flightOutFrom: 'NRT', flightInTo: 'NRT' })), allUnk = unk.map(r => r.lines.join(' / ')).join(' | ');
  assert.equal(unk[0].lines[0], 'NRT 출국장, 대한항공 카운터 개별수속', '모르는 코드는 적은 그대로'); assert.match(allUnk, /쿠알라룸푸르 국제공항에서 NRT로 출발/); assert.match(unk[unk.length - 1].lines[0], /^NRT 도착/);
  const page = read('tools/nilai/index.html');
  assert.match(page, /data-k="flightOut" placeholder="KE427"><input type="text" class="iata" data-k="flightOutFrom" placeholder="ICN"/, '출발편 출발지 칸이 항공편 옆에');
  assert.match(page, /class="iata" data-k="flightInTo" placeholder="ICN"/, '도착편 도착지 칸');
  assert.ok(!/<div class="c">ICN<\/div>|<div class="c">KUL<\/div>/.test(page), '고정 글자 칸이 남아 있다');
});
