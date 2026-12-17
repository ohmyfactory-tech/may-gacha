/* ============================================================
   ✂️ 잡지 분철 미니게임 (v10)
   1) 잡지 넘기기 → 지훈 화보 페이지 찾기
   2) 잡지 쭉쭉 벌리기 (책등 게이지 100%)
   3) 드라이기로 본드 녹이기 (3회권 · 초록 구간에서 떼면 보정 최대)
   4) 점선 따라 칼선 뜯기 (성공 → ❄️ 눈송이 +20 · 화보를 벽 포스터로)

   · 쇼핑마을 📖 매거진 서점 '✂️ 잡지 분철하기' 탭에서 시작한다.
   · 손가락(터치)·마우스 모두 Pointer Events 로 동작.
   · 운영 DB 에 아무것도 쓰지 않는다 (로컬 상태만: dryerUses · cutPages · posters).
   ============================================================ */
(function (w, d) {
  'use strict';
  var MV = w.MV = w.MV || {};
  var U = MV.util, S = MV.store;
  var FONT = '"Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif';

  function CFG() { return MV.data.MAG_CUT || {}; }
  function PAGES() { return MV.data.MAG_CUT_PAGES || []; }
  function num(k, dflt) { var v = CFG()[k]; return typeof v === 'number' ? v : dflt; }

  var root = null, stageEl = null, stepsEl = null, chipsEl = null, fxEl = null;
  var st = {
    stage: 0, page: 0, gauge: 0, temp: 0, heat: 'none', boost: 0,
    tracing: false, prog: 0, dev: 0, pts: [], last: null, lastT: 0, started: false,
    result: '', reward: 0, posterSrc: '', busy: false,
    chargeRAF: 0, chargeT0: 0, holding: false, animRAF: 0
  };

  /* ================= 열기 / 닫기 ================= */
  function build() {
    if (root) return;
    root = U.el('div', 'cutgame');
    root.id = 'cutGame';
    root.setAttribute('aria-hidden', 'true');
    root.innerHTML =
      '<div class="cg-bg"></div><div class="cg-fx" id="cgFx"></div>' +
      '<header class="cg-head">' +
        '<button class="cg-x" id="cgClose" aria-label="분철 그만두기">✕</button>' +
        '<div class="cg-title">✂️ 잡지 분철<small>지훈 화보 한 장 뽑아내기</small></div>' +
        '<div class="cg-chips" id="cgChips"></div>' +
      '</header>' +
      '<ol class="cg-steps" id="cgSteps"><li data-s="1">1 넘기기</li><li data-s="2">2 벌리기</li>' +
        '<li data-s="3">3 드라이기</li><li data-s="4">4 뜯기</li></ol>' +
      '<main class="cg-stage" id="cgStage"></main>';
    d.body.appendChild(root);
    stageEl = U.$('#cgStage', root);
    stepsEl = U.$('#cgSteps', root);
    chipsEl = U.$('#cgChips', root);
    fxEl = U.$('#cgFx', root);
    U.$('#cgClose', root).onclick = function () { U.sfx.close(); close(); };
    d.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && root && root.classList.contains('on')) {
        if (st.holding) return;   // 드라이기 누르는 중에는 무시
        close();
      }
    });
  }

  function open(opts) {
    build();
    reset();
    root.classList.add('on');
    root.setAttribute('aria-hidden', 'false');
    syncChips();
    paintSteps(1);
    renderStage1();
    U.sfx.book();
  }

  function close() {
    stopCharge(true);
    if (root) { root.classList.remove('on'); root.setAttribute('aria-hidden', 'true'); }
    if (MV.town && MV.town.syncCoins) { try { MV.town.syncCoins(); } catch (e) {} }
    if (MV.ui && MV.ui.syncCoins) { try { MV.ui.syncCoins(); } catch (e) {} }
  }

  function reset() {
    st.stage = 0; st.page = 0; st.gauge = 0; st.temp = 0; st.heat = 'none'; st.boost = 0;
    st.tracing = false; st.prog = 0; st.dev = 0; st.pts = []; st.last = null; st.started = false;
    st.result = ''; st.reward = 0; st.posterSrc = ''; st.busy = false; st.holding = false;
  }

  function syncChips() {
    if (!chipsEl) return;
    var uses = S.dryerUses();
    chipsEl.innerHTML =
      '<span class="cg-chip">❄️ ' + S.coins() + '</span>' +
      '<span class="cg-chip' + (uses ? '' : ' warn') + '" id="cgChipDryer">💨 ' + (uses ? uses + '회' : '없음') + '</span>';
  }

  function paintSteps(cur) {
    if (!stepsEl) return;
    U.$$('li', stepsEl).forEach(function (li) {
      var n = +li.dataset.s;
      li.classList.toggle('on', n === cur);
      li.classList.toggle('done', n < cur);
    });
  }

  function stage(html) {
    stageEl.innerHTML = html;
    return stageEl;
  }

  function hint(msg) { if (msg && U.toast) U.toast(msg, 1800); }

  function burst(x, y, chars, n) {
    for (var i = 0; i < (n || 6); i++) {
      var s = U.el('i', '', chars[i % chars.length]);
      s.style.left = (x + (Math.random() * 90 - 45)) + 'px';
      s.style.top = (y + (Math.random() * 50 - 25)) + 'px';
      s.style.fontSize = (13 + Math.random() * 11).toFixed(0) + 'px';
      s.style.transition = 'transform .9s ease-out, opacity .9s ease-out';
      s.style.opacity = '.95';
      fxEl.appendChild(s);
      (function (node, dx, dy) {
        requestAnimationFrame(function () {
          node.style.transform = 'translate(' + dx + 'px,' + dy + 'px) rotate(' + (dx * 2) + 'deg)';
          node.style.opacity = '0';
        });
        setTimeout(function () { node.remove(); }, 950);
      })(s, (Math.random() * 120 - 60), -(40 + Math.random() * 70));
    }
  }

  /* ================= 1단계 · 잡지 넘기기 ================= */
  function pageOf(i) { var L = PAGES(); return L[((i % L.length) + L.length) % L.length]; }

  function pageHTML(p, no, total) {
    var isPhoto = p.kind === 'photo';
    return '' +
      '<div class="cg-page" id="cgPage">' +
        '<div class="cg-pg-ban" style="background:' + p.tone + '">' +
          '<b>MAY MAGAZINE · DEC 2026</b><span>' + U.esc(p.title) + '</span>' +
        '</div>' +
        (isPhoto ? '<span class="cg-photo-badge">★ 지훈 화보</span>' : '<span class="cg-tag">' + U.esc(p.tag || '') + '</span>') +
        '<div class="cg-pg-img">' +
          (p.img ? '<img src="' + p.img + '" alt="">' : '<span class="ph">📄</span>') +
        '</div>' +
        '<div class="cg-pg-sub">' + U.esc(p.sub || '') + '</div>' +
        '<div class="cg-pg-cap"><span>PAGE ' + no + ' / ' + total + '</span><span>' + (isPhoto ? 'PHOTO SPREAD' : 'EDITORIAL') + '</span></div>' +
      '</div>';
  }

  function renderStage1() {
    st.stage = 1; paintSteps(1);
    var L = PAGES(), total = L.length;
    var box = stage(
      '<div class="cg-bookwrap">' +
        '<button class="cg-arrow" id="cgPrev" aria-label="이전 페이지">‹</button>' +
        '<div class="cg-book" id="cgBook">' + pageHTML(pageOf(st.page), st.page + 1, total) + '</div>' +
        '<button class="cg-arrow" id="cgNext" aria-label="다음 페이지">›</button>' +
      '</div>' +
      '<div class="cg-dots" id="cgDots">' + L.map(function (p, i) {
        return '<i class="' + (i === st.page ? 'on' : '') + (p.kind === 'photo' ? ' ph' : '') + '"></i>';
      }).join('') + '</div>' +
      '<button class="cbtn gold cg-main" id="cgCut">✂️ 이 페이지 분철하기</button>' +
      '<p class="cg-note">좌우로 밀어(또는 ‹ ›) 잡지를 넘겨요 · <b>지훈 화보 페이지</b>에서만 분철할 수 있어요</p>'
    );
    bindSwipe(U.$('#cgBook', box));
    U.$('#cgPrev', box).onclick = function () { turn(-1); };
    U.$('#cgNext', box).onclick = function () { turn(1); };
    U.$('#cgCut', box).onclick = tryCut;
  }

  function turn(dir) {
    if (st.result || st.busy) return;
    st.busy = true;
    var book = U.$('#cgBook');
    U.sfx.flip();
    if (book) book.classList.add(dir > 0 ? 'peel-r' : 'peel-l');
    setTimeout(function () {
      st.busy = false;
      if (!root || !root.classList.contains('on') || st.stage !== 1) return;
      st.page += dir;
      var L = PAGES();
      st.page = ((st.page % L.length) + L.length) % L.length;   // 둥글게 넘김
      renderStage1();
    }, 210);
  }

  function bindSwipe(box) {
    if (!box) return;
    var x0 = null, y0 = 0, dx = 0, moved = false, pageEl = U.$('#cgPage', box);
    box.addEventListener('pointerdown', function (e) {
      x0 = e.clientX; y0 = e.clientY; dx = 0; moved = false;
      try { box.setPointerCapture(e.pointerId); } catch (err) {}
      if (pageEl) pageEl.style.transition = 'none';
    });
    box.addEventListener('pointermove', function (e) {
      if (x0 == null || !pageEl) return;
      dx = e.clientX - x0;
      if (Math.abs(dx) > 8) moved = true;
      pageEl.style.transform = 'translateX(' + (dx * 0.55).toFixed(1) + 'px) rotate(' + (dx * 0.018).toFixed(2) + 'deg)';
    });
    function end() {
      if (x0 == null) return;
      var d0 = dx; x0 = null;
      if (pageEl) { pageEl.style.transition = ''; pageEl.style.transform = ''; }
      if (Math.abs(d0) > 42) turn(d0 < 0 ? 1 : -1);
    }
    box.addEventListener('pointerup', end);
    box.addEventListener('pointercancel', end);
  }

  function tryCut() {
    if (st.result || st.busy) return;
    var p = pageOf(st.page);
    if (p.kind !== 'photo') {
      U.sfx.error();
      var book = U.$('#cgBook');
      if (book) {
        book.style.animation = 'shk .4s';
        setTimeout(function () { if (book) book.style.animation = ''; }, 420);
      }
      var word = p.kind === 'ad' ? '광고' : '기사';
      hint('앗, 여긴 ' + word + ' 페이지예요! 지훈이 페이지를 찾아주세요');
      var cutBtn = U.$('#cgCut');
      if (cutBtn) {
        cutBtn.classList.add('no');
        cutBtn.style.background = 'linear-gradient(180deg,#f2b0b0,#d98080)';
        setTimeout(function () {
          cutBtn.style.background = '';
          cutBtn.classList.remove('no');
        }, 700);
      }
      return;
    }
    // 찾았다!
    U.sfx.sparkle();
    var b = U.$('#cgCut');
    if (b) { b.disabled = true; b.textContent = '✨ 지훈 화보 페이지 발견!'; }
    burst(w.innerWidth / 2, w.innerHeight * 0.42, ['✨', '⭐', '💛'], 8);
    setTimeout(renderStage2, 620);
  }

  /* ================= 2단계 · 쭉쭉 벌리기 ================= */
  function renderStage2() {
    if (!root || !root.classList.contains('on')) return;
    st.stage = 2; paintSteps(2); st.gauge = 0;
    var p = pageOf(st.page);
    var box = stage(
      '<div class="cg-spread" id="cgSpread">' +
        '<div class="cg-half l"><div class="h-img"><img src="' + p.img + '" alt=""></div><div class="h-line"></div><div class="h-line s"></div></div>' +
        '<div class="cg-half r"><div class="h-img"><img src="' + p.img + '" alt=""></div><div class="h-line"></div><div class="h-line s"></div></div>' +
        '<div class="cg-spine"></div>' +
      '</div>' +
      '<div class="cg-gauge"><i id="cgGaugeFill"></i><b id="cgGaugeTxt" class="dark">책등 0%</b></div>' +
      '<button class="cg-pull" id="cgPull">👐 잡지 쭉쭉 벌리기<small>버튼을 빠르게 연타하거나 양옆으로 벌려요</small></button>' +
      '<p class="cg-note">책등이 100% 벌어지면 본드가 드러나요</p>'
    );
    var pull = U.$('#cgPull', box);
    pull.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      U.sfx.pop();
      addGauge(9.5);
      var spread = U.$('#cgSpread');
      if (spread) {
        spread.classList.add('pull');
        setTimeout(function () { if (spread) spread.classList.remove('pull'); }, 120);
      }
    });
    // 양옆으로 벌리는 드래그도 인정
    var spread = U.$('#cgSpread'), x0 = null;
    spread.addEventListener('pointerdown', function (e) { x0 = e.clientX; });
    spread.addEventListener('pointermove', function (e) {
      if (x0 == null) return;
      var dx = Math.abs(e.clientX - x0);
      if (dx > 6) { addGauge(dx * 0.10); x0 = e.clientX; }
    });
    spread.addEventListener('pointerup', function () { x0 = null; });
    spread.addEventListener('pointercancel', function () { x0 = null; });
  }

  function addGauge(n) {
    if (st.stage !== 2) return;
    st.gauge = Math.min(100, st.gauge + n);
    var fill = U.$('#cgGaugeFill'), txt = U.$('#cgGaugeTxt');
    if (fill) fill.style.width = st.gauge + '%';
    if (txt) txt.textContent = '책등 ' + Math.round(st.gauge) + '%';
    if (st.gauge >= 100 && !st.busy) {
      st.busy = true;
      U.sfx.good();
      setTimeout(function () {
        st.busy = false;
        if (root && root.classList.contains('on') && st.stage === 2) renderStage3();
      }, 480);
    }
  }

  /* ================= 3단계 · 드라이기 ================= */
  function renderStage3() {
    if (!root || !root.classList.contains('on')) return;
    st.stage = 3; paintSteps(3); st.temp = 0; st.heat = 'none'; st.boost = 0;
    var uses = S.dryerUses();
    var p = pageOf(st.page);
    var lo = num('SAFE_LO', 58), hi = num('SAFE_HI', 82);
    var box = stage(
      '<div class="cg-dry">' +
        '<div class="cg-paper"><span class="spine"></span><img src="' + p.img + '" alt="">' +
          '<div class="cg-air" id="cgAir"><i>💨</i><i>💨</i><i>💨</i><i>💨</i></div>' +
        '</div>' +
        '<div class="cg-thermo">' +
          '<div class="cg-bar"><span class="safe" style="left:' + lo + '%;width:' + (hi - lo) + '%"></span>' +
            '<span class="needle" id="cgNeedle" style="left:0%"></span><span class="hot" id="cgHot"></span></div>' +
          '<div class="cg-labs"><span>차가움</span><span>적당(초록)</span><span>과열</span></div>' +
        '</div>' +
        '<div class="cg-temp" id="cgTempTxt">본드 온도 0°</div>' +
      '</div>' +
      (uses > 0
        ? '<button class="cg-hold" id="cgHold">💨 드라이기 쐬기 (남은 ' + uses + '회)<small>꾹 누르고 있다가 초록 구간에서 떼기</small></button>'
        : '<div class="cg-gauge" style="height:auto;padding:10px 12px;border-radius:14px"><b class="dark" style="position:static;font-size:11.5px;line-height:1.5">💨 드라이기가 없어요 — 본드가 딴딴해요<br>그냥 뜯으면 칼선이 좁고 깐깐해요</b></div>') +
      '<div class="cg-row">' +
        '<button class="cbtn light" id="cgSkip">' + (uses > 0 ? '그냥 뜯기' : '딴딴한 채로 뜯기') + '</button>' +
      '</div>' +
      (uses > 0 ? '<p class="cg-note">초록 구간에서 떼면 4단계 칼선이 넓고 느긋해져요 · 1회 차감</p>'
                : '<p class="cg-note">🛍️ 쇼핑마을 <b>🎀 소심이 &amp; 방 데코 숍</b>에서 💨 분철용 드라이기(3회권)를 살 수 있어요</p>')
    );
    var hold = U.$('#cgHold', box);
    if (hold) {
      hold.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        startCharge(hold);
      });
      hold.addEventListener('pointerup', function () { stopCharge(false); });
      hold.addEventListener('pointercancel', function () { stopCharge(false); });
      hold.addEventListener('pointerleave', function (e) {
        if (st.holding && e.pointerType === 'mouse' && e.buttons === 0) stopCharge(false);
      });
    }
    U.$('#cgSkip', box).onclick = function () {
      st.boost = 0; st.heat = 'none';
      U.sfx.pop();
      renderStage4();
    };
  }

  function startCharge(hold) {
    if (st.holding || st.temp > 0) return;
    st.holding = true;
    st.chargeT0 = performance.now();
    hold.classList.add('holding');
    var air = U.$('#cgAir'); if (air) air.classList.add('on');
    U.sfx.dryer(1.4);
    var target = num('TEMP_MAX', 100), ms = num('TEMP_MS', 2400);
    function loop() {
      if (!st.holding) return;
      st.temp = Math.min(target, (performance.now() - st.chargeT0) / ms * target);
      paintTemp();
      st.chargeRAF = requestAnimationFrame(loop);
    }
    st.chargeRAF = requestAnimationFrame(loop);
  }

  function paintTemp() {
    var n = U.$('#cgNeedle'), t = U.$('#cgTempTxt'), hot = U.$('#cgHot');
    var lo = num('SAFE_LO', 58), hi = num('SAFE_HI', 82), oh = num('OVERHEAT', 94);
    if (n) n.style.left = st.temp.toFixed(1) + '%';
    if (t) {
      var ok = st.temp >= lo && st.temp <= hi;
      t.innerHTML = '본드 온도 ' + Math.round(st.temp) + '°' +
        (ok ? ' <em>적당!</em>' : (st.temp >= oh ? ' <em class="hot">과열!</em>' : ''));
    }
    if (hot) hot.style.background = st.temp >= oh ? 'rgba(255,90,60,.30)' : 'rgba(255,90,60,0)';
  }

  function stopCharge(silent) {
    if (!st.holding) return;
    st.holding = false;
    if (st.chargeRAF) { cancelAnimationFrame(st.chargeRAF); st.chargeRAF = 0; }
    var hold = U.$('#cgHold');
    if (hold) hold.classList.remove('holding');
    var air = U.$('#cgAir'); if (air) air.classList.remove('on');
    if (silent) return;                       // 화면을 닫을 때는 판정하지 않는다
    var lo = num('SAFE_LO', 58), hi = num('SAFE_HI', 82), oh = num('OVERHEAT', 94);
    if (st.temp < 6) {                        // 잘못 스친 누름 — 횟수를 쓰지 않는다
      st.temp = 0; paintTemp();
      hint('아직 안 따뜻해요. 꾹 눌러 주세요');
      return;
    }
    S.useDryer();                             // 1회 차감
    syncChips();
    if (st.temp >= lo && st.temp <= hi) { st.heat = 'perfect'; st.boost = 2; U.sfx.good(); }
    else if (st.temp > oh) { st.heat = 'over'; st.boost = 1; U.sfx.error(); }
    else if (st.temp < lo) { st.heat = 'cold'; st.boost = 1; }
    else { st.heat = 'warm'; st.boost = 1; }
    var msg = st.heat === 'perfect' ? '✨ 딱 좋아요! 본드가 말랑해졌어요'
      : st.heat === 'over' ? '🔥 과열! 본드가 눌어붙었지만 기본보다는 나아요'
      : st.heat === 'cold' ? '😶 덜 녹았지만 기본보다는 나아요'
      : '🙂 적당히 데워졌어요';
    var t = U.$('#cgTempTxt');
    if (t) t.innerHTML += '<br><span style="font-size:10.5px;color:#cfe6cf">' + msg + '</span>';
    if (hold) hold.disabled = true;
    setTimeout(function () {
      if (root && root.classList.contains('on') && st.stage === 3) renderStage4();
    }, 900);
  }

  /* ================= 4단계 · 칼선 뜯기 ================= */
  var CW = 300, CH = 380, LINE_X = CW * 0.30;
  var cv = null, ctx = null, cutImg = null, dpr = 1;

  function bandNow() {
    if (st.boost >= 2) return num('BAND_PERFECT', 25);
    if (st.boost === 1) return num('BAND_WARM', 17);
    return num('BAND_COLD', 11);
  }
  function speedNow() {
    if (st.boost >= 2) return num('SPEED_PERFECT', 3.4);
    if (st.boost === 1) return num('SPEED_WARM', 2.7);
    return num('SPEED_COLD', 2.1);
  }

  function renderStage4() {
    if (!root || !root.classList.contains('on')) return;
    st.stage = 4; paintSteps(4); st.tracing = false; st.prog = 0; st.dev = 0;
    st.pts = []; st.last = null; st.result = '';
    var p = pageOf(st.page);
    var boostTxt = st.heat === 'perfect' ? '💨 드라이기 보정 · 칼선 넓음'
      : st.heat === 'over' ? '🔥 과열 · 칼선 조금 넓음'
      : st.heat === 'cold' ? '😶 덜 녹음 · 칼선 조금 넓음'
      : st.heat === 'warm' ? '🙂 적당히 녹음 · 칼선 조금 넓음'
      : '🧊 딴딴한 본드 · 칼선 좁음';
    var box = stage(
      '<div class="cg-cutwrap">' +
        '<canvas id="cgCanvas" width="' + (CW * 2) + '" height="' + (CH * 2) + '"></canvas>' +
        '<div class="cg-prog"><span id="cgProgTxt">0%</span><span class="pg-bar"><i id="cgProgFill"></i></span><span id="cgBoostTxt" style="font-size:9.5px;font-weight:800;opacity:.8">' + boostTxt + '</span></div>' +
        '<div class="cg-warn" id="cgWarn"></div>' +
      '</div>' +
      '<p class="cg-note">세로 점선 <b>위쪽에서 시작해</b> 아래로 천천히 — 선을 크게 벗어나거나 확 당기면 찢어져요</p>'
    );
    cv = U.$('#cgCanvas', box);
    dpr = Math.min(2, w.devicePixelRatio || 1);
    cv.width = CW * dpr; cv.height = CH * dpr;
    ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cutImg = null;
    if (p.img) {
      var im = new Image();
      im.onload = function () { cutImg = im; paintCut(); };
      im.onerror = function () { cutImg = null; paintCut(); };
      im.src = p.img;
    }
    paintCut(); paintProg();
    cv.addEventListener('pointerdown', onDown);
    cv.addEventListener('pointermove', onMove);
    cv.addEventListener('pointerup', onUp);
    cv.addEventListener('pointercancel', onUp);
    cv.addEventListener('pointerleave', function (e) {
      if (st.tracing && e.pointerType === 'mouse' && e.buttons === 0) onUp(e);
    });
  }

  function ptOf(e) {
    var r = cv.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) * (CW / Math.max(1, r.width)),
      y: (e.clientY - r.top) * (CH / Math.max(1, r.height))
    };
  }

  var START_Y = 56, END_Y = CH - 48, START_MAX_Y = CH * 0.45;

  function onDown(e) {
    if (st.result) return;
    var p = ptOf(e);
    try { cv.setPointerCapture(e.pointerId); } catch (err) {}
    // 이어 그리기: 방금 놓은 지점 근처에서 다시 누르면 그대로 이어진다
    if (st.pts.length && Math.hypot(p.x - st.last.x, p.y - st.last.y) < 34) {
      st.tracing = true; st.lastT = performance.now();
      return;
    }
    if (Math.abs(p.x - LINE_X) > 40 || p.y > START_MAX_Y) {
      warn('점선 위쪽에서 시작해 주세요');
      return;
    }
    st.tracing = true; st.prog = 0; st.dev = 0; st.pts = []; st.result = '';
    st.pts.push({ x: p.x, y: p.y });
    st.last = { x: p.x, y: p.y }; st.lastT = performance.now();
    paintCut(); paintProg(); warn('');
  }

  function onMove(e) {
    if (!st.tracing || st.result) return;
    e.preventDefault();
    var p = ptOf(e);
    var now = performance.now(), dt = Math.max(5, now - st.lastT);
    var dx = p.x - st.last.x, dy = p.y - st.last.y;
    var dist = Math.hypot(dx, dy);
    if (dist < 0.6) return;
    var speed = dist / dt;   // px/ms
    var band = bandNow();
    var dev = Math.abs(p.x - LINE_X);
    if (dev > band) st.dev += (dev - band) * 0.65;
    // 너무 빠르게 확 당김
    if (speed > speedNow() && dist > 26) {
      return fail('rip', '너무 빠르게 확 당겨서 찢어졌어요!');
    }
    if (p.y > st.last.y + 0.2) {
      var q = (p.y - START_Y) / (END_Y - START_Y);
      st.prog = Math.max(st.prog, Math.min(1, q));
    }
    st.pts.push({ x: p.x, y: p.y });
    st.last = { x: p.x, y: p.y }; st.lastT = now;
    paintCut(); paintProg();
    if (st.dev > num('RIP_LIMIT', 46)) return fail('rip', '칼선을 많이 벗어나 찢어졌어요!');
    if (dev > band * 1.25) warn('선을 벗어나고 있어요!');
    else warn('');
    if (st.prog >= num('SUCCESS_AT', 0.88)) return succeed();
  }

  function onUp() {
    if (!st.tracing || st.result) return;
    st.tracing = false;
    if (st.prog < num('SUCCESS_AT', 0.88)) warn('끝까지(88%) 따라 그어 주세요');
  }

  function warn(msg) {
    var e = U.$('#cgWarn');
    if (e) e.textContent = msg || '';
  }

  function paintProg() {
    var pct = Math.round(st.prog * 100);
    var t = U.$('#cgProgTxt'), f = U.$('#cgProgFill');
    if (t) t.textContent = pct + '%';
    if (f) f.style.width = pct + '%';
  }

  /* ---- 4단계 캔버스 그림 ---- */
  function rr(c, x, y, ww, hh, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + ww, y, x + ww, y + hh, r);
    c.arcTo(x + ww, y + hh, x, y + hh, r);
    c.arcTo(x, y + hh, x, y, r);
    c.arcTo(x, y, x + ww, y, r);
    c.closePath();
  }

  function paintCut() {
    if (!ctx) return;
    var p = pageOf(st.page);
    var c = ctx;
    c.clearRect(0, 0, CW, CH);

    // 종이
    c.save();
    c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 14; c.shadowOffsetY = 6;
    rr(c, 2, 2, CW - 4, CH - 4, 6); c.fillStyle = '#fdf8ec'; c.fill();
    c.restore();

    // 제본 여백(왼쪽) — 본드가 보이는 부분
    c.save(); rr(c, 2, 2, CW - 4, CH - 4, 6); c.clip();
    c.fillStyle = '#f0e3cb'; c.fillRect(0, 0, LINE_X, CH);
    c.strokeStyle = 'rgba(180,150,110,.35)'; c.lineWidth = 1;
    for (var y = 8; y < CH; y += 7) { c.beginPath(); c.moveTo(4, y); c.lineTo(LINE_X - 8, y); c.stroke(); }
    c.restore();

    // 제목 띠
    c.save();
    c.fillStyle = p.tone || '#5d2233';
    c.fillRect(0, 0, CW, 46);
    c.fillStyle = '#fff8ea';
    c.font = '900 9px ' + FONT;
    c.fillText('MAY MAGAZINE · DEC 2026', 12, 16);
    c.font = '900 19px ' + FONT;
    c.fillText(String(p.title || ''), 12, 36);
    c.restore();

    // 사진
    var px = LINE_X + 10, py = 54, pw = CW - px - 12, ph = CH - py - 42;
    c.save();
    rr(c, px, py, pw, ph, 3); c.clip();
    if (cutImg) {
      var s = Math.max(pw / cutImg.width, ph / cutImg.height);
      c.drawImage(cutImg, px + (pw - cutImg.width * s) / 2, py + (ph - cutImg.height * s) / 2, cutImg.width * s, cutImg.height * s);
    } else {
      c.fillStyle = '#e7dfd0'; c.fillRect(px, py, pw, ph);
      c.fillStyle = '#b3a48c'; c.font = '700 26px ' + FONT; c.textAlign = 'center';
      c.fillText('📷', px + pw / 2, py + ph / 2);
      c.textAlign = 'left';
    }
    // 뜯는 순간 오른쪽 페이지가 살짝 들리는 그림자
    c.fillStyle = 'rgba(120,90,50,.10)';
    c.fillRect(px, py, 8, ph);
    c.restore();

    // 아래 캡션
    c.fillStyle = '#a08d7c'; c.font = '800 8px ' + FONT;
    c.fillText('JIHOON CUT · PAGE ' + (st.page + 1) + '/' + PAGES().length, 12, CH - 16);

    // 안전 영역(초록) — 드래그 중일 때만
    var band = bandNow();
    if (st.tracing && !st.result) {
      c.save();
      c.fillStyle = 'rgba(90,220,140,.16)';
      c.fillRect(LINE_X - band, 0, band * 2, CH);
      c.strokeStyle = 'rgba(120,255,180,.45)'; c.lineWidth = 1;
      c.beginPath(); c.moveTo(LINE_X - band, 0); c.lineTo(LINE_X - band, CH);
      c.moveTo(LINE_X + band, 0); c.lineTo(LINE_X + band, CH); c.stroke();
      c.restore();
    }

    // 세로 점선 칼선
    c.save();
    c.strokeStyle = st.result === 'rip' ? 'rgba(210,70,60,.9)' : 'rgba(90,120,160,.75)';
    c.lineWidth = 2;
    c.setLineDash([7, 6]);
    c.beginPath(); c.moveTo(LINE_X, START_Y - 6); c.lineTo(LINE_X, END_Y + 6); c.stroke();
    c.setLineDash([]);
    c.restore();

    // 시작/끝 손잡이
    c.save();
    c.fillStyle = 'rgba(255,255,255,.92)';
    c.strokeStyle = 'rgba(90,120,160,.85)'; c.lineWidth = 1.6;
    c.beginPath(); c.arc(LINE_X, START_Y - 4, 7, 0, 6.2832); c.fill(); c.stroke();
    c.beginPath(); c.arc(LINE_X, END_Y + 4, 7, 0, 6.2832); c.fill(); c.stroke();
    c.fillStyle = 'rgba(90,120,160,.9)'; c.font = '900 8px ' + FONT; c.textAlign = 'center';
    c.fillText('✂', LINE_X, END_Y + 7);
    c.textAlign = 'left';
    c.restore();

    // 따라 그은 자국
    if (st.pts.length > 1) {
      c.save();
      c.strokeStyle = st.result === 'rip' ? 'rgba(210,70,60,.95)' : 'rgba(70,200,140,.95)';
      c.lineWidth = 2.4; c.lineJoin = 'round'; c.lineCap = 'round';
      c.beginPath();
      c.moveTo(st.pts[0].x, st.pts[0].y);
      for (var i = 1; i < st.pts.length; i++) c.lineTo(st.pts[i].x, st.pts[i].y);
      c.stroke();
      c.restore();

      // 뜯긴 종이 — 왼쪽 띠가 그은 선을 따라 들뜬다
      c.save();
      c.beginPath();
      c.moveTo(0, 0);
      for (var k = 0; k < st.pts.length; k++) {
        var pp = st.pts[k];
        c.lineTo(pp.x - 2 + Math.sin(k * 1.7) * 1.6, pp.y);
      }
      c.lineTo(0, CH);
      c.closePath();
      c.clip();
      c.fillStyle = 'rgba(255,255,255,.5)';
      c.fillRect(0, 0, LINE_X + 40, CH);
      c.restore();
    }

    if (st.result === 'rip') {
      // 지그재그로 찢긴 선
      c.save();
      c.strokeStyle = 'rgba(210,60,60,.95)'; c.lineWidth = 3;
      c.beginPath();
      var yy = START_Y;
      var xx = LINE_X;
      c.moveTo(xx, yy);
      while (yy < END_Y) {
        yy += 14 + Math.random() * 10;
        xx += (Math.random() * 26 - 13);
        c.lineTo(xx, Math.min(END_Y, yy));
      }
      c.stroke();
      c.font = '900 22px ' + FONT; c.fillStyle = 'rgba(200,50,50,.9)';
      c.fillText('RIP!', CW * 0.52, CH * 0.5);
      c.restore();
    }
  }

  /* ================= 결과 ================= */
  function succeed() {
    st.tracing = false; st.result = 'ok'; st.prog = 1;
    paintProg(); paintCut();
    U.sfx.tearOk();
    burst(w.innerWidth / 2, w.innerHeight * 0.5, ['✨', '❄️', '📄', '⭐'], 10);
    var p = pageOf(st.page);
    var reward = num('REWARD', 20);
    st.reward = reward;
    S.addCoins(reward);
    S.addCutPage(p.id);
    S.addPosterItem(p.id);          // 📒 바인더 — MAY MAGAZINE 포스터 아이템
    syncChips();
    makePoster(p, function (src) {
      st.posterSrc = src || p.img || '';
      showResult(true);
    });
  }

  function fail(kind, msg) {
    st.tracing = false; st.result = 'rip';
    U.sfx.tearRip();
    paintCut();
    var el = U.$('#cgCanvas');
    if (el) {
      el.style.animation = 'shk .45s';
      setTimeout(function () { if (el) el.style.animation = ''; }, 500);
    }
    setTimeout(function () { showResult(false, msg); }, 420);
  }

  function showResult(ok, msg) {
    if (!root) return;
    var p = pageOf(st.page);
    var collects = (S.cutPages() || []).length;
    var empty = S.firstEmptyPoster();
    var box = stage(
      '<div class="cg-result ' + (ok ? 'ok' : 'rip') + '">' +
        '<div class="big">' + (ok ? '✨' : '😱') + '</div>' +
        '<h3>' + (ok ? '✨ 깔끔 분철 성공!' : '😱 아악! 찢어졌다!') + '</h3>' +
        (ok ? '<div class="cutimg"><img src="' + st.posterSrc + '" alt="뜯어낸 지훈 화보"></div>' : '') +
        '<p>' + (ok
          ? U.esc(p.title) + ' 화보를 한 장 뽑아냈어요.<br>📒 메이 바인더에 담았어요 (지금까지 ' + collects + '장)'
          : (msg || '칼선을 벗어나 종이가 지그재그로 찢어졌어요.') + '<br>새 잡지로 다시 도전해 보세요!') + '</p>' +
        (ok ? '<div class="cg-reward">❄️ 눈송이 +' + st.reward + '</div>' : '') +
        (ok
          ? '<div class="cg-row">' +
              '<button class="cbtn gold" id="cgHang">' + (empty >= 0 ? '🖼️ 벽에 붙이기' : '🖼️ 자리 없음') + '</button>' +
              '<button class="cbtn light" id="cgAgain">✂️ 한 장 더</button>' +
            '</div>' +
            '<div class="cg-row"><button class="cbtn light" id="cgOut">나가기</button></div>'
          : '<div class="cg-row">' +
              '<button class="cbtn gold" id="cgAgain">📖 다시 도전</button>' +
              '<button class="cbtn light" id="cgOut">나가기</button>' +
            '</div>') +
      '</div>'
    );
    paintSteps(4);
    var hang = U.$('#cgHang', box);
    if (hang) hang.onclick = function () {
      var idx = S.firstEmptyPoster();
      if (idx < 0) { U.sfx.error(); hint('포스터 4칸이 모두 찼어요 — 방에서 한 칸을 떼고 다시 붙여 주세요'); return; }
      if (S.setPoster(idx, st.posterSrc)) {
        U.sfx.poster();
        hint('🖼️ 내 방 벽 ' + (idx + 1) + '번 포스터에 붙였어요');
        hang.disabled = true;
        hang.textContent = '벽에 붙었어요 ✓';
      }
    };
    var again = U.$('#cgAgain', box);
    if (again) again.onclick = function () {
      reset();
      renderStage1();
      U.sfx.book();
    };
    var out = U.$('#cgOut', box);
    if (out) out.onclick = function () { close(); };
  }

  /* ---- 화보 → 벽 포스터 이미지 (384×512) ---- */
  function makePoster(p, cb) { renderPoster(p, cutImg, cb); }

  /* 이미지를 지정해 포스터를 그린다 (바인더에서 페이지별로 쓸 때) */
  function renderPoster(p, img, cb) {
    var cvp = d.createElement('canvas');
    cvp.width = 384; cvp.height = 512;
    var c = cvp.getContext('2d');
    c.fillStyle = '#fdf8ec'; c.fillRect(0, 0, 384, 512);
    // 띠
    c.fillStyle = p.tone || '#5d2233'; c.fillRect(0, 0, 384, 84);
    c.fillStyle = '#fff8ea';
    c.font = '900 12px ' + FONT;
    c.fillText('MAY MAGAZINE · DEC 2026', 22, 26);
    c.font = '900 30px ' + FONT;
    c.fillText(String(p.title || ''), 22, 62);
    c.font = '800 12px ' + FONT;
    c.fillStyle = 'rgba(255,248,234,.8)';
    c.fillText(String(p.sub || ''), 22, 78);
    // 사진
    var px = 22, py = 100, pw = 340, ph = 340;
    function frame() {
      c.save();
      rr(c, px, py, pw, ph, 4); c.clip();
      if (img) {
        var s = Math.max(pw / img.width, ph / img.height);
        c.drawImage(img, px + (pw - img.width * s) / 2, py + (ph - img.height * s) / 2, img.width * s, img.height * s);
      } else {
        c.fillStyle = '#e7dfd0'; c.fillRect(px, py, pw, ph);
      }
      c.restore();
      c.strokeStyle = 'rgba(120,90,50,.25)'; c.lineWidth = 1;
      rr(c, px, py, pw, ph, 4); c.stroke();
      // 캡션
      c.fillStyle = '#7a6552'; c.font = '900 13px ' + FONT;
      c.fillText('✂️ 분철 화보 · JIHOON CUT', 22, 470);
      c.fillStyle = '#a08d7c'; c.font = '800 10px ' + FONT;
      c.fillText('메이마을 크리스마스 대작전 · No.0529', 22, 488);
      c.strokeStyle = 'rgba(226,186,110,.85)'; c.lineWidth = 2;
      rr(c, 8, 8, 368, 496, 10); c.stroke();
      var out = '';
      try { out = cvp.toDataURL('image/webp', 0.72); } catch (e) { out = ''; }
      if (!out || out.indexOf('data:image') !== 0) { try { out = cvp.toDataURL('image/png'); } catch (e2) { out = ''; } }
      if (out && U.dataURLSize && U.dataURLSize(out) > 120000) {
        try { out = cvp.toDataURL('image/webp', 0.5); } catch (e3) {}
      }
      cb(out);
    }
    if (img) { frame(); return; }
    var im = new Image();
    im.onload = function () { frame(); };
    im.onerror = function () { frame(); };
    im.src = p.img;
  }

  /* ---- 바인더용: 페이지 id → 포스터 dataURL (메모리 캐시) ---- */
  var posterCache = {}, posterImgCache = {};
  function pageById(id) {
    var L = PAGES();
    for (var i = 0; i < L.length; i++) if (L[i].id === id) return L[i];
    return null;
  }
  function posterFor(pageId, cb) {
    if (!pageId) { cb(''); return; }
    if (posterCache[pageId] !== undefined) { cb(posterCache[pageId]); return; }
    var p = pageById(pageId);
    if (!p) { cb(''); return; }
    function draw(img) {
      renderPoster(p, img, function (src) {
        posterCache[pageId] = src || '';
        cb(posterCache[pageId]);
      });
    }
    if (posterImgCache[pageId]) { draw(posterImgCache[pageId]); return; }
    var im = new Image();
    im.onload = function () { posterImgCache[pageId] = im; draw(im); };
    im.onerror = function () { draw(null); };
    im.src = p.img;
  }

  /* ================= 공개 ================= */
  MV.cut = {
    open: open,
    close: close,
    posterFor: posterFor,
    pageById: pageById,
    cache: { poster: posterCache, img: posterImgCache },
    render: { stage1: renderStage1, stage2: renderStage2, stage3: renderStage3, stage4: renderStage4 },
    state: function () {
      return {
        stage: st.stage, page: st.page, pageId: pageOf(st.page) && pageOf(st.page).id,
        pageKind: pageOf(st.page) && pageOf(st.page).kind,
        gauge: Math.round(st.gauge), temp: +st.temp.toFixed(1), heat: st.heat, boost: st.boost,
        dryerBoost: st.boost >= 2,
        prog: +st.prog.toFixed(3), dev: Math.round(st.dev), result: st.result,
        dryerUses: S.dryerUses(), reward: st.reward, poster: !!st.posterSrc,
        pages: PAGES().length
      };
    },
    /* 테스트 편의: 게이지를 바로 채우거나 특정 페이지로 이동 */
    _addGauge: function (n) { addGauge(n); },
    _goPage: function (i) { st.page = i; if (st.stage === 1) renderStage1(); else st.page = i; }
  };
})(window, document);
