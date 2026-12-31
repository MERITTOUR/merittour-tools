/* ════════════════════════════════════════════════════════════════
   MERITTOUR 사내 도구함 — 공통 껍데기  (shared/shell.js)

   왼쪽 메뉴와 상단 바는 이 파일 하나가 전 화면에 그린다. 화면마다 메뉴를 따로 만들지 않는다.
   부르는 것은 guard.js — 화면의 guard.js 줄에 data-shell="메뉴 키" 를 적으면 로그인 확인 뒤에 그린다.
     <script src="../../shared/guard.js" data-section="weather" data-shell="weather"></script>

   메뉴를 더하거나 옮길 때는 아래 MENU 만 고친다. 홈의 즐겨찾기·검색도 같은 표를 읽는다.
     sec   섹션 키 — 권한이 없으면 숨긴다(access.js canReadArea · 규칙은 거기 하나다)
     role  역할로만 여는 화면(권한 관리)
     tab   통합 업무 허브 안의 화면 이름. 그 화면은 guard.js 의 data-wip 때문에 마스터만 들어가므로
           메뉴도 마스터에게만 보인다. 담당자에게 열 때는 그 줄의 data-wip 과 여기 HUB_WIP 를 함께 뗀다.
     soon  아직 다듬는 화면 — 흐리게 보이지만 들어갈 수는 있다
   숨기는 것은 표시일 뿐이다. 막는 일은 언제나 guard.js 와 서버 정책이 한다.
   ════════════════════════════════════════════════════════════════ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MT_SHELL = root.MT_SHELL || factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var HUB = 'tools/dashboard/', HUB_WIP = true;
  function hub(tab, label, icon, soon) { return { key: 'hub-' + tab, label: label, icon: icon, path: HUB + '#' + tab, sec: 'dashboard', tab: tab, soon: !!soon }; }
  var MENU = [
    { id: 'home', items: [{ key: 'home', label: '홈', icon: 'home', path: 'sales/' }] },
    { id: 'sales', title: '영업 도구', items: [
      { key: 'imgtoolkit', label: '이미지 툴킷', icon: 'image', path: 'tools/imgtoolkit/', sec: 'imgtoolkit', desc: '엠클릭에 올릴 사진 줄이기 · WebP 변환' },
      { key: 'weather', label: '리조트 날씨', icon: 'sun', path: 'tools/weather/', sec: 'weather', desc: '리조트별 3시간 예보 · 손님 안내문 복사' },
      { key: 'insurance', label: '보험코드매칭', icon: 'shield', path: 'tools/insurance/', sec: 'insurance', desc: '보험사 PDF와 예약 엑셀로 보험료 맞추기' }] },
    { id: 'booking', title: '예약 · 블록', items: [
      hub('upload', '자료 불러오기', 'upload'), hub('booking', '예약 관리', 'list'), hub('block', '호텔 블록', 'grid'),
      hub('audit', '데이터 검수', 'check'), hub('air', '항공 정보', 'plane'),
      hub('insurance', '보험 정보', 'shield', 1), hub('transfer', '송영 정보', 'bus', 1), hub('accom', '숙소 정보', 'bed', 1),
      hub('golf', '골프 정보', 'flag', 1), hub('dinner', '식사 정보', 'meal', 1)] },
    { id: 'money', title: '요금 · 정산', items: [
      hub('resort', '리조트 마스터', 'gear'), hub('verify', '요금 관리', 'won'), hub('stats', '담당 상품 통계', 'chart'), hub('settle', '정산', 'calc', 1)] },
    { id: 'docs', title: '문서', items: [
      { key: 'nilai', label: '닐라이 견적·확정서', icon: 'file', path: 'tools/nilai/', sec: 'nilai', desc: '견적서·확정서 만들고 알림톡 보내기' },
      { key: 'entry', label: '일본 입국 안내 문안', icon: 'message', path: 'tools/entry/', sec: 'resortinfo', desc: '입국 신고용 숙소 정보가 든 손님 안내 글' },
      hub('doc', '확정서 생성', 'ticket', 1)] },
    { id: 'library', title: '자료실', items: [
      { key: 'resortinfo', label: '리조트 정보', icon: 'pin', path: 'tools/resortinfo/', sec: 'resortinfo', desc: '담당·항공편·식사·요금·유의사항' },
      { key: 'library', label: '가입 서류 자료실', icon: 'folder', path: 'tools/library/', sec: 'library', desc: 'EWRC II · 장기숙박 가입 서류와 작성 방법' },
      { key: 'archive', label: '회원권 버전 이력', icon: 'history', path: 'tools/library/archive/', sec: 'library', desc: '가입 시점별 회원권 조건' }] },
    { id: 'admin', title: '관리', items: [
      { key: 'users', label: '권한 관리', icon: 'users', path: 'admin/users/', role: 'owner', desc: '담당자 역할과 볼 수 있는 화면 · 가입 요청 처리' }] }
  ];
  /* 외부 시스템 — 홈 아래 작은 목록과 검색에만 나온다. 예전처럼 영업 허브 권한(sales)이 있는 계정에만 보인다. */
  var LINKS = [
    { label: '엠클릭 관리자', url: 'https://merit.toursoft.co.kr/erp/login', note: '예약·수배·정산' },
    { label: '웹메일', url: 'https://webmail.merittour.co.kr/intro.php', note: 'golf@merittour.co.kr' },
    { label: '알리고', url: 'https://smartsms.aligo.in/', note: '알림톡·문자 발송' },
    { label: '카카오톡 비즈니스', url: 'https://business.kakao.com/_dxhWus/chats', note: '채널 상담' },
    { label: '항공 블럭 시트', url: 'https://docs.google.com/spreadsheets/d/16QJ5d6KB5g4gnyAqZwyuBRAePf_1gDsnsJfhzp6aqb0/edit?gid=2112156070#gid=2112156070', note: '구글 시트' },
    { label: '옛 리조트 정보 시트', url: 'https://docs.google.com/spreadsheets/d/1s1kUDYPuePUCknlajn_7XwhSrZVZwEBd4ROCmoljb58/edit?gid=481665842#gid=481665842', note: '참고용' },
    { label: '일본 달력', url: 'https://uic.io/ko/calendar/jp/2027/', note: '2027년 공휴일' },
    { label: '2027 예약 안내문', url: 'https://merittour.github.io/2027/', note: '손님용' },
    { label: '명함QR 연결', url: 'https://merittour.github.io/about/', note: '손님용' },
    { label: '예약 홈페이지', url: 'https://www.merittour.co.kr/main', note: '손님용' }
  ];

  function visible(u, it, canRead) {
    if (!u || !u.active) return false;
    if (it.role && it.role.split(',').indexOf(u.role) < 0) return false;
    if (it.sec && !canRead(u, it.sec)) return false;
    if (it.tab && HUB_WIP && u.role !== 'owner') return false;
    return true;
  }
  function menuFor(u, canRead) {
    return MENU.map(function (g) { return { id: g.id, title: g.title, items: g.items.filter(function (it) { return visible(u, it, canRead); }) }; })
      .filter(function (g) { return g.items.length; });
  }
  function find(key) { for (var i = 0; i < MENU.length; i++) for (var j = 0; j < MENU[i].items.length; j++) if (MENU[i].items[j].key === key) return MENU[i].items[j]; return null; }
  function groupOf(key) { for (var i = 0; i < MENU.length; i++) for (var j = 0; j < MENU[i].items.length; j++) if (MENU[i].items[j].key === key) return MENU[i]; return null; }

  /* ── 즐겨찾기 · 최근 사용 — 이 PC 의 브라우저에 계정별로 둔다(메뉴 키만 · 손님 정보는 넣지 않는다) ── */
  var FAV_DEFAULT = ['resortinfo', 'nilai', 'weather', 'entry'];
  function store(name, u) { return 'mt-' + name + ':' + ((u && u.id) || ''); }
  function readList(name, u) { try { var v = JSON.parse(localStorage.getItem(store(name, u))); return Array.isArray(v) ? v.filter(find) : null; } catch (e) { return null; } }
  function writeList(name, u, v) { try { localStorage.setItem(store(name, u), JSON.stringify(v)); } catch (e) {} }
  function favs(u) { return readList('fav', u) || FAV_DEFAULT.slice(); }
  function toggleFav(u, key) {
    var v = favs(u), i = v.indexOf(key);
    if (i < 0) v.push(key); else v.splice(i, 1);
    writeList('fav', u, v); return i < 0;
  }
  function recents(u) { return readList('recent', u) || []; }
  function visit(u, key) {
    if (!key || key === 'home') return;
    writeList('recent', u, [key].concat(recents(u).filter(function (k) { return k !== key; })).slice(0, 8));
  }

  /* ── 그리기 ─────────────────────────────────────────────────── */
  var S = { user: null, base: '', current: '', groups: [] };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ic(n, c) { return window.MT_UI.icon(n, c); }
  function $(id) { return document.getElementById(id); }
  function narrow() { return window.matchMedia('(max-width:900px)').matches; }

  function sideHtml() {
    return '<a class="sb-logo" href="' + S.base + 'sales/" title="홈"><img src="' + S.base + 'assets/logo-merittour-horizontal.svg" alt="MERITTOUR"><b aria-hidden="true">M</b></a>'
      + '<nav class="sb-nav" aria-label="메뉴">' + S.groups.map(function (g) {
        return '<div class="sb-group">' + (g.title ? '<div class="sb-title">' + esc(g.title) + '</div>' : '')
          + g.items.map(function (it) {
            return '<a class="sb-item' + (it.soon ? ' soon' : '') + '" data-key="' + it.key + '" href="' + S.base + it.path + '" title="' + esc(it.label) + (it.soon ? ' · 준비 중인 화면' : '') + '">'
              + ic(it.icon) + '<span>' + esc(it.label) + '</span></a>';
          }).join('') + '</div>';
      }).join('') + '</nav>'
      + '<button type="button" class="sb-fold" id="mtFold">' + ic('panel') + '<span>메뉴 접기</span></button>';
  }
  function topHtml() {
    return '<button type="button" class="tb-menu" id="mtMenuBtn" aria-label="메뉴 열기" aria-expanded="false" aria-controls="mtSide">' + ic('menu') + '</button>'
      + '<div class="tb-where"><span id="mtWhereG"></span><b id="mtWhere"></b><button type="button" class="tb-star" id="mtStar" aria-pressed="false">' + ic('star') + '</button></div>'
      + '<div class="tb-search" role="search"><label for="mtFind">' + ic('search') + '</label>'
      + '<input id="mtFind" type="search" autocomplete="off" placeholder="화면 · 리조트 · 외부 시스템 찾기" aria-label="통합 검색" aria-expanded="false" aria-controls="mtFindList">'
      + '<div class="tb-list" id="mtFindList" hidden></div></div>'
      + '<div class="header-actions"></div>';
  }

  function mark(key) {
    S.current = key;
    var it = find(key), g = groupOf(key), side = $('mtSide'); if (!side) return;
    side.querySelectorAll('.sb-item').forEach(function (a) {
      var on = a.getAttribute('data-key') === key; a.classList.toggle('on', on);
      if (on) { a.setAttribute('aria-current', 'page'); if (a.scrollIntoView) a.scrollIntoView({ block: 'nearest' }); } else a.removeAttribute('aria-current');
    });
    $('mtWhereG').textContent = g && g.title ? g.title : '';
    $('mtWhere').textContent = it ? it.label : document.title;
    var star = $('mtStar'); star.style.display = !it || key === 'home' ? 'none' : '';
    var on = favs(S.user).indexOf(key) >= 0;
    star.classList.toggle('on', on); star.setAttribute('aria-pressed', on ? 'true' : 'false'); star.title = on ? '즐겨찾기에서 빼기' : '즐겨찾기에 넣기'; star.setAttribute('aria-label', star.title);
    visit(S.user, key);
  }

  /* 좁은 화면에서는 접힌 채 시작하고 메뉴 단추로 연다 */
  function drawer(open) {
    document.body.classList.toggle('mt-side-open', open);
    $('mtMenuBtn').setAttribute('aria-expanded', open ? 'true' : 'false');
    $('mtMenuBtn').setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
    if (open) { var a = document.querySelector('#mtSide .sb-item.on') || document.querySelector('#mtSide .sb-item'); if (a) a.focus(); }
  }
  function fold(min, save) {
    document.documentElement.classList.toggle('mt-side-min', min);
    var b = $('mtFold'); b.title = min ? '메뉴 펼치기' : '메뉴 접기'; b.setAttribute('aria-label', b.title); b.setAttribute('aria-expanded', min ? 'false' : 'true');
    if (save) { try { localStorage.setItem('mt-side', min ? 'min' : ''); } catch (e) {} window.dispatchEvent(new Event('resize')); }
  }

  /* ── 통합 검색 ── */
  function norm(s) { return String(s || '').toLowerCase().replace(/\s+/g, ''); }
  function search(q) {
    var n = norm(q), out = []; if (!n) return out;
    S.groups.forEach(function (g) { g.items.forEach(function (it) { if (norm(it.label + (g.title || '') + (it.desc || '')).indexOf(n) >= 0) out.push({ icon: it.icon, label: it.label, note: g.title || '', href: S.base + it.path, tab: it.tab }); }); });
    if (window.MT_RESORTS && S.canRead(S.user, 'resortinfo')) window.MT_RESORTS.LIST.forEach(function (r) {
      if (norm(r.name + r.region).indexOf(n) >= 0) out.push({ icon: 'pin', label: r.name, note: '리조트 정보 · ' + r.region, href: S.base + 'tools/resortinfo/#' + r.key });
    });
    if (S.canRead(S.user, 'sales')) LINKS.forEach(function (l) { if (norm(l.label + l.note).indexOf(n) >= 0) out.push({ icon: 'external', label: l.label, note: l.note, href: l.url, ext: true }); });
    out = out.slice(0, 9);
    if (visible(S.user, find('hub-booking'), S.canRead)) out.push({ icon: 'list', label: '예약 관리에서 「' + q.trim() + '」 찾기', note: '이름 · 행사번호 · 연락처', href: S.base + HUB + '#booking', tab: 'booking', q: q.trim() });
    return out;
  }
  var found = [], cur = 0;
  function drawFound() {
    var box = $('mtFindList'), inp = $('mtFind'), q = inp.value;
    found = search(q); if (cur >= found.length) cur = 0;
    box.hidden = !norm(q); inp.setAttribute('aria-expanded', box.hidden ? 'false' : 'true');
    box.innerHTML = found.length ? found.map(function (f, i) {
      return '<a class="tb-hit' + (i === cur ? ' on' : '') + '" data-i="' + i + '" href="' + esc(f.href) + '"' + (f.ext ? ' target="_blank" rel="noopener"' : '') + '>' + ic(f.icon) + '<b>' + esc(f.label) + '</b><span>' + esc(f.note) + '</span></a>';
    }).join('') : '<div class="tb-none">찾는 화면이 없습니다.</div>';
  }
  function closeFound() { $('mtFindList').hidden = true; $('mtFind').setAttribute('aria-expanded', 'false'); }

  /* 통합 업무 허브 안에서는 화면을 새로 열지 않고 탭만 바꾼다 — 새로 열면 올려 둔 자료가 사라진다 */
  function openTab(tab, q) {
    if (typeof window.gotoSection !== 'function' || !/^hub-/.test(S.page)) return false;
    window.gotoSection(tab);
    if (q && typeof window.bkFindText === 'function') window.bkFindText(q);
    return true;
  }
  /* 찾는 말에는 손님 이름이 들어갈 수 있어 주소에 싣지 않고 이 창에만 잠깐 둔다 */
  function handQuery(q) { try { sessionStorage.setItem('mt-find', q); } catch (e) {} }
  function takeQuery() { try { var q = sessionStorage.getItem('mt-find') || ''; sessionStorage.removeItem('mt-find'); return q; } catch (e) { return ''; } }

  function render(u, opts) {
    if ($('mtSide')) return;
    S.user = u; S.base = opts.base; S.page = opts.current; S.canRead = opts.canRead;
    S.groups = menuFor(u, opts.canRead);
    var side = document.createElement('aside'); side.id = 'mtSide'; side.className = 'mt-side'; side.innerHTML = sideHtml();
    var top = document.createElement('div'); top.id = 'mtTop'; top.className = 'mt-top'; top.innerHTML = topHtml();
    var back = document.createElement('div'); back.className = 'mt-side-back';
    document.body.insertBefore(back, document.body.firstChild); document.body.insertBefore(top, back); document.body.insertBefore(side, top);
    document.body.classList.add('mt-has-shell');
    var min = false; try { min = localStorage.getItem('mt-side') === 'min'; } catch (e) {}
    fold(min, false);

    $('mtFold').addEventListener('click', function () { fold(!document.documentElement.classList.contains('mt-side-min'), true); });
    $('mtMenuBtn').addEventListener('click', function () { drawer(!document.body.classList.contains('mt-side-open')); });
    back.addEventListener('click', function () { drawer(false); });
    side.addEventListener('click', function (e) {
      var a = e.target.closest('.sb-item'); if (!a) return;
      var it = find(a.getAttribute('data-key'));
      if (it && it.tab && !e.ctrlKey && !e.metaKey && !e.shiftKey && openTab(it.tab)) e.preventDefault();
      if (narrow()) drawer(false);
    });
    $('mtStar').addEventListener('click', function () {
      var on = toggleFav(S.user, S.current); mark(S.current); window.MT_UI.toast(on ? '즐겨찾기에 넣었습니다' : '즐겨찾기에서 뺐습니다');
    });
    var inp = $('mtFind'), box = $('mtFindList');
    inp.addEventListener('input', function () { cur = 0; drawFound(); });
    inp.addEventListener('focus', function () { if (norm(inp.value)) drawFound(); });
    inp.addEventListener('keydown', function (e) {
      if (e.isComposing) return;
      if (e.key === 'Escape') { closeFound(); return; }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { if (!found.length) return; e.preventDefault(); cur = (cur + (e.key === 'ArrowDown' ? 1 : found.length - 1)) % found.length; drawFound(); return; }
      if (e.key === 'Enter' && !box.hidden) { var a = box.querySelector('.tb-hit.on'); if (a) { e.preventDefault(); a.click(); } }
    });
    box.addEventListener('click', function (e) {
      var a = e.target.closest('.tb-hit'); if (!a) return;
      var f = found[+a.getAttribute('data-i')]; closeFound(); if (!f) return;
      if (f.tab && openTab(f.tab, f.q)) { e.preventDefault(); inp.value = ''; return; }
      if (f.q) handQuery(f.q);
    });
    document.addEventListener('click', function (e) { if (!e.target.closest('.tb-search')) closeFound(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && document.body.classList.contains('mt-side-open')) { drawer(false); $('mtMenuBtn').focus(); } });
    mark(opts.current);
  }

  return { MENU: MENU, LINKS: LINKS, menuFor: menuFor, visible: visible, find: find, groupOf: groupOf, favs: favs, toggleFav: toggleFav, recents: recents,
    render: render, mark: mark, takeQuery: takeQuery, base: function () { return S.base; } };
});
