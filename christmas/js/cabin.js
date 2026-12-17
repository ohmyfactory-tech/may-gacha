/* 메이마을 v8 — 모던 아파트 방 (정면 3×3 지훈존 진열대 + 쇼핑타운 굿즈 + 가구 배치 편집)
   v8 변경
   · 배경 2560×1200 모던 크림 미장 벽 · 오크 마루 · 매립형 벽난로 · 큰 창문 · 정면 진열대 · 침대
   · 벽난로 불꽃·조명은 HTML/CSS 레이어(room-fire)로 얹는다
   · 지훈존 9칸에 보이스 키링·응원봉·잡지·연성 아이템을 진열하고 눌러서 조작
   · 오두막에서는 배경 오르골 BGM 정지(TV 소리와 겹치지 않게) */
(function (w, d) {
  'use strict';
  var MV = w.MV = w.MV || {};
  var U = MV.util, S = MV.store;

  var IW = (MV.data.ROOM && MV.data.ROOM.w) || 1672;
  var IH = (MV.data.ROOM && MV.data.ROOM.h) || 941;
  /* v11 — 원래 장면(1672) 좌표계 폭. 이 안의 요소 % 는 전부 예전 값 그대로다 */
  var BW = (MV.data.ROOM && MV.data.ROOM.base) || IW;
  /* 기본 카메라 중심 — 예전 기본값(1672 기준 24.5%)과 같은 절대 위치 */
  var CAM_X = BW * 0.245;
  /* v14 — 세로는 방 높이를 꽉 채우므로(CAM_Y 없음) 가로 위치만 쓴다 */
  var pz = null, inited = false, hostNo = null, snowBuilt = false;
  /* v14 — 클레이 화분 트리의 잎(화분 제외) 위 12자리: 위에서 아래로 4단 가지 끝
     [가로%, 세로%] — 트리 그림(558×720) 기준 */
  var TREE_POS = [
    [47, 17], [53, 23],
    [36, 33], [50, 37],
    [30, 49], [43, 53], [57, 53], [70, 49],
    [24, 67], [39, 71], [61, 71], [76, 67]
  ];

  /* 가구 슬롯 ↔ DOM 래퍼 */
  var FURN_EL = { tv: '#fTv', book: '#fBook', globe: '#fGlobe', tree: '#fTree' };
  var editMode = false, editSel = null, tvColorLocal = 'purple';

  function isMine() {
    var me = S.me();
    return !!(me && hostNo === me.no);
  }
  function isSpecial() { return hostNo === 'J'; }

  function furnItem(id) {
    var F = MV.data.FURN;
    if (!F) return null;
    for (var i = 0; i < F.items.length; i++) if (F.items[i].id === id) return F.items[i];
    return null;
  }
  function slotOf(id) {
    var it = furnItem(id);
    var map;
    if (isMine()) {
      map = layout();
    } else {
      // 이웃집 구경 — 그 집 주인이 저장한 가구 배치(cabin_state)를 그대로 보여준다
      var h = hostNo ? S.house(hostNo) : null;
      map = (h && h.cabinLayout) || {};
    }
    var k = map[id];
    if (k && MV.data.FURN.slots[k]) return k;
    return it ? it.slot : null;
  }
  function slotBox(id) {
    var k = slotOf(id);
    return (k && MV.data.FURN.slots[k]) || null;
  }

  /* v12 — 트리 자리 이동(침대 앞 → 벽난로 앞 왼쪽 마루).
     예전 기본값(floorR)에 그대로 있는 트리는 새 자리로 한 번만 옮긴다. */
  function migrateTreeSlot() {
    var me = S.me();
    if (!me || !isMine()) return;
    me.flags = me.flags || {};
    if (me.flags.treeSlotV12) return;
    var map = layout();
    if (map && map.tree === 'floorR') delete map.tree;
    me.flags.treeSlotV12 = true;
    S.save();
  }

  function setup() {
    var plane = U.$('#cabinPlane');
    plane.style.width = IW + 'px';
    plane.style.height = IH + 'px';
    // 원래 장면 좌표계 래퍼 — 넓어진 방에서도 예전 % 좌표를 그대로 쓴다
    var scene = U.$('#cabinScene');
    if (scene) scene.style.width = (BW / IW * 100) + '%';

    pz = new MV.PZ({
      stage: U.$('#cabinStage'),
      plane: plane,
      planeW: IW, planeH: IH,
      minScale: 0.2, maxScale: 3,
      onTap: null
    });
    pz.centerOn(CAM_X, IH / 2, 0.44, false);
    applyCover();
    if (U.$('#panHint')) {
      setTimeout(function () { var e = U.$('#panHint'); if (e) e.classList.add('hide'); }, 9000);
    }

    // 핫스팟 위치 (배경 % · data.js HOTSPOTS)
    var HS = MV.data.HOTSPOTS || {};
    if (HS.fire) pos('#hsFire', HS.fire.l, HS.fire.t, HS.fire.w, HS.fire.h);
    if (HS.clock) pos('#hsClock', HS.clock.l, HS.clock.t, HS.clock.w, HS.clock.h);
    if (HS.desk) pos('#hsDesk', HS.desk.l, HS.desk.t, HS.desk.w, HS.desk.h);


    // 팝업북 닫기 / 뷰어
    var bs = U.$('#bookSpot');
    if (bs) bs.addEventListener('click', function (e) {
      if (editMode) return;
      e.stopPropagation(); onBookTap();
    });
    U.$('#bvClose').addEventListener('click', function (e) {
      e.stopPropagation(); U.sfx.pop(); closeBook();
    });
    U.$('#bookViewer').addEventListener('click', function (e) {
      if (e.target.id === 'bookViewer') closeBook();
    });

    // 시계
    var cf = U.$('#clockFace');
    cf.style.left = MV.data.CLOCK.cx + '%';
    cf.style.top = MV.data.CLOCK.cy + '%';
    cf.style.width = MV.data.CLOCK.d + '%';
    cf.style.aspectRatio = '1';

    // 창문 눈
    buildWindowSnow();

    // 지훈 TV — 방 안 TV를 누르면 리모컨, 재생이 멈춰 있으면 한 번 더 눌러 재생
    var tvEl = U.$('#retroTv');
    if (tvEl) tvEl.addEventListener('click', function (e) {
      if (editMode) return;
      e.stopPropagation();
      onTvTap();
    });
    var tvBtn = U.$('#tvChBtn');
    if (tvBtn) tvBtn.addEventListener('click', function (e) {
      if (editMode) return;
      e.stopPropagation();
      U.sfx.tap(); MV.flow.openTv();
    });
    // TV 오른쪽 둥근 버튼 2개 영역 — 누를 때마다 퍼플↔핑크
    var tvCol = U.$('#tvColorBtn');
    if (tvCol) tvCol.addEventListener('click', function (e) {
      if (editMode) return;
      e.stopPropagation(); e.preventDefault();
      if (!isMine()) { U.sfx.error(); U.toast('이웃집 TV 색은 주인만 바꿀 수 있어요 📺', 2000); return; }
      U.sfx.pop();
      var c = toggleTvColor();
      U.toast(c === 'pink' ? '🩷 TV를 핑크로 바꿨어요' : '💜 TV를 퍼플로 바꿨어요', 1600);
    });

    // 가구 래퍼 — 편집 모드 탭 가로채기
    Object.keys(FURN_EL).forEach(function (id) {
      var wrap = U.$(FURN_EL[id]);
      if (!wrap) return;
      wrap.addEventListener('click', function (e) {
        if (!editMode) return;
        e.stopPropagation(); e.preventDefault();
        U.sfx.tap();
        pickFurn(id);
      }, true);
    });

    // 좌우 이동 버튼
    U.$('#panL').onclick = function () { U.sfx.tap(); panBy(-0.8); };
    U.$('#panR').onclick = function () { U.sfx.tap(); panBy(0.8); };

    U.$('#btnBackV').onclick = function () { U.sfx.tap(); MV.app.goVillage(false); };
    U.$('#btnCabinVillage').onclick = function () { U.sfx.tap(); MV.app.goVillage(false); };
    U.$('#btnGuest').onclick = function () {
      U.sfx.open();
      if (MV.roombooks) MV.roombooks.openGuestbook(hostNo);
      else MV.flow.openGuestbook(hostNo);
    };
    U.$('#btnDress').onclick = function () { onDress(); };
    var bb = U.$('#btnBinder');
    if (bb) bb.onclick = function () {
      if (!MV.roombooks) { onBinder(); return; }
      if (!isMine()) { onBinder(); return; }      // 이웃집·특별관은 안내만
      U.sfx.open();
      MV.roombooks.openBinder(hostNo);
    };
    U.$('#btnHelpC').onclick = function () { U.sfx.tap(); MV.flow.openHelp('cabin'); };
    U.$('#btnEdit').onclick = function () { U.sfx.tap(); toggleEdit(!editMode); };
    U.$('#btnEditDone').onclick = function () { U.sfx.tap(); toggleEdit(false); };

    U.$('#hsFire').onclick = function () { U.sfx.tap(); onStocking(); };
    U.$('#hsClock').onclick = function () { U.sfx.tap(); MV.flow.openClock(); };
    U.$('#hsDesk').onclick = function () { U.sfx.tap(); onBookTap(); };
    U.$('#hsTree').onclick = function () {
      if (editMode) { pickFurn('tree'); return; }   // v14 — 트리 그림은 탭을 받지 않으므로 핫스팟이 선택을 맡는다
      U.sfx.tap(); onTreeTap();
    };

    // '지훈존' 진열대 (빈 칸 그대로) — 칸 좌표를 미리 잡아 둔다
    renderZone();

    // 벽걸이 어드벤트 달력 — v12: 방 안에서는 달력 전체가 하나의 버튼이다.
    // (작은 서랍을 잘못 누르지 않게) 누르면 크게 확대된 달력 모달이 열린다.
    var advc = U.$('#advCalendar');
    if (advc && !advc.dataset.bound) {
      advc.dataset.bound = '1';
      advc.addEventListener('click', function (e) {
        if (editMode) return;
        e.stopPropagation();
        if (!isMine()) {
          U.sfx.error();
          U.toast('어드벤트 달력은 내 방에서 열 수 있어요 🎄 내 오두막에서 문을 열어 보세요', 2600);
          return;
        }
        U.sfx.open();
        MV.flow.openAdventZoom();
      });
    }

    w.addEventListener('resize', function () { if (pz) { applyCover(true); } });
    inited = true;
  }

  /* 카메라 — v14: 방 높이가 화면 높이를 100% 채운다(위아래 빈 띠 0).
     방이 화면보다 넓으므로 좌우 패닝만 허용하고 상하 여백은 0으로 고정한다. */
  function applyCover(keep) {
    var r = U.$('#cabinStage').getBoundingClientRect();
    if (!r.width || !r.height) {                       // 화면이 아직 안 잡혔으면 다음 프레임에
      setTimeout(function () { if (pz) applyCover(keep); }, 60);
      return;
    }
    // cover = 화면을 빈틈없이 덮는 배율 (세로는 반드시 꽉 찬다)
    var cover = Math.max(r.width / IW, r.height / IH);
    var before = pz.s;
    pz.minScale = cover;                                  // 더 멀리(빈 띠) 볼 수 없다 — 좌우만
    pz.maxScale = Math.min(cover * 2.2, 2.4);
    if (!keep || !before) {
      pz.s = cover;
      pz.resize(true);
      pz.centerOn(CAM_X, IH / 2, cover, false);
    } else {
      pz.vw = r.width; pz.vh = r.height;
      pz.s = Math.max(pz.minScale, Math.min(before, pz.maxScale));
      pz.clampPan(); pz.apply();
      if (before < pz.minScale) pz.centerOn(CAM_X, IH / 2, cover, false);
    }
  }

  function pos(sel, l, t, ww, hh) {
    var e = U.$(sel); if (!e) return;
    e.style.left = l + '%'; e.style.top = t + '%';
    e.style.width = ww + '%'; e.style.height = hh + '%';
    e.dataset.l = l; e.dataset.t = t; e.dataset.w = ww; e.dataset.h = hh;
  }

  function panHintOff() {
    var e = U.$('#panHint');
    if (e) e.classList.add('hide');
  }

  /* 특정 위치로 카메라를 부드럽게 옮긴다 (0~1 = 방 가로 비율) */
  function panTo(frac) {
    if (!pz) return;
    panHintOff();
    pz.centerOn(IW * Math.max(0, Math.min(1, frac)), IH * 0.5, pz.s, true);
  }

  function panBy(frac) {
    if (!pz) return;
    panHintOff();
    var cx = (pz.vw / 2 - pz.x) / pz.s;
    var cy = (pz.vh / 2 - pz.y) / pz.s;
    pz.centerOn(cx + (pz.vw * frac) / pz.s, cy, pz.s, true);
  }

  /* ---------- '지훈존' 진열대 (9칸 · 진열 아이템) ---------- */
  function renderZone() {
    var Z = MV.data.JIHOON_ZONE, sh = U.$('#zoneShelf');
    if (!Z || !sh) return;
    sh.style.left = Z.l + '%';
    sh.style.top = Z.t + '%';
    sh.style.width = Z.w + '%';
    sh.style.height = Z.h + '%';
    // 정면 3×3 화이트+오크 책장 (통나무 오두막의 옛 진열대 자리를 덮는다)
    var art = U.$('#zoneArt');
    if (art && Z.art && art.getAttribute('src') !== Z.art) art.setAttribute('src', Z.art);
    renderShelf();
  }

  /* 진열대 9칸 — 내 방이면 빈 칸에 ＋, 아이템을 눌러 조작 */
  function renderShelf() {
    var Z = MV.data.JIHOON_ZONE, cells = U.$('#zoneCells');
    if (!Z || !cells) return;
    var mine = isMine();
    var shelf = (S.shelfOf && S.shelfOf(hostNo)) || [];
    var customs = ((mine ? S.customItems() : S.customOf(hostNo)) || []);
    cells.innerHTML = '';
    Z.cells.forEach(function (c, i) {
      var id = shelf[i] || null;
      var it = id && MV.town ? MV.town.item(id, customs) : null;
      var b = U.el('button', 'zone-cell' + (id ? ' has' : '') + (mine ? ' mine' : ''));
      b.type = 'button';
      b.dataset.cell = i;
      b.style.left = (c.l * 100) + '%';
      b.style.top = (c.t * 100) + '%';
      b.style.width = (c.w * 100) + '%';
      b.style.height = (c.h * 100) + '%';
      if (it) {
        b.innerHTML = MV.town.itemHTML(it, { host: hostNo, mine: mine });
        b.setAttribute('aria-label', (it.n || '아이템') + ' · ' + (c.n || ''));
      } else {
        b.innerHTML = mine ? '<span class="zc-plus">＋</span><span class="zc-word">진열</span>' : '';
        b.setAttribute('aria-label', (c.n || '') + ' 빈 칸');
      }
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        onCellTap(i, id);
      });
      cells.appendChild(b);
    });
    if (MV.town && MV.town.bindShelf) MV.town.bindShelf(cells, { host: hostNo, mine: mine });
  }

  function onCellTap(cell, id) {
    if (editMode) return;
    if (MV.town && MV.town.cellTap) {
      MV.town.cellTap(cell, id, { host: hostNo, mine: isMine(), rerender: renderShelf });
    }
  }

  /* 칸 좌표(배경 %) — 나중에 굿즈를 올릴 때 사용 */
  function zoneCell(i) {
    var Z = MV.data.JIHOON_ZONE;
    if (!Z || !Z.cells[i]) return null;
    var c = Z.cells[i];
    return {
      l: Z.l + Z.w * c.l, t: Z.t + Z.h * c.t,
      w: Z.w * c.w, h: Z.h * c.h
    };
  }

  /* ---------- 창문 밖 눈 ---------- */
  function buildWindowSnow() {
    var el = U.$('#winSnow'); if (!el) return;
    var W = MV.data.WINDOW;
    if (W.type === 'rect') {
      el.style.left = W.x + '%'; el.style.top = W.y + '%';
      el.style.width = W.w + '%'; el.style.height = W.h + '%';
      el.style.borderRadius = (W.r || 2) + 'px';
    } else {
      var rx = (W.rx != null) ? W.rx : W.r;
      var ry = (W.ry != null) ? W.ry : (W.r * IW / IH);
      el.style.left = (W.cx - rx) + '%';
      el.style.top = (W.cy - ry) + '%';
      el.style.width = (2 * rx) + '%';
      el.style.height = (2 * ry) + '%';
    }
    // 창틀 살 (눈 위를 덮어 창틀이 살아 있게)
    var bv = U.$('#winBarV'), bh = U.$('#winBarH');
    if (bv && W.barV) { bv.style.left = W.barV.x + '%'; bv.style.width = W.barV.w + '%'; }
    if (bh && W.barH) { bh.style.top = W.barH.y + '%'; bh.style.height = W.barH.h + '%'; }

    if (snowBuilt) return;    snowBuilt = true;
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

  /* ---------- 양말 ----------
     v12 — '평생 1회 고정'을 '매일 새로 뽑히는 오늘의 운세'로. (날짜가 바뀌면 다시 뽑는다) */
  function fortuneDayKey() {
    var t = U.kstParts();
    return t.y + '-' + (t.mo < 10 ? '0' : '') + t.mo + '-' + (t.d < 10 ? '0' : '') + t.d;
  }
  function onStocking() {
    if (!isMine()) { U.toast('이 양말은 주인만 열어볼 수 있어요 🧦'); U.sfx.error(); return; }
    var me = S.me();
    me.flags = me.flags || {};
    var N = (MV.data.FORTUNES || []).length;
    if (!N) return;
    var day = fortuneDayKey();
    var fresh = (me.flags.fortuneDay !== day) || me.flags.fortune == null;
    if (fresh) {
      var prev = me.flags.fortune;
      var i = Math.floor(Math.random() * N);
      if (N > 1 && i === prev) i = (i + 1) % N;      // 어제와 똑같은 운세는 피한다
      me.flags.fortune = i;
      me.flags.fortuneDay = day;
      S.save();
      U.sfx.good();
    }
    var f = MV.data.FORTUNES[me.flags.fortune] || MV.data.FORTUNES[0];
    var t2 = U.kstParts();
    MV.ui.modal({
      title: '🧦 양말 속 편지',
      sub: '산타 지훈이 남긴 오늘의 운세 · ' + t2.mo + '월 ' + t2.d + '일',
      body:
        '<div style="background:#fff;border-radius:18px;padding:18px;border:2px dashed #f0cf9a;text-align:center">' +
        '<div style="font-size:38px;margin-bottom:6px">🎁</div>' +
        '<div style="font-size:16px;font-weight:900;color:#2f5b46;margin-bottom:8px">' + U.esc(f.t) + '</div>' +
        '<div style="font-size:13.5px;line-height:1.75;color:#5a4636;white-space:pre-wrap">' + U.esc(f.d) + '</div>' +
        '</div>' +
        '<p class="note">매일 새로운 오늘의 운세가 들어 있어요 🧦</p>'
    });
  }

  /* ---------- 옷입히기 (하단 독) ---------- */
  function onDress() {
    if (!isMine()) {
      U.sfx.error();
      U.toast(isSpecial()
        ? '지훈이의 소심이는 착장 구경만 할 수 있어요 🦌'
        : '이웃집 소심이는 착장 구경만 할 수 있어요 · 내 오두막에서 옷을 입혀보세요 🦌', 2600);
      return;
    }
    U.sfx.open();
    if (MV.sosimi && MV.sosimi.openModal) MV.sosimi.openModal();
  }

  /* ---------- 📒 메이 바인더 (포카 · 잡지 분철 · 포스터) ---------- */
  function onBinder() {
    if (!isMine()) {
      U.sfx.error();
      U.toast(isSpecial()
        ? '지훈이의 바인더는 구경만 할 수 있어요 📒'
        : '바인더는 내 오두막에서만 열 수 있어요 · 내 방에서 확인해 주세요 📒', 2600);
      return;
    }
    U.sfx.open();
    if (MV.binder && MV.binder.open) MV.binder.open();
  }

  /* ---------- 가구 배치 편집 (슬롯 스왑) ---------- */
  function layout() {
    var me = S.me();
    if (!me) return {};
    if (!me.cabinLayout || typeof me.cabinLayout !== 'object') me.cabinLayout = {};
    return me.cabinLayout;
  }

  function applyFurn() {
    var F = MV.data.FURN;
    var me = S.me();
    F.items.forEach(function (it) {
      var wrap = U.$(FURN_EL[it.id]);
      if (!wrap) return;
      var s = slotBox(it.id);
      if (!s) return;
      wrap.style.left = s.l + '%';
      wrap.style.top = s.t + '%';
      wrap.style.width = it.w + '%';
      wrap.style.height = it.h + '%';
      wrap.dataset.name = it.n;
      wrap.classList.toggle('sel', editSel === it.id);
      wrap.classList.toggle('moved', !!(layout()[it.id]));
    });
    // 스노우볼은 상점에서 사서 착용 중일 때만
    var globe = U.$('#fGlobe');
    if (globe) {
      var eq = S.equippedOf(hostNo) || [];
      globe.hidden = eq.indexOf('snowglobe') < 0;
    }
    // 소심이 인형 — 래퍼 없이 방 판 위에 직접 배치 (필터·변형 아티팩트 회피)
    var sos = U.$('#cabinSosimi');
    if (sos) {
      var sIt = furnItem('sosimi'), sBox = slotBox('sosimi');
      if (sIt && sBox) {
        sos.style.left = sBox.l + '%';
        sos.style.top = sBox.t + '%';
        sos.style.width = sIt.w + '%';
        sos.style.height = sIt.h + '%';
        sos.classList.add('slot');
        sos.classList.toggle('sel', editSel === 'sosimi');
      }
    }

    // 트리 핫스팟은 트리를 따라간다
    var ts = slotBox('tree');
    if (ts) {
      var hs = U.$('#hsTree');
      if (hs) {
        var it = furnItem('tree');
        var h = it ? it.h : 22;
        hs.style.left = (ts.l - it.w / 2) + '%';
        hs.style.top = (ts.t - h) + '%';
        hs.style.width = it.w + '%';
        hs.style.height = h + '%';
      }
    }
    // 책 없는 방은 팝업북 자리 숨김
    var bw = U.$('#fBook');
    if (bw) {
      var book = isMine() ? (me && me.book) : hostBook();
      bw.hidden = !book;
    }
  }

  function pickFurn(id) {
    if (!isMine()) return;
    var me = S.me();
    if (!me) return;
    var map = layout();
    if (!editSel) {
      editSel = id;
      applyFurn();
      U.toast('🪑 ' + (furnItem(id) || {}).n + ' 선택 · 바꿀 가구를 하나 더 눌러요', 2200);
      return;
    }
    if (editSel === id) { editSel = null; applyFurn(); return; }
    var a = editSel, b = id;
    editSel = null;
    if (!map[a]) map[a] = (furnItem(a) || {}).slot;
    if (!map[b]) map[b] = (furnItem(b) || {}).slot;
    var tmp = map[a]; map[a] = map[b]; map[b] = tmp;
    me.cabinLayout = map;
    S.save();
    applyFurn();
    U.sfx.swap();
    U.toast('🪑 ' + (furnItem(a) || {}).n + ' ↔ ' + (furnItem(b) || {}).n + ' 자리를 바꿨어요', 2400);
  }

  function toggleEdit(on) {
    if (!isMine()) return;
    editMode = !!on;
    editSel = null;
    var c = U.$('#cabin');
    c.classList.toggle('furn-edit', editMode);
    var bar = U.$('#editBar');
    if (bar) bar.hidden = !editMode;
    var btn = U.$('#btnEdit');
    if (btn) btn.classList.toggle('on', editMode);
    applyFurn();
    if (editMode) {
      if (MV.cabin.stopTv) stopTv(true);
      panHintOff();
    }
  }

  /* ---------- 트리 ---------- */
  function onTreeTap() {
    if (!isMine()) { U.toast('내 오두막에서만 트리를 꾸밀 수 있어요 🎄'); U.sfx.error(); return; }
    MV.flow.openTree();
  }

  function renderTree() {
    var me = S.me();
    var host = isMine() ? me : (hostNo ? S.house(hostNo) : null);
    var flags = (host && host.flags) || {};
    var on = flags.lights !== false;
    var lights = U.$('#cabinTreeLights');
    if (lights) lights.classList.toggle('off', !on);
    var box = U.$('#cabinTreeOrns');
    if (!box) return;
    box.innerHTML = '';
    if (!flags.tree) return;
    flags.tree.forEach(function (em, i) {
      var p = TREE_POS[i % TREE_POS.length];
      var s = null;
      if (typeof em === 'string' && em.indexOf('orn:') === 0) {
        var o = ornById(em.slice(4));
        s = U.el('img', 'mini orn-img');
        if (o) { s.src = o.img; s.alt = o.n; } else { s = U.el('span', 'mini', '🎄'); }
        s.style.left = p[0] + '%'; s.style.top = p[1] + '%';
      } else if (typeof em === 'string' && em.indexOf('adv:') === 0) {
        // 🎁 어드벤트에서 나온 아이템 — 방 트리 전용 오너먼트
        var a = adventOrn(em.slice(4));
        if (a) {
          s = U.el('img', 'mini orn-img adv-orn');
          s.src = a.cut || a.img;
          s.alt = a.n;
        } else {
          s = U.el('span', 'mini', '🎁');
        }
        s.style.left = p[0] + '%'; s.style.top = p[1] + '%';
      } else {
        s = U.el('span', 'mini', em);   // 예전 이모지 장식도 그대로
        s.style.left = p[0] + '%'; s.style.top = p[1] + '%';
      }
      box.appendChild(s);
    });
  }

  /* 어드벤트 아이템 id → 오너먼트 정보 (투명 컷아웃 우선) */
  function adventOrn(id) {
    var L = MV.data.ADVENT_ITEMS || [];
    for (var i = 0; i < L.length; i++) if (L[i].id === id) return L[i];
    return null;
  }

  function ornById(id) {
    var L = (MV.data.TREE_ORNAMENTS || []);
    for (var i = 0; i < L.length; i++) if (L[i].id === id) return L[i];
    return null;
  }

  /* ---------- 팝업북 ---------- */
  /* 책상/팝업북을 눌렀을 때 — 책이 있으면 펼치고, 내 방에 책이 없으면 소품 가게로 */
  function onBookTap() {
    if (editMode) return;
    var book = bookOf(hostNo);
    if (book) { openBook(false); return; }
    if (isMine()) { U.sfx.open(); MV.flow.openBookShop(); return; }
    U.sfx.error();
    U.toast('이 집에는 아직 팝업북이 없어요 📖');
  }

  function bookOf(no) {
    if (isMine()) {
      var me = S.me();
      return (me && me.book) || null;
    }
    if (no === 'J') return MV.data.JIHOON.book;
    var h = no ? S.house(no) : null;
    return (h && h.book) || null;
  }
  function hostBook() { return bookOf(hostNo); }

  function openBook(cheer) {
    var book = bookOf(hostNo);
    if (!book) return;
    U.sfx.book();
    if (cheer) {
      U.sfx.sparkle();
      setTimeout(function () { U.hearts(w.innerWidth / 2, w.innerHeight * 0.45, 8); }, 520);
    }
    var mine = isMine();
    var pct = book.openPct;
    if (MV.popupBook) {
      MV.popupBook.open({
        title: book.title, img: book.img,
        openPct: (pct == null ? 100 : pct),
        onChange: function (v) {
          if (!mine) return;
          var me = S.me();
          if (me && me.book) me.book.openPct = Math.round(v);
        },
        onClose: function (v) {
          if (!mine) return;
          var me = S.me();
          if (me && me.book) {
            me.book.openPct = Math.round(v);
            S.save();
          }
          renderBook();
        }
      });
      return;
    }
    // 폴백: 기존 뷰어
    var v = U.$('#bookViewer');
    if (!v) return;
    U.$('#bvImg').src = book.img;
    U.$('#bvTitle').textContent = '『' + book.title + '』';
    v.classList.add('on');
    v.setAttribute('aria-hidden', 'false');
  }

  function closeBook() {
    if (MV.popupBook && MV.popupBook.isOpen && MV.popupBook.isOpen()) { MV.popupBook.close(); return; }
    var v = U.$('#bookViewer');
    if (!v || !v.classList.contains('on')) return;
    v.classList.remove('on');
    v.setAttribute('aria-hidden', 'true');
  }

  function bookState(book) {
    var pct = book && book.openPct;
    if (pct == null) pct = 100;
    pct = Math.max(0, Math.min(100, pct));
    if (pct < 15) return 'closed';
    if (pct < 85) return 'half';
    return 'open';
  }

  function renderBook() {
    var book = bookOf(hostNo);
    var bs = U.$('#bookSpot');
    if (!bs) return;
    var v = U.$('#bookViewer');
    if (v) { v.classList.remove('on'); v.setAttribute('aria-hidden', 'true'); }
    bs.style.display = book ? '' : 'none';
    if (book) {
      bs.dataset.state = bookState(book);
      var img = U.$('#bkPhotoImg');
      if (img) { if (book.img) img.src = book.img; else img.removeAttribute('src'); }
    }
    var t = U.$('#bookTitle');
    if (t) t.textContent = book ? '『' + book.title + '』' : '';
    // 집주인이 넣은 사진을 표지 스티커로도 보여준다 (닫혀 있어도 누구 책인지 보이게)
    var st = U.$('#bkSticker');
    if (st) {
      if (book && book.img) { st.src = book.img; st.hidden = false; }
      else { st.removeAttribute('src'); st.hidden = true; }
    }
    bs.classList.toggle('has-photo', !!(book && book.img));
    applyFurn();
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
    return { h: 5, m: 29 };   // 오두막의 기본 시간 — 5시 29분(지훈시)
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

  /* ---------- 산 소품(상점 아이템) — 벽난로 주변 고정 소품 ---------- */
  var DECOR_POS = {
    garland:  { l: 4.2,  t: 29.6, w: 96 },
    wreath:   { l: 13.6, t: 23.4, w: 62 },
    firewood: { l: 0.8,  t: 60.0, w: 86 },
    lamp:     { l: 73.2, t: 63.5, w: 70 }
  };
  var DECOR_EMO = { garland: '🎊', wreath: '🌿', firewood: '🪵', lamp: '🏮' };
  function renderDecor() {
    var box = U.$('#cabinDecor'); if (!box) return;
    box.innerHTML = '';
    var list = hostNo ? S.equippedOf(hostNo) : [];
    list.forEach(function (id) {
      var p = DECOR_POS[id];
      if (!p) return;                       // 스노우볼은 가구 슬롯이 담당
      var s = U.el('span', 'cdecor cdecor-' + id, DECOR_EMO[id] || '✨');
      s.style.left = p.l + '%';
      s.style.top = p.t + '%';
      s.style.width = p.w + 'px';
      s.style.height = p.w + 'px';
      s.style.fontSize = Math.round(p.w * 0.62) + 'px';
      box.appendChild(s);
    });
    applyFurn();
  }

  /* ---------- 방 벽 포스터 4칸 ---------- */
  function postersFor(no) {
    if (no === 'J') return ['assets/santa_photo.webp', null, 'assets/santa_cut.webp', null];
    var me = S.me();
    if (me && me.no === no) return me.posters || [];
    var h = S.house(no);
    return (h && h.posters) || [];
  }

  function renderPosters() {
    var box = U.$('#posterWall'); if (!box) return;
    box.innerHTML = '';
    var list = postersFor(hostNo) || [];
    var P = MV.data.POSTERS || [];
    var editable = isMine();
    for (var i = 0; i < P.length; i++) {
      (function (idx) {
        var p = P[idx], src = list[idx];
        var b = U.el('button', 'poster ' + (src ? 'has' : 'empty') + (src ? ' glow' : ''));
        b.type = 'button';
        b.setAttribute('aria-label', src ? '벽 포스터' : '벽 포스터 붙이기');
        b.style.left = p.l + '%';
        b.style.top = p.t + '%';
        b.style.width = p.w + '%';
        b.style.height = p.h + '%';
        b.style.transform = 'rotate(' + p.rot + 'deg)';
        b.innerHTML = src
          ? '<span class="ps-img"><img src="' + src + '" alt="벽 포스터"></span>' +
            '<span class="ps-tape tl"></span><span class="ps-tape tr"></span>'
          : '<span class="ps-img"><span class="ps-plus">＋</span><span class="ps-word">POSTER</span></span>' +
            (editable ? '<span class="ps-plate">포스터 붙이기</span>' : '');
        b.addEventListener('click', function (e) {
          e.stopPropagation();
          U.sfx.tap();
          onPosterTap(idx);
        });
        box.appendChild(b);
      })(i);
    }
  }

  function onPosterTap(idx) {
    if (isMine()) { U.sfx.open(); MV.flow.openPoster(idx); return; }
    var src = (postersFor(hostNo) || [])[idx];
    if (src) {
      U.sfx.pop();
      MV.ui.modal({
        title: '📰 벽 포스터',
        sub: (isSpecial() ? '지훈이의 집' : ((S.house(hostNo) && S.house(hostNo).nick) || '이웃집')) + ' 오두막',
        body: '<div class="poster-view"><img src="' + src + '" alt="벽 포스터"></div>' +
          '<p class="note">이 집 주인이 벽에 붙여둔 포스터예요.<br>내 오두막 빈 포스터 자리를 누르면 나만의 포스터를 붙일 수 있어요.</p>'
      });
    } else {
      U.toast('아직 포스터가 붙지 않은 자리예요 📰');
    }
  }

  /* ---------- 방 안 TV (유튜브 직접 재생) ---------- */
  var tvApiP = null, tvPlayer = null, tvNow = -1, tvWatch = null, tvFallback = false, tvIframe = false;

  /* ---------- TV 색상 (purple | pink) ----------
     내 오두막이면 내 설정(me.tvColor), 이웃집 구경이면 그 집 주인이 저장한
     cabin_state.tvColor 를 그대로 보여준다. */
  function tvColor() {
    var c;
    if (isMine()) {
      var me = S.me();
      c = me && me.tvColor;
    } else {
      var h = hostNo ? S.house(hostNo) : null;
      c = h && h.tvColor;
    }
    if (c !== 'pink' && c !== 'purple') c = tvColorLocal;
    return c;
  }
  function applyTvColor() {
    var el = U.$('#retroTv');
    if (!el) return;
    var c = tvColor();
    el.classList.toggle('tv-pink', c === 'pink');
    el.classList.toggle('tv-purple', c !== 'pink');
    el.dataset.tvColor = c;
  }
  function setTvColor(c) {
    c = (c === 'pink') ? 'pink' : 'purple';
    tvColorLocal = c;
    var me = S.me();
    if (me) { me.tvColor = c; S.save(); }
    applyTvColor();
    return c;
  }
  function toggleTvColor() { return setTvColor(tvColor() === 'pink' ? 'purple' : 'pink'); }

  function loadYt() {
    if (tvApiP) return tvApiP;
    tvApiP = new Promise(function (resolve) {
      if (w.YT && w.YT.Player) { resolve(w.YT); return; }
      var prev = w.onYouTubeIframeAPIReady;
      w.onYouTubeIframeAPIReady = function () {
        if (typeof prev === 'function') { try { prev(); } catch (e) {} }
        resolve(w.YT);
      };
      var sc = d.createElement('script');
      sc.src = 'https://www.youtube.com/iframe_api';
      d.head.appendChild(sc);
      setTimeout(function () { if (w.YT && w.YT.Player) resolve(w.YT); }, 9000);
    });
    return tvApiP;
  }

  function killPlayer() {
    if (tvPlayer && tvPlayer.destroy) { try { tvPlayer.destroy(); } catch (e) {} }
    tvPlayer = null;
    tvIframe = false;
    var slot = U.$('#tvRoomPlayer');
    if (slot) slot.innerHTML = '';
  }

  /* 사용자 제스처가 살아 있는 동안 바로 재생기를 붙인다 (iOS 자동재생 차단 방지) */
  function mountYtPlayer(i, item) {
    var YT = w.YT;
    var slot = U.$('#tvRoomPlayer');
    if (!slot || !YT || !YT.Player) return false;
    slot.innerHTML = '<div id="tvYtHost"></div>';
    tvIframe = false;
    try {
      tvPlayer = new YT.Player('tvYtHost', {
        videoId: item.yt,
        playerVars: {
          autoplay: 1, playsinline: 1, controls: 0, rel: 0, fs: 0,
          modestbranding: 1, iv_load_policy: 3, disablekb: 1
        },
        events: {
          onReady: function (ev) {
            try { ev.target.setVolume(100); ev.target.playVideo(); } catch (err) {}
          },
          onStateChange: function (ev) {
            if (ev.data === 1) {
              // 실제로 재생이 흐르고 있는지 확인한 뒤에만 대기 화면을 걷는다
              setTimeout(function () {
                var ok = false;
                try { ok = ev.target.getCurrentTime() > 0.15; } catch (e3) { ok = false; }
                if (!ok) return;
                var st = U.$('#tvStandby');
                if (st) { st.classList.add('hide'); st.classList.remove('loading'); }
                var p = U.$('#tvRoomPoster');
                if (p) p.hidden = true;
                if (tvWatch) { clearTimeout(tvWatch); tvWatch = null; }
              }, 800);
            }
            if (ev.data === 0) {
              standbyText('JIHOON<br>TV', '다음 채널을 골라 주세요');
              var sd = U.$('#tvStandby');
              if (sd) sd.classList.remove('hide');
              var p2 = U.$('#tvRoomPoster');
              if (p2) { p2.hidden = false; p2.innerHTML = '<span>▶</span>'; }
            }
          },
          onError: function (ev) {
            try { console.warn('[tv] yt error', ev.data); } catch (e2) {}
            // 임베드가 막힌 영상(101/150 등) → TV 화면에 썸네일 + '유튜브로 열기' 폴백
            if (tvWatch) { clearTimeout(tvWatch); tvWatch = null; }
            tvFallback = true;
            tvNow = i;
            var st2 = U.$('#tvStandby');
            if (st2) { st2.classList.add('hide'); st2.classList.remove('loading'); }
            var p2 = U.$('#tvRoomPoster');
            if (p2) {
              p2.hidden = false;
              p2.style.backgroundImage = 'url(https://i.ytimg.com/vi/' + item.yt + '/hqdefault.jpg)';
              p2.innerHTML = '<span>↗</span>';
            }
            var tv = U.$('#retroTv');
            if (tv) { tv.classList.remove('tv-on'); tv.classList.add('has-video'); }
            var cbtn = U.$('#tvChBtn');
            if (cbtn) cbtn.textContent = '유튜브로 열기 ↗';
            U.sfx.pop();
            U.toast('임베드가 막힌 영상이에요 · TV를 누르면 유튜브로 열려요', 2800);
          }
        }
      });
      return true;
    } catch (err) {
      return false;
    }
  }

  /* YT API 가 아직 준비되지 않았을 때 — 제스처 안에서 iframe 을 동기로 붙여 바로 재생 */
  function mountIframe(i, item) {
    var slot = U.$('#tvRoomPlayer');
    if (!slot) return false;
    tvPlayer = null;
    tvIframe = true;
    var q = 'autoplay=1&playsinline=1&controls=0&rel=0&fs=0&modestbranding=1&iv_load_policy=3&disablekb=1';
    slot.innerHTML = '<iframe id="tvFrame" class="tv-frame" src="https://www.youtube.com/embed/' + item.yt + '?' + q +
      '" title="지훈 TV" frameborder="0" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>';
    if (tvWatch) { clearTimeout(tvWatch); tvWatch = null; }
    setTimeout(function () {
      if (tvNow !== i || !tvIframe) return;
      var st = U.$('#tvStandby'); if (st) { st.classList.add('hide'); st.classList.remove('loading'); }
      var p = U.$('#tvRoomPoster'); if (p) p.hidden = true;
    }, 1400);
    return true;
  }

  function tvScreenEls() {
    return {
      live: U.$('#tvLive'), stand: U.$('#tvStandby'),
      poster: U.$('#tvRoomPoster'), tv: U.$('#retroTv')
    };
  }

  function standbyText(main, sub) {
    var e = tvScreenEls();
    if (!e.stand) return;
    var b = e.stand.querySelector('b'), sm = e.stand.querySelector('small');
    if (b && main) b.innerHTML = main;
    if (sm) sm.textContent = sub;
  }

  function playChannel(i) {
    var PL = MV.data.TV_PLAYLIST.list;
    var item = PL[i];
    if (!item) return;
    var e = tvScreenEls();
    if (!e.live) return;
    tvNow = i;
    tvFallback = false;
    var btnon = U.$('#tvChBtn');
    if (btnon) btnon.textContent = '채널 ▾';
    musicStopCabin();
    // 영상이 실제로 재생되기 전까지는 '신호 잡는 중' 화면을 유지한다
    if (e.stand) { e.stand.classList.remove('hide'); e.stand.classList.add('loading'); }
    standbyText('JIHOON<br>TV', '신호 잡는 중…');
    if (e.poster) { e.poster.hidden = true; e.poster.style.backgroundImage = ''; e.poster.innerHTML = ''; }
    if (e.tv) e.tv.classList.add('tv-on');
    killPlayer();
    U.sfx.good();
    if (tvWatch) { clearTimeout(tvWatch); tvWatch = null; }

    // 썸네일이 실제로 받아질 때만 화면 배경으로 쓴다 (실패하면 까만 화면 대신 대기 화면 유지)
    var thumb = 'https://i.ytimg.com/vi/' + item.yt + '/hqdefault.jpg';
    try {
      var im = new Image();
      im.onload = function () {
        var p = U.$('#tvRoomPoster');
        if (!p || tvNow !== i) return;
        p.style.backgroundImage = 'url(' + thumb + ')';
        p.innerHTML = '<span>▶</span>';
      };
      im.src = thumb;
    } catch (err) {}

    tvWatch = setTimeout(function () {
      if (tvNow !== i) return;
      if (tvPlaying()) return;
      if (e.tv) e.tv.classList.remove('tv-on');
      standbyText('JIHOON<br>TV', '▶ 다시 눌러 재생');
    }, 7000);

    // v12 — 제스처가 살아 있는 지금, 동기적으로 재생기를 붙인다.
    // (예전엔 loadYt().then 안에서 만들어 iOS 가 자동재생을 막았다)
    markTvChip(i);
    if (w.YT && w.YT.Player) {
      if (!mountYtPlayer(i, item)) mountIframe(i, item);
    } else {
      // API 가 아직이면 iframe 으로 즉시 재생. 뒤에서 API 만 미리 준비해둔다
      mountIframe(i, item);
      loadYt();
    }
  }

  function stopTv(silent) {
    killPlayer();
    tvNow = -1;
    tvFallback = false;
    var cb = U.$('#tvChBtn');
    if (cb) cb.textContent = '채널 ▾';
    if (tvWatch) { clearTimeout(tvWatch); tvWatch = null; }
    standbyText('JIHOON<br>TV', '눌러서 채널');
    var e = tvScreenEls();
    if (e.stand) e.stand.classList.remove('hide', 'loading');
    if (e.poster) { e.poster.hidden = true; e.poster.style.backgroundImage = ''; e.poster.innerHTML = ''; }
    if (e.tv) e.tv.classList.remove('has-video', 'tv-on');
    if (!silent) U.toast('TV를 껐어요 📺');
  }

  /* 오두막 안에서는 오르골 BGM을 끈다 (지훈 TV 소리와 절대 겹치지 않게) */
  function musicStopCabin() {
    if (MV.music && MV.music.stop) { try { MV.music.stop(); } catch (e) {} }
  }

  function tvPlaying() {
    if (tvIframe) return true;                 // iframe 은 재생 상태를 읽을 수 없다 — 붙었으면 재생 중으로 본다
    if (!tvPlayer) return false;
    try { return tvPlayer.getPlayerState() === 1; } catch (e) { return false; }
  }

  /* TV 터치 — 재생 중이면 리모컨, 멈춰 있으면(자동재생 차단 포함) 바로 재생 시도 */
  function tvYoutubeUrl(i) {
    var it = MV.data.TV_PLAYLIST.list[i];
    return it ? 'https://www.youtube.com/watch?v=' + it.yt : '';
  }

  function onTvTap() {
    if (tvFallback && tvNow >= 0) {
      var url = tvYoutubeUrl(tvNow);
      if (url) { try { w.open(url, '_blank', 'noopener'); } catch (e) {} }
      U.sfx.tap();
      U.toast('유튜브에서 열었어요 ↗', 2200);
      return;
    }
    if (tvNow >= 0 && !tvPlaying()) {
      if (tvPlayer) {
        try { tvPlayer.playVideo(); } catch (e) {}
        U.sfx.tap();
        var st = U.$('#tvStandby');
        if (st) { st.classList.remove('hide'); st.classList.add('loading'); }
        standbyText('JIHOON<br>TV', '신호 잡는 중…');
        setTimeout(function () {
          if (tvPlaying()) return;
          U.sfx.tap(); MV.flow.openTv();
        }, 1200);
        return;
      }
      U.sfx.tap();
      playChannel(tvNow);
      return;
    }
    U.sfx.open();
    MV.flow.openTv();
  }

  function tvState() { return { i: tvNow, playing: tvPlaying() }; }

  /* ---------- v12 — 방 안 지훈 TV 바로 채널 버튼 ---------- */
  function renderTvChips() {
    var bar = U.$('#tvChipBar'); if (!bar) return;
    var PL = MV.data.TV_PLAYLIST.list || [];
    var h = '';
    PL.forEach(function (v, i) {
      h += '<button type="button" class="tc" data-i="' + i + '" aria-label="' + U.esc(v.t) + '">' +
        '<b>' + (i + 1) + '</b><span class="tc-em">' + v.em + '</span></button>';
    });
    h += '<button type="button" class="tc gear" id="tvChipSet" aria-label="TV 설정">⚙</button>';
    bar.innerHTML = h;
    if (!bar.dataset.bound) {
      bar.dataset.bound = '1';
      bar.addEventListener('click', function (e) {
        var b = e.target.closest && e.target.closest('.tc');
        if (!b) return;
        e.stopPropagation();
        if (b.id === 'tvChipSet') { U.sfx.open(); MV.flow.openTv(); return; }
        var i = parseInt(b.dataset.i, 10);
        if (!(i >= 0)) return;
        U.sfx.pop();
        playChannel(i);
      });
    }
    markTvChip(tvNow);
  }
  function markTvChip(i) {
    var bar = U.$('#tvChipBar'); if (!bar) return;
    Array.prototype.forEach.call(bar.querySelectorAll('.tc[data-i]'), function (b) {
      b.classList.toggle('on', String(i) === b.dataset.i);
    });
  }
  /* 오두막에 들어오면 유튜브 API 를 미리 받아 둔다 — 채널을 누를 때 바로 재생되게 */
  function warmYt() { try { loadYt(); } catch (e) {} }

  /* ---------- 벽걸이 어드벤트 달력 (새 아트 · 침대 위 벽면 · 1~24일) ----------
     v11: 그림(assets/adv_calendar.webp)을 통째로 쓰고, 그림 속 서랍 위치
     (MV.data.ADVENT_CAL 의 cols/rows %)에 투명 도어를 얹는다.
     도어는 상태(오늘/열림/잠김)만 칠하고, 숫자는 그림에 인쇄된 것을 그대로 쓴다.
     v12: 방 안 달력은 지훈 TV와 비슷한 크기로 작게 — 누르면 확대 모달에서 연다. */
  var AC_POS = { l: 57.2, t: 12.0, w: 10.4, h: 16.7 };
  function adventCalCfg() {
    var C = MV.data.ADVENT_CAL || {};
    if (!C.max) C = { max: 24, art: 'assets/adv_calendar.webp',
      gift: { l: 7.2, t: 80.4, w: 19.1, h: 12.2, day: 25 },
      cols: [{ l: 27.13, w: 10.98 }, { l: 39.10, w: 11.05 }, { l: 51.07, w: 11.13 }, { l: 63.11, w: 11.13 }],
      rows: [{ t: 38.41, h: 7.61 }, { t: 47.04, h: 7.87 }, { t: 56.01, h: 7.87 },
             { t: 64.97, h: 7.95 }, { t: 74.03, h: 8.04 }, { t: 83.16, h: 8.04 }] };
    return C;
  }
  /* 달력 위 도어(서랍) 24칸 + 25일 선물상자 마크업 — 방 달력과 확대 모달이 같이 쓴다 */
  function adventDoorsHTML() {
    var C = adventCalCfg();
    var t = U.kstParts();
    var max = C.max || 24;
    var today = (t.mo === 12 && t.d >= 1) ? t.d : 0;
    var h = '';
    var nCol = C.cols.length;
    for (var d = 1; d <= max; d++) {
      var has = !!(S.adventHas && S.adventHas(d));
      var c = C.cols[(d - 1) % nCol];
      var r = C.rows[Math.floor((d - 1) / nCol)] || C.rows[0];
      var cls = 'ac-door' + (has ? ' opened' : '') + (d === today ? ' today' : '') + ((today && d > today) ? ' locked' : '');
      h += '<i class="' + cls + '" data-day="' + d + '" role="img" aria-label="12월 ' + d + '일 어드벤트"' +
        ' style="left:' + c.l + '%;top:' + r.t + '%;width:' + c.w + '%;height:' + r.h + '%">' +
        '<b class="ac-mark">✓</b></i>';
    }
    var G = C.gift || { l: 7.2, t: 80.4, w: 19.1, h: 12.2, day: 25 };
    var gDay = G.day || 25;
    var gOpen = (t.mo === 12 && t.d >= gDay);
    var gHas = !!(S.adventHas && S.adventHas(gDay));
    h += '<i class="ac-gift' + (gHas ? ' opened' : '') + (gOpen ? ' today' : ' locked') + '" data-day="' + gDay + '"' +
      ' role="img" aria-label="12월 ' + gDay + '일 선물상자"' +
      ' style="left:' + G.l + '%;top:' + G.t + '%;width:' + G.w + '%;height:' + G.h + '%"></i>';
    return h;
  }
  function adventOpenedCount() {
    var C = adventCalCfg();
    var max = C.max || 24, n = 0;
    for (var d = 1; d <= max; d++) if (S.adventHas && S.adventHas(d)) n++;
    return { opened: n, max: max };
  }
  function renderAdventCal() {
    var el = U.$('#advCalendar'); if (!el) return;
    var C = adventCalCfg();
    el.style.left = AC_POS.l + '%';
    el.style.top = AC_POS.t + '%';
    el.style.width = AC_POS.w + '%';
    el.style.height = AC_POS.h + '%';
    el.classList.add('art');
    var im = el.querySelector('.ac-art');
    if (im && C.art && im.getAttribute('src') !== C.art) im.setAttribute('src', C.art);
    var grid = U.$('#acGrid'); if (!grid) return;
    grid.innerHTML = adventDoorsHTML();
    var cnt = U.$('#acCount');
    if (cnt) { var oc = adventOpenedCount(); cnt.textContent = oc.opened + ' / ' + oc.max; }
    el.classList.toggle('mine', isMine());
    el.dataset.max = String(C.max || 24);
  }

  /* v12 — 방 달력은 통째로 하나의 버튼이므로 서랍별 탭은 두지 않는다.
     (확대 모달의 서랍 탭은 flow.openAdventZoom 이 직접 연결한다) */

  /* ---------- 홈 ---------- */
  function setHost(no) {
    if (hostNo !== no) stopTv(true);
    hostNo = no;
    var h = S.house(no);
    var nm = U.$('#cabinName');
    if (isSpecial()) {
      nm.innerHTML = '★ 지훈이의 집';
    } else if (isMine()) {
      nm.innerHTML = '🏡 내 오두막';
    } else {
      nm.innerHTML = h ? '🏡 <b>' + U.esc(h.nick) + '</b>님의 오두막' : '🏡 오두막';
    }
    nm.onclick = function () { if (hostNo) MV.flow.openHouse(hostNo); };
    U.$('#cabin').classList.toggle('special', isSpecial());
    migrateTreeSlot();

    if (!inited) setup();
    else applyCover(false);
    editMode = false; editSel = null;
    U.$('#cabin').classList.remove('furn-edit');
    var bar = U.$('#editBar'); if (bar) bar.hidden = true;
    var eb = U.$('#btnEdit');
    if (eb) { eb.hidden = !isMine(); eb.classList.remove('on'); }

    renderBook();
    renderTree();
    renderDecor();
    renderPosters();
    renderZone();
    renderAdventCal();
    if (MV.roombooks && MV.roombooks.renderProps) { try { MV.roombooks.renderProps(hostNo, isMine()); } catch (e) {} }
    applyFurn();
    applyTvColor();
    renderTvChips();
    warmYt();
    var cs = clockState();
    setClockHands(cs.h, cs.m);

    // 방 안 소심이 인형 (내 방이면 옷입히기, 이웃집이면 착장 구경)
    if (MV.sosimi && typeof MV.sosimi.mountCabin === 'function') {
      MV.sosimi.mountCabin(U.$('#cabinScene') || U.$('#cabinPlane'), hostNo, isMine());
      var cont = U.$('#cabinSosimi');
      if (cont && !cont.dataset.editBound) {
        cont.dataset.editBound = '1';
        cont.addEventListener('click', function (e) {
          if (!editMode) return;
          e.stopPropagation(); e.preventDefault();
          U.sfx.tap();
          pickFurn('sosimi');
        }, true);
      }
      applyFurn();   // 방에 새로 붙은 소심이도 슬롯 좌표에 맞춘다
    }

    // 오두막에서는 배경 오르골을 멈춘다 (지훈 TV 유튜브 소리와 겹치지 않게)
    musicStopCabin();

    var hint = U.$('#cHint');
    if (hint) {
      hint.innerHTML = isMine()
        ? '↔ 화살표로 방 둘러보기 · 🎄 어드벤트 달력 · 📰 포스터 · 📺 지훈 TV · 🪑 가구 배치'
        : '↔ 화살표로 방 둘러보기 · 🎄 어드벤트 달력 · 📰 포스터 · 📺 지훈 TV';
      hint.classList.remove('hide');
      setTimeout(function () { hint.classList.add('hide'); }, 7000);
    }
  }

  MV.cabin = {
    setHost: setHost, setClock: setClock, setClockHands: setClockHands,
    clockState: clockState, renderBook: renderBook, renderTree: renderTree,
    isMine: isMine, isSpecial: isSpecial, applyCover: applyCover,
    openBook: openBook, closeBook: closeBook,
    renderDecor: renderDecor,
    renderPosters: renderPosters, postersFor: postersFor,
    playChannel: playChannel, stopTv: stopTv, tvState: tvState, tvYoutubeUrl: tvYoutubeUrl,
    renderTvChips: renderTvChips, warmYt: warmYt,
    tvColor: tvColor, setTvColor: setTvColor, toggleTvColor: toggleTvColor, applyTvColor: applyTvColor,
    applyFurn: applyFurn, toggleEdit: toggleEdit,
    zoneCell: zoneCell, renderShelf: renderShelf, panTo: panTo, renderAdventCal: renderAdventCal,
    adventDoorsHTML: adventDoorsHTML, adventOpenedCount: adventOpenedCount,
    adventCalCfg: adventCalCfg, AC_POS: AC_POS,
    get host() { return hostNo; },
    get editing() { return editMode; },
    get pzView() { return pz; }
  };
})(window, document);
