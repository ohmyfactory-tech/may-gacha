/* ============================================================
   메이마을 v15 — 상점 내부 공통 UI (히어로 이미지 + 크림 바텀시트)
   ------------------------------------------------------------
   · 상점 진입 → 상단 35~40%(포카 25%) 내부 이미지, 아래 -16px 겹친 시트
   · 시트 상단: 제목 + 우상단 X · 한 줄 설명 · (있으면) 탭
   · 하단 고정 바: ❄️ 보유량 + 안내 한 줄
   · 버튼 3종: ❄️ N 구매(금색) / 진열중·장착중 ✓(연초록) / ❄️ N 부족(회색)
   ============================================================ */
(function (w, d) {
  'use strict';
  var MV = w.MV = w.MV || {};
  var U = MV.util, S = MV.store;

  var HERO = {
    voice: 'shop-voice-keyring-interior',
    stick: 'shop-lightstick-interior',
    mag: 'shop-magazine-interior',
    poca: 'shop-poca-interior',
    magic: 'shop-wizard-interior',
    market: 'shop-fleamarket-interior',
    deco: 'shop-deco-interior'
  };

  function heroURL(id) { return 'assets/shops/' + (HERO[id] || HERO.voice) + '.webp'; }

  /* 상단 내부 이미지 — cls: '' | 'thin'(포카 25%) | 'tall' */
  function hero(id, opt) {
    opt = opt || {};
    return '<div class="shop-hero' + (opt.cls ? ' ' + opt.cls : '') + '" id="shopHero"' +
      ' style="background-image:url(' + heroURL(id) + ')" data-shop-hero="' + id + '">' +
      '<div class="sh-top">' +
        '<span class="sh-badge">' + (opt.badge || '❄️ <b id="shopCoinTop">' + S.coins() + '</b>') + '</span>' +
        '<button class="sh-x" data-shop-close="1" type="button" aria-label="상점 닫기">✕</button>' +
      '</div>' +
      (opt.inner || '') +
    '</div>';
  }

  /* 시트 안쪽 (제목 · 설명 · 탭 · 본문 · 하단 바) */
  function sheet(opt) {
    opt = opt || {};
    return '<div class="tp-sheet">' +
      '<div class="tp-grip"></div>' +
      '<div class="tp-head">' +
        '<div><h3>' + opt.title + '</h3><p>' + (opt.sub || '') + '</p></div>' +
        '<button class="tp-x" data-shop-close="1" type="button" aria-label="닫기">✕</button>' +
      '</div>' +
      (opt.tabs || '') +
      '<div class="tp-scroll" id="shopScroll">' + (opt.body || '') + '</div>' +
      (opt.bar ||
        '<div class="tp-bar">' +
          '<span>❄️ <b id="shopCoinN">' + S.coins() + '</b></span>' +
          '<span class="bar-note">' + (opt.note || '') + '</span>' +
        '</div>') +
    '</div>';
  }

  /* 상점 패널 열기 — #townPanel 을 화면 전체(히어로+시트)로 */
  function mount(html) {
    var panel = U.$('#townPanel');
    if (!panel) return null;
    panel.hidden = false;
    panel.classList.add('shop-full');
    panel.innerHTML = html;
    syncCoins();
    return panel;
  }

  function close() {
    var panel = U.$('#townPanel');
    if (!panel) return;
    panel.hidden = true;
    panel.innerHTML = '';
    panel.classList.remove('shop-full');
  }

  function syncCoins() {
    var n = S.coins ? S.coins() : 0;
    ['#shopCoinN', '#shopCoinTop', '#townCoinN', '#coinN'].forEach(function (sel) {
      U.$$(sel).forEach(function (el) { el.textContent = n; });
    });
  }

  var SHORT_MSG = '눈송이가 모자라요 · 방명록 +5 · 매일 출석 +3 · 어드벤트 달력으로 모을 수 있어요';

  /* 버튼 3종 — state: 'buy' | 'owned' | 'short' */
  function btn(state, it, label) {
    if (state === 'owned')
      return '<button class="sb owned" type="button" data-shelf-toggle="' + U.esc(it.id) + '">' + (label || '진열중 ✓') + '</button>';
    if (state === 'short')
      return '<button class="sb short" type="button" data-short="' + (it ? it.p : 0) + '">❄️ ' + (it ? it.p : '') + ' 부족</button>';
    return '<button class="sb buy" type="button" data-shop-buy="' + U.esc(it.id) + '" data-buy="' + U.esc(it.id) + '">❄️ ' + (it ? it.p : '') + ' 구매</button>';
  }

  /* 한 상품 카드 — 썸네일 + 이름/설명 + 버튼 */
  function card(it, opt) {
    opt = opt || {};
    var me = S.me();
    var owned = S.owns(it.id);
    var onShelf = (S.shelf() || []).indexOf(it.id) >= 0;
    var state = !me || (!owned && S.coins() < it.p) ? (owned ? 'owned' : (me && S.coins() < it.p ? 'short' : 'buy')) : (owned ? 'owned' : 'buy');
    if (!me) state = 'buy';
    var thumbCls = opt.thumb === 'cover'
      ? ' class="gd-thumb cover34"'
      : ' class="gd-thumb' + (opt.big ? ' big' : '') + (opt.cream ? ' cream' : '') + '"';
    var acts = '<div class="gd-acts">' +
      (opt.play ? '<button class="gd-play" type="button" data-voice="' + U.esc(it.id) + '">▶ 미리듣기</button>' : '') +
      btn(state, it, owned ? (onShelf ? '진열중 ✓' : '진열하기') : '') +
    '</div>';
    return '<div class="goods shop-card' + (onShelf ? ' on-shelf' : '') + '" data-goods="' + U.esc(it.id) + '">' +
      '<div' + thumbCls + '>' + (opt.html || MV.town.itemHTML(it, { stick: me && me.stick, compact: true })) + '</div>' +
      '<div class="gd-meta"><b>' + U.esc(it.n) + '</b><span>' + U.esc(it.d || '') + '</span></div>' +
      acts +
    '</div>';
  }

  /* 공통 클릭 처리 — 닫기·부족 안내 */
  function bindCommon(panel, onBuy, onShelfToggle) {
    if (!panel) return;
    panel.onclick = function (e) {
      if (e.target.closest('[data-shop-close]')) {
        U.sfx.close ? U.sfx.close() : U.sfx.tap();
        close();
        if (MV.town && MV.town.onPanelClose) MV.town.onPanelClose();
        return;
      }
      var short = e.target.closest('[data-short]');
      if (short) { U.sfx.error(); U.toast(SHORT_MSG, 2800); return; }
      var buy = e.target.closest('[data-shop-buy],[data-buy]');
      if (buy) { onBuy && onBuy(buy.dataset.shopBuy || buy.dataset.buy); return; }
      var tg = e.target.closest('[data-shelf-toggle]');
      if (tg) { onShelfToggle && onShelfToggle(tg.dataset.shelfToggle); return; }
    };
  }

  MV.shopui = {
    HERO: HERO, heroURL: heroURL, hero: hero, sheet: sheet, mount: mount, close: close,
    syncCoins: syncCoins, btn: btn, card: card, bindCommon: bindCommon, SHORT_MSG: SHORT_MSG
  };
})(window, document);
