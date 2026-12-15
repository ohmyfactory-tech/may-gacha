/* 메이마을 v2.1 — 오두막 (이스케이프 룸 + 3D 팝업북 + 오르골 라디오 + 창문 눈) */
(function (w, d) {
  'use strict';
  var MV = w.MV = w.MV || {};
  var U = MV.util, S = MV.store;

  var IW = 1402, IH = 1122;
  var pz = null, inited = false, hostNo = null, snowBuilt = false;
  var TREE_POS = [
    [42, 26], [58, 34], [34, 42], [50, 48], [66, 44],
    [40, 58], [58, 62], [30, 68], [70, 70], [48, 78]
  ];

  function isMine() {
    var me = S.me();
    return !!(me && hostNo === me.no);
  }

  function setup() {
    var plane = U.$('#cabinPlane');
    plane.style.width = IW + 'px';
    plane.style.height = IH + 'px';

    pz = new MV.PZ({
      stage: U.$('#cabinStage'),
      plane: plane,
      planeW: IW, planeH: IH,
      minScale: 0.2, maxScale: 3,
      onTap: null
    });
    pz.centerOn(IW * 0.47, IH * 0.5, 0.48, false);
    applyCover();

    // 핫스팟 위치 (배경 대비 %)
    pos('#hsFire', 2.5, 27, 20, 34);
    pos('#hsDrawer', 27.5, 38, 19, 30);
    pos('#hsClock', 31.5, 14.5, 14, 19);
    pos('#hsDesk', 48, 36, 25, 28);
    pos('#hsRadio', 73, 40, 14, 19);
    pos('#hsTree', 78, 60, 21, 38);

    // 서랍장 (배경 서랍장 앞면에 맞춤)
    var du = U.$('#drawerUnit');
    du.style.left = '27.9%'; du.style.top = '36.6%';
    du.style.width = '14.6%'; du.style.height = '30.2%';
    Array.prototype.forEach.call(du.querySelectorAll('.cdrawer'), function (dr, i) {
      dr.style.top = (i * 33.5) + '%';
      dr.style.height = '31%';
      dr.addEventListener('click', function (e) { e.stopPropagation(); toggleDrawer(i); });
    });

    // 금고 — 클레이 미니 금고를 바닥에 또렷하게
    var sf = U.$('#cabinSafe');
    var SC = MV.data.SAFE;
    sf.style.left = SC.left + '%';
    sf.style.top = SC.top + '%';
    sf.style.width = SC.w + '%';
    sf.addEventListener('click', function (e) { e.stopPropagation(); U.sfx.tap(); MV.flow.openSafe(); });

    // 팝업북 (책상 위 닫힌 책)
    var bs = U.$('#bookSpot');
    bs.style.left = '54.2%'; bs.style.top = '45.9%';
    bs.style.width = '11.2%'; bs.style.height = '4.6%';
    bs.addEventListener('click', function (e) { e.stopPropagation(); onBookTap(); });
    U.$('#bvClose').addEventListener('click', function (e) {
      e.stopPropagation(); U.sfx.pop(); closeBook();
    });
    U.$('#bookViewer').addEventListener('click', function (e) {
      if (e.target.id === 'bookViewer') closeBook();
    });

    // 트리 — 배경 선반 위 트리 위에 장식을 얹는다
    var ct = U.$('#cabinTree');
    ct.style.left = '54%'; ct.style.top = '22.2%';
    ct.style.width = '8.2%';

    // 시계
    var cf = U.$('#clockFace');
    cf.style.left = MV.data.CLOCK.cx + '%';
    cf.style.top = MV.data.CLOCK.cy + '%';
    cf.style.width = MV.data.CLOCK.d + '%';
    cf.style.aspectRatio = '1';

    // 창문 눈
    buildWindowSnow();

    // 좌우 이동 버튼
    U.$('#panL').onclick = function () { U.sfx.tap(); panBy(-0.55); };
    U.$('#panR').onclick = function () { U.sfx.tap(); panBy(0.55); };

    U.$('#btnBackV').onclick = function () { U.sfx.tap(); MV.app.goVillage(false); };
    U.$('#btnCabinVillage').onclick = function () { U.sfx.tap(); MV.app.goVillage(false); };
    U.$('#btnGuest').onclick = function () { U.sfx.open(); MV.flow.openGuestbook(hostNo); };
    U.$('#btnJukebox').onclick = function () { U.sfx.open(); MV.flow.openJukebox(); };
    U.$('#btnHelpC').onclick = function () { U.sfx.tap(); MV.flow.openHelp('cabin'); };

    U.$('#hsFire').onclick = function () { U.sfx.tap(); onStocking(); };
    U.$('#hsDrawer').onclick = function () { U.sfx.tap(); openDrawerHint(); };
    U.$('#hsClock').onclick = function () { U.sfx.tap(); MV.flow.openClock(); };
    U.$('#hsDesk').onclick = function () { U.sfx.tap(); onBookTap(); };
    U.$('#hsRadio').onclick = function () { U.sfx.open(); MV.flow.openJukebox(); };
    U.$('#hsTree').onclick = function () { U.sfx.tap(); onTreeTap(); };

    w.addEventListener('resize', function () { if (pz) { applyCover(true); } });
    inited = true;
  }

  function applyCover(keep) {
    var r = U.$('#cabinStage').getBoundingClientRect();
    var cover = Math.max(0.40, Math.min(Math.max(r.width / IW, r.height / IH) * 0.64, 0.54));
    var before = pz.s;
    pz.minScale = cover * 0.985;
    pz.maxScale = cover * 2.6;
    if (!keep || !before) {
      pz.s = cover;
      pz.resize(true);
      pz.centerOn(IW * 0.45, IH * 0.5, cover, false);
    } else {
      pz.vw = r.width; pz.vh = r.height;
      pz.s = Math.max(pz.minScale, Math.min(before, pz.maxScale));
      pz.clampPan(); pz.apply();
      if (before < pz.minScale) pz.centerOn(IW * 0.45, IH * 0.5, cover, false);
    }
  }

  function pos(sel, l, t, ww, hh) {
    var e = U.$(sel); if (!e) return;
    e.style.left = l + '%'; e.style.top = t + '%';
    e.style.width = ww + '%'; e.style.height = hh + '%';
    e.dataset.l = l; e.dataset.t = t; e.dataset.w = ww; e.dataset.h = hh;
  }

  function panBy(frac) {
    if (!pz) return;
    var cx = (pz.vw / 2 - pz.x) / pz.s;
    var cy = (pz.vh / 2 - pz.y) / pz.s;
    pz.centerOn(cx + (pz.vw * frac) / pz.s, cy, pz.s, true);
  }

  /* ---------- 창문 밖 눈 ---------- */
  function buildWindowSnow() {
    var el = U.$('#winSnow'); if (!el) return;
    var W = MV.data.WINDOW;
    var rPx = (W.r / 100) * IW;
    el.style.left = (((W.cx / 100) * IW - rPx) / IW * 100) + '%';
    el.style.top = (((W.cy / 100) * IH - rPx) / IH * 100) + '%';
    el.style.width = ((2 * rPx) / IW * 100) + '%';
    el.style.height = ((2 * rPx) / IH * 100) + '%';

    var v = el.querySelector('.win-bar.v'), h = el.querySelector('.win-bar.h');
    if (v) {
      v.style.width = ((W.barW / 100) * IW / (2 * rPx) * 100) + '%';
      v.style.left = ((W.barCx - W.cx) / (2 * W.r) * 100 + 50) + '%';
    }
    if (h) {
      h.style.height = ((W.barH / 100) * IH / (2 * rPx) * 100) + '%';
      h.style.top = ((W.barCy - W.cy) / (2 * W.r) * 100 + 50) + '%';
    }

    if (snowBuilt) return;
    snowBuilt = true;
    var html = '';
    for (var i = 0; i < 28; i++) {
      var sz = (3.6 + Math.random() * 5.2).toFixed(1);
      html += '<i style="left:' + (Math.random() * 92).toFixed(1) + '%;' +
        'width:' + sz + 'px;height:' + sz + 'px;' +
        'animation-duration:' + (3.2 + Math.random() * 3.6).toFixed(2) + 's;' +
        'animation-delay:-' + (Math.random() * 6).toFixed(2) + 's;' +
        'opacity:' + (0.55 + Math.random() * 0.45).toFixed(2) + '"></i>';
    }
    el.insertAdjacentHTML('beforeend', html);
  }

  /* ---------- 서랍 ---------- */
  function toggleDrawer(i) {
    var me = S.me();
    if (!isMine()) { U.toast('남의 오두막 서랍은 함부로 열 수 없어요 🙈'); U.sfx.error(); return; }
    var dr = U.$('#drawerUnit').querySelectorAll('.cdrawer')[i];
    var open = dr.classList.toggle('open');
    U.sfx.pop();
    var f = (me.flags.drawers = me.flags.drawers || [false, false, false]);
    f[i] = open;
    S.save();
    if (f[0] && f[1] && f[2]) {
      U.toast('서랍 세 개가 모두 열렸어요! 금고 번호는 0 · 5 · 2 · 9 💡', 3200);
      var sf = U.$('#cabinSafe');
      if (sf) { sf.classList.add('ping'); setTimeout(function () { sf.classList.remove('ping'); }, 4000); }
    }
  }
  function openDrawerHint() {
    var me = S.me();
    var f = (me && me.flags.drawers) || [];
    if (!isMine()) { U.toast('남의 오두막 서랍은 함부로 열 수 없어요 🙈'); return; }
    if (f[0] && f[1] && f[2]) U.toast('금고 번호 0529 — 왼쪽 금고를 눌러보세요 🔐');
    else U.toast('서랍을 하나씩 눌러 열어보세요 🗄️');
  }

  /* ---------- 양말 ---------- */
  function onStocking() {
    if (!isMine()) { U.toast('이 양말은 주인만 열어볼 수 있어요 🧦'); U.sfx.error(); return; }
    var me = S.me();
    if (!me.flags.fortune) {
      me.flags.fortune = Math.floor(Math.random() * MV.data.FORTUNES.length);
      S.save();
      U.sfx.good();
    }
    var f = MV.data.FORTUNES[me.flags.fortune];
    MV.ui.modal({
      title: '🧦 양말 속 편지',
      sub: '산타 지훈이 남긴 12월의 운세',
      body:
        '<div style="background:#fff;border-radius:18px;padding:18px;border:2px dashed #f0cf9a;text-align:center">' +
        '<div style="font-size:38px;margin-bottom:6px">🎁</div>' +
        '<div style="font-size:16px;font-weight:900;color:#2f5b46;margin-bottom:8px">' + U.esc(f.t) + '</div>' +
        '<div style="font-size:13.5px;line-height:1.75;color:#5a4636;white-space:pre-wrap">' + U.esc(f.d) + '</div>' +
        '</div>' +
        '<p class="note">양말은 한 번만 열 수 있어요.</p>'
    });
  }

  /* ---------- 트리 ---------- */
  function onTreeTap() {
    if (!isMine()) { U.toast('내 오두막에서만 트리를 꾸밀 수 있어요 🎄'); U.sfx.error(); return; }
    MV.flow.openTree();
  }

  function renderTree() {
    var me = S.me();
    var on = isMine() ? !(me && me.flags && me.flags.lights === false) : true;
    U.$('#cabinTreeLights').classList.toggle('off', !on);
    var box = U.$('#cabinTreeOrns');
    box.innerHTML = '';
    if (!isMine() || !me || !me.flags || !me.flags.tree) return;
    me.flags.tree.forEach(function (em, i) {
      var p = TREE_POS[i % TREE_POS.length];
      var s = U.el('span', 'mini', em);
      s.style.left = p[0] + '%'; s.style.top = p[1] + '%';
      box.appendChild(s);
    });
  }

  /* ---------- 팝업북 ---------- */
  function onBookTap() {
    var me = S.me();
    var book = isMine() ? (me && me.book) : hostBook();
    if (!book) {
      if (isMine()) { U.sfx.open(); MV.flow.openBookShop(); }
      else { U.toast('이 오두막엔 아직 팝업북이 없어요 📖'); }
      return;
    }
    openBook(true);
  }

  function hostBook() {
    var h = hostNo ? S.house(hostNo) : null;
    return (h && h.book) || (isMine() && S.me() ? S.me().book : null);
  }

  function openBook(cheer) {
    var v = U.$('#bookViewer');
    if (!v) return;
    var me = S.me();
    var book = isMine() ? (me && me.book) : hostBook();
    if (!book) return;
    U.$('#bvImg').src = book.img;
    U.$('#bvTitle').textContent = '『' + book.title + '』';
    v.classList.add('on');
    v.setAttribute('aria-hidden', 'false');
    U.sfx.open();
    if (cheer) {
      U.sfx.sparkle();
      setTimeout(function () { U.hearts(w.innerWidth / 2, w.innerHeight * 0.45, 8); }, 520);
    }
  }

  function closeBook() {
    var v = U.$('#bookViewer');
    if (!v || !v.classList.contains('on')) return;
    v.classList.remove('on');
    v.setAttribute('aria-hidden', 'true');
  }

  function renderBook() {
    var me = S.me();
    var book = isMine() ? (me && me.book) : hostBook();
    var bs = U.$('#bookSpot');
    if (!bs) return;
    var v = U.$('#bookViewer');
    if (v) { v.classList.remove('on'); v.setAttribute('aria-hidden', 'true'); }
    bs.style.display = book ? '' : 'none';
    U.$('#bookTitle').textContent = book ? '『' + book.title + '』' : '';
  }

  /* ---------- 시계 ---------- */
  function setClockHands(h, mi) {
    var hh = U.$('#clockH'), mh = U.$('#clockM');
    if (!hh || !mh) return;
    hh.style.transform = 'rotate(' + ((h % 12) * 30 + mi * 0.5) + 'deg)';
    mh.style.transform = 'rotate(' + (mi * 6) + 'deg)';
  }
  function clockState() {
    var me = S.me();
    if (isMine() && me && me.flags.clock) return me.flags.clock;
    return { h: 10, m: 10 };
  }
  function setClock(h, mi) {
    var me = S.me();
    if (!isMine() || !me) return;
    me.flags.clock = { h: h, m: mi };
    S.save();
    setClockHands(h, mi);
    if ((h % 12) === 5 && +mi === 29) {
      setTimeout(function () { MV.village.flySleigh(true); }, 500);
      U.toast('어라… 5시 29분?! 창밖을 봐요! 🦌🛷', 3200);
    }
  }

  /* ---------- 산 소품(상점 아이템) ---------- */
  var DECOR_POS = {
    garland:  { l: 2.5, t: 20, w: 260 },
    wreath:   { l: 6.5, t: 24, w: 96 },
    firewood: { l: 1.5, t: 60, w: 120 },
    snowglobe:{ l: 31, t: 33, w: 74 },
    lamp:     { l: 49, t: 55, w: 86 }
  };
  var DECOR_EMO = { garland: '🎊', wreath: '🌿', firewood: '🪵', snowglobe: '🔮', lamp: '🏮' };
  function renderDecor() {
    var box = U.$('#cabinDecor'); if (!box) return;
    box.innerHTML = '';
    var list = hostNo ? S.equippedOf(hostNo) : [];
    list.forEach(function (id) {
      var p = DECOR_POS[id];
      if (!p) return;
      var s = U.el('span', 'cdecor cdecor-' + id, DECOR_EMO[id] || '✨');
      s.style.left = p.l + '%';
      s.style.top = p.t + '%';
      s.style.width = p.w + 'px';
      s.style.height = p.w + 'px';
      s.style.fontSize = Math.round(p.w * 0.62) + 'px';
      box.appendChild(s);
    });
  }

  /* ---------- 홈 ---------- */
  function setHost(no) {
    hostNo = no;
    var h = S.house(no);
    U.$('#cabinName').innerHTML = isMine() ? '🏡 내 오두막' :
      (h ? '🏡 <b>' + U.esc(h.nick) + '</b>님의 오두막' : '🏡 오두막');
    U.$('#cabinName').onclick = function () { if (hostNo) MV.flow.openHouse(hostNo); };
    if (!inited) setup();
    else applyCover(false);
    renderBook();
    renderTree();
    renderDecor();
    var cs = clockState();
    setClockHands(cs.h, cs.m);

    // 방 안 소심이 인형 (내 방이면 옷입히기, 이웃집이면 착장 구경)
    if (MV.sosimi && typeof MV.sosimi.mountCabin === 'function') {
      MV.sosimi.mountCabin(U.$('#cabinPlane'), hostNo, isMine());
    }

    // 이 집 주인이 고른 오르골 BGM
    var bgm = (h && h.bgm) || 'carol';
    MV.music.play(bgm);

    // 서랍 상태 복원
    var me = S.me();
    var f = (isMine() && me && me.flags.drawers) || [];
    Array.prototype.forEach.call(U.$('#drawerUnit').querySelectorAll('.cdrawer'), function (dr, i) {
      dr.classList.toggle('open', !!f[i]);
    });
    var hint = U.$('#cHint');
    hint.classList.remove('hide');
    setTimeout(function () { hint.classList.add('hide'); }, 7000);
  }

  MV.cabin = {
    setHost: setHost, setClock: setClock, setClockHands: setClockHands,
    clockState: clockState, renderBook: renderBook, renderTree: renderTree,
    isMine: isMine, applyCover: applyCover, openBook: openBook, closeBook: closeBook,
    renderDecor: renderDecor,
    get host() { return hostNo; }
  };
})(window, document);
