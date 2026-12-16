/* 메이마을 v8 — 쇼핑타운 (보이스 키링 · 응원봉 · 잡지 · 지훈 마법사집)
   ------------------------------------------------------------------
   · 마을/내 방에서 🛍️ 쇼핑타운으로 들어와 눈송이 코인으로 굿즈를 산다
   · 산 굿즈는 내 방 '지훈존' 정면 3×3 진열대에 진열할 수 있다
   · 진열 상태(shelf)와 연성 아이템(custom)은 cabin_state 로 공유된다
   · 지훈 마법사집: 사진 한 장을 캔버스로 다듬어 나만의 굿즈로 연성
     (배경 투명 제거 · 둥근 스티커 · 폴라로이드 / 128×128 WebP 10~20KB)
   ------------------------------------------------------------------ */
(function (w, d) {
  'use strict';
  var MV = w.MV = w.MV || {};
  var U = MV.util, S = MV.store;

  /* ================================================================
     카탈로그
     ================================================================ */
  function shops() { return (MV.data.TOWN && MV.data.TOWN.shops) || []; }
  function shop(id) {
    var L = shops();
    for (var i = 0; i < L.length; i++) if (L[i].id === id) return L[i];
    return null;
  }
  function customAsItem(c) {
    return {
      id: c.id, n: c.n, kind: 'custom', frame: c.frame || 'clean',
      img: c.img, e: '✨', d: '내가 연성한 굿즈', mk: c.mk || '기타', custom: true
    };
  }
  function item(id, customs) {
    if (!id) return null;
    var L = shops();
    for (var i = 0; i < L.length; i++) {
      var its = L[i].items || [];
      for (var j = 0; j < its.length; j++) if (its[j].id === id) return its[j];
    }
    customs = customs || (S.customItems ? S.customItems() : []);
    for (var k = 0; k < customs.length; k++) if (customs[k].id === id) return customAsItem(customs[k]);
    return null;
  }
  function allShopItems() {
    var out = [];
    shops().forEach(function (s) { (s.items || []).forEach(function (i) { out.push(i); }); });
    return out;
  }
  function stickColor(state) {
    var cols = MV.data.STICK_COLORS || [];
    var id = (state && state.color) || 'green';
    for (var i = 0; i < cols.length; i++) if (cols[i].id === id) return cols[i];
    return cols[0] || { id: 'green', n: '초록', c: '#6EC574' };
  }

  /* ================================================================
     아이템 그리기 (진열대 · 상점 · 모달 공용)
     ================================================================ */
  function itemHTML(it, ctx) {
    ctx = ctx || {};
    if (!it) return '';
    if (it.kind === 'stick') {
      var st = (ctx.stick !== undefined ? ctx.stick : (S.stickOf ? S.stickOf(ctx.host) : null)) || { on: true, blink: false, color: 'green' };
      return stickHTML(st, ctx.compact ? ' compact' : '');
    }
    if (it.kind === 'mag') {
      var cv = it.cover || {};
      return '<span class="si si-mag">' +
        '<span class="si-mag-cover" style="--mc:' + (cv.tone || '#2f5b46') + '">' +
          (cv.img ? '<img src="' + U.esc(cv.img) + '" alt="">' : '') +
          '<span class="si-mag-t">' + U.esc(cv.title || 'MAY') + '</span>' +
          '<span class="si-mag-s">' + U.esc(cv.sub || '') + '</span>' +
        '</span></span>';
    }
    if (it.kind === 'custom') {
      return '<span class="si si-custom si-cf-' + U.esc(it.frame || 'clean') + '">' +
        '<img src="' + U.esc(it.img || '') + '" alt="' + U.esc(it.n || '연성 굿즈') + '">' +
        '<span class="si-spark">✨</span></span>';
    }
    /* 보이스 키링 */
    return '<span class="si si-keyring" style="--kc:' + (it.color || '#a824c8') + '">' +
      (it.img ? '<img src="' + U.esc(it.img) + '" alt="' + U.esc(it.n) + '">' : '<span class="si-emo">' + (it.e || '📺') + '</span>') +
      '<span class="si-voice">🎤</span></span>';
  }

  /* 응원봉 — 상태(켜짐/깜빡임/색)에 따라 빛난다 */
  function stickHTML(st, cls) {
    st = st || {};
    var col = stickColor(st);
    var on = st.on !== false;
    var classes = 'si si-stick' + (on ? ' on' : ' off') + (st.blink && on ? ' blink' : '') + (cls || '');
    return '<span class="' + classes + '" style="--sc:' + col.c + '" data-stick-color="' + col.id + '">' +
      '<span class="sk-halo"></span>' +
      '<span class="sk-head"></span>' +
      '<span class="sk-neck"></span>' +
      '<span class="sk-body"></span>' +
      '<span class="sk-ring"></span></span>';
  }

  /* ================================================================
     쇼핑타운 화면
     ================================================================ */
  function open() {
    U.sfx.open();
    renderStreet();
    var f = U.$('#townPanel'); if (f) { f.hidden = true; f.innerHTML = ''; }
    syncCoins();
    // 매장 카드가 살짝 떠오르는 연출
    var cards = U.$$('#townStreet .shopfront');
    cards.forEach(function (c, i) {
      c.style.animationDelay = (i * 70) + 'ms';
      c.classList.add('in');
    });
  }

  function syncCoins() {
    var n = S.coins ? S.coins() : 0;
    var a = U.$('#townCoinN'); if (a) a.textContent = n;
    var b = U.$('#coinN'); if (b) b.textContent = n;
  }

  function renderStreet() {
    var box = U.$('#townStreet'); if (!box) return;
    box.innerHTML = shops().map(function (s) {
      return '<button class="shopfront tone-' + s.tone + '" data-shop="' + s.id + '" type="button">' +
        '<span class="sf-awning"><i></i><i></i><i></i><i></i><i></i></span>' +
        '<span class="sf-emo">' + s.e + '</span>' +
        '<span class="sf-body">' +
          '<b>' + U.esc(s.n) + '</b>' +
          '<small>' + U.esc(s.sub) + '</small>' +
          '<span class="sf-go">' + (s.magic ? '마법 솥 열기' : '구경하기') + ' →</span>' +
        '</span>' +
        '<span class="sf-glow"></span>' +
      '</button>';
    }).join('') +
    '<button class="shopfront market-card" data-market="1" type="button">' +
      '<span class="sf-awning"><i></i><i></i><i></i><i></i><i></i></span>' +
      '<span class="sf-emo">🧺</span>' +
      '<span class="sf-body">' +
        '<b>메이 플리마켓</b>' +
        '<small>메이들이 직접 만든 굿즈를 사고팔아요 · 판매 수익은 자동 정산</small>' +
        '<span class="sf-go">구경하기 →</span>' +
      '</span>' +
      '<span class="sf-glow"></span>' +
    '</button>';
    box.onclick = function (e) {
      if (e.target.closest('[data-market]')) {
        U.sfx.tap();
        if (MV.market) MV.market.openPanel();
        return;
      }
      var b = e.target.closest('[data-shop]');
      if (!b) return;
      U.sfx.tap();
      var s = shop(b.dataset.shop);
      if (!s) return;
      if (s.magic) openMagic(s); else openShop(s);
    };
  }

  /* ---------------- 상점 패널 ---------------- */
  function openShop(s) {
    var panel = U.$('#townPanel'); if (!panel) return;
    panel.hidden = false;
    var me = S.me();
    var rows = (s.items || []).map(function (it) {
      var owned = S.owns(it.id);
      var onShelf = (S.shelf() || []).indexOf(it.id) >= 0;
      var btn = !me
        ? '<button class="buy" data-buy="' + it.id + '">❄️ ' + it.p + ' 구매</button>'
        : owned
          ? '<button class="owned" data-show="' + it.id + '">' + (onShelf ? '진열중 ✓' : '진열하기') + '</button>'
          : '<button class="buy" data-buy="' + it.id + '">❄️ ' + it.p + ' 구매</button>';
      return '<div class="goods">' +
        '<div class="gd-thumb">' + itemHTML(it, { stick: me && me.stick, compact: true }) + '</div>' +
        '<div class="gd-meta"><b>' + U.esc(it.n) + '</b><span>' + U.esc(it.d) + '</span></div>' + btn +
      '</div>';
    }).join('');

    panel.innerHTML =
      '<div class="tp-grip"></div>' +
      '<div class="tp-head">' +
        '<div><h3>' + s.e + ' ' + U.esc(s.n) + '</h3><p>' + U.esc(s.note) + '</p></div>' +
        '<button class="tp-x" data-close="1" aria-label="닫기">✕</button>' +
      '</div>' +
      '<div class="tp-list">' + rows + '</div>' +
      '<p class="tp-note">❄️ 눈송이 <b>' + S.coins() + '</b> · ' +
        (me ? '산 굿즈는 진열대에 놓을 수 있어요' : '입주하면 눈송이로 살 수 있어요') + '</p>';

    panel.onclick = function (e) {
      if (e.target.closest('[data-close]')) { closePanel(); return; }
      var buy = e.target.closest('[data-buy]');
      if (buy) { doBuy(s, buy.dataset.buy); return; }
      var show = e.target.closest('[data-show]');
      if (show) { shelfAuto(show.dataset.show); renderStreetAgain(); openShop(s); }
    };
    U.sfx.pop();
  }

  function closePanel() {
    var panel = U.$('#townPanel');
    if (panel) { panel.hidden = true; panel.innerHTML = ''; }
  }
  function renderStreetAgain() { syncCoins(); }

  function doBuy(s, id) {
    var me = S.me();
    var it = item(id);
    if (!it) return;
    if (!me) {
      U.sfx.error();
      U.toast('먼저 마을에 입주하면 눈송이로 살 수 있어요 🏡', 2600);
      return;
    }
    if (S.owns(id)) { U.toast('이미 가지고 있어요'); return; }
    if (S.coins() < it.p) {
      U.sfx.error();
      U.toast('눈송이가 모자라요 (❄️ ' + S.coins() + '/' + it.p + ')', 2400);
      return;
    }
    if (!S.buy(it)) { U.sfx.error(); return; }
    U.sfx.coin(); setTimeout(function () { U.sfx.good(); }, 120);
    syncCoins();
    if (MV.ui && MV.ui.syncCoins) MV.ui.syncCoins();
    var cell = shelfAuto(id);
    U.toast('🎁 ' + it.n + ' 구매 완료 · 지훈존 ' + (cell + 1) + '번 칸에 진열했어요', 3200);
    openShop(s);
  }

  function shelfAuto(id) {
    var cell = S.shelfAuto ? S.shelfAuto(id) : 0;
    if (MV.cabin && MV.cabin.renderShelf) { try { MV.cabin.renderShelf(); } catch (e) {} }
    return cell;
  }

  /* ================================================================
     진열대 칸 조작
     ================================================================ */
  function cellTap(cell, id, ctx) {
    ctx = ctx || {};
    var mine = !!ctx.mine;
    var it = id ? item(id, mine ? S.customItems() : S.customOf(ctx.host)) : null;
    if (!it) {
      if (!mine) { U.toast('이 집 주인만 진열할 수 있어요 🪄'); return; }
      openPicker(cell, ctx);
      return;
    }
    // 보이스 키링 — 누구나 톡 누르면 한마디
    if (it.kind === 'keyring') { playVoice(it, cell); return; }
    if (it.kind === 'stick') { stickPanel(ctx.host, mine, cell, it); return; }
    if (it.kind === 'mag') { magView(it, ctx, cell); return; }
    if (it.kind === 'custom') { customView(it, ctx, cell); return; }
    U.sfx.pop();
  }

  /* 진열할 아이템 고르기 */
  function openPicker(cell, ctx) {
    var owned = [];
    allShopItems().forEach(function (it) { if (S.owns(it.id)) owned.push(it); });
    S.customItems().forEach(function (c) { owned.push(customAsItem(c)); });
    var shelf = S.shelf() || [];
    var body = owned.length
      ? '<div class="pick-grid">' + owned.map(function (it) {
          var at = shelf.indexOf(it.id);
          return '<button class="pick-item' + (at >= 0 ? ' on' : '') + '" data-pick="' + it.id + '">' +
            '<span class="pi-art">' + itemHTML(it, { stick: S.me() && S.me().stick, compact: true }) + '</span>' +
            '<span class="pi-n">' + U.esc(it.n) + '</span>' +
            (at >= 0 ? '<span class="pi-at">' + (at + 1) + '번 칸</span>' : '') +
          '</button>';
        }).join('') + '</div>'
      : '<p class="note" style="margin:4px 0 12px">아직 가진 굿즈가 없어요.<br>🛍️ 쇼핑타운에서 굿즈를 사거나 🪄 마법사집에서 사진을 연성해 보세요!</p>';

    MV.ui.modal({
      title: '🪄 지훈존 진열대 ' + (cell + 1) + '번 칸',
      sub: '진열할 굿즈를 골라 주세요',
      body: body +
        (shelf[cell] ? '<div class="mrow"><button class="cbtn light" id="pickClear" style="width:100%">이 칸 비우기</button></div>' : '') +
        '<div class="mrow"><button class="cbtn gold" id="pickTown" style="width:100%">🛍️ 쇼핑타운 가기</button></div>',
      onOpen: function () {
        var box = U.$('.mbody');
        if (box) box.onclick = function (e) {
          var b = e.target.closest('[data-pick]');
          if (!b) return;
          U.sfx.pop();
          S.setShelf(cell, b.dataset.pick);
          MV.ui.close();
          if (ctx.rerender) ctx.rerender();
          U.toast('🪄 ' + (item(b.dataset.pick) || {}).n + ' 을(를) ' + (cell + 1) + '번 칸에 진열했어요', 2600);
        };
        var clr = U.$('#pickClear');
        if (clr) clr.onclick = function () {
          U.sfx.pop(); S.setShelf(cell, null); MV.ui.close();
          if (ctx.rerender) ctx.rerender();
        };
        var town = U.$('#pickTown');
        if (town) town.onclick = function () { MV.ui.close(); goTown(); };
      }
    });
  }

  /* ================================================================
     보이스 키링 — 지훈의 크리스마스 한마디
     ================================================================ */
  var actx = null;
  function ac() {
    if (!actx) {
      var C = w.AudioContext || w.webkitAudioContext;
      if (!C) return null;
      try { actx = new C(); } catch (e) { return null; }
    }
    if (actx.state === 'suspended') { try { actx.resume(); } catch (e2) {} }
    return actx;
  }
  function tone(freq, dur, delay, vol) {
    if (!U.getSound()) return;
    var c = ac(); if (!c) return;
    var t0 = c.currentTime + (delay || 0);
    var o = c.createOscillator(), g = c.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol == null ? 0.06 : vol, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(c.destination);
    o.start(t0); o.stop(t0 + dur + 0.03);
  }
  function melody(notes) {
    (notes || []).forEach(function (f, i) {
      tone(f, 0.42, i * 0.22, 0.055);
      tone(f * 2, 0.3, i * 0.22 + 0.02, 0.02);
    });
  }

  function playVoice(it, cell) {
    var lines = MV.data.VOICE_LINES || [{ t: '메리 크리스마스!', notes: [784, 988, 1175, 1568] }];
    var idx = (it._vi = ((it._vi == null ? Math.floor(Math.random() * lines.length) : it._vi + 1) % lines.length));
    var line = lines[idx];
    U.sfx.pop();
    melody(line.notes);
    var el = d.querySelector('.zone-cell[data-cell="' + cell + '"] .si-keyring');
    if (el) {
      el.classList.add('speaking');
      setTimeout(function () { el.classList.remove('speaking'); }, 1800);
      var r = el.getBoundingClientRect();
      U.bubble('🎤 ' + line.t, r.left + r.width / 2, r.top - 6, 3000);
    } else {
      U.bubble('🎤 ' + line.t, w.innerWidth / 2, w.innerHeight * 0.45, 3000);
    }
  }

  /* ================================================================
     응원봉 — 켜기 / 끄기 / 깜빡이 / 3색 / 흔들기
     ================================================================ */
  function stickPanel(host, mine, cell, it) {
    var st = (S.stickOf ? S.stickOf(host) : null) || { on: true, blink: false, color: 'green' };
    var cols = MV.data.STICK_COLORS || [];
    var body =
      '<div class="stick-stage" id="stickStage">' + stickHTML(st, ' big') + '</div>' +
      '<div class="stick-row">' +
        '<button class="cbtn ' + (st.on !== false ? 'gold' : 'light') + '" id="stOn" style="flex:1">' + (st.on !== false ? '💡 켜짐' : '🌙 꺼짐') + '</button>' +
        '<button class="cbtn ' + (st.blink ? 'gold' : 'light') + '" id="stBlink" style="flex:1">✨ 깜빡이</button>' +
      '</div>' +
      '<div class="stick-colors">' + cols.map(function (c) {
        return '<button class="sc' + ((st.color || 'green') === c.id ? ' on' : '') + '" data-color="' + c.id + '" ' +
          'style="--c:' + c.c + '" aria-label="' + c.n + '"><i></i><span>' + c.n + '</span></button>';
      }).join('') + '</div>' +
      '<div class="mrow"><button class="cbtn" id="stShake" style="width:100%">🫨 잡아서 흔들기</button></div>' +
      (mine ? '<p class="note">색과 켜짐 상태는 내 방에 저장돼 이웃에게도 보여요.</p>'
            : '<p class="note">이웃집 응원봉은 흔들어볼 수만 있어요. 색은 주인만 바꿀 수 있어요.</p>');

    MV.ui.modal({
      title: '🪄 메이 공식 응원봉', sub: '켜고, 끄고, 깜빡이고, 3색으로 바꿔요', body: body,
      onOpen: function () {
        function repaint() {
          var stage = U.$('#stickStage');
          if (stage) stage.innerHTML = stickHTML(S.stickOf(host), ' big');
        }
        var on = U.$('#stOn');
        if (on) on.onclick = function () {
          if (!mine) { U.sfx.error(); U.toast('이웃집 응원봉 색은 주인만 바꿀 수 있어요 🪄', 2200); return; }
          var s2 = S.setStick({ on: !(S.stickOf(host) || {}).on });
          U.sfx.sparkle();
          this.textContent = s2.on ? '💡 켜짐' : '🌙 꺼짐';
          this.className = 'cbtn ' + (s2.on ? 'gold' : 'light');
          repaint(); refreshRoom(host);
        };
        var bl = U.$('#stBlink');
        if (bl) bl.onclick = function () {
          if (!mine) { U.sfx.error(); U.toast('이웃집 응원봉은 흔들어볼 수만 있어요 🪄', 2200); return; }
          var s3 = S.setStick({ blink: !(S.stickOf(host) || {}).blink, on: true });
          U.sfx.pop();
          this.className = 'cbtn ' + (s3.blink ? 'gold' : 'light');
          repaint(); refreshRoom(host);
        };
        var colsBox = U.$('.stick-colors');
        if (colsBox) colsBox.onclick = function (e) {
          var b = e.target.closest('[data-color]');
          if (!b) return;
          if (!mine) { U.sfx.error(); U.toast('이웃집 응원봉 색은 주인만 바꿀 수 있어요 🪄', 2200); return; }
          S.setStick({ color: b.dataset.color, on: true });
          U.sfx.coin();
          U.$$('.sc', colsBox).forEach(function (x) { x.classList.toggle('on', x === b); });
          repaint(); refreshRoom(host);
        };
        var sh = U.$('#stShake');
        if (sh) sh.onclick = function () { shakeStick(host); repaint(); };
        // 진열대의 응원봉을 잡고 흔들기 (드래그)
        var stage = U.$('#stickStage .si-stick');
        if (stage) {
          var sway = 0, lastX = null;
          stage.addEventListener('pointerdown', function (e) { lastX = e.clientX; stage.setPointerCapture && stage.setPointerCapture(e.pointerId); });
          stage.addEventListener('pointermove', function (e) {
            if (lastX == null) return;
            var dx = e.clientX - lastX; lastX = e.clientX;
            sway += dx;
            stage.style.transform = 'rotate(' + Math.max(-26, Math.min(26, sway)) + 'deg)';
          });
          stage.addEventListener('pointerup', function () { lastX = null; stage.style.transform = ''; shakeStick(host); repaint(); });
        }
        if (mine) {
          // 패널 오른쪽 아래 — 진열대에서 빼기
          var mbody = U.$('.mbody');
          if (mbody && cell >= 0) {
            var b2 = U.el('button', 'cbtn light', '이 칸에서 빼기');
            b2.style.width = '100%'; b2.style.marginTop = '8px';
            b2.onclick = function () { S.setShelf(cell, null); MV.ui.close(); refreshRoom(host); U.sfx.pop(); };
            mbody.appendChild(b2);
          }
        }
      }
    });
  }

  function shakeStick(host) {
    U.sfx.sparkle();
    setTimeout(function () { U.sfx.bell(); }, 90);
    var cells = U.$$('#zoneCells .si-stick');
    cells.forEach(function (el) {
      el.classList.add('shake');
      setTimeout(function () { el.classList.remove('shake'); }, 720);
      var r = el.getBoundingClientRect();
      U.hearts(r.left + r.width / 2, r.top + 10, 5);
    });
    // 흔들면 반짝이 — 화면 위 작은 별
    for (var i = 0; i < 8; i++) {
      var s = U.el('span', 'stick-fx', ['✨', '⭐', '❄️'][i % 3]);
      s.style.left = (w.innerWidth * (0.25 + Math.random() * 0.5)) + 'px';
      s.style.top = (w.innerHeight * (0.3 + Math.random() * 0.35)) + 'px';
      s.style.animationDelay = (Math.random() * 0.2) + 's';
      d.body.appendChild(s);
      (function (n) { setTimeout(function () { n.remove(); }, 1400); })(s);
    }
  }

  /* 진열대(방 안) 응원봉 드래그 흔들기 */
  function bindShelf(box, ctx) {
    var sticks = U.$$('.si-stick', box);
    sticks.forEach(function (el) {
      if (el.dataset.shakeBound) return;
      el.dataset.shakeBound = '1';
      var lastX = null, rot = 0;
      el.addEventListener('pointerdown', function (e) { e.stopPropagation(); lastX = e.clientX; el.setPointerCapture && el.setPointerCapture(e.pointerId); });
      el.addEventListener('pointermove', function (e) {
        if (lastX == null) return;
        rot += (e.clientX - lastX); lastX = e.clientX;
        el.style.setProperty('--rot', Math.max(-26, Math.min(26, rot)) + 'deg');
      });
      el.addEventListener('pointerup', function (e) {
        if (lastX == null) return;
        lastX = null;
        el.style.setProperty('--rot', '0deg');
        e.stopPropagation();
        if (Math.abs(rot) > 6) shakeStick(ctx.host);
        rot = 0;
      });
    });
  }

  function refreshRoom(host) {
    if (MV.cabin && MV.cabin.renderShelf) { try { MV.cabin.renderShelf(); } catch (e) {} }
  }

  /* ================================================================
     잡지 · 연성 아이템 보기
     ================================================================ */
  function magView(it, ctx, cell) {
    U.sfx.book();
    var cv = it.cover || {};
    MV.ui.modal({
      title: '📖 ' + it.n, sub: '박지훈 매거진 화보 굿즈',
      body: '<div class="mag-big">' + itemHTML(it, {}) + '</div>' +
        '<p class="note">' + U.esc(it.d || '') + '</p>' +
        (ctx && ctx.mine ? '<div class="mrow"><button class="cbtn light" id="magOff" style="width:100%">이 칸에서 빼기</button></div>' : ''),
      onOpen: function () {
        var off = U.$('#magOff');
        if (off) off.onclick = function () { S.setShelf(cell, null); MV.ui.close(); refreshRoom(); U.sfx.pop(); };
      }
    });
  }

  function customView(it, ctx, cell) {
    U.sfx.sparkle();
    MV.ui.modal({
      title: '✨ ' + it.n, sub: '내가 마법사집에서 연성한 굿즈',
      body: '<div class="custom-big">' + itemHTML(it, {}) + '</div>' +
        '<p class="note">종류 · ' + U.esc(it.mk || '기타') + '</p>',
      onOpen: function () {
        if (ctx && ctx.mine) {
          var mbody = U.$('.mbody');
          if (!mbody) return;
          var row = U.el('div', 'mrow');
          var off = U.el('button', 'cbtn light', '이 칸에서 빼기');
          off.style.flex = '1';
          off.onclick = function () { S.setShelf(cell, null); MV.ui.close(); refreshRoom(); U.sfx.pop(); };
          var del = U.el('button', 'cbtn', '🗑 마법 해제');
          del.style.flex = '1';
          del.onclick = function () {
            S.removeCustomItem(it.id);
            MV.ui.close(); refreshRoom(); U.sfx.error();
            U.toast('연성한 굿즈를 지웠어요');
          };
          row.appendChild(off); row.appendChild(del);
          mbody.appendChild(row);
        }
      }
    });
  }

  /* ================================================================
     🪄 지훈 마법사집 — 사진 → 굿즈 연성
     ================================================================ */
  var magicState = null;

  function openMagic(s) {
    magicState = { src: null, name: '', kind: 'poca', frame: 'clean', result: null };
    var panel = U.$('#townPanel'); if (!panel) return;
    panel.hidden = false;
    panel.innerHTML =
      '<div class="tp-grip"></div>' +
      '<div class="tp-head">' +
        '<div><h3>🪄 지훈 마법사집</h3><p>사진 한 장이 나만의 굿즈가 되는 마법</p></div>' +
        '<button class="tp-x" data-close="1" aria-label="닫기">✕</button>' +
      '</div>' +
      '<div class="mg-wrap">' +
        '<div class="mg-cauldron" id="mgCauldron">' +
          '<span class="mg-pot"><span class="mg-brew"></span><span class="mg-bubble b1"></span><span class="mg-bubble b2"></span><span class="mg-bubble b3"></span></span>' +
          '<span class="mg-preview" id="mgPreview"><span class="mg-empty">사진을 넣어 주세요</span></span>' +
          '<span class="mg-video" id="mgVideo" hidden></span>' +
        '</div>' +
        '<div class="mg-form">' +
          '<input type="file" id="mgFile" accept="image/*" style="display:none">' +
          '<button class="cbtn gold" id="mgPick" style="width:100%">📷 사진 고르기</button>' +
          '<div class="field"><label>굿즈 이름</label><input type="text" id="mgName" maxlength="14" placeholder="예) 지훈 겨울 포카" autocomplete="off"></div>' +
          '<div class="field"><label>종류</label><div class="mg-kinds" id="mgKinds">' +
            (MV.data.MAGIC_KINDS || []).map(function (k) {
              return '<button type="button" class="mk' + (k.id === 'poca' ? ' on' : '') + '" data-kind="' + k.id + '">' + k.e + ' ' + k.n + '</button>';
            }).join('') + '</div></div>' +
          '<div class="field"><label>프레임</label><div class="mg-frames" id="mgFrames">' +
            (MV.data.MAGIC_FRAMES || []).map(function (f) {
              return '<button type="button" class="mf' + (f.id === 'clean' ? ' on' : '') + '" data-frame="' + f.id + '">' + f.e + ' ' + f.n + '</button>';
            }).join('') + '</div></div>' +
          '<button class="cbtn" id="mgGo" style="width:100%" disabled>🪄 연성하기</button>' +
          '<p class="mg-help" id="mgHelp">흰색·단색 배경이면 자동으로 투명하게 지워져요. 사진은 128×128로 가볍게 압축돼요.</p>' +
        '</div>' +
      '</div>';
    panel.onclick = function (e) {
      if (e.target.closest('[data-close]')) { closePanel(); return; }
    };
    bindMagic();
    U.sfx.open();
  }

  function bindMagic() {
    var fi = U.$('#mgFile'), pick = U.$('#mgPick'), go = U.$('#mgGo');
    var nameI = U.$('#mgName');
    pick.onclick = function () { fi.click(); };
    fi.onchange = function () {
      var f = fi.files && fi.files[0];
      if (!f) return;
      if (!/^image\//.test(f.type)) { U.toast('사진 파일만 넣을 수 있어요'); return; }
      var fr = new FileReader();
      fr.onload = function () {
        magicState.src = fr.result;
        var img = new Image();
        img.onload = function () {
          magicState.img = img;
          var prev = U.$('#mgPreview');
          if (prev) prev.innerHTML = '<img src="' + fr.result + '" alt="올린 사진">';
          U.sfx.pop();
          check(); previewProcess();
        };
        img.src = fr.result;
      };
      fr.readAsDataURL(f);
    };
    nameI.oninput = function () { magicState.name = nameI.value; check(); };
    U.$('#mgKinds').onclick = function (e) {
      var b = e.target.closest('[data-kind]'); if (!b) return;
      magicState.kind = b.dataset.kind;
      U.$$('.mk', this).forEach(function (x) { x.classList.toggle('on', x === b); });
      U.sfx.tap();
    };
    U.$('#mgFrames').onclick = function (e) {
      var b = e.target.closest('[data-frame]'); if (!b) return;
      magicState.frame = b.dataset.frame;
      U.$$('.mf', this).forEach(function (x) { x.classList.toggle('on', x === b); });
      U.sfx.tap(); previewProcess();
    };
    function check() { go.disabled = !(magicState.src && (magicState.name || '').trim().length >= 1); }
    go.onclick = function () { craft(); };
  }

  /* 배경 제거 + 프레임 미리보기 */
  function previewProcess() {
    if (!magicState || !magicState.img) return;
    var prev = U.$('#mgPreview');
    if (!prev) return;
    var out = processImage(magicState.img, magicState.frame, 256);
    magicState.preview = out;
    prev.innerHTML = '<img src="' + out.url + '" alt="연성 미리보기">';
    var help = U.$('#mgHelp');
    if (help) help.textContent = '약 ' + Math.max(1, Math.round(U.dataURLSize(out.url) / 1024)) + 'KB · 128×128 WebP 로 저장돼요';
  }

  /* 캔버스: 단색 배경 지우기 → 트림 → 프레임 */
  function processImage(img, frame, size) {
    size = size || 128;
    var S0 = 220;                 // 처리용 작업 크기
    var cv = d.createElement('canvas');
    cv.width = S0; cv.height = S0;
    var cx = cv.getContext('2d');
    // 원본을 정사각형 안에 맞춰 그리기
    var iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    var sc = Math.min(S0 / iw, S0 / ih);
    var dw = Math.round(iw * sc), dh = Math.round(ih * sc);
    var ox = Math.round((S0 - dw) / 2), oy = Math.round((S0 - dh) / 2);
    cx.clearRect(0, 0, S0, S0);
    cx.drawImage(img, ox, oy, dw, dh);
    var data = cx.getImageData(0, 0, S0, S0);
    // 모서리 4곳 평균을 배경색으로
    function px(x, y) { var i = (y * S0 + x) * 4; return [data.data[i], data.data[i + 1], data.data[i + 2]]; }
    var corners = [px(1, 1), px(S0 - 2, 1), px(1, S0 - 2), px(S0 - 2, S0 - 2)];
    var bg = [0, 0, 0];
    corners.forEach(function (c) { bg[0] += c[0] / 4; bg[1] += c[1] / 4; bg[2] += c[2] / 4; });
    var tol = 46, soft = 26;
    var minX = S0, minY = S0, maxX = 0, maxY = 0, kept = 0;
    for (var y = 0; y < S0; y++) {
      for (var x = 0; x < S0; x++) {
        var i = (y * S0 + x) * 4;
        var dr = data.data[i] - bg[0], dg = data.data[i + 1] - bg[1], db = data.data[i + 2] - bg[2];
        var dist = Math.sqrt(dr * dr + dg * dg + db * db);
        if (dist < tol) {
          data.data[i + 3] = 0;
        } else if (dist < tol + soft) {
          data.data[i + 3] = Math.round(255 * (dist - tol) / soft);
        }
        if (data.data[i + 3] > 12) {
          kept++;
          if (x < minX) minX = x; if (x > maxX) maxX = x;
          if (y < minY) minY = y; if (y > maxY) maxY = y;
        }
      }
    }
    cx.putImageData(data, 0, 0);
    if (kept < 12) { minX = ox; minY = oy; maxX = ox + dw; maxY = oy + dh; }
    var bw = Math.max(8, maxX - minX), bh = Math.max(8, maxY - minY);
    // 결과 캔버스
    var R = size, out = d.createElement('canvas');
    out.width = R; out.height = R;
    var oc = out.getContext('2d');
    var pad = 6;
    var inner = R - pad * 2;
    var fit = Math.min(inner / bw, inner / bh);
    var tw = Math.round(bw * fit), th = Math.round(bh * fit);
    if (frame === 'sticker' || frame === 'polaroid') {
      // 흰 테두리(스티커) / 흰 프레임 + 아래 여백(폴라로이드)
      var brd = frame === 'polaroid' ? 8 : Math.max(6, Math.round(R * 0.06));
      var bottom = frame === 'polaroid' ? Math.round(R * 0.22) : brd;
      var maxW = R - brd * 2, maxH = R - brd - bottom;
      var f2 = Math.min(maxW / bw, maxH / bh);
      tw = Math.round(bw * f2); th = Math.round(bh * f2);
      var fx = Math.round((R - tw) / 2), fy = Math.round(brd + (maxH - th) / 2);
      oc.save();
      oc.shadowColor = 'rgba(60,30,10,.28)'; oc.shadowBlur = frame === 'polaroid' ? 5 : 6;
      oc.shadowOffsetY = 2;
      oc.fillStyle = '#fffdf8';
      roundRect(oc, brd * 0.45, brd * 0.45, R - brd * 0.9, R - brd * 0.9, frame === 'polaroid' ? 7 : R * 0.16);
      oc.fill();
      oc.restore();
      oc.save();
      if (frame === 'sticker') {
        roundRect(oc, fx, fy, tw, th, 12); oc.clip();
      } else {
        oc.beginPath(); oc.rect(fx, fy, tw, th); oc.clip();
      }
      oc.drawImage(cv, minX, minY, bw, bh, fx, fy, tw, th);
      oc.restore();
      if (frame === 'polaroid') {
        oc.fillStyle = '#c9a172';
        oc.fillRect(fx + tw * 0.2, R - bottom * 0.55, tw * 0.6, 2);
      }
    } else {
      oc.drawImage(cv, minX, minY, bw, bh, Math.round((R - tw) / 2), Math.round((R - th) / 2), tw, th);
    }
    var url;
    try { url = out.toDataURL('image/webp', 0.82); } catch (e) { url = ''; }
    if (!url || url.indexOf('data:image/webp') !== 0) {
      try { url = out.toDataURL('image/png'); } catch (e2) { url = out.toDataURL('image/jpeg', 0.85); }
    }
    return { url: url, w: R, h: R };
  }

  function roundRect(c, x, y, ww, hh, r) {
    r = Math.min(r, ww / 2, hh / 2);
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + ww, y, x + ww, y + hh, r);
    c.arcTo(x + ww, y + hh, x, y + hh, r);
    c.arcTo(x, y + hh, x, y, r);
    c.arcTo(x, y, x + ww, y, r);
    c.closePath();
  }

  /* 연성 실행 — 약 3초 마법 연출 + 지훈 영상 */
  function craft() {
    if (!magicState || !magicState.img) { U.toast('사진을 먼저 넣어 주세요'); return; }
    var name = (U.$('#mgName').value || '').trim();
    if (!name) { U.toast('굿즈 이름을 적어 주세요'); U.sfx.error(); return; }
    if (!S.me()) {
      U.sfx.error();
      U.toast('마법사집은 마을에 입주한 메이만 쓸 수 있어요 🏡', 2600);
      return;
    }
    var pot = U.$('#mgCauldron');
    if (pot) pot.classList.add('brewing');
    var go = U.$('#mgGo');
    if (go) { go.disabled = true; go.textContent = '🪄 연성 중…'; }
    playMagicVideo();
    U.sfx.sparkle();
    if (U.sfx.magic) U.sfx.magic();
    melody([392, 523, 659, 784]);
    setTimeout(function () {
      var fin = processImage(magicState.img, magicState.frame, 128);
      var it = {
        id: 'c-' + Date.now().toString(36),
        n: name, kind: magicState.kind, frame: magicState.frame,
        mak: (MV.data.MAGIC_KINDS.filter(function (k) { return k.id === magicState.kind; })[0] || {}).n || '기타',
        img: fin.url, at: Date.now()
      };
      S.addCustomItem(it);
      if (pot) { pot.classList.remove('brewing'); pot.classList.add('done'); }
      if (U.sfx.magicDone) U.sfx.magicDone();
      U.sfx.good(); U.sfx.sparkle();
      stopMagicVideo();
      U.hearts(w.innerWidth / 2, w.innerHeight * 0.42, 10);
      var cell = S.shelfAuto ? S.shelfAuto(it.id) : 0;
      refreshRoom();
      MV.ui.modal({
        title: '✨ 연성 성공!', sub: '사진 한 장이 굿즈가 되었어요',
        body:
          '<div class="craft-result"><span class="si si-custom si-cf-' + it.frame + '"><img src="' + it.img + '" alt=""></span></div>' +
          '<div class="craft-name">' + U.esc(it.n) + ' <small>· ' + U.esc(it.mak) + '</small></div>' +
          '<p class="note">' + Math.max(1, Math.round(U.dataURLSize(it.img) / 1024)) + 'KB · 내 방 지훈존 ' + (cell + 1) + '번 칸에 진열했어요.<br>진열대에서 눌러 크게 볼 수 있어요.</p>' +
          '<div class="mrow"><button class="cbtn gold" id="craftGo" style="width:100%">🏡 내 방에서 보기</button></div>' +
          '<div class="mrow"><button class="cbtn" id="craftMarket" style="width:100%">🏪 플리마켓에 등록 (❄️ 30·50·100)</button></div>' +
          '<div class="mrow"><button class="cbtn light" id="craftMore" style="width:100%">🪄 하나 더 연성하기</button></div>',
        onOpen: function () {
          U.$('#craftGo').onclick = function () {
            MV.ui.close();
            if (MV.app && MV.app.openCabin) MV.app.openCabin(S.me().no);
            closePanel();
            setTimeout(function () {
              if (MV.cabin && MV.cabin.panTo) MV.cabin.panTo(0.82);
            }, 700);
          };
          U.$('#craftMarket').onclick = function () {
            if (!MV.market) return;
            MV.ui.close();
            MV.market.registerFlow(it, { onDone: function () { closePanel(); MV.app.goTown(); } });
          };
          U.$('#craftMore').onclick = function () { MV.ui.close(); openMagic(shop('magic')); };
        }
      });
      if (go) { go.disabled = false; go.textContent = '🪄 연성하기'; }
      if (pot) setTimeout(function () { pot.classList.remove('done'); }, 1600);
    }, 3000);
  }

  /* 연성 중 지훈 영상 — MAGIC_VIDEO_ID 한 줄만 바꾸면 교체된다 */
  var ytP = null, mgPlayer = null;
  var MAGIC_FALLBACK = 'assets/santa_photo.webp';

  function loadYt() {
    if (ytP) return ytP;
    ytP = new Promise(function (resolve) {
      if (w.YT && w.YT.Player) { resolve(w.YT); return; }
      var prev = w.onYouTubeIframeAPIReady;
      w.onYouTubeIframeAPIReady = function () {
        if (typeof prev === 'function') { try { prev(); } catch (e) {} }
        resolve(w.YT);
      };
      var sc = d.createElement('script');
      sc.src = 'https://www.youtube.com/iframe_api';
      d.head.appendChild(sc);
      setTimeout(function () { if (w.YT && w.YT.Player) resolve(w.YT); }, 7000);
    });
    return ytP;
  }

  /* 연성 중 지훈 마법 클립 — 승아 님이 보내준 실제 영상(무음) + 마법 효과음
     · iOS 자동재생을 위해 muted playsinline autoplay
     · 재생이 안 되면 포스터가 그대로 보이고, 로드 자체가 실패하면 유튜브로 폴백 */
  var MAGIC_CLIP = 'assets/magic_jihoon.mp4';
  var MAGIC_POSTER = 'assets/magic_jihoon_poster.webp';

  function playMagicVideo() {
    var box = U.$('#mgVideo');
    if (!box) return;
    box.hidden = false;
    box.innerHTML = '<div class="mg-video-card mg-clip-card">' +
      '<div class="mg-video-head">🎬 연성 중 · 지훈 마법</div>' +
      '<div class="mg-video-slot" id="mgVideoSlot">' +
        '<video class="mg-clip" id="mgClip" src="' + MAGIC_CLIP + '" poster="' + MAGIC_POSTER + '" ' +
          'playsinline autoplay muted preload="auto" webkit-playsinline></video>' +
      '</div>' +
      '<div class="mg-video-bar"><i></i></div>' +
      '</div>';
    var v = U.$('#mgClip');
    if (!v) return;
    var started = false;
    v.addEventListener('playing', function () { started = true; });
    v.addEventListener('error', function () { if (!started) youtubeFallback(); });
    try { var p = v.play(); if (p && p.catch) p.catch(function () {}); } catch (e) {}
    // 0.9초 안에 재생이 시작되지 않으면 포스터를 유지하고 "" 연출은 CSS 로만 이어간다
    setTimeout(function () {
      if (!started) { var s2 = U.$('#mgVideoSlot'); if (s2) s2.classList.add('slow'); }
    }, 900);
  }

  /* 클립을 못 읽는 환경(코덱 없음 등)에서는 기존 유튜브 영상으로 폴백 */
  function youtubeFallback() {
    var slot = U.$('#mgVideoSlot');
    if (!slot) return;
    var vid = MV.data.MAGIC_VIDEO_ID;
    slot.innerHTML = '<div class="mg-poster" style="background-image:url(https://i.ytimg.com/vi/' + vid + '/hqdefault.jpg)"></div>' +
      '<div class="mg-eq"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>';
    loadYt().then(function (YT) {
      var s2 = U.$('#mgVideoSlot');
      if (!s2 || !YT || !YT.Player) return;
      var host = U.el('div', 'mg-yt');
      host.id = 'mgYtHost';
      s2.appendChild(host);
      try {
        mgPlayer = new YT.Player('mgYtHost', {
          videoId: vid,
          playerVars: { autoplay: 1, mute: 1, playsinline: 1, controls: 0, rel: 0, fs: 0, modestbranding: 1, loop: 1, playlist: vid },
          events: { onReady: function (ev) { try { ev.target.mute(); ev.target.playVideo(); } catch (e) {} } }
        });
      } catch (e) {}
    });
  }

  function stopMagicVideo() {
    var v = U.$('#mgClip');
    if (v) { try { v.pause(); } catch (e) {} }
    if (mgPlayer && mgPlayer.destroy) { try { mgPlayer.destroy(); } catch (e2) {} }
    mgPlayer = null;
  }

  /* ================================================================
     이동
     ================================================================ */
  function goTown() {
    if (MV.app && MV.app.goTown) MV.app.goTown();
  }

  function bindNav() {
    var b1 = U.$('#townBack'), b2 = U.$('#townRoom'), b3 = U.$('#btnTown');
    if (b1) b1.onclick = function () { U.sfx.tap(); MV.app.goVillage(false); };
    if (b2) b2.onclick = function () {
      U.sfx.tap();
      var me = S.me();
      if (me) MV.app.openCabin(me.no);
      else { MV.app.goVillage(false); U.toast('먼저 입주하면 내 방이 생겨요 🏡'); }
    };
    if (b3) b3.onclick = function () { U.sfx.open(); goTown(); };
  }

  MV.town = {
    init: bindNav, open: open, closePanel: closePanel,
    item: item, allShopItems: allShopItems, itemHTML: itemHTML, stickHTML: stickHTML,
    cellTap: cellTap, bindShelf: bindShelf, shelfAuto: shelfAuto,
    playVoice: playVoice, shakeStick: shakeStick, stickPanel: stickPanel,
    openMagic: openMagic, syncCoins: syncCoins, processImage: processImage
  };
})(window, document);
