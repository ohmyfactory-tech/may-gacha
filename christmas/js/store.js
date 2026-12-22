/* ============================================================
   메이마을 v2 — 저장소
   ------------------------------------------------------------
   ★ 이중 구조 (하이브리드)
     · 개인 상태 (me · likes · flags · advent · lastAttend · pendingCoins)
       → 이 기기의 localStorage 에 그대로 남는다. 내 집/출석/좋아요는
         기기를 바꿔도 각자 기기 기준으로 유지된다.
     · 공유 상태 (houses · ornaments · guestbooks)
       → Supabase 실시간 DB(village_houses · village_ornaments ·
         village_guestbooks)와 동기화한다. 시드 데이터와 자연스럽게
         병합하고, 실제 DB 행이 있으면 DB 가 우선한다.
     · DB 테이블이 아직 없거나(404) 권한/네트워크 문제(401·403·오프라인)면
       조용히 localStorage 폴백으로 동작한다. (에러 없음)
   ★ 공개 클라이언트용 publishable(anon) 키만 쓴다.
     service_role(secret) 키는 절대 넣지 않는다.
   ============================================================ */
(function (w) {
  'use strict';
  var MV = w.MV = w.MV || {};
  var U = MV.util;
  var CONFIG = MV.data.CONFIG;

  /* 광장 트리 옆 특별관 '지훈이의 집' — 529채 카운트에는 들어가지 않는 가상 집 */
  function specialHouse() {
    var J = MV.data.JIHOON;
    if (!J.house) {
      J.house = {
        no: 'J', nick: J.nick, special: true, threads: '',
        roof: J.roof, door: J.door, bgm: J.bgm, frame: J.frame,
        book: J.book, createdAt: Date.UTC(2026, 11, 1, 0, 0, 0), mine: false
      };
    }
    return J.house;
  }

  /* ---------------- 어댑터 (이 기기 저장소) ---------------- */
  var LocalStorageAdapter = {
    name: 'localStorage',
    read: function () {
      var raw = U.ls.get(CONFIG.STORE_KEY, null);
      return Promise.resolve(raw);
    },
    write: function (state) {
      var ok = U.ls.set(CONFIG.STORE_KEY, state);
      return Promise.resolve(ok);
    },
    clear: function () { U.ls.del(CONFIG.STORE_KEY); return Promise.resolve(true); }
  };

  /* ============================================================
     Supabase REST 어댑터 — 공유 상태만 담당
     ?cloud=off 로 열면 강제로 끈다 (로컬 개발·회귀 테스트용)
     ============================================================ */
  var Cloud = (function () {
    var URL = String(CONFIG.SUPABASE_URL || '').trim().replace(/\/+$/, '');
    var KEY = String(CONFIG.SUPABASE_KEY || '').trim();
    var TB = CONFIG.SUPABASE_TABLES || { houses: 'village_houses', ornaments: 'village_ornaments', notes: 'village_guestbooks' };
    var forcedOff = false;
    try {
      if (w.location && /(?:^|[?&])cloud=off(?:&|$)/.test(w.location.search || '')) forcedOff = true;
    } catch (e) {}

    var info = { enabled: !!(URL && KEY && /^https?:\/\//i.test(URL) && !forcedOff), forcedOff: forcedOff, live: false, status: 0, error: '', checkedAt: 0 };

    function headers(extra) {
      var h = { 'apikey': KEY, 'Content-Type': 'application/json' };
      // Supabase 신규 publishable(sb_publishable_…) 키는 apikey 헤더로 인증된다.
      // Authorization: Bearer 는 레거시 JWT(eyJ…) 키일 때만 붙인다.
      if (/^eyJ/.test(KEY)) h['Authorization'] = 'Bearer ' + KEY;
      if (extra) { for (var k in extra) { if (Object.prototype.hasOwnProperty.call(extra, k)) h[k] = extra[k]; } }
      return h;
    }

    function call(path, opt) {
      opt = opt || {};
      var init = { method: opt.method || 'GET', headers: headers(opt.headers) };
      if (opt.body !== undefined) init.body = JSON.stringify(opt.body);
      var ac = (typeof w.AbortController === 'function') ? new w.AbortController() : null;
      var timer = null;
      if (ac) {
        init.signal = ac.signal;
        timer = setTimeout(function () { try { ac.abort(); } catch (e) {} }, opt.timeout || 10000);
      }
      return fetch(URL + '/rest/v1/' + path, init).then(function (res) {
        info.status = res.status;
        if (res.status === 204) return { res: res, body: null };
        return res.text().then(function (t) {
          var body = null;
          if (t) { try { body = JSON.parse(t); } catch (e2) { body = t; } }
          return { res: res, body: body };
        });
      }).then(function (r) {
        if (timer) clearTimeout(timer);
        if (!r.res.ok) {
          var err = new Error('HTTP ' + r.res.status);
          err.status = r.res.status;
          err.body = r.body;
          throw err;
        }
        return r.body;
      }, function (e2) {
        if (timer) clearTimeout(timer);
        var err = new Error(e2 && e2.name === 'AbortError' ? 'timeout' : 'network');
        err.status = 0;
        throw err;
      });
    }

    var H_SEL = 'slot_no,nick,threads,roof,door,tv_color,cabin_state,created_at,updated_at';
    var O_SEL = 'id,house_no,nick,img,emoji,msg,likes,gold,created_at';
    var G_SEL = 'id,house_no,nick,from_no,text,created_at';

    return {
      on: info.enabled,
      info: info,
      /* 공유 3종 읽기 — 하나라도 실패하면 reject (호출부가 폴백 판단) */
      pull: function () {
        if (!info.enabled) return Promise.reject(new Error('disabled'));
        return Promise.all([
          call(TB.houses + '?select=' + H_SEL + '&order=slot_no.asc'),
          call(TB.ornaments + '?select=' + O_SEL + '&order=created_at.asc'),
          call(TB.notes + '?select=' + G_SEL + '&order=created_at.asc')
        ]).then(function (r) {
          info.live = true; info.error = ''; info.checkedAt = Date.now();
          return { houses: r[0] || [], ornaments: r[1] || [], notes: r[2] || [] };
        }, function (e) {
          info.live = false;
          info.error = (e && (e.status ? 'HTTP ' + e.status : (e.message || 'error'))) || 'error';
          info.checkedAt = Date.now();
          throw e;
        });
      },
      /* 입주 — 이미 그 번호가 있으면 409 (PGRST/Postgres unique violation) */
      postHouse: function (row) {
        return call(TB.houses, { method: 'POST', headers: { 'Prefer': 'return=representation' }, body: row });
      },
      /* 내 집 꾸미기 반영 — 갱신된 행 배열을 돌려준다 (빈 배열 = 그런 행이 없음) */
      patchHouse: function (no, patch) {
        return call(TB.houses + '?slot_no=eq.' + encodeURIComponent(no), {
          method: 'PATCH',
          headers: { 'Prefer': 'return=representation' },
          body: patch
        });
      },
      postOrnament: function (row) {
        return call(TB.ornaments, { method: 'POST', headers: { 'Prefer': 'return=representation' }, body: row });
      },
      patchOrnament: function (id, patch) {
        return call(TB.ornaments + '?id=eq.' + encodeURIComponent(id), {
          method: 'PATCH',
          headers: { 'Prefer': 'return=minimal' },
          body: patch
        });
      },
      postNote: function (row) {
        return call(TB.notes, { method: 'POST', headers: { 'Prefer': 'return=representation' }, body: row });
      },
      /* v12 — 마을 메인트리 각도 (방명록 테이블의 house_no=0 메타 행을 그대로 쓴다)
         · 새 테이블/새 SQL 없이 동작하고, 실제 집 방명록(1~529)과는 절대 섞이지 않는다. */
      getTreeRot: function () {
        return call(TB.notes + '?select=id,text,created_at&house_no=eq.0&order=created_at.desc&limit=1')
          .then(function (rows) {
            if (!Array.isArray(rows) || !rows.length) return null;
            var v = parseFloat(String(rows[0].text || '').replace(/[^0-9.\-]/g, ''));
            return isFinite(v) ? v : null;
          });
      },
      postTreeRot: function (row) {
        return call(TB.notes, { method: 'POST', headers: { 'Prefer': 'return=minimal' }, body: row });
      },
      /* v15 — 스레드 아이디로 이미 지은 집 찾기 (앞의 @ 는 있어도 없어도) */
      findHouse: function (handle) {
        var h = String(handle || '').replace(/^@+/, '');
        if (!h) return Promise.resolve(null);
        var one = function (v) {
          return call(TB.houses + '?select=' + H_SEL + '&threads=eq.' + encodeURIComponent(v) + '&limit=1')
            .then(function (rows) { return (Array.isArray(rows) && rows.length) ? rows[0] : null; }, function () { return null; });
        };
        return one(h).then(function (row) { return row || one('@' + h); });
      }
    };
  })();

  /* ---------------- 상태 ---------------- */
  function blankState() {
    return {
      version: 2,
      me: null,          // { no, nickname, threads, roof, door, movedAt, flags:{...}, note }
      houses: {},        // { "3": {no, nick, threads, roof, door, createdAt, seed, mine} }
      ornaments: [],     // [{id, no, nick, img, emoji, msg, createdAt, likes, gold}]
      likes: {},         // { ornamentId: true }   ← 이 기기 기준
      flags: {},         // 사용자 1회성 플래그
      guestbooks: {},    // { "7": [ {id, nick, no, text, at} ] }
      advent: {},        // { "15": {sticker, coins, fortune, at} }
      lastAttend: '',    // 마지막 출석일 (YYYY-MM-DD)
      pendingCoins: 0,   // 비입주자가 모아둔 눈송이 (입주할 때 합산)
      market: [],        // 🧺 메이 플리마켓 캐시 (공유 DB 또는 이 기기)
      sales: [],         // 내 굿즈 판매 기록 (정산 대기 포함)
      lockPreview: false,
      updatedAt: 0
    };
  }

  function seed(state) {
    var t = Date.now() - 1000 * 60 * 60 * 24 * 3;
    MV.data.SEED_HOUSES.forEach(function (h, i) {
      if (!state.houses[String(h.no)]) {
        state.houses[String(h.no)] = {
          no: h.no, nick: h.nick, threads: '', roof: h.roof, door: h.door,
          createdAt: t + i * 60000, seed: true
        };
      }
    });
    MV.data.SEED_ORNAMENTS.forEach(function (o, i) {
      var id = 'seed-' + o.houseNo;
      if (!state.ornaments.some(function (x) { return x.id === id; })) {
        state.ornaments.push({
          id: id, no: o.houseNo, nick: o.nick, emoji: o.emoji, msg: o.msg,
          createdAt: t + i * 60000, likes: 3 + ((o.houseNo * 7) % 23), seed: true
        });
      }
    });
    MV.data.SEED_NOTES.forEach(function (n, i) {
      var k = String(n.no);
      if (!state.guestbooks[k] || !state.guestbooks[k].length) {
        state.guestbooks[k] = [{
          id: 'note-seed-' + n.no + '-' + i, nick: n.nick, no: null,
          text: n.text, at: Date.now() - (i + 1) * 3600 * 1000, seed: true
        }];
      }
    });
    return state;
  }

  function normalize(s) {
    if (!s || typeof s !== 'object') return null;
    var b = blankState();
    Object.keys(b).forEach(function (k) { if (s[k] === undefined) s[k] = b[k]; });
    if (!Array.isArray(s.ornaments)) s.ornaments = [];
    if (!s.houses || typeof s.houses !== 'object') s.houses = {};
    if (!s.likes || typeof s.likes !== 'object') s.likes = {};
    if (!s.flags || typeof s.flags !== 'object') s.flags = {};
    if (!s.guestbooks || typeof s.guestbooks !== 'object') s.guestbooks = {};
    if (!s.advent || typeof s.advent !== 'object') s.advent = {};
    if (typeof s.pendingCoins !== 'number' || !isFinite(s.pendingCoins)) s.pendingCoins = 0;
    if (!Array.isArray(s.market)) s.market = [];
    if (!Array.isArray(s.sales)) s.sales = [];
    /* v8.1 — 예전 버전이 localStorage 에 캐시해 둔 가짜 시드 집/장식/방명록을 걷어낸다 */
    try {
      Object.keys(s.houses || {}).forEach(function (k) {
        var h = s.houses[k];
        if (h && (h.seed || (h.no === 3 && h.nick === '메이1호'))) delete s.houses[k];
      });
      s.ornaments = (s.ornaments || []).filter(function (o) {
        return !(o && (o.seed || String(o.id || '').indexOf('seed-') === 0));
      });
      Object.keys(s.guestbooks || {}).forEach(function (k) {
        var list = s.guestbooks[k] || [];
        s.guestbooks[k] = list.filter(function (n) {
          return !(n && (n.seed || String(n.id || '').indexOf('note-seed-') === 0));
        });
        if (!s.guestbooks[k].length) delete s.guestbooks[k];
      });
    } catch (e) {}
    if (s.me) {
      if (typeof s.me.coins !== 'number') s.me.coins = 0;
      if (!Array.isArray(s.me.inventory)) s.me.inventory = [];
      if (!Array.isArray(s.me.equipped)) s.me.equipped = [];
      // 벽 포스터는 항상 4칸(자리 번호 유지)
      var pc = (MV.data.POSTERS || []).length || 4;
      if (!Array.isArray(s.me.posters)) s.me.posters = [];
      while (s.me.posters.length < pc) s.me.posters.push(null);
      s.me.posters = s.me.posters.slice(0, pc);
      if (!s.me.cabinLayout || typeof s.me.cabinLayout !== 'object') s.me.cabinLayout = {};
      if (s.me.tvColor !== 'pink' && s.me.tvColor !== 'purple') s.me.tvColor = 'purple';
      if (s.me.book && s.me.book.openPct == null) s.me.book.openPct = 100;
      // 지훈존 진열대(9칸) · 연성 아이템 · 응원봉 상태
      if (!Array.isArray(s.me.shelf)) s.me.shelf = [];
      while (s.me.shelf.length < 9) s.me.shelf.push(null);
      s.me.shelf = s.me.shelf.slice(0, 9);
      if (!Array.isArray(s.me.customItems)) s.me.customItems = [];
      // 📸 포카 상점 — 보유 포카는 숫자 ID 배열만 (유효 범위·중복 정리)
      if (!Array.isArray(s.me.pocaIds)) s.me.pocaIds = [];
      var pTotal = (MV.data.POCA && Array.isArray(MV.data.POCA.ITEMS) && MV.data.POCA.ITEMS.length) || 780;
      var pSeen = {};
      s.me.pocaIds = s.me.pocaIds.filter(function (x) {
        x = Number(x);
        if (!(x > 0 && x <= pTotal) || pSeen[x]) return false;
        pSeen[x] = 1; return true;
      }).map(Number);
      if (!s.me.stick || typeof s.me.stick !== 'object') s.me.stick = { on: true, blink: false, color: 'green' };
      // ✂️ 분철용 드라이기 남은 획수 · 뜯어낸 화보 보관함
      if (typeof s.me.dryerUses !== 'number' || s.me.dryerUses < 0) s.me.dryerUses = 0;
      if (!Array.isArray(s.me.cutPages)) s.me.cutPages = [];
      // 📒 바인더 — 분철 성공으로 얻은 MAY MAGAZINE 포스터 아이템 (dataURL 없이 메타만)
      if (!Array.isArray(s.me.posterItems)) s.me.posterItems = [];
      s.me.posterItems = s.me.posterItems.filter(function (it) {
        return it && typeof it.pageId === 'string' && it.pageId;
      }).slice(-40);
      if (s.me.dryerUses <= 0 && s.me.inventory && s.me.inventory.indexOf('dryer') >= 0) {
        // 다 쓴 드라이기는 소지품에서도 지운다(다시 구매 가능하게)
        s.me.inventory = s.me.inventory.filter(function (x) { return x !== 'dryer'; });
        if (Array.isArray(s.me.equipped)) s.me.equipped = s.me.equipped.filter(function (x) { return x !== 'dryer'; });
      }
    }
    return s;
  }

  /* ============================================================
     공유 DB ↔ 로컬 병합
     - 실제 DB 행이 있으면 DB 가 우선 (시드는 DB 행이 없는 자리에만 남는다)
     - 내 집(my slot)과 내가 아직 못 올린 행은 로컬 것을 지킨다
     ============================================================ */
  function rowHouse(r) {
    var cs = (r.cabin_state && typeof r.cabin_state === 'object') ? r.cabin_state : {};
    var tv = cs.tvColor;
    if (tv !== 'pink' && tv !== 'purple') tv = (r.tv_color === 'pink') ? 'pink' : 'purple';
    return {
      no: Number(r.slot_no), nick: r.nick || '메이', threads: r.threads || '',
      roof: r.roof || 'mint', door: r.door || 'wood',
      createdAt: Date.parse(r.created_at) || Date.now(),
      equipped: Array.isArray(cs.equipped) ? cs.equipped : [],
      posters: Array.isArray(cs.posters) ? cs.posters : [],
      cabinLayout: cs.cabinLayout || {},
      book: cs.book || null,
      flags: cs.flags || {},
      sosimiOutfit: cs.sosimiOutfit || null,
      shelf: Array.isArray(cs.shelf) ? cs.shelf : [],
      posterItems: Array.isArray(cs.posterItems) ? cs.posterItems : [],
      pocaIds: Array.isArray(cs.pocaIds) ? cs.pocaIds : [],
      custom: Array.isArray(cs.custom) ? cs.custom : [],
      stick: cs.stick || null,
      tvColor: tv,
      cloud: true
    };
  }

  function rowOrnament(r) {
    return {
      id: String(r.id), no: Number(r.house_no), nick: r.nick || '메이',
      img: r.img || null, emoji: r.emoji || null, msg: r.msg || '',
      createdAt: Date.parse(r.created_at) || Date.now(),
      likes: typeof r.likes === 'number' ? r.likes : 0,
      gold: !!r.gold, cloud: true
    };
  }

  function rowNote(r) {
    var at = Date.parse(r.created_at) || Date.now();
    return {
      id: String(r.id), nick: r.nick || '메이',
      no: (r.from_no == null || !isFinite(r.from_no)) ? null : Number(r.from_no),
      text: r.text || '', at: at, cloud: true
    };
  }

  function mergeHouses(state, rows) {
    if (!Array.isArray(rows)) return;
    rows.forEach(function (r) {
      var no = Number(r.slot_no);
      if (!(no >= 1 && no <= CONFIG.MAX_HOUSES)) return;
      var cur = state.houses[String(no)];
      if (cur && state.me && Number(cur.no) === Number(state.me.no)) return;  // 내 집은 이 기기 값이 최신
      if (cur && cur.cloud && cur.nick === r.nick && canon(cur) === canon(rowHouse(r))) return;
      state.houses[String(no)] = rowHouse(r);
    });
  }

  function mergeOrnaments(state, rows) {
    if (!Array.isArray(rows)) return;
    var dbNo = {};
    rows.forEach(function (r) { dbNo[Number(r.house_no)] = 1; });
    var merged = {};
    state.ornaments.forEach(function (o) {
      if (String(o.id).indexOf('seed-') === 0) {
        if (!dbNo[o.no]) merged[o.id] = o;          // 그 집에 실제 행이 있으면 시드 제거
      } else {
        merged[o.id] = o;                            // 내가 단 장식은 유지
      }
    });
    rows.forEach(function (r) {
      var o = rowOrnament(r);
      merged[o.id] = o;                              // 같은 id 면 DB 행이 우선
    });
    state.ornaments = Object.keys(merged).map(function (k) { return merged[k]; });
  }

  function mergeNotes(state, rows) {
    if (!Array.isArray(rows)) return;
    var byHouse = {};
    rows.forEach(function (r) {
      if (Number(r.house_no) === 0) return;      // v12 — 트리 각도 메타 행은 방명록에 넣지 않는다
      var k = String(Number(r.house_no));
      (byHouse[k] = byHouse[k] || []).push(rowNote(r));
    });
    var hidden = (state.flags && Array.isArray(state.flags.hiddenNotes)) ? state.flags.hiddenNotes : [];
    Object.keys(byHouse).forEach(function (k) {
      var remote = byHouse[k].filter(function (n) { return hidden.indexOf(n.id) < 0; });
      var seen = {};
      remote.forEach(function (n) { seen[n.id] = 1; });
      var local = state.guestbooks[k] || [];
      var keep = local.filter(function (n) {
        if (String(n.id).indexOf('note-seed-') === 0) return false;   // 실제 방명록이 있으면 시드 제거
        return !seen[n.id];                                           // 중복 방지 + 아직 못 올린 것 유지
      });
      state.guestbooks[k] = remote.concat(keep);
    });
  }

  /* 내 집 상태(꾸미기)를 DB cabin_state 한 덩어리로 */
  function cabinStateOf(me) {
    var f = me.flags || {};
    return {
      equipped: Array.isArray(me.equipped) ? me.equipped : [],
      posters: Array.isArray(me.posters) ? me.posters : [],
      cabinLayout: me.cabinLayout || {},
      book: me.book || null,
      tvColor: me.tvColor || 'purple',
      flags: { tree: f.tree || [], lights: f.lights !== false, clock: f.clock || null, snowman: !!f.snowman, golden: !!f.golden },
      sosimiOutfit: me.sosimiOutfit || null,
      shelf: Array.isArray(me.shelf) ? me.shelf : [],
      // 📸 포카 상점 — 보유 포카 ID(숫자)만. 글자 수십 자 → 용량 부담 없음
      pocaIds: (Array.isArray(me.pocaIds) ? me.pocaIds : []).filter(function (x) {
        return typeof x === 'number' && x > 0;
      }),
      // 진열대에 올린 연성 아이템만 공유한다 (용량 절약 · 아이템당 10~20KB)
      custom: (Array.isArray(me.customItems) ? me.customItems : []).filter(function (c) {
        return (me.shelf || []).indexOf(c.id) >= 0;
      }).slice(0, 9),
      stick: me.stick || null,
      // 📒 바인더 포스터 아이템 — 이미지가 아니라 페이지 id·시각만 (몇 KB)
      posterItems: (Array.isArray(me.posterItems) ? me.posterItems : []).slice(-40).map(function (it) {
        return { id: it.id, pageId: it.pageId, at: it.at };
      })
    };
  }

  function houseRowOf(o) {
    var me = { no: o.no, nickname: o.nickname || o.nick, threads: o.threads, roof: o.roof, door: o.door,
      equipped: o.equipped, posters: o.posters, cabinLayout: o.cabinLayout, book: o.book,
      tvColor: o.tvColor, flags: o.flags, sosimiOutfit: o.sosimiOutfit,
      shelf: o.shelf, customItems: o.custom, stick: o.stick, pocaIds: o.pocaIds || [] };
    return {
      slot_no: Number(me.no), nick: me.nickname || '메이', threads: me.threads || '',
      roof: me.roof || 'mint', door: me.door || 'wood', tv_color: me.tvColor || 'purple',
      cabin_state: cabinStateOf(me)
    };
  }

  /* 키 순서에 흔들리지 않는 비교용 문자열 (jsonb 는 키 순서가 바뀐다) */
  function canon(v) {
    if (v === null || typeof v !== 'object') return JSON.stringify(v === undefined ? null : v);
    if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
    var ks = Object.keys(v).sort();
    return '{' + ks.map(function (k) { return JSON.stringify(k) + ':' + canon(v[k]); }).join(',') + '}';
  }

  function draftMe(info, no, carry) {
    var pc = (MV.data.POSTERS || []).length || 4, posters = [];
    for (var i = 0; i < pc; i++) posters.push(null);
    return {
      no: no, nickname: info.nickname, threads: info.threads || '',
      roof: info.roof, door: info.door, movedAt: Date.now(),
      coins: 20 + Math.max(0, carry || 0), inventory: [], equipped: ['wreath'],
      posters: posters, cabinLayout: {}, tvColor: 'purple',
      shelf: [null, null, null, null, null, null, null, null, null],
      customItems: [], stick: { on: true, blink: false, color: 'green' },
      dryerUses: 0, cutPages: [], posterItems: [], pocaIds: [],
      flags: { stocking: false, snowman: false, golden: false, tree: [], lights: true }
    };
  }

  var listeners = [];
  var Store = {
    adapter: LocalStorageAdapter,
    state: blankState(),
    ready: false,

    /* 공유 DB 상태 (테스트/디버그 표시용) */
    cloud: { enabled: Cloud.info.enabled, live: false, status: 0, error: '', checkedAt: 0, owned: null },
    _houseOwned: null,     // null 모름 · true 내 행 있음 · false 같은 번호가 남의 집
    _pushedState: null,    // 마지막으로 DB에 올린 cabin_state (canon 문자열)
    _pendingOrn: {},       // 아직 못 올린 장식 id
    _pendingNote: {},      // 아직 못 올린 방명록 id

    useAdapter: function (a) { this.adapter = a; },

    init: function () {
      var self = this;
      return this.adapter.read().then(function (raw) {
        var s = normalize(raw) || blankState();
        self.state = seed(s);
        self.ready = true;
        return self.save();
      }).then(function () {
        self._startCloud();          // 기기 저장소 준비 후 공유 DB는 백그라운드로
        return self.state;
      });
    },

    save: function () {
      this.state.updatedAt = Date.now();
      var snapshot = this.state;
      var r = this.adapter.write(snapshot).then(function (ok) {
        listeners.forEach(function (fn) { try { fn(snapshot); } catch (e) {} });
        return ok;
      });
      this._scheduleHousePush();
      return r;
    },

    onChange: function (fn) { listeners.push(fn); },

    /* ================= 공유 DB ================= */
    _startCloud: function () {
      if (!Cloud.on) return;
      var self = this;
      if (this._cloudTimer) clearInterval(this._cloudTimer);
      this._cloudPull();
      this._cloudTimer = setInterval(function () {
        try { if (w.document && w.document.hidden) return; } catch (e) {}
        self._cloudTick = (self._cloudTick || 0) + 1;
        if (!Cloud.info.live && (self._cloudTick % 3)) return;   // 아직 연결 전이면 1분에 한 번만 재시도
        self._cloudPull();
      }, CONFIG.SUPABASE_POLL_MS || 20000);
      try {
        w.document.addEventListener('visibilitychange', function () {
          if (!w.document.hidden) self._cloudPull();
        });
      } catch (e) {}
    },

    _cloudPull: function () {
      var self = this;
      if (!Cloud.on) return Promise.resolve(null);
      if (this._pulling) return this._pulling;
      this._pulling = Cloud.pull().then(function (d) {
        self._applyCloud(d);
        return d;
      }, function (e) {
        self._syncInfo();
        // 테이블 없음(404)·권한(401/403)·오프라인(0) 은 조용히 폴백
        return null;
      }).then(function (r) {
        self._pulling = null;
        return r;
      });
      return this._pulling;
    },

    _applyCloud: function (d) {
      var s = this.state;
      var before = canon([s.houses, s.ornaments, s.guestbooks]);
      mergeHouses(s, d.houses);
      mergeOrnaments(s, d.ornaments);
      mergeNotes(s, d.notes);
      this._checkOwnership(d.houses);
      this._syncInfo();
      this.adapter.write(s);                       // 이 기기 캐시도 갱신
      if (canon([s.houses, s.ornaments, s.guestbooks]) !== before) {
        var snap = s;
        listeners.forEach(function (fn) { try { fn(snap); } catch (e) {} });
        try { if (MV.intro && MV.intro.refresh) MV.intro.refresh(); } catch (e2) {}
      }
      if (s.me && this._houseOwned !== false) this._flushHouse();
      try { if (MV.market && MV.market.claim) MV.market.claim(); } catch (e3) {}
    },

    _checkOwnership: function (rows) {
      var me = this.state.me;
      if (!me || !Array.isArray(rows)) return;
      var mine = null;
      for (var i = 0; i < rows.length; i++) {
        if (Number(rows[i].slot_no) === Number(me.no)) { mine = rows[i]; break; }
      }
      if (!mine) {                              // 아직 행이 없다 → 내가 올리면 된다
        if (this._houseOwned !== true) this._houseOwned = null;
        return;
      }
      if (mine.nick === me.nickname) {
        this._houseOwned = true;
        if (canon(mine.cabin_state || {}) !== canon(cabinStateOf(me))) this._pushedState = null;
      } else if (this._houseOwned !== true) {
        this._houseOwned = false;                   // 같은 번호에 다른 메이의 집 → 덮어쓰지 않는다
      }
    },

    _scheduleHousePush: function () {
      if (!Cloud.on) return;
      var self = this;
      if (this._pushTimer) clearTimeout(this._pushTimer);
      this._pushTimer = setTimeout(function () { self._pushTimer = null; self._flushHouse(); }, 1100);
    },

    /* 내 오두막 꾸미기(포스터·가구·소심이 옷·TV 색 등)를 village_houses 에 반영 */
    _flushHouse: function () {
      var self = this, me = this.state.me;
      if (!Cloud.on || !me) return;
      if (this._houseOwned === false) return;
      var cs = cabinStateOf(me);
      var json = canon(cs);
      if (json === this._pushedState) return;
      if (this._pushing) { this._pushAgain = true; return; }
      this._pushing = true;
      var patch = {
        nick: me.nickname, threads: me.threads || '', roof: me.roof, door: me.door,
        tv_color: me.tvColor || 'purple', cabin_state: cs, updated_at: new Date().toISOString()
      };
      Cloud.patchHouse(me.no, patch).then(function (rows) {
        if (Array.isArray(rows) && rows.length) { self._pushedState = json; self._houseOwned = true; return null; }
        // 내 집 행이 DB에 없으면(오프라인 입주 등) 지금 새로 만든다 — 남의 행은 건드리지 않는다
        return Cloud.postHouse(houseRowOf(me)).then(function () {
          self._pushedState = json; self._houseOwned = true;
        }, function (e) {
          if (e && e.status === 409) self._houseOwned = false;
        });
      }, function () {
        // 404/401/403/오프라인 → 다음 기회에
      }).then(function () {
        self._pushing = false;
        if (self._pushAgain) { self._pushAgain = false; self._flushHouse(); }
      });
    },

    _syncInfo: function () {
      this.cloud = {
        enabled: Cloud.info.enabled, forcedOff: Cloud.info.forcedOff, live: Cloud.info.live,
        status: Cloud.info.status, error: Cloud.info.error, checkedAt: Cloud.info.checkedAt,
        owned: this._houseOwned
      };
    },

    /* 테스트/디버그: 내 오두막 공유 상태(cabin_state) 그대로 보기 */
    cabinState: function () { return this.state.me ? cabinStateOf(this.state.me) : null; },

    /* 테스트/디버그: 지금 바로 한 번 더 맞춰본다 */
    refreshCloud: function () { return this._cloudPull(); },
    cloudInfo: function () { this._syncInfo(); return this.cloud; },

    /* ----- 조회 ----- */
    me: function () { return this.state.me; },
    houses: function () {
      var s = this.state, out = [];
      Object.keys(s.houses).forEach(function (k) { out.push(s.houses[k]); });
      return out.sort(function (a, b) { return a.no - b.no; });
    },
    house: function (no) {
      if (no === 'J' || no === 'j') return specialHouse();
      return this.state.houses[String(no)] || null;
    },
    count: function () { return Object.keys(this.state.houses).length; },
    ornaments: function () { return this.state.ornaments.slice(); },
    ornament: function (id) { return this.state.ornaments.filter(function (o) { return o.id === id; })[0] || null; },
    myOrnament: function () {
      var me = this.state.me;
      if (!me) return null;
      return this.state.ornaments.filter(function (o) { return o.no === me.no && !o.gold; })[0] || null;
    },
    nextFreeNo: function () {
      var s = this.state, used = {};
      Object.keys(s.houses).forEach(function (k) { used[k] = 1; });
      for (var i = 1; i <= CONFIG.MAX_HOUSES; i++) if (!used[String(i)]) return i;
      return null;
    },

    /* ----- 변경 ----- */
    /* 입주 — Promise<{ok, house} | {ok:false, reason:'conflict'|'full'}>
       공유 DB 가 있으면 먼저 POST 해서 그사이 다른 메이가 같은 번호를
       차지했는지(409) 확인하고, 없거나 막히면 조용히 로컬로 폴백한다. */
    moveIn: function (info) {
      var self = this;
      var no = this.nextFreeNo();
      if (no == null) return Promise.resolve({ ok: false, reason: 'full' });
      if (!Cloud.on) return Promise.resolve({ ok: true, house: this._commitMoveIn(info, no), local: true });

      var me = draftMe(info, no, Math.max(0, this.state.pendingCoins || 0));
      return Cloud.postHouse(houseRowOf(me)).then(function () {
        self._houseOwned = true;
        var house = self._commitMoveIn(info, no, me);
        self._pushedState = canon(cabinStateOf(self.state.me));
        return { ok: true, house: house };
      }, function (e) {
        if (e && e.status === 409) {
          // 앗, 방금 다른 메이가 먼저 입주한 집 — 최신 명단을 받아 다시 고르게 한다
          return self._cloudPull().then(function () {
            return { ok: false, reason: 'conflict', no: no };
          });
        }
        // 테이블 없음(404)·권한(401/403)·오프라인(0) → 이 기기 저장소로 폴백
        self._houseOwned = false;
        return { ok: true, house: self._commitMoveIn(info, no), local: true };
      });
    },

    _commitMoveIn: function (info, no, meObj) {
      var s = this.state;
      var house = {
        no: no, nick: info.nickname, threads: info.threads || '',
        roof: info.roof, door: info.door, createdAt: Date.now(), mine: true
      };
      s.houses[String(no)] = house;
      var carry = Math.max(0, s.pendingCoins || 0);   // 비입주자로 모아둔 눈송이 합산
      s.pendingCoins = 0;
      s.me = meObj || draftMe(info, no, carry);
      s.me.coins = 20 + carry;
      this.save();
      return house;
    },

    addOrnament: function (o) {
      var me = this.state.me;
      if (!me) return null;
      if (!o.gold && this.myOrnament()) return null; // 사진 장식은 1회 제한
      var item = {
        id: 'o-' + me.no + '-' + Date.now(),
        no: me.no, nick: me.nickname, img: o.img || null, emoji: o.emoji || null,
        msg: o.msg || '', createdAt: Date.now(), likes: 0, gold: !!o.gold
      };
      this.state.ornaments.push(item);
      this.save();
      this._pushOrnament(item);
      return item;
    },

    _pushOrnament: function (item) {
      if (!Cloud.on || !item || typeof item.no !== 'number') return;
      var self = this;
      this._pendingOrn[item.id] = 1;
      Cloud.postOrnament({
        id: item.id, house_no: item.no, nick: item.nick, img: item.img || null,
        emoji: item.emoji || '🎄', msg: item.msg || '', likes: 0, gold: !!item.gold
      }).then(function (rows) {
        delete self._pendingOrn[item.id];
        var row = (Array.isArray(rows) && rows[0]) ? rows[0] : null;
        item.cloud = true;
        if (row && typeof row.likes === 'number') item.likes = Math.max(item.likes || 0, row.likes);
      }, function () {
        // 실패하면 이 기기에만 남는다 (다음에 다시 시도하지 않음)
        delete self._pendingOrn[item.id];
      });
    },

    like: function (id) {
      var o = this.ornament(id);
      if (!o) return 0;
      if (this.state.likes[id]) { delete this.state.likes[id]; o.likes = Math.max(0, o.likes - 1); }
      else { this.state.likes[id] = true; o.likes = (o.likes || 0) + 1; }
      this.save();
      this._pushLikes(o);
      return o.likes;
    },
    _pushLikes: function (o) {
      if (!Cloud.on || !o || !o.cloud || typeof o.no !== 'number') return;
      Cloud.patchOrnament(o.id, { likes: Math.max(0, o.likes || 0) }).catch(function () {});
    },
    liked: function (id) { return !!this.state.likes[id]; },

    removeOrnament: function (id) {
      this.state.ornaments = this.state.ornaments.filter(function (o) { return o.id !== id; });
      delete this.state.likes[id];
      this.save();
    },
    removeHouse: function (no) {
      delete this.state.houses[String(no)];
      this.state.ornaments = this.state.ornaments.filter(function (o) { return o.no !== no; });
      if (this.state.me && this.state.me.no === no) this.state.me = null;
      this.save();
    },

    /* 내 1회성 플래그 */
    flag: function (k, v) {
      var me = this.state.me;
      if (!me) return v === undefined ? null : this;
      if (!me.flags) me.flags = {};
      if (v === undefined) return me.flags[k];
      me.flags[k] = v;
      this.save();
      return v;
    },
    hasFlag: function (k) {
      var me = this.state.me;
      return !!(me && me.flags && me.flags[k]);
    },

    /* ---------- 눈송이 코인 (비입주자는 pendingCoins 에 쌓는다) ---------- */
    coins: function () {
      var me = this.state.me;
      if (me) return typeof me.coins === 'number' ? me.coins : 0;
      return Math.max(0, this.state.pendingCoins || 0);
    },
    addCoins: function (n) {
      var me = this.state.me;
      if (!me) {
        this.state.pendingCoins = Math.max(0, (this.state.pendingCoins || 0) + n);
        this.save();
        return this.state.pendingCoins;
      }
      me.coins = Math.max(0, (me.coins || 0) + n);
      this.save();
      return me.coins;
    },
    spend: function (n) {
      var me = this.state.me;
      if (!me || (me.coins || 0) < n) return false;
      me.coins -= n;
      this.save();
      return true;
    },

    /* ---------- 상점 ---------- */
    owns: function (id) {
      var me = this.state.me;
      return !!(me && me.inventory && me.inventory.indexOf(id) >= 0);
    },
    buy: function (item) {
      var me = this.state.me;
      if (!me) return false;
      if (this.owns(item.id)) return false;
      if ((me.coins || 0) < item.p) return false;
      me.coins -= item.p;
      me.inventory.push(item.id);
      if (me.equipped.indexOf(item.id) < 0) me.equipped.push(item.id);
      this.save();
      return true;
    },

    /* ---------- ✂️ 분철용 드라이기 (3회 소모품) ----------
       · 남은 획수는 me.dryerUses 에 산다. 보유 중이면 상점에서 'N회 남음'으로 보인다.
       · 3회를 다 쓰면 소지품에서도 빠지므로 상점에서 다시 살 수 있다. */
    dryerUses: function () {
      var me = this.state.me;
      return me ? Math.max(0, me.dryerUses || 0) : 0;
    },
    buyDryer: function (item) {
      var me = this.state.me;
      if (!me) return false;
      if ((me.coins || 0) < item.p) return false;
      me.coins -= item.p;
      me.dryerUses = item.uses || 3;
      if (!Array.isArray(me.inventory)) me.inventory = [];
      if (me.inventory.indexOf('dryer') < 0) me.inventory.push('dryer');
      this.save();
      return true;
    },
    useDryer: function () {
      var me = this.state.me;
      if (!me) return 0;
      var n = Math.max(0, me.dryerUses || 0);
      if (n <= 0) return 0;
      me.dryerUses = n - 1;
      if (me.dryerUses === 0) {
        me.inventory = (me.inventory || []).filter(function (x) { return x !== 'dryer'; });
        me.equipped = (me.equipped || []).filter(function (x) { return x !== 'dryer'; });
      }
      this.save();
      return me.dryerUses;
    },

    /* ---------- ✂️ 뜯어낸 화보 보관함 ---------- */
    cutPages: function () {
      var me = this.state.me;
      return (me && me.cutPages) || [];
    },
    addCutPage: function (pageId) {
      var me = this.state.me;
      if (!me) return null;
      if (!Array.isArray(me.cutPages)) me.cutPages = [];
      var rec = { id: pageId, at: Date.now() };
      me.cutPages.push(rec);
      if (me.cutPages.length > 40) me.cutPages = me.cutPages.slice(-40);
      this.save();
      return rec;
    },
    /* ---------- 📸 포카 상점 — 보유 포카(숫자 ID 배열) ----------
       · 780종 중 뽑은 포카의 ID 만 me.pocaIds 에 남긴다 (용량 최소화)
       · 랜덤 뽑기 : 1송이 · 중복이면 환급 없음 (v22 그대로)
       · v22 카드별 지정 구매 : 카드 시세(price 1~9송이)를 바로 차감하고 보유 목록에 추가한다 */
    pocaIds: function () {
      var me = this.state.me;
      return (me && Array.isArray(me.pocaIds)) ? me.pocaIds : [];
    },
    hasPoca: function (id) {
      return this.pocaIds().indexOf(Number(id)) >= 0;
    },
    buyPoca: function (ids) {
      var me = this.state.me;
      if (!me) return { ok: false, reason: 'no-me' };
      if (!Array.isArray(ids) || !ids.length) return { ok: false, reason: 'empty' };
      var cost = (MV.poca && MV.poca.COST) || 1;
      var refund = (MV.poca && typeof MV.poca.DUP_REFUND === 'number') ? MV.poca.DUP_REFUND : 0;
      if ((me.coins || 0) < cost) return { ok: false, reason: 'coins' };
      var pick = ids[Math.floor(Math.random() * ids.length) % ids.length];
      if (!Array.isArray(me.pocaIds)) me.pocaIds = [];
      me.coins -= cost;
      var dup = me.pocaIds.indexOf(pick) >= 0;
      if (dup) me.coins += refund;
      else me.pocaIds.push(pick);
      this.save();
      return { ok: true, id: pick, dup: dup, refund: dup ? refund : 0, coins: me.coins };
    },
    /* v22 카드 1장을 시세 가격(price 1~9)에 바로 구매 — 이미 보유중이면 실패, 눈송이 부족이면 실패 */
    buyPocaCard: function (id) {
      var me = this.state.me;
      if (!me) return { ok: false, reason: 'no-me' };
      id = Number(id);
      if (!(id > 0)) return { ok: false, reason: 'invalid' };
      var price = Math.round(Number((MV.poca && MV.poca.priceOf) ? MV.poca.priceOf(id) : 1));
      if (!isFinite(price) || price < 1) price = 1;
      if (!Array.isArray(me.pocaIds)) me.pocaIds = [];
      if (me.pocaIds.indexOf(id) >= 0) return { ok: false, reason: 'owned' };
      if ((me.coins || 0) < price) return { ok: false, reason: 'coins', price: price, coins: me.coins || 0 };
      me.coins -= price;
      me.pocaIds.push(id);
      this.save();
      return { ok: true, id: id, price: price, dup: false, refund: 0, coins: me.coins };
    },
    /* ---------- 📒 바인더 — MAY MAGAZINE 포스터 아이템 ----------
       이미지(dataURL)는 저장하지 않는다. 화면에 보여줄 때만 canvas 로 만든다. */
    posterItems: function () {
      var me = this.state.me;
      return (me && me.posterItems) || [];
    },
    addPosterItem: function (pageId) {
      var me = this.state.me;
      if (!me || !pageId) return null;
      if (!Array.isArray(me.posterItems)) me.posterItems = [];
      var rec = { id: 'pi-' + pageId + '-' + Date.now(), pageId: pageId, at: Date.now() };
      me.posterItems.push(rec);
      if (me.posterItems.length > 40) me.posterItems = me.posterItems.slice(-40);
      this.save();
      return rec;
    },
    /* 벽 포스터 칸에 바로 걸기 (분철 성공 보상) */
    setPoster: function (idx, src) {
      var me = this.state.me;
      if (!me) return false;
      var pc = (MV.data.POSTERS || []).length || 4;
      if (!Array.isArray(me.posters)) me.posters = [];
      while (me.posters.length < pc) me.posters.push(null);
      if (idx < 0 || idx >= pc) return false;
      me.posters[idx] = src || null;
      var hh = this.state.houses[String(me.no)];
      if (hh) hh.posters = me.posters.slice();
      this.save();
      if (MV.cabin && MV.cabin.renderPosters) { try { MV.cabin.renderPosters(); } catch (e) {} }
      return true;
    },
    firstEmptyPoster: function () {
      var me = this.state.me;
      var pc = (MV.data.POSTERS || []).length || 4;
      if (!me || !Array.isArray(me.posters)) return -1;
      for (var i = 0; i < pc; i++) if (!me.posters[i]) return i;
      return -1;
    },
    toggleEquip: function (id) {
      var me = this.state.me;
      if (!me) return false;
      var i = me.equipped.indexOf(id);
      if (i >= 0) me.equipped.splice(i, 1);
      else me.equipped.push(id);
      this.save();
      return me.equipped.indexOf(id) >= 0;
    },
    equipped: function () {
      var me = this.state.me;
      return (me && me.equipped) || [];
    },
    equippedOf: function (no) {
      var h = this.house(no);
      var me = this.state.me;
      if (me && me.no === no) return me.equipped || [];
      return (h && h.equipped) || [];
    },

    /* ---------- 지훈존 진열대 (9칸) · 연성 아이템 ---------- */
    shelf: function () {
      var me = this.state.me;
      if (!me) return [null, null, null, null, null, null, null, null, null];
      if (!Array.isArray(me.shelf)) me.shelf = [];
      while (me.shelf.length < 9) me.shelf.push(null);
      return me.shelf.slice(0, 9);
    },
    setShelf: function (cell, id) {
      var me = this.state.me;
      if (!me) return false;
      cell = Math.max(0, Math.min(8, cell | 0));
      var sh = this.shelf();
      if (id) {
        var at = sh.indexOf(id);
        if (at >= 0) sh[at] = null;          // 같은 아이템은 한 칸에만
      }
      sh[cell] = id || null;
      me.shelf = sh;
      this.save();
      return true;
    },
    shelfAuto: function (id) {
      var sh = this.shelf();
      var at = sh.indexOf(id);
      if (at >= 0) return at;
      var free = sh.indexOf(null);
      if (free < 0) free = 0;
      this.setShelf(free, id);
      return free;
    },
    shelfOf: function (no) {
      var me = this.state.me;
      if (me && Number(me.no) === Number(no)) return this.shelf();
      var h = this.house(no);
      var out = (h && h.shelf) || [];
      while (out.length < 9) out = out.concat([null]);
      return out.slice(0, 9);
    },
    customItems: function () {
      var me = this.state.me;
      return (me && me.customItems) || [];
    },
    custom: function (id) {
      var list = this.customItems();
      for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
      return null;
    },
    customOf: function (no) {
      var me = this.state.me;
      if (me && Number(me.no) === Number(no)) return this.customItems();
      var h = this.house(no);
      return (h && h.custom) || [];
    },
    addCustomItem: function (item) {
      var me = this.state.me;
      if (!me) return null;
      if (!Array.isArray(me.customItems)) me.customItems = [];
      me.customItems.unshift(item);
      if (me.customItems.length > 12) me.customItems.length = 12;   // 최근 12개만
      this.save();
      return item;
    },
    removeCustomItem: function (id) {
      var me = this.state.me;
      if (!me) return;
      me.customItems = (me.customItems || []).filter(function (c) { return c.id !== id; });
      var sh = this.shelf();
      for (var i = 0; i < sh.length; i++) if (sh[i] === id) sh[i] = null;
      me.shelf = sh;
      this.save();
    },
    stickOf: function (no) {
      var me = this.state.me;
      if (me && Number(me.no) === Number(no)) return me.stick || null;
      var h = this.house(no);
      return (h && h.stick) || null;
    },
    setStick: function (patch) {
      var me = this.state.me;
      if (!me) return null;
      me.stick = Object.assign({ on: true, blink: false, color: 'green' }, me.stick || {}, patch || {});
      this.save();
      return me.stick;
    },

    /* ---------- 방명록 ---------- */
    notes: function (no) {
      return (this.state.guestbooks[String(no)] || []).slice().sort(function (a, b) { return (b.at || 0) - (a.at || 0); });
    },
    addNote: function (no, text) {
      var me = this.state.me;
      if (!me) return null;
      var k = String(no);
      var today = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
      var list = this.state.guestbooks[k] || (this.state.guestbooks[k] = []);
      if (this.wroteToday(no, today)) return { dup: true };
      var note = {
        id: 'note-' + no + '-' + Date.now(), nick: me.nickname, no: me.no,
        text: text, at: Date.now(), day: today
      };
      list.push(note);
      var reward = 0;
      if (no !== me.no && !this.wroteToday(no, today)) {
        reward = 5;
        me.flags = me.flags || {};
        var w2 = me.flags.wrote = me.flags.wrote || {};
        w2[String(no) + '@' + today] = true;
        me.coins = (me.coins || 0) + reward;
      }
      this.save();
      this._pushNote(note, no);
      return { note: note, reward: reward };
    },
    _pushNote: function (note, no) {
      if (!Cloud.on || typeof no !== 'number') return;   // 지훈이의 집('J') 등 특별관은 이 기기에만
      var self = this;
      this._pendingNote[note.id] = 1;
      Cloud.postNote({
        id: note.id, house_no: Number(no), nick: note.nick,
        from_no: typeof note.no === 'number' ? note.no : null,
        text: note.text, created_at: new Date(note.at).toISOString()
      }).then(function () {
        delete self._pendingNote[note.id];
        note.cloud = true;
      }, function () {
        delete self._pendingNote[note.id];
      });
    },
    /* v15 — 방 주인이 방명록 글 삭제 (공유 DB 행은 지우지 않고 이 기기에서 숨긴다) */
    removeNote: function (no, id) {
      var k = String(no);
      var list = this.state.guestbooks[k] || [];
      this.state.guestbooks[k] = list.filter(function (n) { return n.id !== id; });
      if (!Array.isArray(this.state.flags.hiddenNotes)) this.state.flags.hiddenNotes = [];
      if (this.state.flags.hiddenNotes.indexOf(id) < 0) this.state.flags.hiddenNotes.push(id);
      this.save();
      return true;
    },

    /* v15 — 🔑 이미 집이 있어요: 스레드 아이디로 내 집 불러오기
       · 공유 DB(village_houses)에 그 스레드로 지은 집이 있으면 그 행을 그대로 복원
       · ?cloud=off · 오프라인이면 이 기기 저장소의 집에서 찾는다 */
    findHouseByThreads: function (handle) {
      handle = String(handle || '').replace(/^@+/, '').trim().toLowerCase();
      if (!handle) return Promise.resolve(null);
      var self = this;
      var local = this._localByThreads(handle);
      if (!Cloud.on) return Promise.resolve(local ? { house: local, local: true } : null);
      return Cloud.findHouse(handle).then(function (row) {
        if (row) return { row: row, local: false };
        return local ? { house: local, local: true } : null;
      }, function () {
        return local ? { house: local, local: true } : null;
      });
    },

    _localByThreads: function (handle) {
      var s = this.state, found = null;
      Object.keys(s.houses || {}).forEach(function (k) {
        var h = s.houses[k];
        if (!h) return;
        var t = String(h.threads || '').replace(/^@+/, '').toLowerCase();
        if (t && t === handle) found = h;
      });
      return found;
    },

    /* 찾은 집을 내 집으로 세팅 (집 번호 · 스레드 ID · cabin_state 복원) */
    adoptHouse: function (found) {
      if (!found) return null;
      var s = this.state;
      if (found.row) {
        var r = found.row, cs = (r.cabin_state && typeof r.cabin_state === 'object') ? r.cabin_state : {};
        var no = Number(r.slot_no);
        var nick = r.nick || ('@' + (r.threads || ''));
        s.houses[String(no)] = rowHouse(r);
        var me = draftMe({ nickname: nick, threads: r.threads || '', roof: r.roof || 'mint', door: r.door || 'wood' }, no, 0);
        me.coins = Math.max(20, Number(me.coins) || 0);
        me.equipped = Array.isArray(cs.equipped) ? cs.equipped : me.equipped;
        me.posters = Array.isArray(cs.posters) && cs.posters.length ? cs.posters : me.posters;
        me.cabinLayout = cs.cabinLayout || {};
        me.book = cs.book || null;
        me.flags = cs.flags || me.flags;
        me.sosimiOutfit = cs.sosimiOutfit || null;
        me.shelf = Array.isArray(cs.shelf) ? cs.shelf : me.shelf;
        me.posterItems = Array.isArray(cs.posterItems) ? cs.posterItems : [];
        me.pocaIds = Array.isArray(cs.pocaIds) ? cs.pocaIds : [];
        me.customItems = Array.isArray(cs.custom) ? cs.custom : [];
        me.stick = cs.stick || me.stick;
        me.tvColor = cs.tvColor === 'pink' || cs.tvColor === 'purple' ? cs.tvColor : (r.tv_color === 'pink' ? 'pink' : 'purple');
        s.me = normalize({ me: me, version: 2 }).me;
        this._houseOwned = true;
        this._pushedState = canon(cabinStateOf(s.me));
        this.save();
        return s.me;
      }
      var h = found.house;
      if (!h) return null;
      var no2 = Number(h.no);
      var me2 = draftMe({ nickname: h.nick, threads: h.threads || '', roof: h.roof || 'mint', door: h.door || 'wood' }, no2, 0);
      me2.coins = Math.max(20, Number(me2.coins) || 0);
      if (Array.isArray(h.equipped)) me2.equipped = h.equipped;
      if (Array.isArray(h.posters) && h.posters.length) me2.posters = h.posters;
      if (h.cabinLayout) me2.cabinLayout = h.cabinLayout;
      if (h.flags) me2.flags = h.flags;
      if (Array.isArray(h.shelf)) me2.shelf = h.shelf;
      if (Array.isArray(h.pocaIds)) me2.pocaIds = h.pocaIds;
      if (Array.isArray(h.custom)) me2.customItems = h.custom;
      if (h.stick) me2.stick = h.stick;
      h.mine = true;
      s.houses[String(no2)] = h;
      s.me = normalize({ me: me2, version: 2 }).me;
      this._houseOwned = null;
      this.save();
      return s.me;
    },

    wroteToday: function (no, day) {
      var me = this.state.me;
      if (!me || !me.flags || !me.flags.wrote) return false;
      return !!me.flags.wrote[String(no) + '@' + day];
    },

    /* ---------- v12 마을 메인트리 회전 각도 — 모두에게 마지막 각도 공유 ----------
       방명록 테이블(village_guestbooks)의 house_no=0 메타 행을 쓴다(새 테이블 없음).
       ?cloud=off 이면 DB 요청 금지 — 호출부(village.js)가 localStorage 로만 동작한다. */
    pullTreeRot: function () {
      if (!Cloud.on) return Promise.resolve(null);
      return Cloud.getTreeRot().then(function (v) { return v; }, function () { return null; });
    },
    pushTreeRot: function (rot) {
      if (!Cloud.on) return Promise.resolve(false);
      var v = Number(Number(rot).toFixed(4));
      if (!isFinite(v)) return Promise.resolve(false);
      return Cloud.postTreeRot({
        id: 'trot_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        house_no: 0, nick: '__tree_rot__', text: String(v)
      }).then(function () { return true; }, function () { return false; });
    },

    /* ---------- 어드벤트 ---------- */
    adventOpen: function (day, pack) {
      var me = this.state.me;
      var key = String(day);
      if (this.state.advent[key]) return null;
      this.state.advent[key] = { sticker: pack.sticker, coins: pack.coins, fortune: pack.fortune,
        item: pack.item || null, at: Date.now() };
      if (me) me.coins = (me.coins || 0) + pack.coins;
      else this.state.pendingCoins = Math.max(0, (this.state.pendingCoins || 0) + pack.coins);
      this.save();
      return this.state.advent[key];
    },
    adventHas: function (day) { return !!this.state.advent[String(day)]; },
    adventRecord: function (day) { return this.state.advent[String(day)] || null; },

    /* ---------- 출석 ---------- */
    attend: function () {
      var me = this.state.me;
      var today = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
      if (this.state.lastAttend === today) return 0;
      this.state.lastAttend = today;
      if (me) me.coins = (me.coins || 0) + 3;
      else this.state.pendingCoins = Math.max(0, (this.state.pendingCoins || 0) + 3);
      this.save();
      return 3;
    },

    resetAll: function () {
      var self = this;
      return this.adapter.clear().then(function () {
        self.state = seed(blankState());
        self._pushedState = null;
        self._houseOwned = null;
        return self.save();
      });
    }
  };

  MV.store = Store;
})(window);
