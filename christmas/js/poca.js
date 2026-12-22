/* ============================================================
   📸 포카 상점 (v22) — 지훈 포카 780종 랜덤팩 · 780종 도감 · 카드별 지정 구매
   ------------------------------------------------------------
   · 쇼핑마을 '📸 포카 상점' 건물 → 쇼핑 패널(#townPanel)
   · 탭 1 🎁 앨범별 뽑기 : 38개 앨범별 보유 현황(N / M장) +
       "❄️ 1 눈송이로 랜덤 1장 뽑기" → 신규 NEW! / 중복이면 환급 없음 (그대로)
   · 탭 2 📖 780종 도감 : 전체 수집률(N / 780장 · %) + 앨범 필터
       보유 = 컬러 선명하게 + '보유중' / 미보유 = 흐린 잠금 실루엣
       카드마다 시세 가격 배지 '❄️ 1~9' (poca_data.js 의 price)
   · v22 카드별 지정 구매 : 미보유 카드를 탭 → 카드 상세에서 "❄️ N송이로 바로 구매"
       · 보유중 카드는 구매 버튼 비활성(보유중) — 중복 구매되지 않는다
       · 눈송이가 모자라면 안내 메시지 뒤 차감 없음
       · 성공 시 store.js buyPocaCard() → me.coins 차감 · me.pocaIds 추가 · save() (Supabase 연동 그대로)
   · 보유 포카는 me.pocaIds (숫자 ID 배열) 에만 저장한다
   · 이미지 : https://jihoon-pocalist.vercel.app + encodeURI(image)
   ============================================================ */
(function (w, d) {
  'use strict';
  var MV = w.MV = w.MV || {};
  var U = MV.util, S = MV.store;

  var COST = 1;           // 랜덤 1장 가격
  var DUP_REFUND = 0;     // 중복이면 돌려받는 눈송이 (가격이 1송이라 환급 없음)

  /* v17 — 앨범 대표 사진을 실제 앨범 커버로 (assets/albums/*.webp · 정사각형)
     카탈로그 38개 묶음 중 박지훈 솔로 앨범 9종에 매칭. 나머지(MD·시즌그리팅·광고·잡지 등)와
     카탈로그에 아직 없는 워너원 앨범은 기존처럼 첫 포카 사진을 대표 사진으로 둔다. */
  var ALBUM_COVER = {
    '싱글 1집 RE:FLECT': 'solo-10-reflect',
    '미니 1집 O\'CLOCK': 'solo-01-oclock',
    '미니 2집 360': 'solo-02-360',
    '미니 3집 THE W': 'solo-03-the-w',
    '미니 4집 My Collection': 'solo-05-my-collection',
    '미니 5집 HOT&COLD': 'solo-06-hot-and-cold',
    '미니 6집 THE ANSWER': 'solo-08-the-answer',
    '미니 7집 BLANK or BLACK': 'solo-09-blank-or-black',
    '정규 1집 MASSAGE': 'solo-04-message'   // 카탈로그 쪽 표기가 MASSAGE(오타) — 실제 앨범 MESSAGE
  };
  function albumCoverURL(a) {
    var f = a && ALBUM_COVER[a.key];
    return f ? 'assets/albums/' + f + '.webp' : '';
  }

  var ready = false;
  var ITEMS = [], BY_ID = {}, ALBUMS = [], ALBUM_BY_KEY = {}, CATS = [], TOTAL = 0;

  /* v22 — 카드 시세 가격(1~9 정수 송이). 데이터가 없거나 범위 밖이면 1송이 */
  function clampPrice(v) {
    var n = Math.round(Number(v));
    if (!isFinite(n) || n < 1) n = 1;
    if (n > 9) n = 9;
    return n;
  }

  var tab = 'pack';
  var cat = 'all';
  var q = '';
  var bookAlbum = 'all';
  var last = null;        // 마지막 뽑기 결과 { id, dup, refund }

  /* ---------------- 카탈로그 인덱스 ---------------- */
  function build() {
    if (ready) return;
    var raw = (MV.data && MV.data.POCA) || {};
    var base = String(raw.BASE || 'https://jihoon-pocalist.vercel.app').replace(/\/+$/, '');
    var list = Array.isArray(raw.ITEMS) ? raw.ITEMS : [];
    var amap = {};
    list.forEach(function (x) {
      if (!x || x.id == null) return;
      var it = {
        id: Number(x.id),
        n: String(x.name == null ? '' : x.name).trim() || ('포카 ' + x.id),
        name: String(x.name == null ? '' : x.name).trim() || ('포카 ' + x.id),
        album: String(x.album == null ? '' : x.album).trim(),
        category: String(x.category == null ? '' : x.category).trim(),
        year: String(x.year == null ? '' : x.year).trim(),
        image: String(x.image == null ? '' : x.image),
        price: clampPrice(x.price),        // v22 — 시세 가격(1~9송이)
        img: base + encodeURI(String(x.image == null ? '' : x.image)),
        kind: 'poca', e: '📸'
      };
      ITEMS.push(it);
      BY_ID[it.id] = it;
      var key = it.album || '기타';
      if (!amap[key]) {
        amap[key] = { key: key, name: key, category: it.category || '기타', ids: [], total: 0 };
        ALBUMS.push(amap[key]);
      }
      amap[key].ids.push(it.id);
      amap[key].total++;
    });
    ALBUMS.forEach(function (a) {
      ALBUM_BY_KEY[a.key] = a;
      if (CATS.indexOf(a.category) < 0) CATS.push(a.category);
    });
    TOTAL = ITEMS.length;
    ready = true;
  }

  function item(id) {
    build();
    if (typeof id === 'string' && id.indexOf('poca:') === 0) id = id.slice(5);
    return BY_ID[Number(id)] || null;
  }
  function shelfItem(key) {
    var it = item(key);
    if (!it) return null;
    return it;   // { id(숫자), n, name, album, category, year, img, kind:'poca' }
  }
  function url(id) { var it = item(id); return it ? it.img : ''; }
  function ownedIds() {
    build();
    var list = (S.pocaIds && S.pocaIds()) || [];
    return list.filter(function (id) { return !!BY_ID[id]; });
  }
  function ownedSet() {
    var set = {};
    ownedIds().forEach(function (id) { set[id] = true; });
    return set;
  }
  function ownedItems() {
    return ownedIds().map(function (id) { return BY_ID[id]; }).filter(Boolean);
  }
  function has(id) { build(); return !!(S.hasPoca && S.hasPoca(id)); }
  function priceOf(id) { var it = item(id); return it ? it.price : 1; }
  function albumOwnedCount(album, set) {
    var n = 0;
    album.ids.forEach(function (id) { if (set[id]) n++; });
    return n;
  }
  function pctText(n, total) {
    if (!total) return '0%';
    var p = (n / total) * 100;
    return (Math.round(p * 10) / 10).toFixed(1).replace(/\.0$/, '') + '%';
  }

  /* ---------------- 화면 ---------------- */
  function panel() { return U.$('#townPanel'); }
  function syncCoins() {
    if (MV.town && MV.town.syncCoins) { try { MV.town.syncCoins(); } catch (e) {} }
    if (MV.ui && MV.ui.syncCoins) { try { MV.ui.syncCoins(); } catch (e2) {} }
  }

  function resultHTML(r) {
    var p = item(r.id);
    if (!p) return '';
    return '<div class="pk-result ' + (r.dup ? 'dup' : 'new') + '" id="pkResult" data-id="' + p.id + '">' +
      '<div class="pk-sparks" aria-hidden="true"><i>✦</i><i>❄️</i><i>✨</i><i>✦</i><i>❄️</i></div>' +
      '<div class="pk-r-card">' +
        '<img src="' + U.esc(p.img) + '" alt="' + U.esc(p.n) + '">' +
        '<span class="pk-badge">' + (r.dup ? '중복!' : 'NEW!') + '</span>' +
      '</div>' +
      '<div class="pk-r-info">' +
        '<span class="pk-r-alb">' + U.esc(p.album) + ' · ' + U.esc(p.category) + '</span>' +
        '<b>' + U.esc(p.n) + '</b>' +
        '<em class="pk-r-msg">' + (r.dup ? '중복! 이미 가진 포카예요' : '🎉 새 포카 획득! 컬렉션에 추가됐어요') + '</em>' +
      '</div>' +
      '<button class="pk-ok" data-pk-ok="1" type="button">확인</button>' +
    '</div>';
  }

  function albumCardHTML(a, idx, set) {
    var got = albumOwnedCount(a, set);
    var done = got >= a.total && a.total > 0;
    var pct = a.total ? Math.round((got / a.total) * 1000) / 10 : 0;
    var cover = BY_ID[a.ids[0]];
    var cv = albumCoverURL(a);              // v17 — 실제 앨범 커버가 있으면 그걸 대표 사진으로
    var s = (a.name + ' ' + a.category).toLowerCase();
    return '<div class="pk-album' + (done ? ' done' : '') + '" data-alb="' + idx + '" data-cat="' + U.esc(a.category) + '" data-s="' + U.esc(s) + '">' +
      '<div class="pk-alb-cover' + (cv ? ' sq alb-cover' : '') + '">' + (cv
        ? '<img loading="lazy" decoding="async" src="' + U.esc(cv) + '" alt="' + U.esc(a.name) + ' 앨범 커버">'
        : (cover ? '<img loading="lazy" decoding="async" src="' + U.esc(cover.img) + '" alt="">' : '📸')) + '</div>' +
      '<div class="pk-alb-main">' +
        '<div class="pk-alb-top"><b>' + U.esc(a.name) + '</b><span class="pk-cat">' + U.esc(a.category) + '</span></div>' +
        '<div class="pk-alb-meta"><span class="pk-count">' + got + ' / ' + a.total + '장</span>' +
          '<span class="pk-bar"><i style="width:' + pct + '%"></i></span></div>' +
        '<button class="pk-draw" data-draw="' + idx + '" type="button"' + (done ? ' disabled' : '') + '>' +
          (done ? '✨ 컬렉션 완성!' : '❄️ ' + COST + ' 눈송이로 랜덤 1장 뽑기') + '</button>' +
      '</div>' +
    '</div>';
  }

  function packBodyHTML() {
    var set = ownedSet();
    var h = '';
    if (last) h += resultHTML(last);
    h += '<div class="pk-tools pk-tools-sticky" id="pkTools">' +
      '<input type="search" id="pkSearch" class="pk-search" placeholder="🔍 앨범·카테고리 검색 (예: BLANK, MD)" autocomplete="off" value="' + U.esc(q) + '">' +
      '<div class="pk-cats" id="pkCats">' +
        '<button type="button" class="pk-catchip' + (cat === 'all' ? ' on' : '') + '" data-pk-cat="all">전체 ' + ALBUMS.length + '</button>' +
        CATS.map(function (c) {
          return '<button type="button" class="pk-catchip' + (cat === c ? ' on' : '') + '" data-pk-cat="' + U.esc(c) + '">' + U.esc(c) + '</button>';
        }).join('') +
      '</div>' +
    '</div>' +
    '<div class="pk-albums" id="pkAlbums">' + ALBUMS.map(function (a, i) { return albumCardHTML(a, i, set); }).join('') + '</div>' +
    '<p class="pk-nores" id="pkNoRes" hidden>🔍 검색 결과가 없어요</p>' +
    '<p class="pk-tip">앨범을 고르면 그 앨범 포카 중 <b>랜덤 1장</b>이 나와요 · 이미 가진 포카가 나오면 중복!<br>📖 도감에서 원하는 카드는 <b>시세(❄️ 1~9송이)</b>로 바로 살 수 있어요</p>';
    return h;
  }

  function bookCardHTML(it, on) {
    return '<button type="button" class="pk-card' + (on ? ' on' : ' off') + '" data-poca="' + it.id + '" ' +
      'aria-label="' + U.esc(it.n) + (on ? ' 보유중' : ' 미보유') + ' · 시세 ' + it.price + '송이" title="' + U.esc(it.n) + '">' +
      '<img loading="lazy" decoding="async" src="' + U.esc(it.img) + '" alt="">' +
      (on ? '<span class="pk-owned">보유중</span>' : '<span class="pk-lock" aria-hidden="true">🔒</span>') +
      '<span class="pk-price">❄️ ' + it.price + '</span>' +
    '</button>';
  }

  function bookGridHTML() {
    var set = ownedSet();
    var list = [];
    if (bookAlbum === 'all') list = ITEMS;
    else {
      var a = ALBUMS[Number(bookAlbum)];
      if (a) list = a.ids.map(function (id) { return BY_ID[id]; }).filter(Boolean);
    }
    return list.map(function (it) { return bookCardHTML(it, !!set[it.id]); }).join('');
  }

  function bookBodyHTML() {
    var own = ownedIds().length;
    var pct = TOTAL ? (own / TOTAL) * 100 : 0;
    return '<div class="pk-bookhead">' +
      '<div class="pk-prog">' +
        '<div class="pk-prog-t"><b class="pk-total">' + own + ' / ' + TOTAL + '장</b><span class="pk-pct">' + pctText(own, TOTAL) + ' 수집</span></div>' +
        '<div class="pk-progbar"><i style="width:' + (Math.round(pct * 10) / 10) + '%"></i></div>' +
      '</div>' +
      '<select id="pkBookAlb" class="pk-select" aria-label="앨범 필터">' +
        '<option value="all">전체 앨범 · ' + TOTAL + '장</option>' +
        ALBUMS.map(function (a, i) {
          return '<option value="' + i + '"' + (String(bookAlbum) === String(i) ? ' selected' : '') + '>' + U.esc(a.name) + ' (' + a.total + '장)</option>';
        }).join('') +
      '</select>' +
      '<div class="pk-grid" id="pkGrid">' + bookGridHTML() + '</div>' +
      '<p class="pk-tip">카드를 탭하면 <b>시세(❄️ 1~9송이)</b>대로 바로 살 수 있어요 · <b>보유중</b> 카드는 중복 구매되지 않아요</p>' +
    '</div>';
  }

  function paint() {
    build();
    var p = panel(); if (!p) return;
    var me = S.me();
    var coins = S.coins();
    var own = ownedIds().length;
    var ui = MV.shopui;
    var tabs = '<div class="tp-tabs pk-tabs">' +
        '<button type="button" data-pk-tab="pack" class="' + (tab === 'pack' ? 'on' : '') + '">🎁 앨범별 뽑기</button>' +
        '<button type="button" data-pk-tab="book" class="' + (tab === 'book' ? 'on' : '') + '">📖 780종 도감</button>' +
      '</div>';
    ui.mount(
      ui.hero('poca', { cls: 'thin' }) +
      ui.sheet({
        title: '📸 포카 상점',
        sub: '지훈 포카 780종 · 앨범별 랜덤팩 · 카드별 지정 구매',
        tabs: '<div class="pk-sum" style="margin:0 0 6px">' +
            '<span class="pk-sum-own">내 컬렉션 <b>' + own + ' / ' + TOTAL + '장</b></span>' +
            '<span class="pk-sum-coin">❄️ <b>' + coins + '</b></span>' +
          '</div>' + tabs,
        body: '<div class="pk-body" id="pkBody">' + (tab === 'book' ? bookBodyHTML() : packBodyHTML()) + '</div>',
        note: me ? '뽑은 포카는 바인더 · 진열대에 놓을 수 있어요' : '입주하면 눈송이로 뽑을 수 있어요'
      })
    );
    // 탭은 시트 상단(스크롤 밖)에 고정 — sheet() 의 tabs 자리에 넣는다
    var p2 = U.$('#townPanel');
    bind();
    if (tab === 'pack') applyFilters();
    ui.syncCoins();
  }

  function applyFilters() {
    var box = U.$('#pkAlbums'); if (!box) return;
    var needle = String(q || '').trim().toLowerCase();
    var shown = 0;
    U.$$('.pk-album', box).forEach(function (el) {
      var okCat = (cat === 'all') || (el.dataset.cat === cat);
      var okQ = !needle || (el.dataset.s || '').indexOf(needle) >= 0;
      var show = okCat && okQ;
      el.hidden = !show;
      if (show) shown++;
    });
    var none = U.$('#pkNoRes');
    if (none) none.hidden = shown > 0;
  }

  function bind() {
    var p = panel(); if (!p) return;
    p.onclick = function (e) {
      if (e.target.closest('[data-shop-close]')) { close(); return; }
      var tb = e.target.closest('[data-pk-tab]');
      if (tb) {
        U.sfx.tap();
        tab = tb.dataset.pkTab;
        last = null;
        paint();
        return;
      }
      var chip = e.target.closest('[data-pk-cat]');
      if (chip) {
        U.sfx.tap();
        cat = chip.dataset.pkCat;
        U.$$('[data-pk-cat]', p).forEach(function (x) { x.classList.toggle('on', x === chip); });
        applyFilters();
        return;
      }
      var drawBtn = e.target.closest('[data-draw]');
      if (drawBtn) { draw(Number(drawBtn.dataset.draw)); return; }
      if (e.target.closest('[data-pk-ok]')) {
        U.sfx.tap();
        last = null;
        var body = U.$('#pkBody');
        var keepScroll = body ? body.scrollTop : 0;
        paint();
        var b2 = U.$('#pkBody'); if (b2) b2.scrollTop = keepScroll;
        return;
      }
      var card = e.target.closest('[data-poca]');
      if (card) {
        var id = Number(card.dataset.poca);
        U.sfx.tap();
        openPocaModal(id);   // v22 — 보유중이면 진열대 버튼 · 미보유면 "❄️ N송이로 바로 구매"
        return;
      }
    };
    var search = U.$('#pkSearch');
    if (search) {
      search.oninput = function () { q = search.value; applyFilters(); };
    }
    var sel = U.$('#pkBookAlb');
    if (sel) {
      sel.onchange = function () {
        U.sfx.tap();
        bookAlbum = sel.value;
        var g = U.$('#pkGrid');
        if (g) g.innerHTML = bookGridHTML();
      };
    }
  }

  /* ---------------- 뽑기 ---------------- */
  function draw(idx) {
    build();
    var a = ALBUMS[idx]; if (!a) return;
    var me = S.me();
    if (!me) { U.sfx.error(); U.toast('먼저 마을에 입주하면 눈송이로 뽑을 수 있어요 🏡', 2400); return; }
    var set = ownedSet();
    if (a.total > 0 && albumOwnedCount(a, set) >= a.total) {
      U.toast('이 앨범은 이미 다 모았어요 ✨'); return;
    }
    if (S.coins() < COST) {
      U.sfx.error();
      U.toast('눈송이가 모자라요 (❄️ ' + S.coins() + ' / ' + COST + ')', 2400);
      return;
    }
    var r = S.buyPoca ? S.buyPoca(a.ids) : null;
    if (!r || !r.ok) { U.sfx.error(); return; }
    last = { id: r.id, dup: !!r.dup, refund: r.refund || 0 };
    if (r.dup) {
      U.sfx.coin();
    } else {
      U.sfx.coin();
      setTimeout(function () { try { U.sfx.good(); } catch (e) {} }, 120);
      try { U.sfx.sparkle(); } catch (e2) {}
    }
    syncCoins();
    paint();
    var b = U.$('#pkBody'); if (b) b.scrollTop = 0;
  }

  /* ---------------- v22 카드별 지정 구매 ----------------
     store.buyPocaCard() → me.coins 차감 · me.pocaIds 추가 · save() (기존 상태 저장/Supabase 연동/Supabase 바인더 반영 그대로) */
  function buyCard(id) {
    build();
    var p = item(id); if (!p) return;
    var me = S.me();
    if (!me) {
      U.sfx.error();
      U.toast('먼저 마을에 입주하면 눈송이로 구매할 수 있어요 🏡', 2400);
      return;
    }
    if (has(p.id)) {
      U.sfx.error();
      U.toast('이미 보유 중인 포카예요 ✅ 중복 구매되지 않았어요', 2200);
      return;
    }
    var cost = p.price;
    if (S.coins() < cost) {
      U.sfx.error();
      U.toast('눈송이가 모자라요 (❄️ ' + S.coins() + ' / 필요 ❄️ ' + cost + ')', 2400);
      return;
    }
    var r = S.buyPocaCard ? S.buyPocaCard(p.id) : null;
    if (!r || !r.ok) {
      U.sfx.error();
      if (r && r.reason === 'coins') U.toast('눈송이가 모자라요 (❄️ ' + S.coins() + ' / 필요 ❄️ ' + cost + ')', 2400);
      else if (r && r.reason === 'owned') U.toast('이미 보유 중인 포카예요 ✅', 2200);
      return;
    }
    U.sfx.coin();
    setTimeout(function () { try { U.sfx.good(); } catch (e) {} }, 120);
    try { U.sfx.sparkle(); } catch (e2) {}
    syncCoins();
    if (MV.ui && MV.ui.isOpen && MV.ui.isOpen()) MV.ui.close();
    var body = U.$('#pkBody');
    var keepScroll = body ? body.scrollTop : 0;
    paint();
    var b2 = U.$('#pkBody'); if (b2) b2.scrollTop = keepScroll;
    U.toast('🎉 ' + p.n + ' 획득! ❄️ ' + r.price + '송이 사용 · 남은 눈송이 ❄️ ' + S.coins(), 3200);
  }

  /* 카드 상세 — 보유중이면 진열대 버튼 · 미보유면 "❄️ N송이로 바로 구매" */
  function openPocaModal(id) {
    var p = item(id); if (!p) return;
    var owned = has(p.id);
    var me = S.me();
    var coins = me ? S.coins() : 0;
    var short = !owned && me && coins < p.price;
    var buy = owned
      ? '<button class="sb owned wide" id="pkBuy" type="button" disabled>✅ 보유중</button>'
      : '<button class="sb buy wide" id="pkBuy" type="button">❄️ ' + p.price + '송이로 바로 구매</button>';
    var line = '<div class="pk-buyline">' +
        '<span class="pk-buytag">시세 <b>❄️ ' + p.price + '송이</b></span>' +
        '<span class="pk-buycoin">내 눈송이 ❄️ <b>' + coins + '</b></span>' +
      '</div>';
    var note = '';
    if (short) note = '<p class="pk-shortnote" id="pkShortNote">눈송이가 ' + (p.price - coins) + '송이 부족해요 (필요 ❄️ ' + p.price + ' / 보유 ❄️ ' + coins + ')</p>';
    else if (!owned && !me) note = '<p class="pk-shortnote">마을에 입주하면 눈송이로 살 수 있어요 🏡</p>';
    else if (owned) note = '<p class="pk-ownednote">이미 내 컬렉션에 있는 포카예요 · 중복 구매되지 않아요</p>';
    var shelf = owned
      ? '<div class="mrow"><button class="cbtn gold" id="pkToShelf" type="button" style="width:100%">🪄 지훈존 진열대에 놓기</button></div>'
      : '';
    MV.ui.modal({
      title: '📸 ' + U.esc(p.n),
      sub: U.esc(p.album) + ' · ' + U.esc(p.category) + ' · No.' + p.id,
      modalClass: 'pk-modal',
      body: '<div class="pk-big"><img src="' + U.esc(p.img) + '" alt="' + U.esc(p.n) + '"></div>' +
        '<p class="note" style="text-align:center">' + U.esc(p.name) + '</p>' +
        line + note +
        '<div class="mrow">' + buy + '</div>' + shelf,
      onOpen: function () {
        var bb = U.$('#pkBuy');
        if (bb && !owned) bb.onclick = function () { buyCard(p.id); };
        var b = U.$('#pkToShelf');
        if (b) b.onclick = function () {
          var key = 'poca:' + p.id;
          var cell = S.shelfAuto(key);
          if (MV.cabin && MV.cabin.renderShelf) { try { MV.cabin.renderShelf(); } catch (e) {} }
          U.sfx.pop();
          MV.ui.close();
          U.toast('🪄 지훈존 ' + (cell + 1) + '번 칸에 놓았어요', 2400);
        };
      }
    });
  }

  /* ---------------- 밖에서 부르는 창구 ---------------- */
  function openShop() {
    build();
    var p = panel(); if (!p) return;
    tab = 'pack';
    cat = 'all';
    q = '';
    bookAlbum = 'all';
    last = null;
    p.hidden = false;
    paint();
    U.sfx.pop();
  }

  function close() {
    last = null;
    if (MV.town && MV.town.closePanel) MV.town.closePanel();
    else { var p = panel(); if (p) { p.hidden = true; p.innerHTML = ''; } }
  }

  MV.poca = {
    COST: COST, DUP_REFUND: DUP_REFUND,
    init: build,
    openShop: openShop, closeShop: close,
    isOpen: function () { var p = panel(); return !!(p && !p.hidden && p.querySelector('.pk-body')); },
    tab: function () { return tab; },
    albums: function () { build(); return ALBUMS.slice(); },
    categories: function () { build(); return CATS.slice(); },
    total: function () { build(); return TOTAL; },
    item: item, shelfItem: shelfItem, url: url, albumCover: albumCoverURL,
    ownedIds: ownedIds, ownedItems: ownedItems, ownedSet: ownedSet, has: has,
    priceOf: priceOf, buyCard: buyCard,
    draw: draw, openPocaModal: openPocaModal
  };
})(window, document);
