/* ════════════════════════════════════════════════════════════════
   리조트 이름표와 「비어 있는 핵심 칸」 판정  (shared/resorts.js)

   홈의 「확인할 리조트」와 상단 바 통합 검색이 읽는다. 원본은 tools/resortinfo/ 의
   RESORTS · GROUPS(core:true) 이고 여기는 그 사본이다 — 한쪽만 고치면
   tests/shell.test.mjs 가 알려 준다. 판정 규칙도 그 화면의 missingOf · checkOf 와 같다.
   ════════════════════════════════════════════════════════════════ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MT_RESORTS = root.MT_RESORTS || factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var LIST = [
    { key: 'yamanami_golf', name: '야마나미 호텔', region: '구마모토' },
    { key: 'yamanami_bessou', name: '아소 프레스티지', region: '구마모토' },
    { key: 'yamanami_dome', name: '돔스테이', region: '구마모토' },
    { key: 'yamanami_hinoki_cabin', name: '히노키 스테이', region: '구마모토' },
    { key: 'yamanami_hinoki_family', name: '소보 테라스', region: '구마모토' },
    { key: 'kuzu', name: '쿠쥬 프라이빗 타운', region: '구마모토' },
    { key: 'ganji', name: '간지호텔', region: '구마모토' },
    { key: 'shizu', name: '시즈노야도 료칸', region: '구마모토' },
    { key: 'trial', name: '아소 트라이얼 리조트', region: '구마모토' },
    { key: 'fourteen_golf', name: '포틴힐즈CC 호텔', region: '나고야' },
    { key: 'fourteen_caravan', name: '포틴힐즈CC 카라반', region: '나고야' },
    { key: 'akiba', name: '아키바 리조트', region: '벳푸' },
    { key: 'mutsuki', name: '무츠키 료칸', region: '벳푸' },
    { key: 'shirosato', name: '시로사토CC', region: '이바라키' },
    { key: 'fukuroda', name: '후쿠로다노타키CC 호텔', region: '이바라키' },
    { key: 'sugadaira_onsen', name: '스가다이라 고원 온천호텔', region: '나가노' },
    { key: 'sugadaira_mansion', name: '스가다이라 맨션', region: '나가노' },
    { key: 'miyazaki', name: '미야자키 국제공항CC 상품', region: '미야자키' },
    { key: 'miyazaki_city', name: '미야자키 시내 상품', region: '미야자키' },
    { key: 'kumamoto_city', name: '구마모토 시내 상품 호텔', region: '구마모토' },
    { key: 'nilai', name: '닐라이스프링스 리조트', region: '쿠알라룸푸르' },
    { key: '_common', name: '전 리조트 공통', region: '공통' }
  ];
  var CORE = [{ k: 'staff', l: '담당 직원', po: true }, { k: 'entry_address', l: '영문 주소' }, { k: 'flight_out', l: '지정 출국편', po: true }, { k: 'flight_in', l: '지정 귀국편', po: true }, { k: 'baggage_group', l: '수하물 (그룹 좌석)', po: true }];
  var STALE_DAYS = 90;

  function missing(key, data) {
    var items = (data && data.items) || {}, origins = (data && data.origins && data.origins.length) ? data.origins : ['icn', 'pus'];
    return CORE.filter(function (it) {
      if (it.k === 'entry_address' && key === 'nilai') return false;
      var v = items[it.k];
      if (it.po) return origins.some(function (o) { return !(v && typeof v === 'object' && String(v[o] || '').trim()); });
      return !String(v || '').trim();
    }).map(function (it) { return it.l; });
  }
  /* 마지막 확인 뒤 지난 날수. 적힌 적이 없으면 null */
  function checkedDays(data, today) {
    var d = String((data && data.items && data.items.checked_at) || '');
    return /^\d{4}-\d{2}-\d{2}$/.test(d) ? Math.round((Date.parse(today) - Date.parse(d)) / 864e5) : null;
  }
  /* 손봐야 할 리조트 — 빈칸이 있거나, 확인한 적이 없거나, 90일이 지났다. 2027년에 운영하지 않는 곳과 공통 행은 뺀다. */
  function todo(rows, today) {
    return LIST.filter(function (r) { return r.key !== '_common'; }).map(function (r) {
      var data = rows[r.key] && rows[r.key].data;
      if (data && data.items && data.items.bookable === 'X') return null;
      var m = missing(r.key, data), days = checkedDays(data, today);
      if (!m.length && days !== null && days <= STALE_DAYS) return null;
      return { key: r.key, name: r.name, region: r.region, missing: m, days: days };
    }).filter(Boolean).sort(function (a, b) { return b.missing.length - a.missing.length || (b.days === null ? 1e6 : b.days) - (a.days === null ? 1e6 : a.days); });
  }
  return { LIST: LIST, CORE: CORE, STALE_DAYS: STALE_DAYS, missing: missing, checkedDays: checkedDays, todo: todo };
});
