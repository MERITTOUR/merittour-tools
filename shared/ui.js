/* ════════════════════════════════════════════════════════════════
   MERITTOUR 사내 도구함 — 공통 화면 부품  (shared/ui.js)

   모든 화면이 여기 것만 쓴다(모양은 shared/core.css).
     MT_UI.icon('search')            선 아이콘 SVG 글자열(Lucide 모양 · 외부에서 불러오지 않는다)
     MT_UI.toast('저장했습니다')      잠깐 뜨는 안내. 둘째 값 'warn' 이면 확인이 필요한 안내
     MT_UI.notice('…')               alert 자리. 한 줄이면 토스트, 여러 줄이면 창
     await MT_UI.confirm('…')        확인 창 → true / false
     await MT_UI.prompt('…', '기본')  입력 창 → 글자열 / null(취소)

   브라우저 기본 alert·confirm·prompt 는 쓰지 않는다. 저장하지 않고 나갈 때의
   브라우저 확인(beforeunload)만 그대로 둔다 — 그 자리는 화면이 대신할 수 없다.
   ════════════════════════════════════════════════════════════════ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MT_UI = root.MT_UI || factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var P = {
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9v11a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9"/><path d="M10 21v-6h4v6"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    panel: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    'chevron-down': '<path d="m6 9 6 6 6-6"/>',
    'chevron-up': '<path d="m6 15 6-6 6 6"/>',
    'chevron-right': '<path d="m9 6 6 6-6 6"/>',
    'chevron-left': '<path d="m15 6-6 6 6 6"/>',
    'arrow-left': '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    alert: '<path d="M12 4 2.8 19.5h18.4z"/><path d="M12 10v4M12 17h.01"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
    history: '<path d="M4 12a8 8 0 1 0 2.6-5.9L4 8.5"/><path d="M4 4v4.5h4.5M12 8v4.5l3 1.5"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14-4.5L4 8.5M4 4v4.5h4.5M4 13a8 8 0 0 0 14 4.5l2-2M20 20v-4.5h-4.5"/>',
    undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
    upload: '<path d="M12 16V4M7 9l5-5 5 5M4 16v3a1.5 1.5 0 0 0 1.5 1.5h13A1.5 1.5 0 0 0 20 19v-3"/>',
    download: '<path d="M12 4v12M7 11l5 5 5-5M4 16v3a1.5 1.5 0 0 0 1.5 1.5h13A1.5 1.5 0 0 0 20 19v-3"/>',
    copy: '<rect x="8.5" y="8.5" width="12" height="12" rx="2"/><path d="M15.5 8.5v-3a2 2 0 0 0-2-2h-8a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h3"/>',
    edit: '<path d="M4 20h4L19.5 8.5l-4-4L4 16z"/><path d="m13 7 4 4"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 7 8.5 6 8.5-6"/>',
    send: '<path d="M21 3 10 14M21 3l-7 18-4-7-7-4z"/>',
    message: '<path d="M4 5h16v11H9l-5 4z"/>',
    ticket: '<path d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4z"/><path d="M14 6v12"/>',
    plane: '<path d="M10.5 13.5 3 11l1.5-1.5 7 .5L16.5 5a2 2 0 0 1 2.8 2.800L14.5 12.500l.5 7L13.5 21z"/>',
    bed: '<path d="M3 6v13M3 15h18v4M21 15v-2.500a3 3 0 0 0-3-3h-7V15"/><circle cx="7" cy="11.5" r="1.8"/>',
    grid: '<rect x="4" y="4" width="7" height="7" rx="1.2"/><rect x="13" y="4" width="7" height="7" rx="1.2"/><rect x="4" y="13" width="7" height="7" rx="1.2"/><rect x="13" y="13" width="7" height="7" rx="1.2"/>',
    list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
    columns: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M9.2 4.500v15M14.8 4.500v15"/>',
    filter: '<path d="M4 5h16l-6.2 7.500V19l-3.6-2v-4.500z"/>',
    chart: '<path d="M4 20V4M4 20h16"/><path d="M8.5 16v-4M13 16V8M17.5 16v-6"/>',
    trend: '<path d="m4 16 5-5 4 4 7-8"/><path d="M15 7h5v5"/>',
    cart: '<path d="M4 16V9h9l3 4h4v3"/><path d="M4 9V6h8v3"/><circle cx="7.5" cy="17" r="2"/><circle cx="16.5" cy="17" r="2"/><path d="M9.5 17h5"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3.500v2.300M12 18.200v2.300M3.5 12h2.300M18.2 12h2.300M6 6l1.6 1.600M16.4 16.4 18 18M18 6l-1.6 1.600M7.6 16.4 6 18"/>',
    image: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="m5 18 5-4.5 3 2.5 3-3 4.5 4"/>',
    link: '<path d="M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.7-5.700L12 7"/><path d="M14 10a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.7 5.700L12 17"/>',
    external: '<path d="M14 4h6v6M20 4l-9 9M18 14v4.500a1.5 1.5 0 0 1-1.5 1.500h-11A1.5 1.5 0 0 1 4 18.500v-11A1.5 1.5 0 0 1 5.5 6H10"/>',
    file: '<path d="M6 3h8l5 5v13H6z"/><path d="M14 3v5h5M9 13h7M9 17h5"/>',
    folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2.2 2.500H19a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    book: '<path d="M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2z"/><path d="M5 18a2 2 0 0 1 2-2h12M9 8h6"/>',
    won: '<circle cx="12" cy="12" r="9"/><path d="m7.5 9 2 6.500L12 9.500l2.5 6L16.5 9M7 12h10"/>',
    calc: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8.5 7.500h7M8.5 12h.01M12 12h.01M15.5 12h.01M8.5 16h.01M12 16h.01M15.5 16h.01"/>',
    shield: '<path d="M12 3 5 6v5.500c0 4.3 2.9 7.7 7 9.5 4.1-1.8 7-5.2 7-9.500V6z"/><path d="m9 12 2.2 2.200L15.2 10"/>',
    users: '<circle cx="9" cy="8.5" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 5.300a3.5 3.5 0 0 1 0 6.400M18 14.500a6.5 6.5 0 0 1 3.5 5.5"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4.5 21a7.5 7.5 0 0 1 15 0"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.400M18.4 5.6 17 7M7 17l-1.4 1.4"/>',
    flag: '<path d="M6 21V4h11l-2 4 2 4H6"/>',
    bus: '<rect x="4" y="5" width="16" height="12" rx="2"/><path d="M4 11h16M8 17v2.500M16 17v2.500M12 5v6"/>',
    meal: '<path d="M7 3v7a2 2 0 0 0 4 0V3M9 12v9M17 3c-2 1.5-3 4-3 7v3h3m0-10v18"/>',
    star: '<path d="m12 4 2.5 5.2 5.7.8-4.1 4 1 5.700L12 17l-5.1 2.7 1-5.7-4.1-4 5.7-.8z"/>',
    pin: '<path d="M9 4h6l-1 6 3.5 3.500h-11L10 10zM12 13.500V21"/>',
    phone: '<path d="M6 4h3.500l1.5 4.5-2 1.500a12 12 0 0 0 5 5l1.5-2 4.5 1.500V18a2 2 0 0 1-2.2 2A15.5 15.5 0 0 1 4 6.2 2 2 0 0 1 6 4z"/>',
    bank: '<path d="M4 10h16L12 4zM5 20h14M7 10v7M12 10v7M17 10v7"/>',
    id: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="11" r="2"/><path d="M5.5 16a3 3 0 0 1 6 0M14.5 10H18M14.5 14H18"/>',
    inbox: '<path d="M4 13 6.5 5h11L20 13v6H4z"/><path d="M4 13h4.500l1 2.500h5l1-2.500H20"/>',
    sort: '<path d="m8 10 4-4 4 4M8 14l4 4 4-4"/>',
    play: '<path d="M7 5v14l11-7z"/>', pause: '<path d="M8 5v14M16 5v14"/>'
  };

  function icon(name, cls) {
    return '<svg class="mt-ic' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (P[name] || P.info) + '</svg>';
  }

  /* ── 토스트 ── */
  function toast(msg, kind, ms) {
    var host = document.querySelector('.mt-toast-host');
    if (!host) {
      host = document.createElement('div'); host.className = 'mt-toast-host'; host.setAttribute('role', 'status');
      document.body.appendChild(host);
    }
    /* 같은 글이 이미 떠 있으면 쌓지 않는다 */
    var last = host.lastElementChild;
    if (last && last.textContent === String(msg)) last.remove();
    var t = document.createElement('div');
    t.className = 'mt-toast' + (kind === 'warn' || kind === 'error' ? ' warn' : '');
    t.textContent = String(msg);
    host.appendChild(t);
    setTimeout(function () { t.classList.add('show'); }, 10);
    setTimeout(function () { t.classList.remove('show'); setTimeout(function () { t.remove(); }, 250); },
      ms || (kind ? 3600 : 2200));
  }

  /* ── 창 ── <dialog> 하나를 만들어 쓰고 닫히면 지운다. Esc 는 취소, Enter 는 확인(기본 단추에 초점). */
  function open(opts) {
    return new Promise(function (resolve) {
      var d = document.createElement('dialog'); d.className = 'mt-dialog'; d.setAttribute('aria-label', opts.label || '확인');
      var text = String(opts.text == null ? '' : opts.text), cut = text.indexOf('\n');
      var bd = document.createElement('div'); bd.className = 'bd';
      var lead = document.createElement('div'); lead.className = 'lead'; lead.textContent = cut < 0 ? text : text.slice(0, cut); bd.appendChild(lead);
      var rest = cut < 0 ? '' : text.slice(cut).trim();
      if (rest) { var r = document.createElement('div'); r.className = 'rest'; r.textContent = rest; bd.appendChild(r); }
      var input = null;
      if (opts.input) {
        input = document.createElement('input'); input.className = 'mt-input'; input.type = opts.input; input.value = opts.value || '';
        if (opts.input === 'password') input.autocomplete = 'new-password';
        input.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); done(input.value); } });
        bd.appendChild(input);
      }
      var ft = document.createElement('div'); ft.className = 'ft';
      function btn(label, primary, val) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'mt-btn' + (primary ? ' mt-btn-primary' : ''); b.textContent = label;
        b.addEventListener('click', function () { done(typeof val === 'function' ? val() : val); });
        ft.appendChild(b); return b;
      }
      if (opts.cancel !== undefined) btn(opts.cancelLabel || '취소', false, opts.cancel);
      var ok = btn(opts.okLabel || '확인', true, function () { return input ? input.value : true; });
      d.appendChild(bd); d.appendChild(ft); document.body.appendChild(d);
      var settled = false;
      function done(v) { if (settled) return; settled = true; try { d.close(); } catch (e) {} d.remove(); resolve(v); }
      d.addEventListener('cancel', function (e) { e.preventDefault(); done(opts.cancel === undefined ? true : opts.cancel); });
      /* 뒤 화면의 단축키(Esc 로 다른 창 닫기 등)가 같이 듣지 않게 한다 */
      d.addEventListener('keydown', function (e) { e.stopPropagation(); });
      if (typeof d.showModal === 'function') d.showModal(); else d.setAttribute('open', '');
      (input || ok).focus(); if (input) input.select();
    });
  }
  function alert_(text) { return open({ text: text, label: '안내' }); }
  function confirm_(text, opts) { opts = opts || {}; return open({ text: text, cancel: false, okLabel: opts.ok, cancelLabel: opts.cancel }); }
  function prompt_(text, value, opts) { opts = opts || {}; return open({ text: text, value: value, input: opts.type || 'text', cancel: null, okLabel: opts.ok, label: '입력' }); }
  /* alert 가 있던 자리 — 짧은 한 줄은 토스트로 지나가고, 읽을 것이 있으면 창으로 멈춘다 */
  function notice(text) {
    text = String(text == null ? '' : text);
    if (text.indexOf('\n') < 0 && text.length <= 60) { toast(text, 'warn'); return Promise.resolve(true); }
    return alert_(text);
  }

  return { icon: icon, ICONS: Object.keys(P), toast: toast, notice: notice, alert: alert_, confirm: confirm_, prompt: prompt_ };
});
