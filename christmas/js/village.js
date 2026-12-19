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

  /* ---------- v17 — 메인 광장 / 🏘️ 메이마을(입주민 집 지도) 모드 ----------
     main : 중앙 트리 + ★ 지훈이의 집 + 쇼핑타운 상점 7곳만 둔다 (집 마커 없음)
     mae  : 입주민이 지은 집 529채 + 눈사람을 모아 보는 '메이마을' 지도 */
  var mode = 'main';
  var camMemo = { main: null, mae: null };   // 모드별 카메라 기억
  var hintTimer = null;

  /* v17 — 메인 광장 상점 7곳 (지도 좌표 2000×2000 · 바닥 중심 = x, y)
     트리(750~1250 × 582~1457)를 가리지 않고 휴대폰 390 폭 화면 안에 모두 들어오는 자리.
     w = 그림 가로 폭(px), 높이는 그림 비율대로. */
  var SHOP_IMAGE = {
    voice: 'shop-voice-keyring', stick: 'shop-lightstick', mag: 'shop-magazine-bookstore',
    magic: 'shop-wizard-house', market: 'shop-flea-market', deco: 'shop-sosim-deco', poca: 'shop-photocard'
  };
  var MAIN_SHOPS = [
    { id: 'voice',  label: '🎤 보이스 키링 부티크',  sub: '구경하기',    x: 682,  y: 650,  w: 190 },
    { id: 'deco',   label: '🎀 소심이 & 방 데코 숍', sub: '꾸미기',      x: 1318, y: 650,  w: 206 },
    { id: 'stick',  label: '🪄 응원봉 숍',           sub: '구경하기',    x: 682,  y: 1010, w: 190 },
    { id: 'mag',    label: '📖 매거진 서점',         sub: '구경하기',    x: 1338, y: 1000, w: 205 },
    { id: 'market', label: '🧺 메이 플리마켓',       sub: '판매 · 정산', x: 652,  y: 1420, w: 192 },
    { id: 'poca',   label: '📸 포카 상점',           sub: '뽑기 · 도감', x: 1352, y: 1380, w: 200 },
    { id: 'magic',  label: '🔮 지훈 마법사집',       sub: '마법 솥 열기', x: 1000, y: 1810, w: 215 }
  ];
  var JH_MAIN = { x: 1000, y: 500 };   // 메인 광장 — 트리 위쪽 한가운데
  var JH = { x: 1352, y: 1288 };       // 메이마을 지도 — 기존 광장 오른쪽 자리

  /* ---------- 좌표 계산 ---------- */
  /* 큰 트리(전나무) 실루엣 — 집이 트리를 살짝이라도 가리지 않도록
     높이(t)에 따른 나무 반폭을 근사해 두고, 걸리는 집은 바깥으로 밀어낸다. */
  function canopyHW(y) {
    var t = (y - treeTop) / TH;
    if (t < 0.03 || t > 0.94) return 0;
    return Math.min(256, 18 + 268 * t);
  }
  var HOUSE_W = 96, HOUSE_H = 106, HOUSE_ANCH = 0.88, TREE_PAD = 8;
  function hitsTree(x, y) {
    var top = y - HOUSE_H * HOUSE_ANCH, bot = top + HOUSE_H;
    for (var k = 0; k <= 8; k++) {
      var yy = top + (bot - top) * k / 8;
      var hw = canopyHW(yy);
      if (!hw) continue;
      if (x + HOUSE_W / 2 > CX - hw - TREE_PAD && x - HOUSE_W / 2 < CX + hw + TREE_PAD) return true;
    }
    return false;
  }

  function ringPlan() {
    // 8개 고리, 합계 529채 (안쪽 → 바깥쪽) — 지도 그림 안쪽에만 놓는다
    var radii = [300, 360, 420, 480, 540, 600, 660, 720];
    var counts = [39, 47, 54, 62, 70, 78, 86, 93];
    var out = [];
    for (var r = 0; r < radii.length; r++) {
      var n = counts[r], rad = radii[r];
      for (var i = 0; i < n; i++) {
        var ang = -Math.PI / 2 + ((i + 0.5) * 2 * Math.PI / n) + r * 0.19;
        // 트리에 걸리면 같은 각도로 바깥쪽 여백까지 밀어낸다
        var rad2 = rad;
        while (rad2 < 980 && hitsTree(CX + Math.cos(ang) * rad2, CY + Math.sin(ang) * rad2)) rad2 += 5;
        out.push({
          x: CX + Math.cos(ang) * rad2,
          y: CY + Math.sin(ang) * rad2,
          ring: r, ang: ang, push: rad2 - rad
        });
      }
    }
    return out;
  }

  /* 트리 위 529개 장식 자리 — 원뿔(cone) 위의 3D 좌표
     · theta : 황금각(137.5°) 간격으로 돌려 붙인 고유 각도
     · t     : 꼭대기(0) ~ 바닥(1) 높이 비율
     · r     : 그 높이에서 원뿔의 반지름(px)
     → angle = theta + rot 로 360° 회전시킨다. */
  var GOLDEN = Math.PI * (3 - Math.sqrt(5));
  function slotPlan() {
    var out = [], rows = 36, raw = [], sum = 0;
    var spacing = 21;
    for (var i = 0; i < rows; i++) {
      var t = i / (rows - 1);
      var half = 0.085 + 0.375 * Math.pow(t, 0.92);
      var c = Math.max(3, Math.round((half * 2 * TW) / spacing));
      raw.push({ t: t, half: half, c: c });
      sum += c;
    }
    var diff = 529 - sum, guard = 0;
    while (diff !== 0 && guard++ < 5000) {
      for (var k = raw.length - 1; k >= 0 && diff !== 0; k--) {
        if (diff > 0) { raw[k].c++; diff--; }
        else if (raw[k].c > 3) { raw[k].c--; diff++; }
      }
    }
    var n = 0;
    raw.forEach(function (row) {
      for (var j = 0; j < row.c; j++) {
        out.push({
          t: row.t,
          y: treeTop + (0.17 + row.t * 0.78) * TH,
          r: row.half * TW * 0.94,
          theta: n * GOLDEN
        });
        n++;
      }
    });
    return out;
  }

  /* ---------- 트리 360° 회전 ----------
     v12 — 마을 화면에서는 드래그 회전을 끊었다(마을 좌우 이동과 부딪히지 않게).
     트리를 탭하면 확대 모달이 열리고, 그 안에서만 360°로 돌린다.
     돌려놓은 각도는 닫을 때 localStorage + (공유 켜짐이면) DB 에 저장된다. */
  var ROT_KEY = 'maytree.rot.v12';
  var treeRot = 0.4, ornList = [], treeVel = 0, treeRaf = null, treeMoved = 0;
  var rotTouched = false;
  try {
    var rot0 = U.ls.get(ROT_KEY, null);
    if (rot0 != null && isFinite(Number(rot0))) treeRot = Number(rot0);
  } catch (e) {}

  function paintOrns() {
    for (var i = 0; i < ornList.length; i++) {
      var o = ornList[i];
      var a = o.theta + treeRot;
      var c = Math.cos(a), sn = Math.sin(a);
      if (c > 0.02) {
        var k = 0.66 + 0.34 * c;
        o.el.style.transform = 'translate(-50%,-50%) translate(' + (o.r * sn).toFixed(1) + 'px,' +
          (c * 3).toFixed(1) + 'px) scale(' + k.toFixed(3) + ')';
        o.el.style.opacity = (0.55 + 0.45 * c).toFixed(2);
        if (!o.on) { o.el.style.visibility = 'visible'; o.el.style.pointerEvents = 'auto'; o.on = true; }
      } else if (o.on) {
        o.el.style.opacity = '0';
        o.el.style.visibility = 'hidden';
        o.el.style.pointerEvents = 'none';
        o.on = false;
      }
    }
    if (zState) paintZoom();
  }

  function treeHintOff() {
    var h = U.$('#treeHint');
    if (h) h.classList.add('hide');
  }

  function stopInertia() {
    if (treeRaf) { cancelAnimationFrame(treeRaf); treeRaf = null; }
    treeVel = 0;
  }

  function inertiaStep() {
    treeRaf = null;
    if (Math.abs(treeVel) < 0.0004) { treeVel = 0; return; }
    treeRot += treeVel;
    paintOrns();
    treeVel *= 0.94;
    treeRaf = requestAnimationFrame(inertiaStep);
  }

  /* ---------- v12: 마을 메인트리 — 드래그 회전 없음 · 탭하면 확대 모달 ---------- */
  function saveTreeRot() {
    try { U.ls.set(ROT_KEY, Number(treeRot.toFixed(4))); } catch (e) {}
    if (MV.store && MV.store.pushTreeRot) { try { MV.store.pushTreeRot(treeRot); } catch (e2) {} }
  }
  function loadTreeRotCloud() {
    if (!MV.store || !MV.store.pullTreeRot) return;
    MV.store.pullTreeRot().then(function (r) {
      if (r == null || !isFinite(Number(r))) return;
      if (rotTouched) return;                 // 내가 이번에 돌렸으면 그 각도를 지킨다
      treeRot = Number(r);
      paintOrns();
    }, function () {});
  }

  /* 확대 모달 상태 — 열려 있을 때만 채운다 */
  var zState = null;
  function paintZoom() {
    if (!zState) return;
    var zs = zState.scale || 1, arr = zState.orns;
    for (var i = 0; i < arr.length; i++) {
      var o = arr[i];
      var a = o.theta + treeRot;
      var c = Math.cos(a), sn = Math.sin(a);
      if (c > 0.02) {
        var k = 0.66 + 0.34 * c;
        o.el.style.transform = 'translate(-50%,-50%) translate(' + (o.r * zs * sn).toFixed(1) + 'px,' +
          (c * 3 * zs).toFixed(1) + 'px) scale(' + k.toFixed(3) + ')';
        o.el.style.opacity = (0.55 + 0.45 * c).toFixed(2);
        if (!o.on) { o.el.style.visibility = 'visible'; o.el.style.pointerEvents = 'auto'; o.on = true; }
      } else if (o.on) {
        o.el.style.opacity = '0';
        o.el.style.visibility = 'hidden';
        o.el.style.pointerEvents = 'none';
        o.on = false;
      }
    }
  }

  function openTreeZoom() {
    var list = S.ornaments();
    var body =
      '<div class="tz-stage" id="tzStage">' +
        '<img class="tz-art" src="assets/tree_cut.webp" alt="메이마을 큰 트리">' +
        '<div class="tz-orns" id="tzOrns"></div>' +
      '</div>' +
      '<p class="note">' +
        (list.length ? '↔ 트리를 좌우로 드래그해 360° 돌려 보세요. 오너먼트를 누르면 누가 단 장식인지 볼 수 있어요.'
                     : '↔ 트리를 좌우로 드래그해 360° 돌려 보세요.') +
        '<br>마지막으로 돌린 각도가 마을 트리에 그대로 저장돼요.' +
      '</p>' +
      '<div class="mrow">' +
        '<button class="cbtn light" id="tzReset" style="flex:1">↺ 각도 초기화</button>' +
        '<button class="cbtn gold" id="tzDone" style="flex:1">이 각도로 닫기</button>' +
      '</div>';
    MV.ui.modal({
      title: '🎄 메이마을 큰 트리', sub: '529채의 집과 하나의 큰 트리', body: body, wide: true,
      modalClass: 'treezoom',
      onOpen: initTreeZoom,
      onClose: function () { closeTreeZoom(); }
    });
  }

  function initTreeZoom() {
    var stage = U.$('#tzStage'), host = U.$('#tzOrns');
    if (!stage || !host) return;
    var rect = stage.getBoundingClientRect();
    var wpx = rect.width || 300;
    var zs = wpx / TW;
    host.innerHTML = '';
    var arr = [];
    var list = S.ornaments().sort(function (a, b) { return (a.createdAt || 0) - (b.createdAt || 0); });
    var used = {};
    list.forEach(function (o) {
      var idx = (o.no * 149) % 529;
      var guard = 0;
      while (used[idx] && guard++ < 529) idx = (idx + 1) % 529;
      used[idx] = 1;
      var sl = slots[idx] || slots[0]; if (!sl) return;
      var b = U.el('button', 'orn rot3d tz-orn' + (o.gold ? ' gold' : '') + ((S.me() && S.me().no === o.no) ? ' pulse' : ''));
      b.type = 'button';
      b.dataset.id = o.id;
      b.style.left = '50%';
      b.style.top = ((sl.y - treeTop) / TH * 100) + '%';
      var depth = U.clamp((sl.y - treeTop) / TH, 0, 1);
      var size = (34 + depth * 15) * zs;
      b.style.width = size.toFixed(1) + 'px';
      b.style.height = size.toFixed(1) + 'px';
      b.innerHTML =
        '<span class="gb">' +
          '<span class="hanger"></span><span class="hook"></span><span class="cap"></span>' +
          '<span class="ball">' +
            (o.img ? '<img src="' + o.img + '" alt="">' : '<span class="emo">' + U.esc(o.emoji || '🎄') + '</span>') +
          '</span><span class="glass"></span>' +
        '</span>';
      host.appendChild(b);
      arr.push({ el: b, theta: sl.theta, r: sl.r, on: false });
    });
    zState = { stage: stage, orns: arr, scale: zs, rot0: treeRot, moved: 0, drag: null, vel: 0, raf: null };
    paintZoom();

    function zStop() { if (zState.raf) cancelAnimationFrame(zState.raf); zState.raf = null; zState.vel = 0; }
    function zStep() {
      if (!zState) return;
      zState.raf = null;
      if (Math.abs(zState.vel) < 0.0004) { zState.vel = 0; return; }
      treeRot += zState.vel;
      paintOrns();
      zState.vel *= 0.94;
      zState.raf = requestAnimationFrame(zStep);
    }
    stage.addEventListener('pointerdown', function (e) {
      if (e.button != null && e.button > 0) return;
      if (!zState) return;
      zStop();
      zState.drag = { id: e.pointerId, last: e.clientX, lastT: performance.now() };
      zState.moved = 0;
      stage.classList.add('dragging');
      try { stage.setPointerCapture(e.pointerId); } catch (e1) {}
    });
    stage.addEventListener('pointermove', function (e) {
      if (!zState || !zState.drag || e.pointerId !== zState.drag.id) return;
      var now = performance.now();
      var dx = e.clientX - zState.drag.last;
      var dt = Math.max(8, now - zState.drag.lastT);
      var d = dx * 0.014;
      zState.moved += Math.abs(dx);
      treeRot += d;
      rotTouched = true;
      zState.vel = (d / dt) * 16;
      zState.drag.last = e.clientX;
      zState.drag.lastT = now;
      paintOrns();
    });
    function zUp(e) {
      if (!zState || !zState.drag || e.pointerId !== zState.drag.id) return;
      zState.drag = null;
      stage.classList.remove('dragging');
      if (Math.abs(zState.vel) > 0.0008) { zStop(); zState.raf = requestAnimationFrame(zStep); }
      else zState.vel = 0;
      setTimeout(function () { if (zState) zState.moved = 0; }, 300);
    }
    stage.addEventListener('pointerup', zUp);
    stage.addEventListener('pointercancel', zUp);
    host.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('.tz-orn');
      if (!b) return;
      e.stopPropagation();
      if (zState && zState.moved > 8) return;
      U.sfx.pop();
      MV.ui.close();
      setTimeout(function () { MV.flow.openCard(b.dataset.id); }, 140);
    });
    var rst = U.$('#tzReset');
    if (rst) rst.onclick = function () { U.sfx.tap(); treeRot = 0.4; rotTouched = true; zStop(); paintOrns(); };
    var done = U.$('#tzDone');
    if (done) done.onclick = function () { U.sfx.tap(); MV.ui.close(); };
    zState.zStop = zStop;
  }

  function closeTreeZoom() {
    if (!zState) return;
    var changed = Math.abs(treeRot - zState.rot0) > 0.005;
    if (zState.zStop) zState.zStop();
    zState = null;
    if (changed) { saveTreeRot(); rotTouched = true; }
    paintOrns();
  }

  MV.villageTree = {
    rotate: function (r) { treeRot += r; rotTouched = true; paintOrns(); },
    spin: function () { treeVel = 0.05; stopInertia(); treeRaf = requestAnimationFrame(inertiaStep); },
    rot: function () { return treeRot; },
    reset: function () { treeRot = 0.4; rotTouched = true; stopInertia(); paintOrns(); },
    openZoom: openTreeZoom, save: saveTreeRot,
    get zooming() { return !!zState; }
  };

  /* ---------- 빈 터 마커 ---------- */
  var lastDetail = -1;
  function drawPlots() {
    var cv = U.$('#plotLayer'), c = cv.getContext('2d');
    if (mode === 'main') { c.clearRect(0, 0, MAP, MAP); lastDetail = -1; return; }   // v17 — 메인 광장엔 빈 터 표시 없음
    var detail = pz && pz.s >= 0.5 ? 1 : 0;
    var closeUp = pz && pz.s >= 1.12;
    lastDetail = detail;
    c.clearRect(0, 0, MAP, MAP);
    plots.forEach(function (p, i) {
      var no = i + 1;
      if (S.house(no)) return;              // 입주한 집은 집 아이콘이 그린다
      c.save();
      c.translate(p.x, p.y);

      if (!detail) {
        // 넓게 볼 땐 '비어 있는 눈밭 구획'으로만 은은하게
        c.fillStyle = 'rgba(255,255,255,.26)';
        c.beginPath();
        c.moveTo(-12, -4); c.lineTo(0, -14); c.lineTo(12, -4);
        c.lineTo(12, 10); c.lineTo(-12, 10); c.closePath(); c.fill();
        c.strokeStyle = 'rgba(168,128,84,.28)';
        c.lineWidth = 1.4;
        c.setLineDash([3, 6]);
        c.beginPath();
        c.moveTo(-12, -4); c.lineTo(0, -14); c.lineTo(12, -4);
        c.lineTo(12, 10); c.lineTo(-12, 10); c.closePath(); c.stroke();
        c.setLineDash([]);
      } else {
        // 조금 더 가까이 볼 땐 '입주 가능한 빈 터' 윤곽
        c.fillStyle = 'rgba(255,250,240,.24)';
        c.beginPath();
        c.moveTo(-10, -2); c.lineTo(0, -12); c.lineTo(10, -2);
        c.lineTo(10, 9); c.lineTo(-10, 9); c.closePath(); c.fill();

        c.strokeStyle = 'rgba(150,104,58,.55)';
        c.lineWidth = 1.7;
        c.setLineDash([4, 5]);
        c.beginPath();
        c.moveTo(-10, -2); c.lineTo(0, -12); c.lineTo(10, -2);
        c.lineTo(10, 9); c.lineTo(-10, 9); c.closePath();
        c.stroke();
        c.setLineDash([]);

        if (closeUp) {
          c.strokeStyle = 'rgba(150,104,58,.38)'; c.lineWidth = 1.1;
          c.beginPath(); c.moveTo(-2.2, 9); c.lineTo(-2.2, 2.6); c.lineTo(2.2, 2.6); c.lineTo(2.2, 9); c.stroke();

          // 나무 팻말
          c.fillStyle = 'rgba(142,100,58,.9)';
          c.fillRect(11, -3, 2, 12);
          c.fillStyle = '#f7e6c4';
          c.strokeStyle = 'rgba(150,106,62,.9)';
          c.lineWidth = 1.1;
          c.beginPath();
          c.moveTo(7, -9.5); c.lineTo(19, -9.5); c.lineTo(21, -6.5); c.lineTo(19, -3.5); c.lineTo(7, -3.5);
          c.closePath(); c.fill(); c.stroke();
          c.fillStyle = 'rgba(150,106,62,.75)';
          c.beginPath(); c.arc(11.8, -6.5, 1, 0, 6.2832); c.fill();
          c.beginPath(); c.arc(14.6, -6.5, 1, 0, 6.2832); c.fill();
        }
      }
      c.restore();
    });
  }

  /* ---------- 집 SVG ---------- */
  function houseSVG(roof, door, mine, extras) {
    extras = extras || [];
    var glow = mine ? '#ffe9a8' : '#ffd88a';
    var hasWreath = extras.indexOf('wreath') >= 0;
    var hasSnow = extras.indexOf('roofsnow') >= 0;
    var hasLamp = extras.indexOf('lamp') >= 0;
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
      (hasSnow ? '<path d="M36 6 L66 40 Q56 34 46 38 Q40 35 34 39 Q26 36 16 40 Z" fill="#ffffff" opacity=".9"/>' +
                 '<ellipse cx="38" cy="9" rx="6" ry="3.4" fill="#fff"/>' : '') +
      // 창문
      '<circle cx="38" cy="26" r="9" fill="url(#w' + roof + door + ')"/>' +
      // 굴뚝
      '<rect x="52" y="12" width="8" height="14" rx="2" fill="#c98f68"/>' +
      '<rect x="50" y="8" width="12" height="5" rx="2" fill="#fff" opacity=".95"/>' +
      // 문
      '<path d="M31 77 L31 60 Q31 54 38 54 Q45 54 45 60 L45 77 Z" fill="' + door + '"/>' +
      '<circle cx="41.5" cy="66" r="1.7" fill="#ffe08a"/>' +
      (hasWreath ? '<circle cx="38" cy="58" r="6.2" fill="none" stroke="#3f7358" stroke-width="3.4"/>' +
                   '<circle cx="38" cy="58" r="6.2" fill="none" stroke="#8fd3b4" stroke-width="1.2"/>' +
                   '<path d="M34.6 56 Q38 59.4 41.4 56" stroke="#c9555a" stroke-width="2" fill="none" stroke-linecap="round"/>' : '') +
      // 창
      '<rect x="47" y="52" width="11" height="11" rx="2.5" fill="#ffd98a" class="glow"/>' +
      '<path d="M52.5 52 v11 M47 57.5 h11" stroke="#f7e8d2" stroke-width="1.4"/>' +
      '<rect x="17" y="52" width="10" height="10" rx="2.5" fill="#ffd98a" class="glow"/>' +
      '<path d="M22 52 v10 M17 57 h10" stroke="#f7e8d2" stroke-width="1.4"/>' +
      (hasLamp ? '<rect x="70" y="58" width="2.2" height="16" rx="1" fill="#8a6238"/>' +
                 '<circle cx="71.1" cy="55" r="4.6" fill="url(#w' + roof + door + ')"/>' +
                 '<circle cx="71.1" cy="55" r="2.2" fill="#ffe6a8"/>' : '') +
      '</svg>';
  }

  function houseEl(h, mine) {
    var b = U.el('button', 'house' + (mine ? ' mine' : ''));
    b.type = 'button';
    b.dataset.no = h.no;
    b.style.width = '96px'; b.style.height = '106px';
    var roof = (MV.data.ROOFS.filter(function (x) { return x.id === h.roof; })[0] || MV.data.ROOFS[0]).c;
    var door = (MV.data.DOORS.filter(function (x) { return x.id === h.door; })[0] || MV.data.DOORS[0]).c;
    b.innerHTML = houseSVG(roof, door, mine, S.equippedOf(h.no)) + '<span class="hno">' + (mine ? '★ ' : '') + U.pad3(h.no) + '</span>';
    b.addEventListener('click', function (e) {
      e.stopPropagation();
      U.sfx.tap();
      focusHouse(h.no, true);
    });
    return b;
  }

  /* ---------- 렌더 ---------- */
  /* v17 — 메인 광장 상점 7곳 버튼 (3D 클레이 외부 이미지 + 말풍선 이름표) */
  function renderShops(layer) {
    MAIN_SHOPS.forEach(function (s) {
      var b = U.el('button', 'mshop mshop-' + s.id);
      b.type = 'button';
      b.dataset.mshop = s.id;
      b.setAttribute('aria-label', s.label.replace(/^[^ ]+\s*/, '') + ' 열기');
      b.style.left = s.x + 'px';
      b.style.top = s.y + 'px';
      b.style.width = s.w + 'px';
      b.innerHTML =
        '<span class="mshop-sign"><b>' + U.esc(s.label) + '</b><i>' + U.esc(s.sub) + ' →</i></span>' +
        '<img class="mshop-img" src="assets/shops/' + SHOP_IMAGE[s.id] + '.webp" alt="" draggable="false" decoding="async">';
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        U.sfx.open();
        if (MV.town && MV.town.enter) MV.town.enter(s.id);
      });
      layer.appendChild(b);
    });
  }

  function render() {
    var houseLayer = U.$('#houseLayer'), ornLayer = U.$('#ornLayer');
    var me = S.me();
    houseLayer.innerHTML = '';
    drawPlots();
    if (mode === 'main') {
      // v17 메인 광장 — 중앙 트리 + ★ 지훈이의 집 + 상점 7곳 (입주민 집 마커 없음)
      renderJihoon(houseLayer, JH_MAIN);
      renderShops(houseLayer);
    } else {
      // 🏘️ 메이마을 — 입주민이 지은 집 529채 + 눈사람 + 지훈이의 집
      S.houses().forEach(function (h) {
        var p = plots[h.no - 1]; if (!p) return;
        var el = houseEl(h, !!(me && me.no === h.no));
        el.style.left = p.x + 'px'; el.style.top = p.y + 'px';
        houseLayer.appendChild(el);
      });
      renderJihoon(houseLayer, JH);
      renderSnowman();
    }

    // 장식 — 3D 유리구슬 (원뿔 궤도)
    ornLayer.innerHTML = '';
    ornList = [];
    var used = {};
    var list = S.ornaments().sort(function (a, b) { return (a.createdAt || 0) - (b.createdAt || 0); });
    list.forEach(function (o) {
      var idx = (o.no * 149) % 529;
      var guard = 0;
      while (used[idx] && guard++ < 529) idx = (idx + 1) % 529;
      used[idx] = 1;
      var sl = slots[idx] || slots[0]; if (!sl) return;
      var b = U.el('button', 'orn rot3d' + (o.gold ? ' gold' : '') + ((S.me() && S.me().no === o.no) ? ' pulse' : ''));
      b.type = 'button';
      b.dataset.id = o.id;
      b.style.left = CX + 'px'; b.style.top = sl.y + 'px';
      // 트리 아래쪽일수록 조금 더 크게(원근감)
      var depth = U.clamp((sl.y - treeTop) / TH, 0, 1);
      var size = (34 + depth * 15).toFixed(1);
      b.style.width = size + 'px'; b.style.height = size + 'px';
      b.innerHTML =
        '<span class="gb">' +
          '<span class="hanger"></span><span class="hook"></span><span class="cap"></span>' +
          '<span class="ball">' +
            (o.img ? '<img src="' + o.img + '" alt="">' : '<span class="emo">' + U.esc(o.emoji || '🎄') + '</span>') +
          '</span><span class="glass"></span>' +
        '</span>';
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        if (treeMoved > 8) { treeMoved = 0; return; }   // 드래그였으면 카드 열지 않음
        U.sfx.pop();
        MV.flow.openCard(o.id);
      });
      ornLayer.appendChild(b);
      ornList.push({ el: b, theta: sl.theta, r: sl.r, on: false });
    });

    // 내 집 표시
    var cnt = U.$('#vCount');
    if (cnt) cnt.textContent = '· ' + S.count() + '/' + MV.data.CONFIG.MAX_HOUSES;
    var chipEm = U.$('#vChipEmoji'), chipTt = U.$('#vTitle');
    if (chipEm) chipEm.textContent = mode === 'main' ? '🎄' : '🏘️';
    if (chipTt) chipTt.textContent = mode === 'main' ? '메이마을 광장' : '메이마을';
    var cn = U.$('#coinN');
    if (cn) cn.textContent = S.coins();
    var me2 = S.me();
    var btnMine = U.$('#btnMine');
    if (btnMine) btnMine.innerHTML = me2 ? '🏡 <span class="lbl">내 집 ' + U.pad3(me2.no) + '</span>' : '📜 <span class="lbl">입주하기</span>';
    var btnMineM = U.$('#btnMineM');
    if (btnMineM) btnMineM.innerHTML = me2 ? '🏡 <span class="lbl">내 집</span>' : '📜 <span class="lbl">입주하기</span>';
    var btnOrn = U.$('#btnOrn');
    if (btnOrn) {
      var has = me2 && S.myOrnament();
      btnOrn.innerHTML = has ? '🌟 <span class="lbl">내 장식</span>' : '🌟 <span class="lbl">장식 달기</span>';
    }
    paintOrns();
  }

  /* ---------- ★ 지훈이의 집 (광장 트리 옆 특별관 · 529채 카운트 제외) ---------- */
  function jihoonSVG() {
    return '' +
      '<svg viewBox="0 0 172 190" xmlns="http://www.w3.org/2000/svg">' +
      '<defs>' +
      '<linearGradient id="jhRoof" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="#ffe6a6"/><stop offset="52%" stop-color="#f2c463"/><stop offset="100%" stop-color="#c8942f"/>' +
      '</linearGradient>' +
      '<linearGradient id="jhWall" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="#fffaf0"/><stop offset="100%" stop-color="#f2dfc2"/>' +
      '</linearGradient>' +
      '<radialGradient id="jhWin" cx="50%" cy="50%" r="60%">' +
      '<stop offset="0%" stop-color="#fff3c8" stop-opacity=".98"/><stop offset="100%" stop-color="#ffcf7a" stop-opacity="0"/>' +
      '</radialGradient>' +
      '</defs>' +
      // 그림자 · 눈 받침
      '<ellipse cx="86" cy="181" rx="70" ry="13" fill="rgba(60,80,105,.18)"/>' +
      '<ellipse cx="86" cy="174" rx="66" ry="15" fill="#fcfeff"/>' +
      '<ellipse cx="70" cy="170" rx="40" ry="7" fill="#ffffff" opacity=".9"/>' +
      // 몸체
      '<rect x="28" y="84" width="116" height="88" rx="11" fill="url(#jhWall)" stroke="#e2cdb0" stroke-width="2"/>' +
      '<path d="M28 100 H144" stroke="#ecdcbf" stroke-width="2.4"/>' +
      // 창문 빛
      '<circle cx="50" cy="128" r="19" fill="url(#jhWin)"/>' +
      '<circle cx="122" cy="128" r="19" fill="url(#jhWin)"/>' +
      // 지붕
      '<path d="M86 26 L158 92 Q162 96 156 96 L16 96 Q10 96 14 92 Z" fill="url(#jhRoof)" stroke="#a87c2c" stroke-width="2"/>' +
      '<path d="M86 26 L130 68 Q110 58 96 64 Q80 58 62 66 Q44 70 34 68 Z" fill="#ffffff" opacity=".95"/>' +
      '<path d="M14 92 Q22 98 32 93 Q44 99 56 94 Q68 100 80 94 Q92 100 104 94 Q116 100 128 94 Q140 99 150 93 Q158 98 158 92 L160 96 L12 96 Z" fill="#ffffff" opacity=".92"/>' +
      // 금색 글자 별
      '<path d="M86 26 V8" stroke="#e6bd72" stroke-width="2.6"/>' +
      '<path d="M86 2 l3.6 7.4 8.2 .9 -6 5.6 1.5 8 -7.3 -4 -7.3 4 1.5 -8 -6 -5.6 8.2 -.9 Z" fill="#ffd24d" stroke="#c99a22" stroke-width="1.1"/>' +
      // 굴뚝
      '<rect x="132" y="46" width="14" height="24" rx="3" fill="#c98f68"/>' +
      '<rect x="129" y="40" width="20" height="8" rx="4" fill="#ffffff"/>' +
      // 창
      '<circle cx="50" cy="126" r="13" fill="#ffd98a"/>' +
      '<path d="M50 113 v26 M37 126 h26" stroke="#fff6e2" stroke-width="2.2"/>' +
      '<circle cx="122" cy="126" r="13" fill="#ffd98a"/>' +
      '<path d="M122 113 v26 M109 126 h26" stroke="#fff6e2" stroke-width="2.2"/>' +
      // 문
      '<path d="M74 172 V134 Q74 120 86 120 Q98 120 98 134 V172 Z" fill="#b04a44" stroke="#7d2f2b" stroke-width="2"/>' +
      '<path d="M86 120 V172" stroke="#8c342f" stroke-width="1.6" opacity=".7"/>' +
      '<circle cx="93" cy="149" r="2.4" fill="#ffe08a"/>' +
      // 리스
      '<circle cx="86" cy="134" r="8.4" fill="none" stroke="#2f6b4b" stroke-width="4.2"/>' +
      '<circle cx="86" cy="134" r="8.4" fill="none" stroke="#8fd3b4" stroke-width="1.4"/>' +
      '<path d="M80.5 132 Q86 136.4 91.5 132" stroke="#d9555a" stroke-width="2.4" fill="none" stroke-linecap="round"/>' +
      // 이름판
      '<rect x="56" y="101" width="60" height="15" rx="7.5" fill="#fff8e6" stroke="#d4b483" stroke-width="1.4"/>' +
      '<text x="86" y="111.6" text-anchor="middle" font-size="8.6" font-weight="900" fill="#8a5a2a" font-family="system-ui">JIHOON HOUSE</text>' +
      '</svg>';
  }

  /* 지훈이의 집 — 메인 광장: 트리 위 한가운데 / 메이마을: 광장 오른쪽 여백 */
  function renderJihoon(layer, pos) {
    var P = pos || JH;
    var old = U.$('#vJihoon'); if (old) old.remove();
    if (!layer) layer = U.$('#houseLayer');
    if (!layer) return;
    var b = U.el('button', 'jhouse');
    b.id = 'vJihoon';
    b.type = 'button';
    b.style.left = P.x + 'px';
    b.style.top = P.y + 'px';
    b.innerHTML =
      '<span class="j-halo"></span>' +
      '<span class="j-fig">' + jihoonSVG() + '</span>' +
      '<span class="j-label">★ 지훈이의 집</span>';
    b.addEventListener('click', function (e) {
      e.stopPropagation();
      U.sfx.open();
      if (pz) pz.centerOn(P.x, P.y - 110, Math.max(pz.s, 0.74), true);
      setTimeout(function () { MV.app.openCabin('J'); }, 280);
    });
    layer.appendChild(b);
  }

  /* ---------- 눈사람 ---------- */
  var SNOW = { x: CX - 545, y: CY + 425 };
  function renderSnowman() {
    var old = U.$('#vSnowman'); if (old) old.remove();
    var layer = U.$('#houseLayer'); if (!layer) return;
    var done = S.hasFlag('snowman');
    var b = U.el('button', 'snowman-spot' + (done ? ' done' : ''));
    b.id = 'vSnowman';
    b.style.left = SNOW.x + 'px'; b.style.top = SNOW.y + 'px';
    b.innerHTML =
      '<span class="snow-halo"></span>' +
      '<span class="snow-fig">' + snowmanSVG(done) + '</span>' +
      '<span class="snow-label">' + (done ? '⛄ 눈사람 완성!' : '☃️ 눈사람 만들기') + '</span>';
    b.addEventListener('click', function (e) {
      e.stopPropagation();
      if (done) { U.sfx.bell(); U.bubble('⛄ 눈사람이 윙크해요!', e.clientX, e.clientY); }
      else { U.sfx.tap(); MV.flow.openSnowman(); }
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
  var LAMP_POS = [
    [.472, .048], [.263, .118], [.760, .140], [.086, .281], [.551, .218],
    [.283, .305], [.688, .297], [.925, .311], [.606, .363], [.281, .477],
    [.046, .533], [.947, .594], [.435, .594], [.150, .718], [.798, .718],
    [.568, .834], [.441, .830], [.560, .980]
  ];
  function buildLamps() {
    var box = U.$('#lampLayer'); if (!box) return;
    box.innerHTML = LAMP_POS.map(function (p) {
      return '<i style="left:' + (p[0] * 100).toFixed(2) + '%;top:' + (p[1] * 100).toFixed(2) + '%"></i>';
    }).join('');
  }

  function fitScale() {
    var st = U.$('#villageStage').getBoundingClientRect();
    if (!st.width || !st.height) return 0.2;
    return Math.min(st.width / MAP, st.height / MAP);
  }
  function defaultScale() {
    var st = U.$('#villageStage').getBoundingClientRect();
    if (!st.width || !st.height) return 0.42;
    var cover = Math.max(st.width / MAP, st.height / MAP);
    return U.clamp(cover * 0.999, 0.2, 1.2);
  }

  /* 트리를 화면 한가운데로 — 화면 크기가 아직 0이면 잠시 뒤 다시 */
  function centerTree(animate) {
    if (!pz) return;
    var st = U.$('#villageStage').getBoundingClientRect();
    if (!st.width || !st.height) {
      setTimeout(function () { centerTree(animate); }, 80);
      return;
    }
    if (pz.vw !== st.width || pz.vh !== st.height) {
      pz.vw = st.width; pz.vh = st.height;
      pz.minScale = Math.min(fitScale() * 1.05, defaultScale());
    }
    var s = pz.s < pz.minScale ? defaultScale() : pz.s;
    pz.centerOn(CX, CY, s, !!animate);
  }

  /* 창 크기가 바뀌었을 때(주소창 접힘·회전·큰 화면) — 배율·최소배율을 다시 잡고
     지도가 화면 밖으로 밀리거나 위아래 빈 띠가 생기지 않게 가운데로 되돌린다 */
  function handleResize() {
    if (!pz) return;
    var st = U.$('#villageStage').getBoundingClientRect();
    if (!st.width || !st.height) return;
    var before = pz.s;
    pz.vw = st.width; pz.vh = st.height;
    pz.minScale = Math.min(fitScale() * 1.05, defaultScale());
    if (!before || before < pz.minScale || before > pz.maxScale) {
      pz.s = defaultScale();
    } else {
      // 화면을 꽉 채우고 있던 배율이면, 커진 화면에서도 위아래 빈 띠가 생기지 않게 맞춰 준다
      var need = Math.max(st.width / MAP, st.height / MAP);
      if (before >= (pz._need || 0) - 0.001 && before < need) pz.s = U.clamp(need, pz.minScale, pz.maxScale);
    }
    pz._need = Math.max(st.width / MAP, st.height / MAP);
    pz.clampPan();
    pz.apply();
  }

  function focusHouse(no, open, scale) {
    if (!plots.length || !pz) {            // 아직 지도가 안 그려졌으면 잠시 뒤 다시
      setTimeout(function () { focusHouse(no, open, scale); }, 150);
      return;
    }
    var p = plots[no - 1]; if (!p) return;
    if (mode !== 'mae') { setMode('mae'); }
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

  /* ---------- 탭(빈 터 · 큰 트리) ---------- */
  function onStageTap(clientX, clientY) {
    // v12 — 큰 트리를 탭하면 확대 모달 (마을 화면에서는 회전하지 않는다)
    var tw = U.$('#plazaTree');
    if (tw) {
      var tr = tw.getBoundingClientRect();
      if (clientX >= tr.left && clientX <= tr.right && clientY >= tr.top && clientY <= tr.bottom) {
        treeHintOff();
        U.sfx.open();
        openTreeZoom();
        return;
      }
    }
    if (mode === 'main') return;             // v17 — 메인 광장은 빈 터 안내 없음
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

  /* ---------- v17 — 모드 전환 (main ↔ mae) · 🏘️ 메이마을 목록/검색 ---------- */
  function hintText() {
    return mode === 'main'
      ? '🎄 트리 확대·360° 회전 · 🏘️ 메이마을에서 이웃 집 구경'
      : '🧤 끌어서 이동 · 집을 누르면 입장 · 📋 목록에서 검색';
  }
  function showHint() {
    var h = U.$('#vHint'); if (!h) return;
    h.textContent = hintText();
    h.classList.remove('hide');
    if (hintTimer) clearTimeout(hintTimer);
    hintTimer = setTimeout(function () { h.classList.add('hide'); }, 6000);
  }

  function setMode(m) {
    m = (m === 'mae') ? 'mae' : 'main';
    var sec = U.$('#village');
    if (sec) sec.setAttribute('data-mode', m);
    if (m === mode) { if (built) render(); return; }
    if (pz) camMemo[mode] = { x: pz.x, y: pz.y, s: pz.s };
    mode = m;
    closeMaeSheet();
    if (built) {
      render();
      if (pz) {
        var cm = camMemo[mode];
        if (cm) { pz.s = cm.s; pz.x = cm.x; pz.y = cm.y; pz.clampPan(); pz.apply(); }
        else { pz.s = defaultScale(); pz._need = Math.max(pz.vw / MAP, pz.vh / MAP); pz.centerOn(CX, CY, pz.s, false); }
        drawPlots();
      }
      showHint();
    }
  }

  var SHEET_PAGE = 60, sheetQ = '', sheetShow = SHEET_PAGE;

  function filteredHouses() {
    var list = S.houses().slice();
    var q = String(sheetQ || '').trim().toLowerCase().replace(/^@+/, '');
    var me = S.me();
    var num = /^[0-9]+$/.test(q) ? parseInt(q, 10) : -1;
    if (q) {
      list = list.filter(function (h) {
        var nick = String(h.nick || '').toLowerCase();
        var th = String(h.threads || '').toLowerCase();
        var p3 = U.pad3(h.no).toLowerCase();
        return (num > 0 && h.no === num) || p3.indexOf(q) >= 0 || nick.indexOf(q) >= 0 || th.indexOf(q) >= 0;
      });
    }
    list.sort(function (a, b) {
      if (num > 0) { var ea = a.no === num ? 0 : 1, eb = b.no === num ? 0 : 1; if (ea !== eb) return ea - eb; }
      if (me) { var ma = a.no === me.no ? 0 : 1, mb = b.no === me.no ? 0 : 1; if (ma !== mb) return ma - mb; }
      return a.no - b.no;
    });
    return list;
  }

  function renderMaeRows() {
    var box = U.$('#msRows'); if (!box) return;
    var all = filteredHouses();
    var me = S.me();
    var cnt = U.$('#msCount');
    if (cnt) cnt.textContent = String(sheetQ || '').trim()
      ? '· ' + all.length + '채 찾음'
      : '· ' + S.count() + ' / ' + MV.data.CONFIG.MAX_HOUSES + '채 입주';
    if (!all.length) {
      box.innerHTML = '<div class="ms-empty">' + (String(sheetQ || '').trim()
        ? '조건에 맞는 집이 없어요.<br>집 번호나 스레드 아이디를 다시 확인해 주세요.'
        : '아직 입주한 집이 없어요.<br>첫 번째 주민이 되어 보세요! 🏡') + '</div>';
      return;
    }
    var shown = all.slice(0, sheetShow);
    var html = shown.map(function (h) {
      var roof = (MV.data.ROOFS.filter(function (x) { return x.id === h.roof; })[0] || MV.data.ROOFS[0]);
      var door = (MV.data.DOORS.filter(function (x) { return x.id === h.door; })[0] || MV.data.DOORS[0]);
      var mine = !!(me && me.no === h.no);
      return '<button class="ms-row' + (mine ? ' mine' : '') + '" type="button" data-no="' + h.no + '">' +
        '<span class="ms-thumb" aria-hidden="true">' + houseSVG(roof.c, door.c, mine) + '</span>' +
        '<span class="ms-main">' +
          '<span class="ms-no">' + U.fmtNo(h.no) + (mine ? ' · 내 집' : '') + '</span>' +
          '<span class="ms-nick">' + U.esc(h.nick || ('@' + (h.threads || ''))) + '</span>' +
          '<span class="ms-sub">지붕 ' + U.esc(roof.n) + ' · 문 ' + U.esc(door.n) + '</span>' +
        '</span>' +
        '<span class="ms-go" aria-hidden="true">→</span>' +
      '</button>';
    }).join('');
    if (all.length > shown.length) {
      html += '<button class="ms-more" type="button" id="msMore">더 보기 · ' + (all.length - shown.length) + '채 남음</button>';
    }
    box.innerHTML = html;
    var more = U.$('#msMore');
    if (more) more.onclick = function () { U.sfx.tap(); sheetShow += SHEET_PAGE; renderMaeRows(); };
  }

  function openMaeSheet() {
    var sheet = U.$('#maeSheet'); if (!sheet) return;
    if (mode !== 'mae') setMode('mae');
    sheetShow = SHEET_PAGE;
    sheet.hidden = false;
    renderMaeRows();
  }
  function closeMaeSheet() {
    var sheet = U.$('#maeSheet');
    if (sheet) sheet.hidden = true;
  }
  function bindMaeSheet() {
    var rows = U.$('#msRows');
    var close = U.$('#msClose'), mapBtn = U.$('#msMapBtn'), q = U.$('#msQ');
    if (close) close.onclick = function () { U.sfx.tap(); closeMaeSheet(); };
    if (mapBtn) mapBtn.onclick = function () { U.sfx.tap(); closeMaeSheet(); };
    if (q) q.oninput = function () { sheetQ = q.value; sheetShow = SHEET_PAGE; renderMaeRows(); };
    if (rows) rows.onclick = function (e) {
      var row = e.target.closest('.ms-row');
      if (!row) return;
      var no = Number(row.dataset.no); if (!no) return;
      U.sfx.open();
      closeMaeSheet();
      focusHouse(no, false);
      setTimeout(function () { MV.flow.openHouse(no); }, 340);
    };
  }

  /* ---------- 초기화 ---------- */
  function init() {
    var sr0 = U.$('#villageStage').getBoundingClientRect();
    if (!sr0.width || !sr0.height) {          // 화면이 아직 레이아웃되지 않았다면 다음 프레임에
      requestAnimationFrame(init);
      return;
    }
    plots = ringPlan();
    slots = slotPlan();
    var tw = U.$('#plazaTree');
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
      onChange: function () {
        if (!pz) return;
        var d = pz.s >= 0.5 ? 1 : 0;
        if (d !== lastDetail) drawPlots();
      },
      onDblTap: function (x, y) {
        if (pz.s < 0.7) pz.setScale(Math.min(1.0, pz.s * 2.4), x - pz.stage.getBoundingClientRect().left, y - pz.stage.getBoundingClientRect().top);
        else pz.centerOn(CX, CY, defaultScale(), true);
      }
    });
    pz.minScale = Math.min(fitScale() * 1.05, defaultScale());
    pz.s = defaultScale();
    pz._need = Math.max(sr0.width / MAP, sr0.height / MAP);
    pz.centerOn(CX, CY, pz.s, false);
    centerTree();
    buildLamps();

    // HUD
    U.$('#zoomIn').onclick = function () { U.sfx.tap(); pz.zoomBy(1.35); };
    U.$('#zoomOut').onclick = function () { U.sfx.tap(); pz.zoomBy(1 / 1.35); };
    U.$('#centerBtn').onclick = function () { U.sfx.tap(); pz.centerOn(CX, CY, Math.max(pz.s, defaultScale()), true); };
    U.$('#btnMine').onclick = function () {
      var me = S.me();
      if (me) { U.sfx.open(); MV.app.openCabin(me.no); }
      else { U.sfx.open(); MV.flow.openApply(); }
    };
    U.$('#btnMineM').onclick = function () {
      var me = S.me();
      if (me) { U.sfx.open(); MV.app.openCabin(me.no); }
      else { U.sfx.open(); MV.flow.openApply(); }
    };
    U.$('#btnMae').onclick = function () { U.sfx.open(); setMode('mae'); };
    U.$('#btnBackMain').onclick = function () { U.sfx.tap(); setMode('main'); };
    U.$('#btnList').onclick = function () { U.sfx.tap(); openMaeSheet(); };
    U.$('#btnRestoreV').onclick = function () {
      U.sfx.open();
      if (MV.restore) MV.restore.open(); else U.toast('잠시 뒤 다시 시도해 주세요');
    };
    bindMaeSheet();
    U.$('#btnFind').onclick = function () { U.sfx.tap(); MV.flow.openFind(); };
    U.$('#btnOrn').onclick = function () {
      var me = S.me();
      if (!me) { U.sfx.error(); MV.flow.openApply(); return; }
      var o = S.myOrnament();
      if (o) { U.sfx.pop(); MV.flow.openCard(o.id); } else { U.sfx.open(); MV.flow.openOrnamentForm(); }
    };
    U.$('#btnHelpV').onclick = function () { U.sfx.tap(); MV.flow.openHelp('village'); };
    loadTreeRotCloud();
    U.$('#btnSoundV').onclick = function () { U.setSound(!U.getSound()); U.sfx.tap(); };
    U.$('#btnSoundC').onclick = function () { U.setSound(!U.getSound()); U.sfx.tap(); };
    U.setSound(U.getSound());

    S.onChange(function () { if (built) render(); });
    built = true;
    var sec = U.$('#village'); if (sec) sec.setAttribute('data-mode', mode);
    render();

    // 힌트 자동 숨김
    showHint();
    setTimeout(function () { var th = U.$('#treeHint'); if (th) th.classList.add('hide'); }, 9000);
  }

  function refresh() { if (built) render(); }

  function openTree3D() {
    // v12 — 마을 화면에서 직접 돌리지 않고, 트리를 눌러 확대 모달에서 돌린다
    openTreeZoom();
  }

  MV.village = {
    init: init, render: render, refresh: refresh,
    jumpTo: jumpTo, focusHouse: focusHouse, flySleigh: flySleigh,
    houseSVG: houseSVG, jihoonSVG: jihoonSVG, openTree3D: openTree3D,
    jihoonPos: JH, jihoonMainPos: JH_MAIN, mainShops: MAIN_SHOPS,
    setMode: setMode, mode: function () { return mode; }, openList: openMaeSheet,
    centerHome: function () {
      centerTree(false);
      if (mode !== 'mae') return;           // v17 — 메인 광장에서는 트리 중심으로만
      var me = S.me(); if (!me) return;
      var p = plots[me.no - 1]; if (!p) return;
      pz.centerOn(p.x, p.y, Math.max(defaultScale(), 0.5), true);
    },
    centerTree: centerTree,
    handleResize: handleResize,
    get pz() { return pz; },
    center: function () { if (pz) pz.centerOn(CX, CY, defaultScale(), true); }
  };
})(window, document);
