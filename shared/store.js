/* ════════════════════════════════════════════════════════════════
   MERITTOUR 사내 도구함 — 엠클릭 통합 업로드 데이터 접근  (shared/store.js)

   네트워크·인증·충돌 처리를 여기 한 곳에 모은다. 대시보드·등록 페이지는
   순수 함수만 부르고, REST 세부는 몰라도 되게 한다.

   전제: shared/supabase-config.js → shared/access.js → shared/store.js 순서로 로드.
        모든 요청은 MT_AUTH 의 사용자 토큰으로 나간다(anon 은 서버에서 막혀 있다).

   서버 스키마: supabase/migrations/05_data_registry.sql, 07_data_registry_block.sql
   ════════════════════════════════════════════════════════════════ */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./access.js'));
  else root.MT_STORE = factory(root.MT_AUTH);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (AUTH) {
  'use strict';

  var dep = {
    fetch: (typeof fetch === 'function') ? fetch.bind(null) : null,
    auth:  AUTH,
    config: (typeof MT_SB !== 'undefined') ? MT_SB
            : (typeof globalThis !== 'undefined' && globalThis.MT_SB) ? globalThis.MT_SB
            : { URL: '', ANON_KEY: '' }
  };

  function base() { return String(dep.config.URL || '').replace(/\/+$/, ''); }

  /* PostgREST 호출. 항상 사용자 토큰으로 나간다. */
  function rest(path, opts) {
    opts = opts || {};
    if (!dep.config.URL || !dep.config.ANON_KEY) {
      return Promise.reject(new Error('Supabase 접속 설정이 비어 있습니다. shared/supabase-config.js 를 채워 주세요.'));
    }
    return dep.auth.token().then(function (t) {
      if (!t) throw new Error('로그인이 필요합니다.');
      var h = {
        'apikey': dep.config.ANON_KEY,
        'Authorization': 'Bearer ' + t,
        'Content-Type': 'application/json'
      };
      if (opts.prefer) h['Prefer'] = opts.prefer;
      return dep.fetch(base() + '/rest/v1' + path, {
        method: opts.method || 'GET',
        headers: h,
        body: opts.body ? JSON.stringify(opts.body) : undefined
      });
    }).then(function (r) {
      return r.text().then(function (txt) {
        var j = null;
        try { j = txt ? JSON.parse(txt) : null; } catch (e) { j = null; }
        if (!r.ok) throw restError(r.status, j);
        return j;
      });
    }, function (e) {
      if (e instanceof Error && e.message) throw e;
      throw new Error('네트워크에 연결할 수 없습니다. Supabase 프로젝트가 정지 상태일 수 있습니다.');
    });
  }

  function restError(status, body) {
    var msg = (body && (body.message || body.hint || body.details)) || '';
    var e;
    if (status === 401) e = new Error('로그인이 만료되었습니다. 다시 로그인해 주세요.');
    else if (status === 403 || /permission denied/i.test(msg) || /row-level security/i.test(msg))
      e = new Error('권한이 없습니다. 관리자에게 역할 승인을 요청해 주세요.');
    // 500 은 「정지 상태」가 아니라 서버가 처리하다 실패한 것이다(정책·트리거 오류 등). 서버가 준 문구를
    // 그대로 보여야 원인에 닿는다 — 2026-09-17 정책 무한 재귀(42P17)가 「프로젝트 정지」로 읽혔다.
    else if (status >= 500 && msg) e = new Error('서버에서 처리하지 못했습니다 (HTTP ' + status + ' · ' + msg + '). 잠시 뒤에도 같으면 관리자에게 이 문구를 알려 주세요.');
    else if (status >= 500) e = new Error('서버에 연결할 수 없습니다. Supabase 프로젝트가 정지 상태일 수 있습니다.');   // 빈 5xx = 게이트웨이·정지
    else e = new Error(msg || ('요청에 실패했습니다. (HTTP ' + status + ')'));
    e.status = status; e.body = body;
    return e;
  }

  /* ── 엠클릭 통합 업로드 ──────────────────────────────────────────────────── */

  var LIST_COLS = 'period,team_count,pax_count,res_files,ilhaeng_files,uploader_name,updated_at,block_month,block_at,block_by';

  /* 월 목록. 무거운 원본(res_json 등)은 빼고 요약만 가져온다 —
     목록을 열 때마다 수 MB 를 내려받으면 안 된다. */
  function listPeriods() {
    return rest('/data_registry?select=' + LIST_COLS + '&order=period.desc')
      .then(function (rows) {
        return (rows || []).map(function (r) {
          return {
            period: r.period,
            teamCount: r.team_count, paxCount: r.pax_count,
            resFiles: r.res_files, ilhaengFiles: r.ilhaeng_files,
            uploaderName: r.uploader_name || '',
            updatedAt: r.updated_at,
            hasBlock: r.block_at != null,     // block_rows 는 안 받으므로 시각으로 판정
            blockMonth: r.block_month || '',
            blockBy: r.block_by || '',
            blockAt: r.block_at || null
          };
        });
      });
  }

  function shape(r) {
    return {
      period: r.period,
      resRows: r.res_json || [],
      ilhaengRows: r.ilhaeng_json || [],
      // null(아직 안 올림)과 []( 올렸는데 사용 0)를 구분해서 그대로 넘긴다.
      // 여기서 [] 로 뭉개면 다음 달 미등록을 사용 0 으로 오해해 월 경계 연박이 틀린다.
      blockRows: (r.block_rows === undefined ? null : r.block_rows),
      blockRaw: r.block_raw || '',
      blockMonth: r.block_month || '',
      meta: {
        teamCount: r.team_count, paxCount: r.pax_count,
        resFiles: r.res_files, ilhaengFiles: r.ilhaeng_files,
        uploaderName: r.uploader_name || '',
        updatedAt: r.updated_at,
        blockBy: r.block_by || '', blockAt: r.block_at || null
      }
    };
  }

  /* 한 달치 전체. 없으면 null. */
  function load(period) {
    var p = encodeURIComponent(String(period || ''));
    return rest('/data_registry?period=eq.' + p + '&select=*&limit=1')
      .then(function (rows) {
        var r = (rows && rows[0]) || null;
        return r ? shape(r) : null;
      });
  }

  /* 여러 달을 한 번에. 달마다 따로 부르면 왕복이 그만큼 늘어난다 —
     12달을 12번 부르면 느린 회선에서 눈에 띄게 밀린다.
     아직 안 올라온 달은 그냥 빠진 채로 온다(오류가 아니다). */
  function loadMany(periods) {
    var list = (periods || []).map(function (p) { return String(p || ''); })
      .filter(function (p) { return /^\d{4}-\d{2}$/.test(p); });
    if (!list.length) return Promise.resolve([]);
    var q = '/data_registry?period=in.(' + list.map(encodeURIComponent).join(',') + ')&select=*';
    return rest(q).then(function (rows) { return (rows || []).map(shape); });
  }

  /* 홈의 「오늘 처리할 것」용 — 예약 행만 받는다. 일행 명단(여권·생년월일)과 블록 표는 받지 않는다. */
  function loadTeamRows(periods) {
    var list = (periods || []).filter(function (p) { return /^\d{4}-\d{2}$/.test(p); });
    if (!list.length) return Promise.resolve([]);
    return rest('/data_registry?period=in.(' + list.join(',') + ')&select=period,updated_at,res_json').then(function (rows) {
      return (rows || []).map(function (r) { return { period: r.period, updatedAt: r.updated_at, rows: r.res_json || [] }; });
    });
  }

  /* 저장 = 그 달을 통째 교체(업서트).
     opts.expect 에 불러올 때의 updated_at 을 주면, 그 사이 누가 올렸을 때 막는다.
     막지 않으면 두 사람이 같은 달을 올릴 때 나중 것이 조용히 이긴다. */
  function save(period, payload, opts) {
    opts = opts || {};
    period = String(period || '');
    if (!/^\d{4}-\d{2}$/.test(period)) return Promise.reject(new Error('출발월 형식이 올바르지 않습니다. (YYYY-MM)'));

    var body = { period: period };
    if (payload.resRows)     { body.res_json = payload.resRows;         body.res_files = payload.resFiles || 0; }
    if (payload.ilhaengRows) { body.ilhaeng_json = payload.ilhaengRows; body.ilhaeng_files = payload.ilhaengFiles || 0; }
    if (payload.teamCount != null) body.team_count = payload.teamCount;
    if (payload.paxCount  != null) body.pax_count  = payload.paxCount;
    if (payload.uploaderName) body.uploader_name = payload.uploaderName;
    if (payload.blockRows !== undefined) {
      body.block_rows  = payload.blockRows;
      body.block_raw   = payload.blockRaw || '';
      body.block_month = payload.blockMonth || period;
      /* blockBy 를 따로 받는다. 블록표만 올리는 자리(요금 달력의 「이 달 등록」)에서
         uploaderName 을 쓰면 그 달 예약 자료를 올린 사람 이름까지 덮어쓴다 —
         uploader_name 은 「그 달 자료를 올린 사람」이고 block_by 는 「블록표를 올린
         사람」이라 서로 다른 사람일 수 있다. */
      body.block_by    = payload.blockBy || payload.uploaderName || '';
      body.block_at    = new Date().toISOString();
    }

    if (!opts.expect) {
      return rest('/data_registry?on_conflict=period', {
        method: 'POST', body: [body],
        prefer: 'resolution=merge-duplicates,return=representation'
      }).then(function (rows) { return { ok: true, row: (rows && rows[0]) || null }; });
    }

    // 조건부 갱신 — 그 사이 바뀌었으면 0행이 돌아온다
    var q = '/data_registry?period=eq.' + encodeURIComponent(period)
          + '&updated_at=eq.' + encodeURIComponent(opts.expect);
    return rest(q, { method: 'PATCH', body: body, prefer: 'return=representation' })
      .then(function (rows) {
        if (rows && rows.length) return { ok: true, row: rows[0] };
        var e = new Error('그 사이 다른 분이 같은 달을 등록했습니다. 다시 불러온 뒤 확인해 주세요.');
        e.conflict = true;
        throw e;
      });
  }

  /* 블록표만. 월 경계 연박을 보려면 옆 달 표도 있어야 하는데,
     그것 때문에 옆 달 예약 원본(수 MB)까지 받으면 안 된다. */
  function loadBlock(period) {
    var p = encodeURIComponent(String(period || ''));
    return rest('/data_registry?period=eq.' + p
              + '&select=period,block_raw,block_month,block_by,block_at&limit=1')
      .then(function (rows) {
        var r = (rows && rows[0]) || null;
        if (!r || !r.block_raw) return null;      // 그 달은 있는데 표는 안 올린 경우도 null
        return {
          period: r.period,
          blockRaw: r.block_raw,
          blockMonth: r.block_month || r.period,
          blockBy: r.block_by || '',
          blockAt: r.block_at || null
        };
      });
  }

  function remove(period) {
    return rest('/data_registry?period=eq.' + encodeURIComponent(String(period || '')), { method: 'DELETE' })
      .then(function () { return { ok: true }; });
  }

  /* ── 리조트 마스터 ───────────────────────────────────────────── */

  function loadMaster() {
    return rest('/resort_master?id=eq.1&select=data,version,updated_at,updated_by&limit=1')
      .then(function (rows) {
        var r = (rows && rows[0]) || null;
        if (!r) return null;
        return { data: r.data || {}, version: r.version, updatedAt: r.updated_at, updatedBy: r.updated_by || '' };
      });
  }

  /* 낙관적 잠금 — 읽은 version 이 그대로일 때만 저장한다.
     마스터는 여러 명이 동시에 만지므로, 조건 없이 덮으면 남의 수정이 조용히 사라진다. */
  function saveMaster(data, version, byName) {
    var body = { data: data, version: (Number(version) || 0) + 1, updated_by: byName || '' };
    var q = '/resort_master?id=eq.1&version=eq.' + encodeURIComponent(String(version));
    return rest(q, { method: 'PATCH', body: body, prefer: 'return=representation' })
      .then(function (rows) {
        if (rows && rows.length) return { ok: true, version: rows[0].version };
        // 0행이 왔다. 두 가지 이유가 있는데 사람에게는 전혀 다른 이야기다.
        //   ① 그 사이 남이 저장해서 version 이 어긋났다  → 다시 받아 얹으면 된다
        //   ② RLS 로 막혔다(권한 없음)                  → 몇 번을 새로고침해도 안 된다
        // 둘을 뭉뚱그려 「그 사이 다른 분이…」로 말하면, 권한이 없는 사람은
        // 원인에 닿지 못한 채 같은 숫자를 계속 다시 입력하게 된다.
        return loadMaster().then(function (cur) {
          var e;
          if (cur && String(cur.version) === String(version)) {
            e = new Error('마스터를 저장할 권한이 없습니다. 관리자에게 역할 승인을 요청해 주세요.');
            e.forbidden = true;
          } else {
            e = new Error('그 사이 다른 분이 마스터를 저장했습니다.');
            e.conflict = true;
            e.current = cur;
          }
          throw e;
        });
      });
  }

  /* ── 행사 단위 덧칠 (mt_event_overlay) ───────────────────────────
     구분·호텔Y·명단Y·비고·팀명·실제호텔명·요금 보정. 전부 eventSeq 하나를
     키로 하는 같은 성격의 값이라 한 표에 모은다.

     이것이 개인 PC 에 있으면 안 되는 이유: `status` 가 확정서 대상·정산 대상·
     D-7 자동발송 대상을 정한다. PC 마다 다르면 어떤 손님에게 확정서가 나가는지가
     사람마다 달라진다.

     마스터와 달리 낙관적 잠금을 걸지 않는다 — 행이 팀 단위라 두 사람이 같은 팀을
     동시에 고치는 일이 드물고, 통짜 문서가 아니라 남의 수정을 통째로 덮을 위험이 없다. */

  var OVL_COLS = 'event_seq,status,hotel_y,list_y,remark,team_name,doc_hotel_name,'
               + 'yen_etc,krw_etc,pkg_price,updated_at,updated_by';

  function loadEventOverlays() {
    return rest('/mt_event_overlay?select=' + OVL_COLS).then(function (rows) {
      return rows || [];
    });
  }

  /* 여러 건 업서트. 일괄 수정 300건을 300번 왕복하면 안 된다. */
  function saveEventOverlays(rows) {
    var list = (rows || []).filter(function (r) { return r && r.event_seq; });
    if (!list.length) return Promise.resolve({ ok: true, n: 0 });
    return rest('/mt_event_overlay?on_conflict=event_seq', {
      method: 'POST', body: list,
      prefer: 'resolution=merge-duplicates,return=minimal'
    }).then(function () { return { ok: true, n: list.length }; });
  }

  /* 덧칠을 지운다(원본 값으로 되돌리기). */
  function deleteEventOverlays(seqs) {
    var list = (seqs || []).map(String).filter(Boolean);
    if (!list.length) return Promise.resolve({ ok: true, n: 0 });
    var q = '/mt_event_overlay?event_seq=in.(' + list.map(encodeURIComponent).join(',') + ')';
    return rest(q, { method: 'DELETE', prefer: 'return=minimal' })
      .then(function () { return { ok: true, n: list.length }; });
  }

  /* ── 정산 조정·공제, 보험 제외 ───────────────────────────────────
     정산 공제는 **현지에 실제로 보내는 송금액**을 정한다
     (실정산액 = 체재 + 송영 − 공제). 공제 행이 없는 PC 는 그만큼 더 보낸다.

     빈 행을 남기지 않는다 — 업서트한 뒤 「아무것도 안 적힌 행」을 한 번에 쓸어낸다.
     0 이나 null 만 남은 행을 두면 「조정한 것」과 「안 건드린 것」이 구분되지 않는다. */

  var SA_COLS = 'event_seq,pax_idx,air_cost,air_src,ins,ins_src,local_rate,trans_fee,'
              + 'ex_stay,ex_trans,ex_mgmt,updated_at,updated_by';
  var SA_EMPTY = '?air_cost=is.null&ins=is.null&local_rate=is.null&trans_fee=is.null'
               + '&air_src=is.null&ins_src=is.null'
               + '&ex_stay=is.false&ex_trans=is.false&ex_mgmt=is.false';

  function loadSettleAdjust() {
    return rest('/mt_settle_adjust?select=' + SA_COLS).then(function (r) { return r || []; });
  }
  function saveSettleAdjust(rows) {
    var list = (rows || []).filter(function (r) { return r && r.event_seq && r.pax_idx != null; });
    if (!list.length) return Promise.resolve({ ok: true, n: 0 });
    return rest('/mt_settle_adjust?on_conflict=event_seq,pax_idx', {
      method: 'POST', body: list, prefer: 'resolution=merge-duplicates,return=minimal'
    }).then(function () {
      return rest('/mt_settle_adjust' + SA_EMPTY, { method: 'DELETE', prefer: 'return=minimal' });
    }).then(function () { return { ok: true, n: list.length }; });
  }

  function loadSettleDeductions() {
    return rest('/mt_settle_deduction?select=id,type,amount,label,grp,updated_at,updated_by&order=id')
      .then(function (r) { return r || []; });
  }
  function saveSettleDeductions(rows) {
    var list = (rows || []).filter(function (r) { return r && r.id; });
    if (!list.length) return Promise.resolve({ ok: true, n: 0 });
    return rest('/mt_settle_deduction?on_conflict=id', {
      method: 'POST', body: list, prefer: 'resolution=merge-duplicates,return=minimal'
    }).then(function () { return { ok: true, n: list.length }; });
  }
  function deleteSettleDeductions(ids) {
    var list = (ids || []).map(String).filter(Boolean);
    if (!list.length) return Promise.resolve({ ok: true, n: 0 });
    return rest('/mt_settle_deduction?id=in.(' + list.map(encodeURIComponent).join(',') + ')',
      { method: 'DELETE', prefer: 'return=minimal' })
      .then(function () { return { ok: true, n: list.length }; });
  }

  /* 인원 단위 덧칠 — 지금은 보험 제외만 담는다. */
  function loadPaxOverlays() {
    return rest('/mt_pax_overlay?select=event_seq,pax_idx,ins_excluded,updated_at,updated_by')
      .then(function (r) { return r || []; });
  }
  function savePaxOverlays(rows) {
    var list = (rows || []).filter(function (r) { return r && r.event_seq && r.pax_idx != null; });
    if (!list.length) return Promise.resolve({ ok: true, n: 0 });
    return rest('/mt_pax_overlay?on_conflict=event_seq,pax_idx', {
      method: 'POST', body: list, prefer: 'resolution=merge-duplicates,return=minimal'
    }).then(function () {
      return rest('/mt_pax_overlay?ins_excluded=is.false', { method: 'DELETE', prefer: 'return=minimal' });
    }).then(function () { return { ok: true, n: list.length }; });
  }

  /* ── 웹 오픈 수량 (구 오버부킹 보정) ─────────────────────────────
     화면에는 오래도록 「내 PC 전용 임시 시뮬레이션」이라 적혀 있었지만, 실제로는
     블록 현황 표의 잔여·선택 합계·현황 엑셀·현황 PNG 에 전부 실려 나갔다.
     즉 공유되는 값인데 사람마다 다른 값을 들고 있었다. */

  var BOVL_COLS = 'hotel,room,ymd,qty_delta,memo,updated_at,updated_by';

  function loadBlockOverrides() {
    return rest('/mt_block_override?select=' + BOVL_COLS).then(function (rows) { return rows || []; });
  }

  /* 업서트. delta 가 0 인 행은 뒤이어 지운다 —
     0 짜리 행을 남기면 「조정한 것」과 「안 건드린 것」이 구분되지 않는다. */
  function saveBlockOverrides(rows) {
    var list = (rows || []).filter(function (r) { return r && r.hotel && r.room && r.ymd; });
    if (!list.length) return Promise.resolve({ ok: true, n: 0 });
    return rest('/mt_block_override?on_conflict=hotel,room,ymd', {
      method: 'POST', body: list,
      prefer: 'resolution=merge-duplicates,return=minimal'
    }).then(function () {
      return rest('/mt_block_override?qty_delta=eq.0', { method: 'DELETE', prefer: 'return=minimal' });
    }).then(function () { return { ok: true, n: list.length }; });
  }

  /* ── 변경 이력 ───────────────────────────────────────────────────
     누가·언제는 서버 트리거가 박는다(mt_mcl_stamp). 클라이언트가 보낸 이름은
     믿지 않는다 — 게이트 이름은 본인이 타이핑한 자유 문자열이라 진위가 없다.
     지울 수 없다: update/delete 정책이 없으므로 여기에도 만들지 않는다. */

  var CHLOG_COLS = 'id,scope,target,field,before_text,after_text,actor_name,changed_at';

  /* 여러 건을 한 번에 넣는다. 일괄 수정 300건을 300번 왕복하면 안 된다. */
  function logChanges(rows) {
    var list = (rows || []).filter(Boolean).map(function (r) {
      return {
        scope: String(r.scope || 'master'),
        target: String(r.target == null ? '' : r.target),
        field: String(r.field == null ? '' : r.field),
        before_text: r.before == null ? null : String(r.before),
        after_text: r.after == null ? null : String(r.after),
        before_val: r.beforeVal === undefined ? null : r.beforeVal,
        after_val: r.afterVal === undefined ? null : r.afterVal,
        path: r.path || null,
        ref_version: r.refVersion == null ? null : Number(r.refVersion)
      };
    });
    if (!list.length) return Promise.resolve({ ok: true, n: 0 });
    return rest('/mt_change_log', { method: 'POST', body: list, prefer: 'return=minimal' })
      .then(function () { return { ok: true, n: list.length }; });
  }

  /* 최근 이력. scope/target 으로 좁힐 수 있다. */
  function listChanges(opts) {
    opts = opts || {};
    var q = '/mt_change_log?select=' + CHLOG_COLS + '&order=changed_at.desc,id.desc'
          + '&limit=' + (Number(opts.limit) || 200);
    if (opts.scope)  q += '&scope=eq.'  + encodeURIComponent(opts.scope);
    if (opts.target) q += '&target=eq.' + encodeURIComponent(opts.target);
    return rest(q).then(function (rows) {
      return (rows || []).map(function (r) {
        return {
          id: r.id, scope: r.scope, target: r.target, field: r.field,
          before: r.before_text, after: r.after_text,
          by: r.actor_name || '', at: r.changed_at
        };
      });
    });
  }

  /* ── 등록 전 차이 확인 ───────────────────────────────────────── */
  /* 줄어드는 방향만 경고한다. 늘어나는 건 추가 예약이라 정상이고,
     줄어드는 건 분할 파일을 빠뜨렸을 때가 대부분이다. */
  function diff(before, after) {
    function n(v) { return Number(v) || 0; }
    var d = {
      exists: !!before,
      team: { from: before ? n(before.teamCount) : 0, to: n(after.teamCount) },
      pax:  { from: before ? n(before.paxCount)  : 0, to: n(after.paxCount)  },
      warnings: []
    };
    d.team.delta = d.team.to - d.team.from;
    d.pax.delta  = d.pax.to  - d.pax.from;
    if (before) {
      if (d.team.delta < 0) d.warnings.push('팀이 ' + Math.abs(d.team.delta) + '건 줄어듭니다. 분할 파일을 빠뜨리지 않았는지 확인해 주세요.');
      if (d.pax.delta  < 0) d.warnings.push('인원이 ' + Math.abs(d.pax.delta) + '명 줄어듭니다.');
      if (before.hasBlock && after.blockRows === undefined)
        d.warnings.push('이미 등록된 블록표가 있습니다. 이번에 올리지 않으면 기존 블록표가 그대로 유지됩니다.');
    }
    return d;
  }

  /* 표가 가리키는 달과 등록하려는 달이 다르면 막는다.
     7월 표를 8월에 올리면 잔여가 통째로 틀린다. */
  function checkBlockMonth(period, blockMonth) {
    if (!blockMonth) return { ok: true };
    if (String(blockMonth) === String(period)) return { ok: true };
    return { ok: false, message: '붙여넣은 표는 ' + blockMonth + ' 인데 ' + period + ' 로 등록하려 합니다. 달을 확인해 주세요.' };
  }

  /* ── 리조트 정보 (resort_info · 담당자 입력 시트) ──────────────────
     리조트마다 한 행. 마스터와 같은 낙관적 잠금 — 같은 리조트를 두 사람이 동시에
     고칠 수 있어, 조건 없이 덮으면 남의 수정이 조용히 사라진다.
     서버 스키마: supabase/migrations/31_resort_info.sql */

  var RI_COLS = 'resort_key,data,version,updated_at,updated_by';

  function riRow(r) {
    return { data: r.data || {}, version: r.version, updatedAt: r.updated_at, updatedBy: r.updated_by || '' };
  }

  function loadResortInfo() {
    return rest('/resort_info?select=' + RI_COLS + '&order=resort_key').then(function (rows) {
      var out = {};
      (rows || []).forEach(function (r) { out[r.resort_key] = riRow(r); });
      return out;
    });
  }

  function loadResortInfoOne(key) {
    return rest('/resort_info?resort_key=eq.' + encodeURIComponent(String(key || ''))
              + '&select=' + RI_COLS + '&limit=1')
      .then(function (rows) { var r = (rows && rows[0]) || null; return r ? riRow(r) : null; });
  }

  /* 0행(또는 새로 만들다 기본키가 겹친 409)을 사람 말로 가른다 — saveMaster 와 같은 이유.
     version 이 그대로인데 0행 = 권한(RLS). 달라져 있으면 = 그 사이 남이 저장했다. */
  function riConflict(key, version) {
    return loadResortInfoOne(key).then(function (cur) {
      var e;
      if (cur && String(cur.version) === String(version)) {
        e = new Error('리조트 정보를 저장할 권한이 없습니다. 관리자에게 역할 승인을 요청해 주세요.');
        e.forbidden = true;
      } else {
        e = new Error('그 사이 다른 분이 이 리조트 정보를 저장했습니다.');
        e.conflict = true;
        e.current = cur;
      }
      throw e;
    });
  }

  /* 저장 이력(트리거가 리조트마다 최근 100벌 남긴다) — 최신부터. 화면 「변경 이력」이 앞뒤 판을 비교한다(2026-11-21). */
  function loadResortInfoHistory(key) {
    return rest('/resort_info_history?resort_key=eq.' + encodeURIComponent(String(key || ''))
              + '&select=id,data,version,changed_at,changed_by&order=id.desc&limit=100')
      .then(function (rows) {
        return (rows || []).map(function (r) { return { id: r.id, data: r.data || {}, version: r.version, at: r.changed_at, by: r.changed_by || '' }; });
      });
  }

  function saveResortInfo(key, data, version, byName) {
    key = String(key || '');
    var v = Number(version) || 0;
    if (!v) {
      // 아직 행이 없다 → 새로 만든다. 그 사이 남이 먼저 만들었으면 기본키가 겹쳐 409 가 온다.
      return rest('/resort_info', {
        method: 'POST', prefer: 'return=representation',
        body: { resort_key: key, data: data, version: 1, updated_by: byName || '' }
      }).then(function (rows) {
        return { ok: true, version: (rows && rows[0] && rows[0].version) || 1 };
      }, function (e) {
        if (e && e.status === 409) return riConflict(key, v);
        throw e;
      });
    }
    var q = '/resort_info?resort_key=eq.' + encodeURIComponent(key) + '&version=eq.' + encodeURIComponent(String(v));
    return rest(q, { method: 'PATCH', prefer: 'return=representation',
                     body: { data: data, version: v + 1, updated_by: byName || '' } })
      .then(function (rows) {
        if (rows && rows.length) return { ok: true, version: rows[0].version };
        return riConflict(key, v);
      });
  }

  /* ── 담당 상품 통계: 숙소 담당자 · 담당자 메모 (42_staff_stats.sql · 2026-12-09) ──────────
     통계 숫자는 저장하지 않는다 — 대시보드가 등록된 엠클릭 자료로 그때그때 센다. 여기는 「누가 어디 담당인지」와 메모만. */
  function keyOk(k) { return /^[a-z0-9_]{1,40}$/.test(String(k || '')); }

  function loadAssign() {
    return rest('/mt_resort_assign?select=resort_key,user_id,user_name,assigned_by,created_at&order=resort_key,created_at')
      .then(function (rows) { return rows || []; });
  }

  function addAssign(key, userId) {
    if (!keyOk(key)) return Promise.reject(new Error('숙소 키가 올바르지 않습니다.'));
    return rest('/mt_resort_assign', {
      method: 'POST', prefer: 'return=representation,resolution=ignore-duplicates',
      body: { resort_key: String(key), user_id: String(userId) }
    }).then(function (rows) { return (rows && rows[0]) || null; });
  }

  /* RLS 로 막히면 0행이 온다 — 성공으로 넘기지 않고 권한 안내로 바꾼다. */
  function removeAssign(key, userId) {
    return rest('/mt_resort_assign?resort_key=eq.' + encodeURIComponent(String(key)) + '&user_id=eq.' + encodeURIComponent(String(userId)),
      { method: 'DELETE', prefer: 'return=representation' })
      .then(function (rows) {
        if (!rows || !rows.length) { var e = new Error('담당을 뺄 권한이 없습니다. 본인 담당만 뺄 수 있습니다.'); e.forbidden = true; throw e; }
        return true;
      });
  }

  var NOTE_COLS = 'id,resort_key,body,pinned,author_id,author_name,created_at,updated_at';
  function loadNotes() {
    return rest('/mt_resort_note?select=' + NOTE_COLS + '&order=pinned.desc,created_at.desc&limit=2000')
      .then(function (rows) { return rows || []; });
  }

  function addNote(key, body, pinned) {
    if (!keyOk(key)) return Promise.reject(new Error('숙소 키가 올바르지 않습니다.'));
    var b = String(body || '').trim();
    if (!b) return Promise.reject(new Error('메모 내용을 적어 주세요.'));
    return rest('/mt_resort_note', {
      method: 'POST', prefer: 'return=representation',
      body: { resort_key: String(key), body: b, pinned: !!pinned }
    }).then(function (rows) { return (rows && rows[0]) || null; });
  }

  function updateNote(id, patch) {
    var body = {};
    if (patch && patch.body !== undefined) {
      body.body = String(patch.body || '').trim();
      if (!body.body) return Promise.reject(new Error('메모 내용을 적어 주세요.'));
    }
    if (patch && patch.pinned !== undefined) body.pinned = !!patch.pinned;
    return rest('/mt_resort_note?id=eq.' + encodeURIComponent(String(id)), { method: 'PATCH', prefer: 'return=representation', body: body })
      .then(function (rows) {
        if (!rows || !rows.length) { var e = new Error('이 메모를 고칠 권한이 없습니다. 쓴 사람만 고칠 수 있습니다.'); e.forbidden = true; throw e; }
        return rows[0];
      });
  }

  function deleteNote(id) {
    return rest('/mt_resort_note?id=eq.' + encodeURIComponent(String(id)), { method: 'DELETE', prefer: 'return=representation' })
      .then(function (rows) {
        if (!rows || !rows.length) { var e = new Error('이 메모를 지울 권한이 없습니다. 쓴 사람만 지울 수 있습니다.'); e.forbidden = true; throw e; }
        return true;
      });
  }

  return {
    listPeriods: listPeriods,
    loadAssign: loadAssign,
    addAssign: addAssign,
    removeAssign: removeAssign,
    loadNotes: loadNotes,
    addNote: addNote,
    updateNote: updateNote,
    deleteNote: deleteNote,
    loadResortInfo: loadResortInfo,
    loadResortInfoOne: loadResortInfoOne,
    saveResortInfo: saveResortInfo,
    loadResortInfoHistory: loadResortInfoHistory,
    load: load,
    loadMany: loadMany, loadTeamRows: loadTeamRows,
    loadBlock: loadBlock,
    save: save,
    remove: remove,
    loadMaster: loadMaster,
    saveMaster: saveMaster,
    logChanges: logChanges,
    listChanges: listChanges,
    loadSettleAdjust: loadSettleAdjust,
    saveSettleAdjust: saveSettleAdjust,
    loadSettleDeductions: loadSettleDeductions,
    saveSettleDeductions: saveSettleDeductions,
    deleteSettleDeductions: deleteSettleDeductions,
    loadPaxOverlays: loadPaxOverlays,
    savePaxOverlays: savePaxOverlays,
    loadBlockOverrides: loadBlockOverrides,
    saveBlockOverrides: saveBlockOverrides,
    loadEventOverlays: loadEventOverlays,
    saveEventOverlays: saveEventOverlays,
    deleteEventOverlays: deleteEventOverlays,
    diff: diff,
    checkBlockMonth: checkBlockMonth,
    _dep: dep,
    _restError: restError
  };
});
