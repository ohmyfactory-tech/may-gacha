/* 메이마을 v2 — 오두막 (이스케이프 룸 + 팝업북 + 주크박스) */
(function (w, d) {
  'use strict';
  var MV = w.MV = w.MV || {};
  var U = MV.util, S = MV.store;

  var IW = 1402, IH = 1122;
  var pz = null, inited = false, hostNo = null;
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
    applyCover();

    // 핫스팟 위치 (배경 대비 %)
    pos('#hsFire', 2.5, 27, 20, 34);
    pos('#hsDrawer', 27.5, 38, 19, 30);
    pos('#hsClock', 29.5, 14.5, 14, 19);
    pos('#hsDesk', 48, 36, 25, 28);
    pos('#hsRadio', 73, 40, 14, 19);
    pos('#hsTree', 78, 60, 21, 38);
    pos('#hsSafe', 25.5, 63, 9, 11);

    // 서랍장
    var du = U.$('#drawerUnit');
    du.style.left = '29.3%'; du.style.top = '43%';
    du.style.width = '14%'; du.style.height = '23%';
    du.style.height = '23%';
    Array.prototype.forEach.call(du.querySelectorAll('.cdrawer'), function (dr, i) {
      dr.style.top = (i * 33.5) + '%';
      dr.style.height = '31%';
      dr.addEventListener('click', function (e) { e.stopPropagation(); toggleDrawer(i); });
    });

    // 팝업북 자리
    var bs = U.$('#bookSpot');
    bs.style.left = '56.5%'; bs.style.top = '43.2%';
    bs.style.width = '12.5%'; bs.style.height = '7%';
    bs.addEventListener('click', function (e) { e.stopPropagation(); onBookTap(); });

    // 트리
    var ct = U.$('#cabinTree');
    ct.style.left = '89.5%'; ct.style.top = '82%';
    ct.style.width = '15.5%';

    // 시계
    var cf = U.$('#clockFace');
    cf.style.left = MV.data.CLOCK.cx + '%';
    cf.style.top = MV.data.CLOCK.cy + '%';
    cf.style.width = (MV.data.CLOCK.r * 2) + '%';
    cf.style.aspectRatio = '1';

    U.$('#btnBackV').onclick = function () { U.sfx.tap(); MV.app.goVillage(false); };
    U.$('#btnCabinVillage').onclick = function () { U.sfx.tap(); MV.app.goVillage(false); };
    U.$('#btnHint').onclick = function () { U.sfx.tap(); MV.flow.openHelp('cabin'); };
    U.$('#btnJukebox').onclick = function () { U.sfx.open(); MV.flow.openJukebox(); };
    U.$('#btnHelpC').onclick = function () { U.sfx.tap(); MV.flow.openHelp('cabin'); };

    U.$('#hsFire').onclick = function () { U.sfx.tap(); onStocking(); };
    U.$('#hsDrawer').onclick = function () { U.sfx.tap(); U.$('#drawerUnit').classList.toggle('wiggle'); openDrawerHint(); };
    U.$('#hsClock').onclick = function () { U.sfx.tap(); MV.flow.openClock(); };
    U.$('#hsDesk').onclick = function () { U.sfx.tap(); onBookTap(); };
    U.$('#hsRadio').onclick = function () { U.sfx.open(); MV.flow.openJukebox(); };
    U.$('#hsTree').onclick = function () { U.sfx.tap(); onTreeTap(); };
    U.$('#hsSafe').onclick = function () { U.sfx.tap(); MV.flow.openSafe(); };

    w.addEventListener('resize', function () { if (pz) { applyCover(true); } });
    inited = true;
  }

  function applyCover(keep) {
    var r = U.$('#cabinStage').getBoundingClientRect();
    var cover = Math.max(r.width / IW, r.height / IH) * 0.9;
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
      U.$('#hsSafe').classList.add('ping');
    }
  }
  function openDrawerHint() {
    var me = S.me();
    var f = (me && me.flags.drawers) || [];
    if (!isMine()) { U.toast('남의 오두막 서랍은 함부로 열 수 없어요 🙈'); return; }
    if (f[0] && f[1] && f[2]) U.toast('금고 번호 0529 — 금고를 눌러보세요 🔐');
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
    var book = isMine() ? (me && me.book) : null;
    var bs = U.$('#bookSpot');
    if (!book) {
      if (isMine()) { U.sfx.open(); MV.flow.openBookShop(); }
      else { U.toast('이 오두막엔 아직 팝업북이 없어요 📖'); }
      return;
    }
    var open = bs.classList.toggle('open');
    U.sfx.open();
    if (open) {
      U.toast('『' + book.title + '』 팝업북이 펼쳐졌어요!', 2600);
      var r = bs.getBoundingClientRect();
      U.hearts(r.left + r.width / 2, r.top, 5);
    }
  }

  function renderBook() {
    var me = S.me();
    var book = isMine() ? (me && me.book) : null;
    var bs = U.$('#bookSpot');
    bs.style.display = book ? '' : 'none';
    bs.classList.remove('open');
    if (book) {
      U.$('#bookImg').src = book.img;
      U.$('#bookCover').textContent = 'POP-UP';
      U.$('#bookTitle').textContent = book.title;
      U.$('#bookImg').style.opacity = '';
    } else {
      U.$('#bookImg').removeAttribute('src');
      U.$('#bookTitle').textContent = '';
      U.$('#bookCover').textContent = 'POP-UP';
    }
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
      // 🎉 이스터에그
      setTimeout(function () { MV.village.flySleigh(true); }, 500);
      U.toast('어라… 5시 29분?! 창밖을 봐요! 🐶🛷', 3200);
    }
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
    var cs = clockState();
    setClockHands(cs.h, cs.m);
    // 서랍 상태 복원
    var me = S.me();
    var f = (isMine() && me && me.flags.drawers) || [];
    Array.prototype.forEach.call(U.$('#drawerUnit').querySelectorAll('.cdrawer'), function (dr, i) {
      dr.classList.toggle('open', !!f[i]);
    });
    var hint = U.$('#cHint');
    hint.classList.remove('hide');
    setTimeout(function () { hint.classList.add('hide'); }, 7000);
    setTimeout(function () {
      var a = U.$('#panL'), b = U.$('#panR');
      if (a) a.classList.add('hide');
      if (b) b.classList.add('hide');
    }, 9000);
  }

  MV.cabin = {
    setHost: setHost, setClock: setClock, setClockHands: setClockHands,
    clockState: clockState, renderBook: renderBook, renderTree: renderTree,
    isMine: isMine, applyCover: applyCover,
    get host() { return hostNo; }
  };
})(window, document);
