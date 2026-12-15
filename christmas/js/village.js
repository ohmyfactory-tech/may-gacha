/* 메이마을 v2 — 마을 지도 (529채 + 거대 트리) */
(function (w, d) {
  'use strict';
  var MV = w.MV = w.MV || {};
  var U = MV.util, S = MV.store;

  var MAP = MV.data.CONFIG.MAP_SIZE;   // 2000
  var CX = MAP / 2, CY = MAP / 2;
  var TW = MV.data.CONFIG.TREE_W, TH = MV.data.CONFIG.TREE_H;
  var treeLeft = CX - TW / 2, treeTop = CY - TH / 2 + 20;

  var pz = null, plots = [], slots = [], built = false, sleighBusy = false;

  /* ---------- 좌표 계산 ---------- */
  function ringPlan() {
    // 8개 고리, 합계 529채 (안쪽 → 바깥쪽)
    var radii = [400, 475, 550, 625, 700, 775, 850, 925];
    var counts = [40, 47, 55, 62, 70, 77, 85, 93];
    var out = [];
    for (var r = 0; r < radii.length; r++) {
      var n = counts[r], rad = radii[r];
      for (var i = 0; i < n; i++) {
        var ang = -Math.PI / 2 + ((i + 0.5) * 2 * Math.PI / n) + r * 0.19;
        out.push({
          x: CX + Math.cos(ang) * rad,
          y: CY + Math.sin(ang) * rad,
          ring: r, ang: ang
        });
      }
    }
    return out;
  }

  function slotPlan() {
    // 트리 위 529개 장식 자리
    var out = [], rows = 36, raw = [], sum = 0;
    var spacing = 21;
    for (var i = 0; i < rows; i++) {
      var t = i / (rows - 1);                     // 0 꼭대기 → 1 바닥
      var y = 0.17 + t * 0.78;
      var half = 0.085 + 0.375 * Math.pow(t, 0.92);
      var c = Math.max(3, Math.round((half * 2 * TW) / spacing));
      raw.push({ y: y, half: half, c: c });
      sum += c;
    }
    // 전체 합을 529로 맞춘다
    var diff = 529 - sum;
    var guard = 0;
    while (diff !== 0 && guard++ < 5000) {
      for (var k = raw.length - 1; k >= 0 && diff !== 0; k--) {
        if (diff > 0) { raw[k].c++; diff--; }
        else if (raw[k].c > 3) { raw[k].c--; diff++; }
      }
    }
    raw.forEach(function (row) {
      for (var j = 0; j < row.c; j++) {
        var fx = row.c === 1 ? 0 : (j / (row.c - 1) - 0.5) * 2 * row.half;
        var jitter = (Math.sin(j * 12.9898 + row.y * 78.233) * 0.004);
        out.push({
          x: treeLeft + (0.5 + fx + jitter) * TW,
          y: treeTop + row.y * TH
        });
      }
    });
    return out;
  }

  /* ---------- 빈 터 캔버스 ---------- */
  function drawPlots() {
    var cv = U.$('#plotLayer'), c = cv.getContext('2d');
    c.clearRect(0, 0, MAP, MAP);
    // 빈 터 눈더미 (아주 옅게)
    plots.forEach(function (p, i) {
      var h = U.fmtNo(i + 1);
      c.save();
      c.translate(p.x, p.y + 4);
      var g = c.createRadialGradient(0, 0, 1, 0, 0, 14);
      g.addColorStop(0, 'rgba(120,140,165,.07)');
      g.addColorStop(1, 'rgba(120,140,165,0)');
      c.fillStyle = g;
      c.beginPath(); c.ellipse(0, 2, 15, 9, 0, 0, 6.2832); c.fill();
      c.fillStyle = 'rgba(255,255,255,.42)';
      c.beginPath(); c.ellipse(0, 0, 11, 6.5, 0, 0, 6.2832); c.fill();
      c.fillStyle = 'rgba(255,255,255,.62)';
      c.beginPath(); c.ellipse(-1, -2, 6, 3.4, 0, 0, 6.2832); c.fill();
      c.restore();
      p.label = h;
    });
  }

  /* ---------- 집 SVG ---------- */
  function houseSVG(roof, door, mine) {
    var glow = mine ? '#ffe9a8' : '#ffd88a';
    return '' +
      '<svg viewBox="0 0 76 84" xmlns="http://www.w3.org/2000/svg">' +
      '<defs>' +
      '<radialGradient id="w' + roof + door + '" cx="50%" cy="50%" r="60%">' +
      '<stop offset="0%" stop-color="' + glow + '" stop-opacity=".95"/>' +
      '<stop offset="100%" stop-color="' + glow + '" stop-opacity="0"/>' +
      '</radialGradient>' +
      '</defs>' +
      // 그림자 + 눈 받침
      '<ellipse cx="38" cy="80" rx="31" ry="8" fill="rgba(60,80,105,.16)"/>' +
      '<ellipse cx="38" cy="76" rx="30" ry="9" fill="#fcfeff"/>' +
      '<ellipse cx="34" cy="73" rx="17" ry="4.5" fill="#ffffff" opacity=".85"/>' +
      // 몸체
      '<rect x="14" y="40" width="48" height="37" rx="7" fill="#f7e8d2" stroke="#e2cdb0" stroke-width="1.5"/>' +
      // 지붕
      '<path d="M38 8 L68 42 Q70 46 65 46 L11 46 Q6 46 8 42 Z" fill="' + roof + '" stroke="rgba(0,0,0,.12)" stroke-width="1.5"/>' +
      // 지붕 눈
      '<path d="M38 8 L64 38 Q50 33 38 36 Q26 33 12 38 Z" fill="#ffffff" opacity=".92"/>' +
      '<path d="M8 42 Q12 44 18 42.5 Q24 45 30 43 Q38 46 46 43 Q54 45 60 42.5 Q66 44 68 42 L69 46 L7 46 Z" fill="#ffffff" opacity=".85"/>' +
      // 창문
      '<circle cx="38" cy="26" r="9" fill="url(#w' + roof + door + ')"/>' +
      // 굴뚝
      '<rect x="52" y="12" width="8" height="14" rx="2" fill="#c98f68"/>' +
      '<rect x="50" y="8" width="12" height="5" rx="2" fill="#fff" opacity=".95"/>' +
      // 문
      '<path d="M31 77 L31 60 Q31 54 38 54 Q45 54 45 60 L45 77 Z" fill="' + door + '"/>' +
      '<circle cx="41.5" cy="66" r="1.7" fill="#ffe08a"/>' +
      // 창
      '<rect x="47" y="52" width="11" height="11" rx="2.5" fill="#ffd98a" class="glow"/>' +
      '<path d="M52.5 52 v11 M47 57.5 h11" stroke="#f7e8d2" stroke-width="1.4"/>' +
      '<rect x="17" y="52" width="10" height="10" rx="2.5" fill="#ffd98a" class="glow"/>' +
      '<path d="M22 52 v10 M17 57 h10" stroke="#f7e8d2" stroke-width="1.4"/>' +
      '</svg>';
  }

  function houseEl(h, mine) {
    var b = U.el('button', 'house' + (mine ? ' mine' : ''));
    b.type = 'button';
    b.dataset.no = h.no;
    b.style.width = '96px'; b.style.height = '106px';
    var roof = (MV.data.ROOFS.filter(function (x) { return x.id === h.roof; })[0] || MV.data.ROOFS[0]).c;
    var door = (MV.data.DOORS.filter(function (x) { return x.id === h.door; })[0] || MV.data.DOORS[0]).c;
    b.innerHTML = houseSVG(roof, door, mine) + '<span class="hno">' + (mine ? '★ ' : '') + U.pad3(h.no) + '</span>';
    b.addEventListener('click', function (e) {
      e.stopPropagation();
      U.sfx.tap();
      focusHouse(h.no, true);
    });
    return b;
  }

  /* ---------- 렌더 ---------- */
  function render() {
    var houseLayer = U.$('#houseLayer'), ornLayer = U.$('#ornLayer');
    var me = S.me();
    houseLayer.innerHTML = '';
    S.houses().forEach(function (h) {
      var p = plots[h.no - 1]; if (!p) return;
      var el = houseEl(h, !!(me && me.no === h.no));
      el.style.left = p.x + 'px'; el.style.top = p.y + 'px';
      houseLayer.appendChild(el);
    });

    // 장식
    ornLayer.innerHTML = '';
    var used = {};
    var list = S.ornaments().sort(function (a, b) { return (a.createdAt || 0) - (b.createdAt || 0); });
    list.forEach(function (o) {
      var idx = (o.no * 149) % 529;
      var guard = 0;
      while (used[idx] && guard++ < 529) idx = (idx + 1) % 529;
      used[idx] = 1;
      var s = slots[idx] || slots[0]; if (!s) return;
      var b = U.el('button', 'orn' + (o.gold ? ' gold' : '') + ((S.me() && S.me().no === o.no) ? ' pulse' : ''));
      b.type = 'button';
      b.dataset.id = o.id;
      b.style.left = s.x + 'px'; b.style.top = s.y + 'px';
      b.innerHTML = '<span class="ball">' +
        (o.img ? '<img src="' + o.img + '" alt="">' : U.esc(o.emoji || '🎄')) + '</span>';
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        U.sfx.pop();
        MV.flow.openCard(o.id);
      });
      ornLayer.appendChild(b);
    });

    // 내 집 표시
    var cnt = U.$('#vCount');
    if (cnt) cnt.textContent = '· ' + S.count() + '/' + MV.data.CONFIG.MAX_HOUSES;
    var me2 = S.me();
    var btnMine = U.$('#btnMine');
    if (btnMine) btnMine.innerHTML = me2 ? '🏡 <span class="lbl">내 집 ' + U.pad3(me2.no) + '</span>' : '📜 <span class="lbl">입주하기</span>';
    var btnOrn = U.$('#btnOrn');
    if (btnOrn) {
      var has = me2 && S.myOrnament();
      btnOrn.innerHTML = has ? '🌟 <span class="lbl">내 장식</span>' : '🌟 <span class="lbl">장식 달기</span>';
    }
    renderSnowman();
  }

  /* ---------- 눈사람 ---------- */
  var SNOW = { x: CX - 78, y: CY + 470 };
  function renderSnowman() {
    var old = U.$('#vSnowman'); if (old) old.remove();
    var layer = U.$('#houseLayer'); if (!layer) return;
    var done = S.hasFlag('snowman');
    var b = U.el('button', 'house');
    b.id = 'vSnowman';
    b.style.width = '88px'; b.style.height = '98px';
    b.style.left = SNOW.x + 'px'; b.style.top = SNOW.y + 'px';
    b.style.transform = 'translate(-50%,-70%)';
    b.innerHTML = done ? snowmanSVG(true) : snowmanSVG(false);
    b.addEventListener('click', function (e) {
      e.stopPropagation();
      if (done) { U.sfx.bell(); U.bubble('⛄ 눈사람이 윙크해요!', e.clientX, e.clientY); }
      else MV.flow.openSnowman();
    });
    layer.appendChild(b);
  }

  function snowmanSVG(done) {
    var body =
      '<ellipse cx="36" cy="72" rx="24" ry="6" fill="rgba(60,80,105,.16)"/>' +
      '<circle cx="36" cy="57" r="18" fill="#fdfdff" stroke="#e3eef8" stroke-width="1.5"/>' +
      '<circle cx="36" cy="41" r="14" fill="#fdfdff" stroke="#e3eef8" stroke-width="1.5"/>' +
      '<circle cx="36" cy="52" r="1.8" fill="#3a2f2b"/><circle cx="36" cy="59" r="1.8" fill="#3a2f2b"/>' +
      '<path d="M29 44 q7 5 14 0" stroke="#c9555a" stroke-width="2" fill="none" stroke-linecap="round"/>';
    if (!done) {
      return '<svg viewBox="0 0 72 80" xmlns="http://www.w3.org/2000/svg">' + body +
        '<circle cx="36" cy="24" r="11" fill="#ffffff" stroke="#cfe0ee" stroke-width="1.4" stroke-dasharray="3 3"/>' +
        '<text x="36" y="28" text-anchor="middle" font-size="11" font-weight="800" fill="#a9bfd2">?</text>' +
        '</svg>';
    }
    return '<svg viewBox="0 0 72 80" xmlns="http://www.w3.org/2000/svg">' +
      '<defs><clipPath id="smHead"><circle cx="36" cy="24" r="14"/></clipPath></defs>' +
      body +
      '<circle cx="36" cy="24" r="14" fill="#fff8ee"/>' +
      '<image href="assets/santa_cut.webp" x="13" y="-4" width="46" height="62" clip-path="url(#smHead)" preserveAspectRatio="xMidYMin slice"/>' +
      '<circle cx="36" cy="24" r="14" fill="none" stroke="#ffffff" stroke-width="2.2"/>' +
      '</svg>';
  }

  /* ---------- 카메라 ---------- */
  function defaultScale() {
    var st = U.$('#villageStage').getBoundingClientRect();
    var fit = Math.min(st.width / 900, st.height / 1150);
    var cover = Math.max(st.width / MAP, st.height / MAP);
    return U.clamp(Math.max(fit, cover * 0.999), 0.24, 1.2);
  }

  function focusHouse(no, open, scale) {
    var p = plots[no - 1]; if (!p) return;
    pz.centerOn(p.x, p.y, scale || Math.max(pz.s, 0.82), true);
    if (open) setTimeout(function () {
      if (S.house(no)) MV.app.openCabin(no);   // 집을 누르면 바로 그 집 오두막으로
      else MV.flow.openHouse(no);              // 빈 터 안내
    }, 260);
  }

  function jumpTo(no) {
    if (!no || no < 1 || no > 529) { U.toast('1~529 사이 번호를 입력해 주세요'); return false; }
    focusHouse(no, true);
    MV.ui.close();
    return true;
  }

  /* ---------- 17:29 썰매 ---------- */
  function flySleigh(manual) {
    if (sleighBusy) return;
    sleighBusy = true;
    var sky = U.$('#sleighSky');
    sky.innerHTML = '';
    var img = U.el('img', 'fly');
    img.src = 'assets/sosimi_cut.webp';
    img.alt = '소시미 썰매';
    sky.appendChild(img);
    sky.classList.add('on');
    U.sfx.bell();

    var got = false;
    img.addEventListener('click', function (e) {
      if (got) return;
      got = true;
      U.sfx.good();
      U.bubble('지훈시!! 🐶🎅✨', e.clientX, e.clientY, 2600);
      U.hearts(e.clientX, e.clientY, 10);
      setTimeout(function () { MV.flow.openGolden(); }, 900);
    });

    setTimeout(function () {
      sky.classList.remove('on'); sky.innerHTML = '';
      sleighBusy = false;
      if (!got) U.toast(manual ? '썰매가 지나갔어요… 다음엔 꼭 잡아요!' : '🕔 지훈시!! 소시미 썰매가 지나갔어요');
    }, 9400);
  }

  /* ---------- 탭(빈 터) ---------- */
  function onStageTap(clientX, clientY) {
    var r = U.$('#villageStage').getBoundingClientRect();
    var mx = (clientX - r.left - pz.x) / pz.s;
    var my = (clientY - r.top - pz.y) / pz.s;
    var best = null, bd = 1e9;
    for (var i = 0; i < plots.length; i++) {
      var p = plots[i];
      var dd = (p.x - mx) * (p.x - mx) + (p.y - my) * (p.y - my);
      if (dd < bd) { bd = dd; best = p; }
    }
    if (best && Math.sqrt(bd) < 26) {
      var no = plots.indexOf(best) + 1;
      if (S.house(no)) return; // 집은 DOM 버튼이 처리
      U.sfx.tap();
      U.toast('이 터는 아직 비어 있어요 · ' + U.fmtNo(no));
    }
  }

  /* ---------- 초기화 ---------- */
  function init() {
    plots = ringPlan();
    slots = slotPlan();
    var tw = U.$('#treeWrap');
    tw.style.width = TW + 'px';
    tw.style.height = TH + 'px';
    tw.style.left = treeLeft + 'px';
    tw.style.top = treeTop + 'px';
    drawPlots();
    pz = new MV.PZ({
      stage: U.$('#villageStage'),
      plane: U.$('#mapPlane'),
      planeW: MAP, planeH: MAP,
      minScale: 0.19, maxScale: 1.5,
      onTap: onStageTap,
      onDblTap: function (x, y) {
        if (pz.s < 0.7) pz.setScale(Math.min(1.0, pz.s * 2.4), x - pz.stage.getBoundingClientRect().left, y - pz.stage.getBoundingClientRect().top);
        else pz.centerOn(CX, CY, defaultScale(), true);
      }
    });
    pz.minScale = Math.min(0.19, pz.fitScale('contain') * 0.98);
    pz.s = defaultScale();
    pz.centerOn(CX, CY, pz.s, false);

    // HUD
    U.$('#zoomIn').onclick = function () { U.sfx.tap(); pz.zoomBy(1.35); };
    U.$('#zoomOut').onclick = function () { U.sfx.tap(); pz.zoomBy(1 / 1.35); };
    U.$('#centerBtn').onclick = function () { U.sfx.tap(); pz.centerOn(CX, CY, defaultScale(), true); };
    U.$('#btnMine').onclick = function () {
      var me = S.me();
      if (me) { U.sfx.open(); focusHouse(me.no, true); }
      else { U.sfx.open(); MV.flow.openApply(); }
    };
    U.$('#btnFind').onclick = function () { U.sfx.tap(); MV.flow.openFind(); };
    U.$('#btnOrn').onclick = function () {
      var me = S.me();
      if (!me) { U.sfx.error(); MV.flow.openApply(); return; }
      var o = S.myOrnament();
      if (o) { U.sfx.pop(); MV.flow.openCard(o.id); } else { U.sfx.open(); MV.flow.openOrnamentForm(); }
    };
    U.$('#btnHelpV').onclick = function () { U.sfx.tap(); MV.flow.openHelp('village'); };
    U.$('#btnSoundV').onclick = function () { U.setSound(!U.getSound()); U.sfx.tap(); };
    U.$('#btnSoundC').onclick = function () { U.setSound(!U.getSound()); U.sfx.tap(); };
    U.setSound(U.getSound());

    S.onChange(function () { if (built) render(); });
    built = true;
    render();

    // 힌트 자동 숨김
    setTimeout(function () { var h = U.$('#vHint'); if (h) h.classList.add('hide'); }, 6500);
  }

  function refresh() { if (built) render(); }

  MV.village = {
    init: init, render: render, refresh: refresh,
    jumpTo: jumpTo, focusHouse: focusHouse, flySleigh: flySleigh,
    houseSVG: houseSVG,
    centerHome: function () {
      var me = S.me(); if (!me) return;
      var p = plots[me.no - 1]; if (!p) return;
      pz.centerOn(p.x, p.y, Math.max(defaultScale(), 0.5), true);
    },
    get pz() { return pz; },
    center: function () { if (pz) pz.centerOn(CX, CY, defaultScale(), true); }
  };
})(window, document);
