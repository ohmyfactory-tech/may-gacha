/* 메이마을 v2 — 공용 유틸 */
(function (w, d) {
  'use strict';
  var MV = w.MV = w.MV || {};

  function $(s, r) { return (r || d).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || d).querySelectorAll(s)); }
  function el(tag, cls, html) {
    var e = d.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  /* ---------- 소리 ---------- */
  var actx = null, soundOn = true;
  try { soundOn = localStorage.getItem('mayvillage.sound') !== '0'; } catch (e) {}
  function ac() {
    if (!actx) {
      var C = w.AudioContext || w.webkitAudioContext;
      if (!C) return null;
      try { actx = new C(); } catch (e) { return null; }
    }
    if (actx.state === 'suspended') actx.resume();
    return actx;
  }
  function tone(freq, dur, type, vol, delay) {
    if (!soundOn) return;
    var c = ac(); if (!c) return;
    var t0 = c.currentTime + (delay || 0);
    var o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol == null ? 0.09 : vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(c.destination);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }
  var SFX = {
    tap: function () { tone(660, 0.08, 'triangle', 0.06); },
    pop: function () { tone(880, 0.1, 'sine', 0.07); tone(1180, 0.12, 'sine', 0.05, 0.05); },
    open: function () { tone(520, 0.16, 'sine', 0.06); tone(780, 0.2, 'sine', 0.05, 0.06); },
    error: function () { tone(200, 0.16, 'sawtooth', 0.05); },
    good: function () { [523, 659, 784, 1046].forEach(function (f, i) { tone(f, 0.22, 'triangle', 0.06, i * 0.08); }); },
    sparkle: function () { [1318, 1568, 2093].forEach(function (f, i) { tone(f, 0.18, 'sine', 0.045, i * 0.06); }); },
    bell: function () { tone(1046, 0.5, 'sine', 0.05); tone(1568, 0.5, 'sine', 0.03, 0.02); }
  };
  function setSound(on) {
    soundOn = !!on;
    try { localStorage.setItem('mayvillage.sound', on ? '1' : '0'); } catch (e) {}
    $$('#btnSoundV,#btnSoundC,#btnSoundI').forEach(function (b) { b.textContent = on ? '🔊' : '🔇'; });
    if (w.MV && w.MV.music) { try { w.MV.music.setEnabled(on); } catch (e2) {} }
  }
  function getSound() { return soundOn; }

  /* ---------- 토스트 / 버블 ---------- */
  var tTimer = null;
  function toast(msg, ms) {
    var t = $('#toast');
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(tTimer);
    tTimer = setTimeout(function () { t.classList.remove('on'); }, ms || 2100);
  }
  function bubble(msg, x, y, ms) {
    var b = $('#bubble');
    b.textContent = msg;
    b.classList.add('on');
    if (x != null) {
      var r = b.getBoundingClientRect();
      var left = clamp(x - r.width / 2, 10, w.innerWidth - r.width - 10);
      var top = clamp(y - r.height - 16, 70, w.innerHeight - 60);
      b.style.left = left + 'px'; b.style.top = top + 'px';
    }
    setTimeout(function () { b.classList.remove('on'); }, ms || 2400);
  }
  function hearts(x, y, n) {
    n = n || 6;
    for (var i = 0; i < n; i++) {
      var s = el('div', 'heartfx', ['💖', '💛', '✨', '❄️', '🎄'][i % 5]);
      s.style.left = (x + (Math.random() * 70 - 35)) + 'px';
      s.style.top = (y + (Math.random() * 30 - 15)) + 'px';
      s.style.animationDelay = (Math.random() * 0.25) + 's';
      d.body.appendChild(s);
      (function (node) { setTimeout(function () { node.remove(); }, 1800); })(s);
    }
  }

  /* ---------- 시간 ---------- */
  var KST_OFF = 9 * 3600 * 1000;
  function kstDate() { return new Date(Date.now() + KST_OFF); } // getUTC*로 KST 값 읽기
  function kstParts() {
    var x = kstDate();
    return { y: x.getUTCFullYear(), mo: x.getUTCMonth() + 1, d: x.getUTCDate(), h: x.getUTCHours(), mi: x.getUTCMinutes(), s: x.getUTCSeconds() };
  }
  function isLocked() {
    if (w.MV.adminUnlocked) return false;
    return Date.now() >= MV.data.CONFIG.LOCK_AT_UTC;
  }

  /* ---------- 문자열 ---------- */
  function norm(s) {
    return String(s || '').toLowerCase()
      .replace(/[\s\-_.·・,，、'"“”‘’()\[\]{}:;!?~]/g, '');
  }
  function titleMatches(input) {
    var v = norm(input);
    if (v.length < 2) return false;
    return MV.data.TITLES.some(function (t) {
      var a = norm(t);
      if (a === v) return true;
      if (v.length >= 3 && a.indexOf(v) === 0) return true;
      if (v.indexOf(a) === 0 && a.length >= 4) return true;
      return false;
    });
  }

  /* 입주 퀴즈 — 입력값을 박지훈 출연작 1편으로 돌려준다 (없으면 null)
     MV.data.QUIZ_WORKS 의 keys 로 매칭: 정확 일치 → 앞부분 변형 일치 순서
     ’클래스’는 ’class’ 로 보고, 공백·대소문자·가운뎃점은 norm() 이 지운다. */
  function workKey(s) {
    return norm(s).replace(/클래스/g, 'class');
  }
  function quizWork(input) {
    var v = workKey(input);
    if (v.length < 2) return null;
    var works = MV.data.QUIZ_WORKS || [];
    var i, j, k;
    // 1) 별명·제목 정확 일치 (예: 약영2, 멀푸봄, 강성재)
    for (i = 0; i < works.length; i++) {
      for (j = 0; j < works[i].keys.length; j++) {
        if (workKey(works[i].keys[j]) === v) return works[i];
      }
    }
    // 2) 입력이 정답 키의 앞부분 (예: ’약한영웅클래스’ → 약한영웅class1)
    if (v.length >= 3) {
      for (i = 0; i < works.length; i++) {
        for (j = 0; j < works[i].keys.length; j++) {
          k = workKey(works[i].keys[j]);
          if (k.length >= 4 && k.indexOf(v) === 0) return works[i];
        }
      }
    }
    // 3) 입력이 키로 시작 (예: ’왕과사는남자더시리즈’ → 왕과 사는 남자)
    for (i = 0; i < works.length; i++) {
      for (j = 0; j < works[i].keys.length; j++) {
        k = workKey(works[i].keys[j]);
        if (k.length >= 4 && v.indexOf(k) === 0) return works[i];
      }
    }
    return null;
  }
  function pad3(n) { return ('00' + n).slice(-3); }
  function fmtNo(n) { return 'No. ' + pad3(n); }
  function fmtDate(ts) {
    var x = new Date(ts + KST_OFF);
    return x.getUTCFullYear() + '.' + ('0' + (x.getUTCMonth() + 1)).slice(-2) + '.' + ('0' + x.getUTCDate()).slice(-2);
  }

  /* ---------- 해시 ---------- */
  function sha256(str) {
    if (!(w.crypto && w.crypto.subtle)) {
      // crypto.subtle 없을 때(비보안 컨텍스트) 간단 폴백
      var h = 0x811c9dc5;
      for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = (h * 0x01000193) >>> 0; }
      return Promise.resolve('fnv:' + h.toString(16));
    }
    var buf = new TextEncoder().encode(str);
    return w.crypto.subtle.digest('SHA-256', buf).then(function (b) {
      return Array.prototype.map.call(new Uint8Array(b), function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
    });
  }

  /* ---------- 이미지 압축 ---------- */
  function compressImage(file, opt) {
    opt = opt || {};
    var maxW = opt.w || 256, maxH = opt.h || 256, q = opt.q || 0.72;
    var mime = opt.type || 'image/jpeg';
    return new Promise(function (resolve, reject) {
      if (!file || !/^image\//.test(file.type)) return reject(new Error('이미지 파일이 아니에요'));
      var fr = new FileReader();
      fr.onerror = function () { reject(new Error('파일을 읽지 못했어요')); };
      fr.onload = function () {
        var img = new Image();
        img.onerror = function () { reject(new Error('이미지를 열지 못했어요')); };
        img.onload = function () {
          var iw = img.width, ih = img.height;
          var scale = Math.max(maxW / iw, maxH / ih); // cover crop
          var cw = Math.round(iw * scale), ch = Math.round(ih * scale);
          var cv = d.createElement('canvas');
          cv.width = maxW; cv.height = maxH;
          var cx = cv.getContext('2d');
          cx.imageSmoothingQuality = 'high';
          cx.drawImage(img, (maxW - cw) / 2, (maxH - ch) / 2, cw, ch);
          // WebP 를 요청했는데 브라우저가 못 만들면 JPEG 로 대체
          var url = cv.toDataURL(mime, q);
          if (mime !== 'image/jpeg' && url.indexOf('data:' + mime) !== 0) url = cv.toDataURL('image/jpeg', q);
          resolve({ dataURL: url, w: maxW, h: maxH, mime: url.slice(5, url.indexOf(';')) });
        };
        img.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  }
  function dataURLSize(u) { return Math.round((u.length - u.indexOf(',') - 1) * 0.75); }

  /* ---------- localStorage 래퍼 ---------- */
  var ls = {
    get: function (k, def) {
      try { var v = localStorage.getItem(k); return v == null ? def : JSON.parse(v); } catch (e) { return def; }
    },
    set: function (k, v) {
      try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; }
    },
    del: function (k) { try { localStorage.removeItem(k); } catch (e) {} }
  };

  /* ---------- 눈 ---------- */
  var Snow = (function () {
    var cv, ctx, flakes = [], raf = null, running = false, W = 0, H = 0;
    function resize() {
      if (!cv) return;
      var dpr = Math.min(w.devicePixelRatio || 1, 2);
      W = cv.clientWidth; H = cv.clientHeight;
      cv.width = W * dpr; cv.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function make() {
      flakes = [];
      var n = Math.round(clamp(W * H / 14000, 30, 90));
      for (var i = 0; i < n; i++) {
        flakes.push({
          x: Math.random() * W, y: Math.random() * H,
          r: 0.8 + Math.random() * 1.9, s: 0.25 + Math.random() * 0.85,
          d: (Math.random() - 0.5) * 0.5, o: 0.28 + Math.random() * 0.5,
          p: Math.random() * Math.PI * 2
        });
      }
    }
    function tick() {
      if (!running) return;
      ctx.clearRect(0, 0, W, H);
      for (var i = 0; i < flakes.length; i++) {
        var f = flakes[i];
        f.p += 0.01;
        f.y += f.s; f.x += f.d + Math.sin(f.p) * 0.25;
        if (f.y > H + 6) { f.y = -8; f.x = Math.random() * W; }
        if (f.x < -8) f.x = W + 8; else if (f.x > W + 8) f.x = -8;
        ctx.beginPath();
        ctx.fillStyle = 'rgba(255,255,255,' + f.o + ')';
        ctx.arc(f.x, f.y, f.r, 0, 6.2832);
        ctx.fill();
      }
      raf = requestAnimationFrame(tick);
    }
    return {
      start: function () {
        cv = cv || $('#snowfield');
        if (!cv) return;
        ctx = cv.getContext('2d');
        resize();
        if (!flakes.length) make();
        if (!running) { running = true; tick(); }
        cv.classList.remove('off');
      },
      stop: function () { running = false; if (raf) cancelAnimationFrame(raf); raf = null; if (cv) cv.classList.add('off'); },
      fade: function (on) { if (cv) cv.classList.toggle('off', !on); },
      resize: function () { resize(); make(); }
    };
  })();

  w.addEventListener('resize', function () { if (!$('#snowfield').classList.contains('off')) Snow.resize(); });

  MV.util = {
    $: $, $$: $$, el: el, esc: esc, clamp: clamp,
    toast: toast, bubble: bubble, hearts: hearts,
    sfx: SFX, setSound: setSound, getSound: getSound,
    kstDate: kstDate, kstParts: kstParts, isLocked: isLocked,
    norm: norm, titleMatches: titleMatches, quizWork: quizWork, fmtNo: fmtNo, pad3: pad3, fmtDate: fmtDate,
    sha256: sha256, compressImage: compressImage, dataURLSize: dataURLSize,
    ls: ls, Snow: Snow
  };
})(window, document);
