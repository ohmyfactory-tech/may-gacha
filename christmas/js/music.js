/* ============================================================
   메이마을 v2 — 오르골 BGM 엔진 (Web Audio 직접 연주)
   · data.js 의 BGM 악보를 읽어 뮤직박스 음색 + 부드러운 잔향으로 루프 연주
   · 인트로·마을 = 캐롤 메들리, 오두막 = 그 집 주인이 고른 곡
   ============================================================ */
(function (w) {
  'use strict';
  var MV = w.MV = w.MV || {};

  var NOTE_IDX = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function freq(name) {
    var m = /^([A-G])([#b]?)(-?\d)$/.exec(name);
    if (!m) return 0;
    var semi = NOTE_IDX[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
    var oct = parseInt(m[3], 10);
    var midi = (oct + 1) * 12 + semi;
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  var CHORDS = {
    C: ['C4', 'E4', 'G4'], D: ['D4', 'F#4', 'A4'], E: ['E4', 'G4', 'B4'],
    F: ['F4', 'A4', 'C5'], G: ['G4', 'B4', 'D5'], A: ['A4', 'C#5', 'E5'],
    B: ['B4', 'D#5', 'F#5'],
    Am: ['A3', 'C4', 'E4'], Bm: ['B3', 'D4', 'F#4'], Cm: ['C4', 'Eb4', 'G4'],
    Dm: ['D4', 'F4', 'A4'], Em: ['E4', 'G4', 'B4'], Fm: ['F4', 'Ab4', 'C5'],
    Gm: ['G4', 'Bb4', 'D5'],
    Bb: ['Bb3', 'D4', 'F4'], Eb: ['Eb4', 'G4', 'Bb4'], Ab: ['Ab3', 'C4', 'Eb4']
  };

  /* ---------- 오디오 그래프 ---------- */
  var VOL = 0.62;             // 마스터 볼륨 (폰 스피커에서도 들리는 크기)
  var ctx = null, master = null, verbSend = null, verb = null;
  var desired = null;         // 재생하고 싶은 트랙 id (제스처 전에도 기억)
  var playing = null;         // 현재 트랙 객체
  var timer = null, events = [], beats = 0, idx = 0, loopStart = 0, spb = 0.6;
  var fadeT = null, paused = false;

  function makeIR(seconds, decay) {
    var rate = ctx.sampleRate, len = Math.floor(rate * seconds);
    var buf = ctx.createBuffer(2, len, rate);
    for (var ch = 0; ch < 2; ch++) {
      var d = buf.getChannelData(ch);
      for (var i = 0; i < len; i++) {
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
      }
    }
    return buf;
  }

  /* iOS 16.4+ — 무음 스위치(매너모드) 무시하고 재생하려면 playback 세션 */
  function setPlaybackSession() {
    try { if (w.navigator && w.navigator.audioSession) w.navigator.audioSession.type = 'playback'; } catch (e) {}
  }

  function ensure() {
    setPlaybackSession();
    if (ctx) return ctx;
    var C = w.AudioContext || w.webkitAudioContext;
    if (!C) return null;
    try { ctx = new C(); } catch (e) { return null; }
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);

    verb = ctx.createConvolver();
    verb.buffer = makeIR(2.6, 2.6);
    var wet = ctx.createGain();
    wet.gain.value = 0.5;
    verb.connect(wet); wet.connect(master);
    verbSend = verb;
    return ctx;
  }

  function soundOn() {
    return !MV.util || MV.util.getSound() !== false;
  }

  /* ---------- 악보 파싱 ---------- */
  function build(track) {
    var mel = String(track.mel || '').trim().split(/\s+/);
    var ev = [], beat = 0;
    mel.forEach(function (tok) {
      var p = tok.split(':');
      var b = parseFloat(p[1]) || 1;
      if (p[0] !== '-') {
        ev.push({ beat: beat, f: freq(p[0]), gap: b, kind: 'mel', vol: 0.5 });
      }
      beat += b;
    });
    var total = Math.ceil(beat / 4) * 4;

    // 반주(아르페지오) — 한 마디에 코드 하나
    var bars = Math.round(total / 4);
    for (var i = 0; i < bars; i++) {
      var ch = CHORDS[track.chords[i % track.chords.length]] || CHORDS.C;
      var root = freq(ch[0]) / 2;
      ev.push({ beat: i * 4, f: root, gap: 2.2, kind: 'bass', vol: 0.3 });
      var pat = [0, 1, 2, 1];
      for (var k = 0; k < 4; k++) {
        ev.push({
          beat: i * 4 + k + 0.06,
          f: freq(ch[pat[k]]), gap: 1.1, kind: 'arp', vol: 0.13
        });
      }
    }
    ev.sort(function (a, b) { return a.beat - b.beat; });
    return { ev: ev, beats: total };
  }

  /* ---------- 음색 ---------- */
  function voice(ev, t0) {
    var f = ev.f;
    if (!f) return;
    var kind = ev.kind;
    var peak = (ev.vol == null ? 0.4 : ev.vol) * 0.5;
    var dur = kind === 'mel' ? 2.4 : kind === 'bass' ? 2.8 : 1.5;
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);

    var lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = kind === 'mel' ? 5200 : kind === 'bass' ? 900 : 2600;
    lp.Q.value = 0.4;

    var parts = kind === 'mel'
      ? [[1, 1], [2, 0.34], [3, 0.13], [4.05, 0.06], [5.4, 0.03]]
      : kind === 'bass' ? [[1, 1], [2, 0.18]] : [[1, 1], [2, 0.22], [3, 0.05]];

    parts.forEach(function (pt, i) {
      var o = ctx.createOscillator();
      o.type = kind === 'arp' ? 'triangle' : 'sine';
      o.frequency.value = f * pt[0];
      var pg = ctx.createGain();
      pg.gain.value = pt[1];
      o.connect(pg); pg.connect(lp);
      o.start(t0);
      o.stop(t0 + dur + 0.05);
    });
    lp.connect(g);
    g.connect(master);
    if (verbSend) {
      var s = ctx.createGain();
      s.gain.value = kind === 'mel' ? 0.5 : 0.22;
      g.connect(s); s.connect(verbSend);
    }
  }

  /* ---------- 스케줄러 ---------- */
  function tick() {
    if (!ctx || !playing || ctx.state !== 'running') return;
    var now = ctx.currentTime;
    var horizon = now + 1.1;
    var guard = 0;
    while (guard++ < 4000) {
      var ev = events[idx];
      if (!ev) break;
      var t = loopStart + ev.beat * spb;
      if (t > horizon) break;
      if (t > now - 0.03) voice(ev, t);
      idx++;
      if (idx >= events.length) {
        loopStart += beats * spb + 1.4;   // 한 바퀴 뒤 살짝 숨 고르기
        idx = 0;
      }
    }
  }

  function startLoop(restart) {
    if (!ensure()) return;
    var b = build(playing);
    events = b.ev; beats = b.beats;
    spb = 60 / (playing.bpm || 76);
    idx = 0;
    loopStart = ctx.currentTime + 0.25;
    if (!timer) timer = setInterval(tick, 120);
    tick();
  }

  function fadeTo(v, sec) {
    if (!master || !ctx) return;
    var t = ctx.currentTime;
    try {
      master.gain.cancelScheduledValues(t);
      master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), t);
      master.gain.linearRampToValueAtTime(v, t + (sec || 0.8));
    } catch (e) { master.gain.value = v; }
  }

  /* ---------- 공개 API ---------- */
  function startTrack(track) {
    if (!ctx) return;
    if (playing && playing.id === track.id) { fadeTo(VOL, 0.6); return; }
    playing = track;
    startLoop(true);
    fadeTo(VOL, 1.2);
  }

  function play(id) {
    desired = id;
    paused = false;
    if (!soundOn()) { stopNow(); return; }
    var track = MV.data.BGM[id] || MV.data.BGM.carol;
    if (!ensure()) return;
    if (ctx.state !== 'running') {
      /* iOS 는 resume() 이 Promise — 끝난 뒤에야 currentTime 이 흐른다.
         여기서 바로 return 하면 영영 재생되지 않으므로 콜백에서 이어서 시작한다. */
      var p = null;
      try { p = ctx.resume(); } catch (e) {}
      Promise.resolve(p).then(function () {
        if (!soundOn() || paused) return;
        if (desired !== track.id) return;
        startTrack(track);
      }).catch(function () {});
      return;
    }
    startTrack(track);
  }

  function stopNow() {
    playing = null;
    if (timer) { clearInterval(timer); timer = null; }
    fadeTo(0.0001, 0.35);
  }

  function stop() { desired = null; paused = false; stopNow(); }

  function dim(on) { if (playing) fadeTo(on ? 0.22 : VOL, 0.6); }

  /* 영상·TV 처럼 다른 소리를 들어야 할 때 : 오르곤만 잠시 멈춤 (기억은 유지) */
  function pause() {
    if (!playing) return;
    paused = true;
    stopNow();
  }
  /* TV 를 끄면 이어서 다시 연주 (음소거 상태면 침묵 유지) */
  function resume() {
    if (!paused) return;
    paused = false;
    if (!soundOn()) return;
    if (desired) play(desired);
  }

  function setEnabled(on) {
    if (!on) { stopNow(); return; }
    if (desired) play(desired);
  }

  /* 첫 제스처에서 iOS WebAudio 잠금 해제 — 제스처 '안에서' 무음 1샘플을 재생해야 확실히 풀린다 */
  function unlock() {
    if (!ensure()) return;
    setPlaybackSession();
    var p = null;
    try { p = ctx.resume(); } catch (e) {}
    try {
      var buf = ctx.createBuffer(1, 1, 22050);
      var src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      if (src.start) src.start(0);
    } catch (e) {}
    Promise.resolve(p).then(function () {
      if (soundOn() && desired && !paused) play(desired);
    }).catch(function () {});
  }

  MV.music = {
    play: play, stop: stop, dim: dim, unlock: unlock, pause: pause, resume: resume,
    setEnabled: setEnabled,
    current: function () { return playing ? playing.id : null; },
    desired: function () { return desired; },
    /* 검증용 — 디버그 화면에서 상태를 확인할 때 쓴다 */
    state: function () {
      return {
        ctx: ctx ? ctx.state : null,
        gain: master ? +master.gain.value.toFixed(3) : null,
        playing: playing ? playing.id : null,
        desired: desired, paused: paused
      };
    }
  };
})(window);
