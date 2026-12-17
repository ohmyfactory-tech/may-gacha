/* 메이마을 v8 — 🧺 메이 플리마켓 (유저 제작 굿즈 거래 · 판매 정산 · 관리자 숨김)
   ------------------------------------------------------------------
   · 마법사집에서 연성한 굿즈를 가격(30/50/100)을 붙여 상점에 등록한다
   · 다른 메이가 사면 village_sales 에 판매 기록이 쌓인다
   · 제작자는 다음 동기화 때 미수령(claimed=false) 판매를 눈송이로 자동 정산
   · DB 테이블이 없거나(404) 권한/네트워크 문제면 조용히 이 기기 저장으로 폴백
   ------------------------------------------------------------------ */
(function (w, d) {
  'use strict';
  var MV = w.MV = w.MV || {};
  var U = MV.util, S = MV.store;
  var CFG = MV.data.CONFIG || {};

  function M() { return MV.data.MARKET || {}; }
  function tables() {
    return { items: M().TABLE_ITEMS || 'village_market_items', sales: M().TABLE_SALES || 'village_sales' };
  }

  /* ------------------------------------------------------------------
     REST (공개 publishable 키 · service_role 금지)
     ------------------------------------------------------------------ */
  var URLBASE = String(CFG.SUPABASE_URL || '').replace(/\/+$/, '');
  var KEY = String(CFG.SUPABASE_KEY || '').trim();
  var forcedOff = false;
  try { if (w.location && /(?:^|[?&])cloud=off(?:&|$)/.test(w.location.search || '')) forcedOff = true; } catch (e) {}
  var net = { on: !!(URLBASE && KEY && /^https?:\/\//i.test(URLBASE) && !forcedOff), live: false, error: '', blocked: false };
  var OKKEY = 'may.market.ok';
  function marketOk() { try { return w.localStorage.getItem(OKKEY) === '1'; } catch (e) { return false; } }
  function markOk(v) { try { w.localStorage.setItem(OKKEY, v ? '1' : '0'); } catch (e) {} }

  function rest(path, opt) {
    opt = opt || {};
    if (!net.on) return Promise.reject(new Error('disabled'));
    var h = { apikey: KEY, 'Content-Type': 'application/json' };
    if (/^eyJ/.test(KEY)) h.Authorization = 'Bearer ' + KEY;
    if (opt.headers) { for (var k in opt.headers) if (Object.prototype.hasOwnProperty.call(opt.headers, k)) h[k] = opt.headers[k]; }
    var init = { method: opt.method || 'GET', headers: h };
    if (opt.body !== undefined) init.body = JSON.stringify(opt.body);
    var ac = (typeof w.AbortController === 'function') ? new w.AbortController() : null;
    var timer = null;
    if (ac) { init.signal = ac.signal; timer = setTimeout(function () { try { ac.abort(); } catch (e) {} }, opt.timeout || 10000); }
    return fetch(URLBASE + '/rest/v1/' + path, init).then(function (res) {
      if (timer) clearTimeout(timer);
      if (res.status === 204) { net.live = true; return []; }
      return res.text().then(function (t) {
        var body = null;
        if (t) { try { body = JSON.parse(t); } catch (e2) { body = t; } }
        if (!res.ok) {
          var err = new Error('HTTP ' + res.status); err.status = res.status; err.body = body;
          // 테이블이 아직 없으면(404) 이번 세션에서는 DB 시도를 멈추고 로컬로만 동작
          if (res.status === 404 || res.status === 401 || res.status === 403) net.blocked = true;
          throw err;
        }
        net.live = true; net.error = ''; markOk(true);
        return body;
      });
    }, function (e2) {
      if (timer) clearTimeout(timer);
      net.live = false;
      net.error = (e2 && e2.name === 'AbortError') ? 'timeout' : 'network';
      var err = new Error(net.error); err.status = 0; throw err;
    });
  }

  /* ------------------------------------------------------------------
     아이템 정규화 — DB 행 · 로컬 · 시드
     ------------------------------------------------------------------ */
  function rowToItem(r) {
    return {
      id: String(r.id), n: r.name || '메이 굿즈', kind: r.kind || 'etc', frame: r.frame || 'clean',
      img: r.img || '', e: r.emoji || '✨', price: (r.price | 0) || M().DEFAULT_PRICE,
      seller: Number(r.seller_house_no) || 0, sellerNick: r.seller_nick || '메이',
      hidden: !!r.hidden, seed: !!r.seed, local: !!r.local,
      at: r.created_at ? Date.parse(r.created_at) : (r.at || Date.now())
    };
  }
  function seedItems() { return (M().SEED || []).map(rowToItem); }
  function myCustomToItem(c, price) {
    return {
      id: c.id, n: c.n, kind: c.kind, frame: c.frame, img: c.img, e: '✨',
      price: price || M().DEFAULT_PRICE, seller: (S.me() || {}).no | 0,
      sellerNick: (S.me() || {}).nickname || '메이', at: c.at || Date.now()
    };
  }

  /* 로컬 캐시 + 시드 */
  function cached() {
    var list = (S.state.market || []).slice();
    var seeds = seedItems().filter(function (s) {
      return !list.some(function (x) { return x.id === s.id; });
    });
    return list.concat(seeds);
  }

  function saveCache(list) {
    S.state.market = list.filter(function (x) { return !x.seed; });
    S.save();
  }

  /* ------------------------------------------------------------------
     목록
     ------------------------------------------------------------------ */
  function canNet() { return net.on && !net.blocked; }

  function list(cb) {
    var local = cached();
    if (cb) cb(local);
    if (!canNet()) return Promise.resolve(local);
    var t = tables();
    return rest(t.items + '?select=id,seller_house_no,seller_nick,name,kind,frame,img,price,hidden,created_at&hidden=eq.false&order=created_at.desc&limit=60')
      .then(function (rows) {
        var items = (rows || []).map(rowToItem);
        saveCache(items);
        var all = items.concat(seedItems());
        if (cb) cb(all);
        return all;
      }, function () { return local; });
  }

  /* ------------------------------------------------------------------
     등록 (마법사집 → 상점)
     ------------------------------------------------------------------ */
  function publish(custom, price, cb) {
    price = price || M().DEFAULT_PRICE;
    var me = S.me();
    if (!me) return Promise.resolve({ ok: false, reason: 'no-house' });
    var it = myCustomToItem(custom, price);
    it.local = true;
    // 이 기기 캐시에 먼저 넣는다 (오프라인에서도 보이게)
    var cache = (S.state.market || []).filter(function (x) { return x.id !== it.id; });
    cache.unshift(it);
    saveCache(cache);
    if (cb) cb(it);
    if (!canNet()) return Promise.resolve({ ok: true, local: true, item: it });
    var t = tables();
    return rest(t.items, {
      method: 'POST', headers: { Prefer: 'return=representation' },
      body: {
        id: it.id, seller_house_no: Number(me.no), seller_nick: me.nickname,
        name: it.n, kind: it.kind, frame: it.frame, img: it.img || '',
        price: price, hidden: false
      }
    }).then(function () {
      it.local = false;
      return { ok: true, item: it };
    }, function () {
      return { ok: true, local: true, item: it };
    });
  }

  /* ------------------------------------------------------------------
     구매
     ------------------------------------------------------------------ */
  function buy(it, cb) {
    var me = S.me();
    if (!me) return { ok: false, reason: 'no-house' };
    if (!it) return { ok: false, reason: 'no-item' };
    if (it.seller && Number(it.seller) === Number(me.no)) return { ok: false, reason: 'mine' };
    if (!S.spend(it.price)) return { ok: false, reason: 'coins' };
    // 내 굿즈로 복사 (진열대에 놓을 수 있게)
    var copy = {
      id: 'c-' + Date.now().toString(36) + '-' + Math.floor(Math.random() * 900 + 100),
      n: it.n, kind: it.kind, frame: it.frame, img: it.img || '', e: it.e || '✨',
      mak: '플리마켓', at: Date.now(), fromMarket: it.id
    };
    S.addCustomItem(copy);
    var cell = S.shelfAuto(copy.id);
    // 판매 기록 — 시드가 아닌 실제 판매자에게만
    var sale = {
      id: 's-' + it.id + '-' + Date.now().toString(36),
      item_id: it.id, item_name: it.n, seller_house_no: Number(it.seller) || 0,
      buyer_house_no: Number(me.no), amount: it.price, claimed: false, at: Date.now()
    };
    if (!it.seed && it.seller) {
      var t = tables();
      if (canNet()) {
        rest(t.sales, {
          method: 'POST', headers: { Prefer: 'return=representation' },
          body: {
            id: sale.id, item_id: sale.item_id, item_name: sale.item_name,
            seller_house_no: sale.seller_house_no, buyer_house_no: sale.buyer_house_no,
            amount: sale.amount, claimed: false
          }
        }).catch(function () {});
      }
      // 이 기기 기록 (같은 기기에서 판매·정산 흐름을 확인할 수 있게)
      var sales = (S.state.sales || []).slice();
      sales.push(sale);
      S.state.sales = sales.slice(-40);
      S.save();
    }
    if (MV.ui && MV.ui.syncCoins) MV.ui.syncCoins();
    if (cb) cb(copy, cell);
    return { ok: true, item: copy, cell: cell };
  }

  /* ------------------------------------------------------------------
     정산 — 미수령 판매를 눈송이로
     ------------------------------------------------------------------ */
  var claiming = false, lastClaimToast = 0;
  /* 받침에 맞는 조사 (포카이/포카가) */
  function josa(word, withB, withoutB) {
    word = String(word || '');
    if (!word) return withB;
    var c = word.charCodeAt(word.length - 1);
    if (c < 0xAC00 || c > 0xD7A3) return word + withoutB;
    return word + (((c - 0xAC00) % 28) ? withB : withoutB);
  }

  function credit(sale) {
    S.addCoins(sale.amount | 0);
    if (MV.ui && MV.ui.syncCoins) MV.ui.syncCoins();
    if (MV.town && MV.town.syncCoins) MV.town.syncCoins();
    var msg = '🎉 내가 만든 ' + josa(sale.item_name || '굿즈', '이', '가') + ' 팔려서 +' + (sale.amount | 0) + ' 눈송이 정산됐어요!';
    U.toast(msg, 4200);
    U.sfx.coin();
    setTimeout(function () { U.sfx.good(); }, 220);
  }

  function claim() {
    var me = S.me();
    if (!me || claiming) return Promise.resolve(0);
    claiming = true;
    var done = function () { claiming = false; };
    if (!canNet() || !marketOk()) {
      // 아직 DB 테이블이 없거나(SQL 실행 전) 한 번도 연결된 적이 없으면 이 기기 기록만 정산
      var local = (S.state.sales || []).filter(function (s) {
        return !s.claimed && Number(s.seller_house_no) === Number(me.no);
      });
      local.forEach(function (s) { s.claimed = true; credit(s); });
      if (local.length) S.save();
      done();
      return Promise.resolve(local.length);
    }
    var t = tables();
    return rest(t.sales + '?seller_house_no=eq.' + Number(me.no) + '&claimed=eq.false&select=id,item_name,amount,seller_house_no,claimed')
      .then(function (rows) {
        var q = (rows || []).map(function (r) {
          return rest(t.sales + '?id=eq.' + encodeURIComponent(r.id) + '&claimed=eq.false', {
            method: 'PATCH', headers: { Prefer: 'return=representation' },
            body: { claimed: true }
          }).then(function (p) {
            if (Array.isArray(p) && p.length) credit({ item_name: r.item_name, amount: r.amount });
            return p;
          }, function () { return null; });
        });
        return Promise.all(q).then(function () { done(); return q.length; });
      }, function () {
        // 테이블 없음/권한/오프라인 → 이 기기 기록으로 조용히 폴백
        var local = (S.state.sales || []).filter(function (s) {
          return !s.claimed && Number(s.seller_house_no) === Number(me.no);
        });
        local.forEach(function (s) { s.claimed = true; credit(s); });
        if (local.length) S.save();
        done();
        return local.length;
      });
  }

  /* ------------------------------------------------------------------
     숨김/삭제 (관리자 · 판매자)
     ------------------------------------------------------------------ */
  function isAdmin() { return !!w.MV.adminUnlocked; }

  function hide(it, cb) {
    var me = S.me();
    var mine = me && Number(it.seller) === Number(me.no);
    if (!isAdmin() && !mine) return Promise.resolve(false);
    var cache = (S.state.market || []).filter(function (x) { return x.id !== it.id; });
    saveCache(cache);
    if (cb) cb();
    var t = tables();
    if (!canNet() || it.seed) return Promise.resolve(true);
    return rest(t.items + '?id=eq.' + encodeURIComponent(it.id), {
      method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: { hidden: true }
    }).then(function () { return true; }, function () {
      return rest(t.items + '?id=eq.' + encodeURIComponent(it.id), { method: 'DELETE' })
        .then(function () { return true; }, function () { return true; });
    });
  }

  /* ------------------------------------------------------------------
     가격 선택 UI (연성 결과 · 플리마켓 등록)
     ------------------------------------------------------------------ */
  function priceRow(sel) {
    var prices = M().PRICES || [30, 50, 100];
    sel = sel || M().DEFAULT_PRICE || 50;
    return '<div class="mk-prices" id="mkPrices">' + prices.map(function (p) {
      return '<button type="button" class="mk-price' + (p === sel ? ' on' : '') + '" data-price="' + p + '">❄️ ' + p + '</button>';
    }).join('') + '</div>';
  }

  function registerFlow(custom, opts) {
    opts = opts || {};
    var sel = M().DEFAULT_PRICE || 50;
    MV.ui.modal({
      title: '🏪 메이 플리마켓에 등록', sub: '다른 메이가 사면 눈송이로 정산돼요',
      body:
        '<div class="mk-preview"><span class="si si-custom si-cf-' + (custom.frame || 'clean') + '">' +
          (custom.img ? '<img src="' + custom.img + '" alt="">' : '<span class="si-emo">✨</span>') +
        '</span></div>' +
        '<div class="mk-name">' + U.esc(custom.n) + '</div>' +
        '<p class="sub" style="text-align:center;margin:2px 0 10px">판매 가격을 골라 주세요</p>' +
        priceRow(sel) +
        '<p class="note">팔리면 다음 접속 때 <b>+가격</b> 만큼 눈송이가 자동으로 들어와요.<br>가격은 등록 후에도 새로 등록하면 바꿀 수 있어요.</p>' +
        '<div class="mrow"><button class="cbtn gold" id="mkGo" style="width:100%">🏪 이 가격으로 등록</button></div>',
      onOpen: function () {
        var box = U.$('#mkPrices');
        if (box) box.onclick = function (e) {
          var b = e.target.closest('[data-price]');
          if (!b) return;
          sel = parseInt(b.dataset.price, 10) || 50;
          U.sfx.tap();
          U.$$('.mk-price', box).forEach(function (x) { x.classList.toggle('on', x === b); });
        };
        U.$('#mkGo').onclick = function () {
          U.sfx.good();
          publish(custom, sel, function () {
            MV.ui.close();
            U.toast('🏪 메이 플리마켓에 ' + custom.n + ' 등록! (' + sel + '❄️)', 3200);
            if (opts.onDone) opts.onDone();
          });
        };
      }
    });
  }

  /* ------------------------------------------------------------------
     플리마켓 패널
     ------------------------------------------------------------------ */
  function openPanel() {
    var panel = U.$('#townPanel');
    if (!panel) return;
    var me = S.me();
    var ui = MV.shopui;
    ui.mount(
      ui.hero('market') +
      ui.sheet({
        title: '🧺 메이 플리마켓',
        sub: '메이들이 직접 만든 굿즈를 사고팔아요',
        body: '<div class="mk-top">' +
                '<button class="cbtn gold" id="mkUpload" type="button">🪄 내 상품 올리기</button>' +
              '</div>' +
              '<div class="tp-list" id="mkList"><p class="note" style="margin:8px 0">불러오는 중…</p></div>',
        note: '판매 수익은 다음 접속 때 자동 정산돼요'
      })
    );
    var up = U.$('#mkUpload');
    if (up) up.onclick = function () {
      U.sfx.open();
      if (MV.town && MV.town.openMagic) MV.town.openMagic({ id: 'magic', n: '지훈 마법사집', e: '🪄', note: '사진을 넣으면 배경을 지우고 스티커·폴라로이드로 연성해요' });
    };

    panel.onclick = function (e) {
      if (e.target.closest('[data-shop-close]')) { MV.town.closePanel(); return; }
      var buyB = e.target.closest('[data-mkbuy]');
      if (buyB) {
        var it = curItems.filter(function (x) { return x.id === buyB.dataset.mkbuy; })[0];
        if (!it) return;
        if (!S.me()) { U.sfx.error(); U.toast('먼저 마을에 입주하면 살 수 있어요 🏡'); return; }
        var r = buy(it);
        if (!r.ok) {
          U.sfx.error();
          U.toast(r.reason === 'coins' ? '눈송이가 모자라요 (❄️ ' + S.coins() + '/' + it.price + ')'
            : r.reason === 'mine' ? '내가 만든 굿즈는 살 수 없어요 🙂' : '구매하지 못했어요', 2600);
          return;
        }
        U.sfx.coin(); setTimeout(function () { U.sfx.good(); }, 120);
        U.toast('🧺 ' + it.n + ' 구매! 지훈존 ' + (r.cell + 1) + '번 칸에 진열했어요', 3200);
        if (MV.cabin && MV.cabin.renderShelf) { try { MV.cabin.renderShelf(); } catch (e) {} }
        renderList();
        return;
      }
      var hideB = e.target.closest('[data-mkhide]');
      if (hideB) {
        var it2 = curItems.filter(function (x) { return x.id === hideB.dataset.mkhide; })[0];
        if (!it2) return;
        hide(it2, function () { U.toast('상점에서 내렸어요 🗑️'); renderList(); });
      }
    };

    function renderList() {
      var box = U.$('#mkList');
      if (!box) return;
      list(function (items) {
        curItems = items;
        var mine = S.me() ? Number(S.me().no) : -1;
        var rows = items.map(function (it) {
          var own = it.seller && Number(it.seller) === mine;
          var art = it.img
            ? '<span class="si si-custom si-cf-' + U.esc(it.frame || 'clean') + '"><img src="' + U.esc(it.img) + '" alt=""></span>'
            : '<span class="si si-custom"><span class="si-emo">' + U.esc(it.e || '✨') + '</span></span>';
          var btn = own
            ? '<button class="sb owned" data-mkhide="' + it.id + '">' + (isAdmin() ? '🗑 숨김' : '판매중 ✓') + '</button>'
            : '<button class="sb buy" data-mkbuy="' + it.id + '">❄️ ' + it.price + '</button>';
          var adm = (isAdmin() && !own)
            ? '<button class="adm-del" data-mkhide="' + it.id + '" aria-label="관리자 숨김">🗑️</button>' : '';
          return '<div class="goods shop-card">' +
            '<div class="gd-thumb cream">' + art + '</div>' +
            '<div class="gd-meta"><b>' + U.esc(it.n) + '</b>' +
              '<span>' + U.esc(it.sellerNick || '메이') + (it.seed ? ' · 추천' : ' 메이의 굿즈') + '</span></div>' +
            btn + adm + '</div>';
        }).join('');
        box.innerHTML = rows || '<p class="note" style="margin:8px 0">아직 등록된 굿즈가 없어요.<br>🪄 마법사집에서 첫 굿즈를 등록해 보세요!</p>';
      });
    }
    var curItems = [];
    renderList();
    // 패널을 열 때 한 번 DB 정산도 시도 (SQL 실행 후 첫 성공에서 markOk)
    setTimeout(function () { claim(); }, 400);
  }

  MV.market = {
    list: list, publish: publish, buy: buy, claim: claim, hide: hide,
    openPanel: openPanel, registerFlow: registerFlow, priceRow: priceRow,
    isAdmin: isAdmin, info: net, ready: marketOk, canNet: canNet
  };
})(window, document);
