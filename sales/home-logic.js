/* 홈 「오늘 처리할 것」 계산 — 화면과 떼어 두어 검사(tests/shell.test.mjs)가 그대로 부른다.
   팀을 세는 규칙은 통합 업무 허브와 같다: 견적·대기·확정·정산만, 취소 제외, 같은 예약이 두 등록분에 있으면 나중에 올린 것. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MT_HOME = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var LIVE = ['견적', '대기', '확정', '정산'];
  function num(v) { var n = Number(String(v || '').replace(/[, ]/g, '')); return isNaN(n) ? 0 : n; }
  function ymd(v) { var m = String(v == null ? '' : v).match(/(\d{4})[.\-\/](\d{1,2})[.\-\/](\d{1,2})/); return m ? m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2) : ''; }
  function days(a, b) { return Math.round((Date.parse(a) - Date.parse(b)) / 864e5); }
  function shift(month, n) { var y = +month.slice(0, 4), m = +month.slice(5, 7) - 1 + n; return new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 7); }
  /* 받아 올 등록분 — 한 파일에 두 달이 들어 있을 수 있어 앞달까지 본다 */
  function periods(today) { var m = today.slice(0, 7); return [shift(m, -1), m, shift(m, 1)]; }
  /* 12/30(수) */
  function md(d) { return d ? (+d.slice(5, 7)) + '/' + (+d.slice(8, 10)) + '(' + '일월화수목금토'.charAt(new Date(d + 'T00:00:00Z').getUTCDay()) + ')' : ''; }

  function teams(regs, today) {
    var best = {}, m = today.slice(0, 7), next = shift(m, 1);
    (regs || []).forEach(function (g) {
      (g.rows || []).forEach(function (r) {
        var seq = String(r['eventSeq'] || '').trim(); if (!seq) return;
        if (!best[seq] || String(g.updatedAt || '') > best[seq].at) best[seq] = { at: String(g.updatedAt || ''), r: r };
      });
    });
    return Object.keys(best).map(function (k) { return best[k].r; }).filter(function (r) { return !r['cancCd'] && LIVE.indexOf(String(r['구분'] || '').trim()) >= 0; })
      .map(function (r) { return { no: String(r['행사번호'] || '').trim(), name: String(r['대표고객'] || '').trim(), dep: ymd(r['출발일자']), pax: num(r['예약']), due: num(r['미수금액']), status: String(r['구분'] || '').trim() }; })
      .filter(function (t) { var p = t.dep.slice(0, 7); return p === m || p === next; });
  }
  function summary(regs, today) {
    var ts = teams(regs, today), byDep = function (a, b) { return a.dep < b.dep ? -1 : a.dep > b.dep ? 1 : 0; };
    ts.forEach(function (t) { t.d = days(t.dep, today); });
    return {
      months: [+today.slice(5, 7), +shift(today.slice(0, 7), 1).slice(5, 7)], total: ts.length,
      due: ts.filter(function (t) { return t.due > 0; }).sort(byDep),
      soon: ts.filter(function (t) { return t.d >= 0 && t.d <= 7; }).sort(byDep),
      updatedAt: (regs || []).map(function (g) { return String(g.updatedAt || ''); }).sort().pop() || ''
    };
  }
  return { periods: periods, md: md, teams: teams, summary: summary, shift: shift };
});
