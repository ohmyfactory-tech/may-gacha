/* 메이마을 v3 — 오두막 (3D 팝업북 + 오르골 라디오 + 창문 눈 + 벽 액자 + 지훈 TV)
   v3 변경: 3단 서랍장·미니 금고 오버레이 제거 → 벽 액자(사진 걸기)와 레트로 TV 추가 */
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
  function isSpecial() { return hostNo === 'J'; }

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
    pos('#hsClock', 32.2, 20.4, 11, 12);
    pos('#hsDesk', 46.4, 41.5, 25.5, 20);
    pos('#hsRadio', 73, 40, 14, 19);
    pos('#hsTree', 61.8, 32, 10, 20.5);

    // 벽 액자 — 책상 위 벽면
    var FR = MV.data.FRAME;
    var wf = U.$('#wallFrame');
    wf.style.left = FR.left + '%';
    wf.style.top = FR.top + '%';
    wf.style.width = FR.w + '%';
    wf.style.height = FR.h + '%';
    wf.addEventListener('click', function (e) {
      e.stopPropagation(); U.sfx.tap(); onFrameTap();
    });

    // 레트로 TV — 벽난로 옆 콘솔 위
    var TVB = MV.data.TVBOX;
    var tv = U.$('#retroTv');
    tv.style.left = TVB.l + '%';
    tv.style.top = TVB.t + '%';
    tv.style.width = TVB.w + '%';
    tv.addEventListener('click', function (e) {
      e.stopPropagation(); U.sfx.open(); MV.flow.openTv();
    });
    var chb = U.$('#tvChBtn');
    if (chb) chb.addEventListener('click', function (e) {
      e.stopPropagation(); U.sfx.tap(); MV.flow.openTv();
    });

    // 팝업북 (책상 가운데 닫힌 책)
    var BK = MV.data.BOOKBOX;
    var bs = U.$('#bookSpot');
    bs.style.left = BK.l + '%'; bs.style.top = BK.t + '%';
    bs.style.width = BK.w + '%'; bs.style.height = BK.h + '%';
    bs.addEventListener('click', function (e) { e.stopPropagation(); onBookTap(); });
    U.$('#bvClose').addEventListener('click', function (e) {
      e.stopPropagation(); U.sfx.pop(); closeBook();
    });
    U.$('#bookViewer').addEventListener('click', function (e) {
      if (e.target.id === 'bookViewer') closeBook();
    });

    // 오두막 트리 — 책상 오른쪽 위
    var CT = MV.data.CABIN_TREE;
    var ct = U.$('#cabinTree');
    ct.style.left = CT.l + '%'; ct.style.top = CT.t + '%';
    ct.style.width = CT.w + '%';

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
    var rPy = rPx / IH * 100;      // 창문은 픽셀 기준 원 — 세로는 높이 %로 환산
    el.style.left = (((W.cx / 100) * IW - rPx) / IW * 100) + '%';
    el.style.top = (((W.cy / 100) * IH - rPx) / IH * 100) + '%';
    el.style.width = ((2 * rPx) / IW * 100) + '%';
    el.style.height = (2 * rPy) + '%';

    var v = el.querySelector('.win-bar.v'), h = el.querySelector('.win-bar.h');
    if (v) {
      v.style.width = ((W.barW / 100) * IW / (2 * rPx) * 100) + '%';
      v.style.left = ((W.barCx - W.cx) / (2 * W.r) * 100 + 50) + '%';
    }
    if (h) {
      h.style.height = ((W.barH / 100) * IH / (2 * rPx) * 100) + '%';
      h.style.top = ((W.barCy - W.cy) / (2 * W.r) * 100 + 50) + '%';
    }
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

  /* ---------- 벽 액자 ---------- */
  function frameFor(no) {
    if (no === 'J') return MV.data.JIHOON.frame;
    var h = S.house(no);
    var me = S.me();
    if (me && me.no === no) return me.frameImg || (h && h.frame) || null;
    return (h && h.frame) || null;
  }

  function renderFrame() {
    var img = U.$('#wfImg'), empty = U.$('#wfEmpty'), plate = U.$('#wfPlate');
    if (!img) return;
    var src = frameFor(hostNo);
    var wf = U.$('#wallFrame');
    if (src) {
      img.src = src;
      img.hidden = false;
      img.style.display = 'block';
      empty.style.display = 'none';
      wf.classList.add('has');
    } else {
      img.removeAttribute('src');
      img.hidden = true;
      img.style.display = 'none';
      empty.style.display = 'grid';
      wf.classList.remove('has');
    }
    var label = isSpecial() ? '지훈이' : (isMine() ? '내 사진' : (S.house(hostNo) ? S.house(hostNo).nick : ''));
    if (plate) plate.textContent = src ? (label + '의 액자') : '액자';
  }

  function onFrameTap() {
    if (isMine() || isSpecial()) {
      U.sfx.open();
      MV.flow.openFrame();
      return;
    }
    var h = S.house(hostNo);
    var src = frameFor(hostNo);
    MV.ui.modal({
      title: '🖼️ 벽 액자',
      sub: h ? (U.esc(h.nick) + ' 님의 오두막') : '이웃집 오두막',
      body: src
        ? '<div class="frame-view">' + '<img src="' + src + '" alt="액자 사진">' + '</div>' +
          '<p class="note">이 집 주인이 걸어둔 사진이에요. 내 오두막에서도 나만의 사진을 걸 수 있어요.</p>'
        : '<div class="frame-view empty"><span>🖼️</span><p>아직 사진이 걸리지 않은 빈 액자예요</p></div>' +
          '<p class="note">내 오두막 벽 액자를 누르면 좋아하는 사진을 걸 수 있어요.</p>'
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
    var me = S.me();
    var book = isMine() ? (me && me.book) : hostBook();
    if (!book) return;
    U.sfx.open();
    if (cheer) {
      U.sfx.sparkle();
      setTimeout(function () { U.hearts(w.innerWidth / 2, w.innerHeight * 0.45, 8); }, 520);
    }
    // 진짜 종이 3D 팝업북 (MV.popupBook)
    if (MV.popupBook) {
      MV.popupBook.open({ title: book.title, img: book.img });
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

  /* ---------- 산 소품(상점 아이템) ---------- */
  var DECOR_POS = {
    garland:  { l: 18.0, t: 32.4, w: 130 },
    wreath:   { l: 22.5, t: 30.0, w: 88 },
    firewood: { l: 26.0, t: 62.0, w: 110 },
    snowglobe:{ l: 47.6, t: 42.6, w: 68 },
    lamp:     { l: 88.5, t: 47.0, w: 88 }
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

  /* ---------- 방 벽 포스터 (최대 2장) ---------- */
  function postersFor(no) {
    if (no === 'J') return ['assets/santa_photo.webp', null];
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
        body: '<div class="frame-view"><img src="' + src + '" alt="벽 포스터"></div>' +
          '<p class="note">이 집 주인이 벽에 붙여둔 포스터예요.<br>내 오두막 빈 포스터 자리를 누르면 나만의 포스터를 붙일 수 있어요.</p>'
      });
    } else {
      U.toast('아직 포스터가 붙지 않은 자리예요 📰');
    }
  }

  /* ---------- 방 안 TV (유튜브 직접 재생) ---------- */
  var tvApiP = null, tvPlayer = null, tvNow = -1;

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
    var slot = U.$('#tvRoomPlayer');
    if (slot) slot.innerHTML = '';
  }

  function tvScreenEls() {
    return {
      live: U.$('#tvLive'), stand: U.$('#tvStandby'),
      poster: U.$('#tvRoomPoster'), tv: U.$('#retroTv')
    };
  }

  function playChannel(i) {
    var PL = MV.data.TV_PLAYLIST.list;
    var item = PL[i];
    if (!item) return;
    var e = tvScreenEls();
    if (!e.live) return;
    tvNow = i;
    if (MV.music) MV.music.pause();          // 오르골은 잠시 멈춤
    if (e.stand) e.stand.classList.add('hide');
    if (e.tv) { e.tv.classList.add('has-video', 'tv-on'); }
    if (e.poster) {
      e.poster.hidden = false;
      e.poster.style.backgroundImage = 'url(https://i.ytimg.com/vi/' + item.yt + '/hqdefault.jpg)';
      e.poster.innerHTML = '<span>▶</span>';
    }
    killPlayer();
    U.sfx.good();

    loadYt().then(function (YT) {
      if (!YT || !YT.Player) {
        if (e.poster) { e.poster.hidden = false; e.poster.innerHTML = '<span>⚠️</span>'; }
        U.toast('TV 신호를 못 잡았어요 · 잠시 뒤 다시 눌러 주세요', 2600);
        return;
      }
      var slot = U.$('#tvRoomPlayer');
      if (!slot) return;
      slot.innerHTML = '<div id="tvRoomPlayer"></div>';
      tvPlayer = new YT.Player('tvRoomPlayer', {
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
            if (ev.data === 1) {                  // 실제 재생 시작
              var p = U.$('#tvRoomPoster');
              if (p) p.hidden = true;
            }
            if (ev.data === 0) {                  // 끝나면 포스터로 복귀
              var p2 = U.$('#tvRoomPoster');
              if (p2) { p2.hidden = false; p2.innerHTML = '<span>▶</span>'; }
            }
          },
          onError: function (ev) {
            try { console.warn('[tv] yt error', ev.data); } catch (e2) {}
            var blocked = (ev.data === 101 || ev.data === 150);
            var p = U.$('#tvRoomPoster');
            if (p) {
              p.hidden = false;
              p.innerHTML = '<span>' + (blocked ? '🔒' : '⚠️') + '</span>';
            }
            U.toast(blocked
              ? '이 영상은 원본 채널에서만 재생돼요 · 다른 채널을 골라 주세요'
              : '영상을 틀지 못했어요 · 다른 채널을 골라 주세요', 3000);
            if (MV.music) MV.music.resume();
            tvNow = -1;
            var tv = U.$('#retroTv');
            if (tv) tv.classList.remove('tv-on', 'has-video');
          }
        }
      });
    });
  }

  function stopTv(silent) {
    killPlayer();
    tvNow = -1;
    var e = tvScreenEls();
    if (e.stand) e.stand.classList.remove('hide');
    if (e.poster) { e.poster.hidden = true; e.poster.style.backgroundImage = ''; }
    if (e.tv) e.tv.classList.remove('has-video', 'tv-on');
    if (MV.music) MV.music.resume();        // 오르골 다시
    if (!silent) U.toast('TV를 껐어요 📺');
  }

  function tvState() { return { i: tvNow, playing: !!tvPlayer }; }

  /* ---------- 홈 ---------- */
  function setHost(no) {
    if (hostNo !== no) stopTv(true);
    hostNo = no;    var h = S.house(no);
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

    if (!inited) setup();
    else applyCover(false);
    renderBook();
    renderTree();
    renderDecor();
    renderFrame();
    renderPosters();
    var cs = clockState();
    setClockHands(cs.h, cs.m);

    // 방 안 소심이 인형 (내 방이면 옷입히기, 이웃집이면 착장 구경)
    if (MV.sosimi && typeof MV.sosimi.mountCabin === 'function') {
      MV.sosimi.mountCabin(U.$('#cabinPlane'), hostNo, isMine());
    }

    // 이 집 주인이 고른 오르골 BGM
    var bgm = (h && h.bgm) || 'carol';
    MV.music.play(bgm);

    var hint = U.$('#cHint');
    hint.classList.remove('hide');
    setTimeout(function () { hint.classList.add('hide'); }, 7000);
  }

  MV.cabin = {
    setHost: setHost, setClock: setClock, setClockHands: setClockHands,
    clockState: clockState, renderBook: renderBook, renderTree: renderTree,
    isMine: isMine, isSpecial: isSpecial, applyCover: applyCover,
    openBook: openBook, closeBook: closeBook,
    renderDecor: renderDecor, renderFrame: renderFrame, frameFor: frameFor,
    renderPosters: renderPosters, postersFor: postersFor,
    playChannel: playChannel, stopTv: stopTv, tvState: tvState,
    get host() { return hostNo; }
  };
})(window, document);
