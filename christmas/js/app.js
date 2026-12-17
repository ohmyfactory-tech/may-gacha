/* 메이마을 v2 — 부팅·화면 전환·17:29 타이머·잠금 */
(function (w, d) {
  'use strict';
  var MV = w.MV = w.MV || {};
  var U = MV.util, S = MV.store, C = MV.data.CONFIG;

  var villageReady = false, current = 'intro', sleighTimer = null;

  /* ---------- 시간대 분위기 (낮 / 노을·지훈시 / 밤) ---------- */
  function todMode() {
    var t = U.kstParts();
    if (t.h >= 7 && t.h < 17) return 'day';
    if (t.h === 17) return 'sunset';
    return 'night';
  }
  function applyTod() {
    var mode = todMode();
    d.body.setAttribute('data-tod', mode);
    return mode;
  }

  function show(id) {
    U.$$('.screen').forEach(function (s) { s.classList.toggle('on', s.id === id); });
    current = id;
  }

  function goVillage(focusMine) {
    if (U.isLocked()) { showLocked(); return; }
    if (MV.cabin && MV.cabin.stopTv) { try { MV.cabin.stopTv(true); } catch (e) {} }
    show('village');
    U.$('#snowfield').classList.remove('off');
    MV.music.play('carol');
    applyTod();
    var got = S.attend();
    if (MV.ui && MV.ui.syncCoins) MV.ui.syncCoins();
    if (got) setTimeout(function () { U.toast('오늘의 출석 ❄️ 눈송이 +' + got, 2400); }, 700);
    if (!villageReady) {
      // 레이아웃이 잡힌 뒤 초기화 (두 프레임 뒤 — display 직후 크기 0 방지)
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          try {
            MV.village.init();
            villageReady = true;
            setTimeout(function () { MV.village.centerTree(false); }, 60);
            if (focusMine) setTimeout(function () {
              var me = S.me(); if (me) MV.village.centerHome();
            }, 260);
          } catch (e) { console.error(e); }
        });
      });
    } else {
      MV.village.refresh();
      if (MV.village.pz) { MV.village.pz.resize(true); }
      MV.village.centerTree(false);
      if (focusMine) {
        var me = S.me();
        if (me) setTimeout(function () { MV.village.centerHome(); }, 120);
      }
    }
    U.Snow.start();
    U.Snow.fade(true);
  }

  function openCabin(no) {
    if (U.isLocked()) { showLocked(); return; }
    try { if (MV.music && MV.music.stop) MV.music.stop(); } catch (e) {}   // 오두막에서는 오르골 정지
    U.sfx.door();
    show('cabin');
    U.Snow.stop();
    requestAnimationFrame(function () { MV.cabin.setHost(no); });
  }

  /* ---------- 쇼핑타운 ---------- */
  function goTown() {
    if (U.isLocked()) { showLocked(); return; }
    if (MV.cabin && MV.cabin.stopTv) { try { MV.cabin.stopTv(true); } catch (e) {} }
    try { if (MV.music && MV.music.stop) MV.music.stop(); } catch (e2) {}
    show('town');
    U.Snow.stop();
    if (MV.town && MV.town.open) { try { MV.town.open(); } catch (e3) { console.error(e3); } }
  }

  function showLocked() {
    var l = U.$('#locked');
    l.classList.add('on');
    U.Snow.start();
    U.Snow.fade(true);
  }
  function hideLocked() {
    U.$('#locked').classList.remove('on');
    U.Snow.fade(true);
  }

  /* ---------- 17:29 썰매 타이머 ---------- */
  function sleighTick() {
    if (U.isLocked()) return;
    var t = U.kstParts();
    var today = t.y + '-' + ('0' + t.mo).slice(-2) + '-' + ('0' + t.d).slice(-2);
    var key = 'mayvillage.sleigh.' + today;
    if (t.h === C.SLEIGH_HOUR && t.mi === C.SLEIGH_MIN) {
      if (U.ls.get(key, false)) return;
      U.ls.set(key, true);
      if (current !== 'intro') {
        MV.village.flySleigh(false);
      } else {
        U.toast('🕔 지훈시!! 하늘을 봐요 🐶🛷', 3200);
      }
    }
    // 자정이 지나 잠금 시각이 되면 즉시 반영
    if (Date.now() >= C.LOCK_AT_UTC && !w.MV.adminUnlocked) showLocked();
  }

  /* ---------- v13 — 마을 배경 미리 받기 ----------
     인트로 화면이 뜬 직후 백그라운드에서 village_bg · tree_cut 을 미리 받아 둔다.
     (Threads 인앱처럼 느린 회선에서 마을 진입 직후 흰 화면이 오래 보이는 것을 막는다) */
  var preloaded = false;
  function preloadVillage() {
    if (preloaded) return;
    preloaded = true;
    ['assets/village_bg.webp', 'assets/tree_cut.webp'].forEach(function (src) {
      try {
        var im = new Image();
        im.decoding = 'async';
        im.src = src;
      } catch (e) {}
    });
  }

  /* ---------- 부팅 ---------- */
  function boot() {
    S.init().then(function () {
      MV.intro.init();
      if (MV.town && MV.town.init) MV.town.init();
      // 🧺 플리마켓 판매 정산 (미수령 판매 → 눈송이) — 조용히, 실패해도 무해
      setTimeout(function () { try { if (MV.market && MV.market.claim) MV.market.claim(); } catch (e) {} }, 1800);
      U.setSound(U.getSound());

      // 화면 전환 훅
      U.$('#btnAdminUnlock').onclick = function () {
        MV.admin.ask(function () {
          hideLocked();
          S.state.lockPreview = false;
          S.save();
          U.toast('관리자로 열었어요 🔑');
        });
      };
      var adm = U.$('#btnAdmin'); if (adm) {
        adm.onclick = function () { U.sfx.tap(); MV.admin.ask(); };
      }

      // 처음 화면
      if (S.state.lockPreview && !w.MV.adminUnlocked) {
        showLocked();
      } else {
        show('intro');
        U.Snow.start();
      }
      if (U.isLocked()) showLocked();

      applyTod();
      setInterval(applyTod, 60000);

      // 인트로가 자리 잡은 직후 — 마을 배경을 조용히 미리 받는다
      setTimeout(preloadVillage, 250);

      // 겨울밤 오르골 — 자동재생이 막히면 첫 터치에 시작
      MV.music.play('carol');

      sleighTimer = setInterval(sleighTick, 15000);
      sleighTick();

      // 창 크기 변화 시 스테이지 보정
      w.addEventListener('resize', function () {
        if (current === 'village' && MV.village.handleResize) MV.village.handleResize();
        else if (current === 'village' && MV.village.pz) MV.village.pz.resize(true);
        if (current === 'cabin' && MV.cabin.applyCover) MV.cabin.applyCover(true);
      });
      w.addEventListener('orientationchange', function () { setTimeout(function () { w.dispatchEvent(new Event('resize')); }, 350); });

      // iOS: 첫 터치에서 오디오 활성화
      d.addEventListener('pointerdown', function once() {
        try { U.sfx.tap(); } catch (e) {}
        try { MV.music.unlock(); } catch (e) {}
        d.removeEventListener('pointerdown', once);
      }, { once: true });
    }).catch(function (e) {
      console.error(e);
      U.toast('저장소를 열지 못했어요. 브라우저 설정을 확인해 주세요.');
    });
  }

  MV.app = {
    boot: boot, goVillage: goVillage, openCabin: openCabin, goTown: goTown,
    showLocked: showLocked, hideLocked: hideLocked, preloadVillage: preloadVillage,
    applyTod: applyTod, tod: todMode,
    get screen() { return current; }
  };

  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', boot);
  else boot();
})(window, document);
