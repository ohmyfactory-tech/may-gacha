/* 메이마을 — 아기자기 효과음 엔진 (Web Audio · 외부 음원 파일 없음)
   · MV.sfx 로 노출하고, 기존 코드가 쓰던 MV.util.sfx 자리에도 그대로 꽂는다.
   · 상단 🔊/🔇 음소거 상태(MV.util.getSound)를 그대로 존중한다.
   사용: MV.sfx.tap() / door() / poster() / book() / swap() / sosimi() / coin() ... */
(function (w) {
  'use strict';
  var MV = w.MV = w.MV || {};

  var actx = null, master = null;

  function muteOn() {
    try {
      if (MV.util && typeof MV.util.getSound === 'function') return !MV.util.getSound();
    } catch (e) {}
    try { return w.localStorage.getItem('mayvillage.sound') === '0'; } catch (e2) {}
    return false;
  }

  function ac() {
    if (!actx) {
      var C = w.AudioContext || w.webkitAudioContext;
      if (!C) return null;
      try { actx = new C(); } catch (e) { return null; }
      try {
        master = actx.createGain();
        master.gain.value = 0.9;
        master.connect(actx.destination);
      } catch (e3) { master = null; }
    }
    if (actx.state === 'suspended') { try { actx.resume(); } catch (e4) {} }
    return actx;
  }

  function out(c) { return master || c.destination; }

  /* 단음 — 살짝 미끄러지는 글라이드까지 지원 */
  function tone(freq, dur, type, vol, delay, glideTo) {
    if (muteOn()) return;
    var c = ac(); if (!c) return;
    var t0 = c.currentTime + (delay || 0);
    var o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t0);
    if (glideTo) o.frequency.exponentialRampToValueAtTime(Math.max(40, glideTo), t0 + dur);
    var v = vol == null ? 0.07 : vol;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(v, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(out(c));
    o.start(t0); o.stop(t0 + dur + 0.03);
  }

  /* 짧은 소음 — 종이·문·나뭇결 느낌 */
  function noise(dur, vol, freq, delay, q) {
    if (muteOn()) return;
    var c = ac(); if (!c) return;
    var t0 = c.currentTime + (delay || 0);
    var len = Math.max(1, Math.floor(c.sampleRate * dur));
    var buf = c.createBuffer(1, len, c.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = c.createBufferSource(); src.buffer = buf;
    var bp = c.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = freq || 1200; bp.Q.value = q == null ? 0.9 : q;
    var g = c.createGain();
    g.gain.setValueAtTime(vol == null ? 0.09 : vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(bp); bp.connect(g); g.connect(out(c));
    src.start(t0); src.stop(t0 + dur + 0.02);
  }

  function seq(notes, type, vol, gap, len) {
    notes.forEach(function (f, i) { tone(f, len || 0.16, type || 'triangle', vol, i * (gap || 0.07)); });
  }

  var SFX = {
    /* 기본 버튼 */
    tap: function () { tone(720, 0.055, 'triangle', 0.05); tone(1080, 0.05, 'sine', 0.03, 0.02); },
    /* 모달 열기 / 닫기 */
    open: function () { tone(520, 0.10, 'sine', 0.055); tone(784, 0.14, 'sine', 0.045, 0.06); },
    close: function () { tone(600, 0.10, 'sine', 0.045); tone(392, 0.13, 'sine', 0.04, 0.05); },
    /* 통통 튀는 짧은 팝 */
    pop: function () { tone(880, 0.09, 'sine', 0.07); tone(1180, 0.11, 'sine', 0.05, 0.05, 1560); },
    /* 방문(오두막) 들어가기 — 문 삐걱 + 종 */
    door: function () {
      noise(0.22, 0.05, 620, 0, 0.6);
      tone(300, 0.26, 'triangle', 0.05, 0.02, 420);
      tone(1046, 0.22, 'sine', 0.035, 0.24);
    },
    /* 포스터 붙이기 — 종이 바스락 + 톡 */
    poster: function () {
      noise(0.13, 0.10, 2400, 0, 1.4);
      noise(0.09, 0.07, 1500, 0.08, 1.1);
      tone(880, 0.07, 'triangle', 0.045, 0.10);
    },
    /* 팝업북 — 책장 넘김 + 반짝 */
    book: function () {
      noise(0.16, 0.09, 1800, 0, 0.8);
      tone(660, 0.10, 'sine', 0.04, 0.06);
      tone(1320, 0.16, 'sine', 0.03, 0.12);
    },
    /* 가구 자리 바꾸기 — 통통 튀는 두 음 */
    swap: function () {
      tone(392, 0.09, 'square', 0.035);
      tone(523, 0.11, 'square', 0.033, 0.07);
      noise(0.07, 0.05, 900, 0.02, 0.9);
    },
    /* 소심이 터치 — 애교 있는 삑삑 */
    sosimi: function () {
      tone(1046, 0.07, 'sine', 0.05);
      tone(1568, 0.08, 'sine', 0.045, 0.07);
      tone(1318, 0.10, 'sine', 0.04, 0.15);
    },
    /* 보상 / 성공 */
    good: function () { seq([523, 659, 784, 1046], 'triangle', 0.055, 0.075, 0.2); },
    sparkle: function () { seq([1318, 1568, 2093, 2637], 'sine', 0.04, 0.055, 0.16); },
    coin: function () { tone(1568, 0.07, 'triangle', 0.05); tone(2093, 0.12, 'triangle', 0.04, 0.06); },
    bell: function () { tone(1046, 0.5, 'sine', 0.045); tone(1568, 0.45, 'sine', 0.028, 0.02); },
    /* 실패 / 막힘 */
    error: function () { tone(220, 0.13, 'sawtooth', 0.04); tone(176, 0.16, 'sawtooth', 0.035, 0.1); },
    /* 눈송이 */
    snow: function () { noise(0.2, 0.05, 3000, 0, 0.5); },
    /* 🪄 마법 연성 — 신비로운 상승 아르페지오 + 보글거림 */
    magic: function () {
      var notes = [392, 523, 659, 784, 988, 1175, 1568];
      notes.forEach(function (f, i) {
        tone(f, 0.55, 'sine', 0.05, i * 0.13);
        tone(f * 2, 0.32, 'triangle', 0.018, i * 0.13 + 0.03);
      });
      noise(0.65, 0.045, 2400, 0.1, 0.7);
      noise(0.5, 0.04, 900, 0.5, 0.6);
    },
    /* 🪄 연성 완성 — 반짝 팡파르 */
    magicDone: function () {
      seq([784, 988, 1175, 1568, 1976], 'triangle', 0.06, 0.075, 0.28);
      seq([1046, 1318, 1568], 'sine', 0.045, 0.09, 0.45);
      tone(2093, 0.5, 'sine', 0.03, 0.42);
      noise(0.3, 0.05, 3200, 0.36, 0.8);
    },

    /* ✂️ 잡지 분철 — 책장 넘김 */
    flip: function () {
      noise(0.16, 0.10, 2100, 0, 0.7);
      noise(0.11, 0.06, 1300, 0.07, 0.9);
      tone(620, 0.08, 'sine', 0.03, 0.04, 480);
    },
    /* ✂️ 드라이기 온풍 (누르고 있는 동안 계속) */
    dryer: function (sec) {
      var t = Math.max(0.25, Math.min(2.2, sec || 0.9));
      noise(t, 0.055, 760, 0, 0.5);
      noise(t * 0.9, 0.035, 1500, 0.04, 0.7);
      tone(150, t, 'sawtooth', 0.018, 0, 210);
    },
    /* ✂️ 깔끔하게 뜯김 (성공) */
    tearOk: function () {
      noise(0.10, 0.07, 2600, 0, 1.2);
      noise(0.22, 0.09, 1700, 0.06, 0.8);
      noise(0.09, 0.05, 900, 0.2, 0.9);
      seq([1175, 1568], 'triangle', 0.04, 0.08, 0.16);
    },
    /* ✂️ 찢어짐 (실패) — 지그재그로 쭉 */
    tearRip: function () {
      noise(0.16, 0.12, 900, 0, 0.5);
      noise(0.26, 0.10, 1400, 0.05, 0.4);
      tone(240, 0.28, 'sawtooth', 0.045, 0.04, 120);
      tone(150, 0.3, 'square', 0.03, 0.16, 90);
    }
  };

  MV.sfx = SFX;
  /* 기존 코드(U.sfx.tap 등)가 그대로 새 소리를 쓰도록 갈아끼운다 */
  if (MV.util) MV.util.sfx = SFX;
})(window);
