/* ============================================================
   📒 메이 바인더 (v11) — 포카 · 잡지 분철 · 포스터 보관함
   ------------------------------------------------------------
   · 내 오두막 하단 독 '📒 바인더' → 이 모달
   · 아이템을 누르면 '🖼️ 액자에 넣을까요?' 시트 → 벽 포스터 4칸 중 하나에 건다
   · 포스터 이미지는 저장하지 않고(dataURL 금지) 볼 때만 canvas 로 만든다
     → MV.cut.posterFor(pageId, cb) (메모리 캐시)
   ============================================================ */
(function (w, d) {
  'use strict';
  var MV = w.MV = w.MV || {};
  var U = MV.util, S = MV.store;

  var root = null, bodyEl = null, sheetEl = null, boardEl = null;
  var tab = 'all';
  var posterSrc = {};          // pageId → 포스터 dataURL (이 화면에서만)
  var warnSlot = -1;

  var TABS = [
    { id: 'all',    e: '📚', n: '전체' },
    { id: 'poca',   e: '🖼️', n: '포카' },
    { id: 'cut',    e: '✂️', n: '잡지 분철' },
    { id: 'poster', e: '📰', n: '포스터' }
  ];

  /* ---------------- 데이터 ---------------- */
  function cutPagesGrouped() {
    var map = {}, order = [];
    (S.cutPages() || []).forEach(function (r) {
      if (!r || !r.id) return;
      var p = (MV.cut && MV.cut.pageById) ? MV.cut.pageById(r.id) : null;
      if (!p) return;
      if (!map[r.id]) {
        map[r.id] = { pageId: r.id, page: p, count: 0, at: 0 };
        order.push(r.id);
      }
      map[r.id].count++;
      map[r.id].at = Math.max(map[r.id].at || 0, r.at || 0);
    });
    return order.map(function (id) { return map[id]; });
  }

  function items() {
    var me = S.me();
    if (!me) return [];
    var out = [];

    // 🖼️ 포카 — 마법사집 연성 아이템
    (me.customItems || []).forEach(function (c) {
      if (!c || c.kind !== 'poca' || !c.img) return;
      out.push({
        key: 'poca:' + c.id, kind: 'poca', kindName: '포카',
        name: c.n || '포카', thumb: c.img, frame: c.frame || 'clean',
        at: c.mak || 0, hang: function () { return c.img; }
      });
    });

    // 📸 포카 — v13 포카 상점에서 뽑은 780종 (me.pocaIds · 이미지 URL 그대로)
    if (MV.poca) {
      MV.poca.ownedItems().forEach(function (p) {
        out.push({
          key: 'poca:' + p.id, kind: 'poca', kindName: '포카', catalog: true,
          name: p.n, thumb: p.img, frame: 'clean', album: p.album,
          at: 0, hang: function () { return p.img; }
        });
      });
    }

    // ✂️ 잡지 분철 — 같은 페이지 여러 장은 ×N
    cutPagesGrouped().forEach(function (g) {
      out.push({
        key: 'cut:' + g.pageId, kind: 'cut', kindName: '잡지 분철',
        pageId: g.pageId, name: g.page.title + ' 화보',
        thumb: g.page.img, count: g.count, at: g.at,
        hang: function (cb) { posterOf(g.pageId, cb); }
      });
    });

    // 📰 포스터 — MAY MAGAZINE 포스터 아이템
    (S.posterItems() || []).slice().reverse().forEach(function (it) {
      var p = (MV.cut && MV.cut.pageById) ? MV.cut.pageById(it.pageId) : null;
      if (!p) return;
      out.push({
        key: 'poster:' + it.id, kind: 'poster', kindName: '포스터',
        pageId: it.pageId, name: p.title + ' 포스터', itemId: it.id,
        thumb: '', at: it.at || 0,
        hang: function (cb) { posterOf(it.pageId, cb); }
      });
    });

    return out.sort(function (a, b) { return (b.at || 0) - (a.at || 0); });
  }

  function counts() {
    var L = items(), c = { all: L.length, poca: 0, cut: 0, poster: 0 };
    L.forEach(function (it) { c[it.kind]++; });
    return c;
  }

  /* 포스터 이미지 (지연 생성 · 캐시) */
  function posterOf(pageId, cb) {
    if (posterSrc[pageId]) { cb(posterSrc[pageId]); return; }
    if (!(MV.cut && MV.cut.posterFor)) { cb(''); return; }
    MV.cut.posterFor(pageId, function (src) {
      posterSrc[pageId] = src || '';
      cb(posterSrc[pageId]);
    });
  }

  /* 이 아이템이 걸려 있는 벽 액자 번호들 (0-based) */
  function hungSlots(it) {
    var me = S.me();
    var posters = (me && me.posters) || [];
    var src = '';
    if (it.kind === 'poca') src = it.hang();
    else src = posterSrc[it.pageId] || '';
    if (!src) return [];
    var out = [];
    for (var i = 0; i < posters.length; i++) if (posters[i] && posters[i] === src) out.push(i);
    return out;
  }

  /* ---------------- 화면 ---------------- */
  function build() {
    if (root) return;
    root = U.el('div', 'binder');
    root.id = 'binderModal';
    root.setAttribute('aria-hidden', 'true');
    root.innerHTML =
      '<div class="bd-wrap">' +
        '<span class="bd-spine"></span><span class="bd-rings"></span>' +
        '<header class="bd-head">' +
          '<button class="bd-x" id="bdClose" aria-label="바인더 닫기">✕</button>' +
          '<h2>📒 메이 바인더</h2>' +
          '<p class="bd-sub">포카 · 잡지 분철 · 포스터 보관함</p>' +
          '<div class="bd-tabs" id="bdTabs"></div>' +
        '</header>' +
        '<div class="bd-body" id="bdBody"></div>' +
        '<div class="bd-sheet" id="bdSheet"><div class="bd-sheetbox" id="bdSheetBox"></div></div>' +
      '</div>';
    d.body.appendChild(root);
    bodyEl = U.$('#bdBody', root);
    sheetEl = U.$('#bdSheet', root);
    boardEl = root.querySelector('.bd-wrap');
    U.$('#bdClose', root).onclick = function () { U.sfx.close(); close(); };
    d.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape' || !root || !root.classList.contains('on')) return;
      if (sheetEl.classList.contains('on')) { closeSheet(); return; }
      close();
    });
  }

  function open(startTab) {
    build();
    tab = (startTab && TABS.some(function (t) { return t.id === startTab; })) ? startTab : 'all';
    warnSlot = -1;
    paintTabs();
    paintBody();
    root.classList.add('on');
    root.setAttribute('aria-hidden', 'false');
    closeSheet();
  }

  function close() {
    if (!root) return;
    closeSheet();
    root.classList.remove('on');
    root.setAttribute('aria-hidden', 'true');
  }

  function paintTabs() {
    var box = U.$('#bdTabs');
    if (!box) return;
    var c = counts(), h = '';
    TABS.forEach(function (t) {
      h += '<button class="bd-tab' + (tab === t.id ? ' on' : '') + '" data-tab="' + t.id + '" type="button">' +
        t.e + ' ' + t.n + ' <b>' + (c[t.id] || 0) + '</b></button>';
    });
    box.innerHTML = h;
    U.$$('.bd-tab', box).forEach(function (b) {
      b.onclick = function () {
        if (tab === b.dataset.tab) return;
        tab = b.dataset.tab;
        U.sfx.tap();
        paintTabs();
        paintBody();
      };
    });
  }

  function cardHTML(it, slots) {
    var hung = slots.length ? '<span class="bd-hung">벽 ' + slots.map(function (i) { return i + 1; }).join('·') + '번 액자</span>' : '';
    var cnt = (it.count && it.count > 1) ? '<span class="bd-cnt">×' + it.count + '</span>' : '';
    var thumb = it.thumb
      ? '<img src="' + it.thumb + '" alt="">'
      : '<span class="ph">📰</span>';
    return '<button class="bd-card ' + it.kind + (slots.length ? ' is-hung' : '') + '" data-key="' + it.key + '" type="button">' +
        '<span class="bd-thumb' + (it.kind === 'poca' ? ' sq' : '') + '">' + thumb + cnt + hung + '</span>' +
        '<span class="nm">' + U.esc(it.name) + '</span>' +
      '</button>';
  }

  var EMPTY = {
    all: { em: '📒', h: '바인더가 아직 비어 있어요', p: '마법사집에서 포카를 연성하고,<br>매거진 서점에서 잡지를 분철하면<br>여기에 차곡차곡 모여요.' },
    poca: { em: '🖼️', h: '포카가 없어요', p: '📸 쇼핑마을 포카 상점에서 랜덤 포카를 뽑거나,<br>🪄 지훈 마법사집에서 사진을 포카로 연성해 보세요.' },
    cut: { em: '✂️', h: '잡지 분철이 없어요', p: '📖 매거진 서점의 ✂️ 잡지 분철하기에서<br>지훈 화보를 뜯어내면 여기 담겨요.' },
    poster: { em: '📰', h: '포스터가 없어요', p: '✂️ 분철에 성공하면 MAY MAGAZINE 포스터를<br>한 장 얻어요. 액자에 걸어 보세요!' }
  };

  function paintBody() {
    if (!bodyEl) return;
    var L = items();
    var list = (tab === 'all') ? L : L.filter(function (it) { return it.kind === tab; });
    if (!list.length) {
      var e = EMPTY[tab] || EMPTY.all;
      bodyEl.innerHTML =
        '<div class="bd-empty"><div class="em">' + e.em + '</div>' +
        '<h4>' + e.h + '</h4><p>' + e.p + '</p>' +
        (tab === 'poca' || tab === 'cut' || tab === 'poster'
          ? '<button class="go" id="bdGoShop" type="button">🛍️ 쇼핑마을에서 모으기</button>' : '') +
        '</div>';
      var go = U.$('#bdGoShop');
      if (go) go.onclick = function () { close(); if (MV.app && MV.app.goTown) MV.app.goTown(); };
      return;
    }
    var h = '<div class="bd-grid">';
    list.forEach(function (it) { h += cardHTML(it, hungSlots(it)); });
    h += '</div>';
    bodyEl.innerHTML = h;
    U.$$('.bd-card', bodyEl).forEach(function (b) {
      b.onclick = function () {
        var it = null;
        for (var i = 0; i < list.length; i++) if (list[i].key === b.dataset.key) it = list[i];
        if (!it) return;
        U.sfx.tap();
        openSheet(it);
      };
    });
    // 포스터 썸네일이 필요한 카드(분철·포스터)는 비동기로 채운다
    list.forEach(function (it) {
      if (it.kind === 'poca' || it.thumb) return;
      posterOf(it.pageId, function (src) {
        var card = bodyEl.querySelector('.bd-card[data-key="' + it.key + '"] .bd-thumb');
        if (!card || !src) return;
        var img = card.querySelector('img');
        if (!img) { card.innerHTML = '<img src="' + src + '" alt="">' + card.innerHTML; }
      });
    });
    // 분철 카드도 포스터 이미지를 미리 만들어 두면 '벽 N번 액자' 배지를 바로 맞출 수 있다
    list.forEach(function (it) {
      if (it.kind === 'poca') return;
      posterOf(it.pageId, function () {
        list.forEach(function (x) {
          if (x.kind === 'poca') return;
          var c = bodyEl.querySelector('.bd-card[data-key="' + x.key + '"]');
          if (!c) return;
          var slots = hungSlots(x);
          c.classList.toggle('is-hung', !!slots.length);
          var old = c.querySelector('.bd-hung');
          if (old) old.remove();
          if (slots.length) {
            var badge = U.el('span', 'bd-hung', '벽 ' + slots.map(function (i) { return i + 1; }).join('·') + '번 액자');
            c.querySelector('.bd-thumb').appendChild(badge);
          }
        });
      });
    });
  }

  /* ---------------- 🖼️ 액자에 넣을까요? ---------------- */
  function openSheet(it) {
    if (!sheetEl) return;
    warnSlot = -1;
    var box = U.$('#bdSheetBox');
    var me = S.me();
    var posters = (me && me.posters) || [];

    function paint(previewSrc) {
      var slots = '';
      for (var i = 0; i < posters.length; i++) {
        var src = posters[i];
        slots += '<button class="bd-slot ' + (src ? '' : 'empty') + '" data-slot="' + i + '" type="button">' +
          '<span class="mini">' + (src ? '<img src="' + src + '" alt="">' : '＋') + '</span>' +
          '<span class="lab">' + (i + 1) + '번 액자<em>' + (src ? '사용 중' : '비어 있음') + '</em></span>' +
          '</button>';
      }
      var hung = hungSlots(it);
      box.innerHTML =
        '<h3>🖼️ 액자에 넣을까요?</h3>' +
        '<p class="sh-sub">' + U.esc(it.name) + ' · 벽 포스터 4칸 중 한 곳을 골라 주세요</p>' +
        '<div class="bd-pick">' +
          '<div class="big"><img src="' + (previewSrc || it.thumb || '') + '" alt=""></div>' +
          '<div class="bd-slots">' + slots + '</div>' +
        '</div>' +
        '<p class="bd-note" id="bdNote"></p>' +
        '<div class="bd-sheetrow">' +
          (hung.length ? '<button class="cbtn light" id="bdUnhang" type="button">액자에서 빼기</button>' : '') +
          '<button class="cbtn" id="bdCancel" type="button">닫기</button>' +
        '</div>';
      U.$$('.bd-slot', box).forEach(function (b) {
        b.onclick = function () {
          var idx = +b.dataset.slot;
          var note = U.$('#bdNote');
          if (posters[idx] && warnSlot !== idx) {
            warnSlot = idx;
            U.$$('.bd-slot', box).forEach(function (x) { x.classList.remove('warn'); });
            b.classList.add('warn');
            var lab = b.querySelector('.lab em');
            if (lab) lab.textContent = '한 번 더 = 바꾸기';
            if (note) note.textContent = (idx + 1) + '번 액자에 이미 포스터가 있어요 · 한 번 더 누르면 바꿔요';
            U.sfx.error();
            return;
          }
          place(it, idx, previewSrc);
        };
      });
      var un = U.$('#bdUnhang');
      if (un) un.onclick = function () {
        hung.forEach(function (i) { S.setPoster(i, null); });
        U.sfx.pop();
        U.toast('🖼️ 액자에서 뺐어요', 1800);
        closeSheet();
        paintTabs();
        paintBody();
      };
      U.$('#bdCancel').onclick = function () { U.sfx.close(); closeSheet(); };
    }

    if (it.kind === 'poca') { paint(it.hang()); }
    else {
      paint(it.thumb || '');
      posterOf(it.pageId, function (src) {
        if (!src) return;
        var img = box.querySelector('.bd-pick .big img');
        if (img) img.src = src;
        it.previewSrc = src;
      });
    }
    sheetEl.classList.add('on');
  }

  function closeSheet() {
    if (!sheetEl) return;
    sheetEl.classList.remove('on');
    warnSlot = -1;
  }

  function place(it, idx, previewSrc) {
    function go(src) {
      if (!src) { U.toast('이미지를 만들지 못했어요 · 잠시 뒤 다시 시도해 주세요'); return; }
      if (!S.setPoster(idx, src)) { U.toast('액자에 넣지 못했어요'); return; }
      U.sfx.poster();
      U.toast('🖼️ 벽 ' + (idx + 1) + '번 액자에 넣었어요', 2200);
      closeSheet();
      paintTabs();
      paintBody();
    }
    if (it.kind === 'poca') go(it.hang());
    else if (it.previewSrc) go(it.previewSrc);
    else posterOf(it.pageId, go);
  }

  MV.binder = {
    open: open, close: close, refresh: function () { if (root && root.classList.contains('on')) { paintTabs(); paintBody(); } },
    items: items, counts: counts,
    isOpen: function () { return !!(root && root.classList.contains('on')); }
  };
})(window, document);
