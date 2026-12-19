/* 메이마을 v8 — 쇼핑타운 (보이스 키링 · 응원봉 · 잡지 · 지훈 마법사집)
   ------------------------------------------------------------------
   · 마을/내 방에서 🛍️ 쇼핑타운으로 들어와 눈송이 코인으로 굿즈를 산다
   · 산 굿즈는 내 방 '지훈존' 정면 3×3 진열대에 진열할 수 있다
   · 진열 상태(shelf)와 연성 아이템(custom)은 cabin_state 로 공유된다
   · 지훈 마법사집: 사진 한 장을 캔버스로 다듬어 나만의 굿즈로 연성
     (배경 투명 제거 · 둥근 스티커 · 폴라로이드 / 128×128 WebP 10~20KB)
   ------------------------------------------------------------------ */
(function (w, d) {
  'use strict';
  var MV = w.MV = w.MV || {};
  var U = MV.util, S = MV.store;

  /* ================================================================
     카탈로그
     ================================================================ */
  function shops() { return (MV.data.TOWN && MV.data.TOWN.shops) || []; }
  function shop(id) {
    var L = shops();
    for (var i = 0; i < L.length; i++) if (L[i].id === id) return L[i];
    return null;
  }
  function customAsItem(c) {
    return {
      id: c.id, n: c.n, kind: 'custom', frame: c.frame || 'clean',
      img: c.img, e: '✨', d: '내가 연성한 굿즈', mk: c.mk || '기타', custom: true
    };
  }
  function item(id, customs) {
    if (!id) return null;
    // 📸 v13 — 포카 상점 보유 포카 (진열대에는 'poca:<id>' 로 저장)
    if (typeof id === 'string' && id.indexOf('poca:') === 0) {
      return (MV.poca && MV.poca.shelfItem) ? MV.poca.shelfItem(id) : null;
    }
    var L = shops();
    for (var i = 0; i < L.length; i++) {
      var its = L[i].items || [];
      for (var j = 0; j < its.length; j++) if (its[j].id === id) return its[j];
    }
    customs = customs || (S.customItems ? S.customItems() : []);
    for (var k = 0; k < customs.length; k++) if (customs[k].id === id) return customAsItem(customs[k]);
    return null;
  }
  function allShopItems() {
    var out = [];
    shops().forEach(function (s) { (s.items || []).forEach(function (i) { out.push(i); }); });
    return out;
  }
  function stickColor(state) {
    var cols = MV.data.STICK_COLORS || [];
    var id = (state && state.color) || 'green';
    for (var i = 0; i < cols.length; i++) if (cols[i].id === id) return cols[i];
    return cols[0] || { id: 'green', n: '초록', c: '#6EC574' };
  }

  /* ================================================================
     아이템 그리기 (진열대 · 상점 · 모달 공용)
     ================================================================ */
  function itemHTML(it, ctx) {
    ctx = ctx || {};
    if (!it) return '';
    if (it.kind === 'stick') {
      var st = (ctx.stick !== undefined ? ctx.stick : (S.stickOf ? S.stickOf(ctx.host) : null)) || { on: true, blink: false, color: 'green' };
      return stickHTML(st, ctx.compact ? ' compact' : '');
    }
    if (it.kind === 'mag') {
      var cv = it.cover || {};
      return '<span class="si si-mag">' +
        '<span class="si-mag-cover" style="--mc:' + (cv.tone || '#2f5b46') + '">' +
          (cv.img ? '<img src="' + U.esc(cv.img) + '" alt="">' : '') +
          '<span class="si-mag-t">' + U.esc(cv.title || 'MAY') + '</span>' +
          '<span class="si-mag-s">' + U.esc(cv.sub || '') + '</span>' +
        '</span></span>';
    }
    if (it.kind === 'custom') {
      return '<span class="si si-custom si-cf-' + U.esc(it.frame || 'clean') + '">' +
        '<img src="' + U.esc(it.img || '') + '" alt="' + U.esc(it.n || '연성 굿즈') + '">' +
        '<span class="si-spark">✨</span></span>';
    }
    /* 📸 포카 상점 포카 */
    if (it.kind === 'poca') {
      return '<span class="si si-poca"><img src="' + U.esc(it.img || '') + '" alt="' + U.esc(it.n || '포카') + '"></span>';
    }
    /* 보이스 키링 */
    return '<span class="si si-keyring" style="--kc:' + (it.color || '#a824c8') + '">' +
      (it.img ? '<img src="' + U.esc(it.img) + '" alt="' + U.esc(it.n) + '">' : '<span class="si-emo">' + (it.e || '📺') + '</span>') +
      '<span class="si-voice">🎤</span></span>';
  }

  /* 응원봉 — 상태(켜짐/깜빡임/색)에 따라 빛난다 */
  function stickHTML(st, cls) {
    st = st || {};
    var col = stickColor(st);
    var on = st.on !== false;
    var classes = 'si si-stick' + (on ? ' on' : ' off') + (st.blink && on ? ' blink' : '') + (cls || '');
    return '<span class="' + classes + '" style="--sc:' + col.c + '" data-stick-color="' + col.id + '">' +
      '<span class="sk-halo"></span>' +
      '<span class="sk-head"></span>' +
      '<span class="sk-neck"></span>' +
      '<span class="sk-body"></span>' +
      '<span class="sk-ring"></span></span>';
  }

  /* ================================================================
     쇼핑타운 화면
     ================================================================ */
  function syncCoins() {
    var n = S.coins ? S.coins() : 0;
    var a = U.$('#townCoinN'); if (a) a.textContent = n;
    var b = U.$('#coinN'); if (b) b.textContent = n;
  }

  /* ================================================================
     크리스마스 쇼핑마을 — 눈 내리는 상점가 거리 (지도 파노라마)
     ================================================================ */
  var MAP_W = 1560;
  /* v17 — 상점 7곳 외부 디자인: 3D 클레이 투명 WebP (assets/shops/shop-*.webp)
     이름표(말풍선)는 기존 .bld-sign 그대로 건물 위에 띄운다. */
  var SHOP_PHOTO = {
    voice: 'shop-voice-keyring', stick: 'shop-lightstick', mag: 'shop-magazine-bookstore',
    magic: 'shop-wizard-house', market: 'shop-flea-market', deco: 'shop-sosim-deco', poca: 'shop-photocard'
  };
  function shopPhoto(id) {
    var n = SHOP_PHOTO[id]; if (!n) return '';
    return '<img class="bld-img" src="assets/shops/' + n + '.webp" alt="" draggable="false" decoding="async">';
  }
  var BLD = {
    voice:  { left: 18,   w: 190, h: 296, glow: 'rgba(255,150,220,.42)', sub: '구경하기' },
    stick:  { left: 214,  w: 190, h: 274, glow: 'rgba(140,240,200,.38)', sub: '구경하기' },
    mag:    { left: 556,  w: 190, h: 230, glow: 'rgba(255,205,120,.42)', sub: '구경하기' },
    magic:  { left: 752,  w: 190, h: 246, glow: 'rgba(170,120,255,.5)',  sub: '마법 솥 열기' },
    market: { left: 948,  w: 190, h: 220, glow: 'rgba(255,160,190,.4)',  sub: '구경하기' },
    deco:   { left: 1144, w: 190, h: 230, glow: 'rgba(255,170,190,.42)', sub: '꾸미기' },
    poca:   { left: 1352, w: 190, h: 230, glow: 'rgba(150,205,255,.46)', sub: '뽑기 · 도감' }
  };
  var BLD_ORDER = ['voice', 'stick', 'mag', 'magic', 'market', 'deco', 'poca'];

  function starPts(cx, cy, R, r) {
    var p = [];
    for (var i = 0; i < 10; i++) {
      var a = -Math.PI / 2 + i * Math.PI / 5;
      var rr = (i % 2) ? (r || R * 0.46) : R;
      p.push((cx + Math.cos(a) * rr).toFixed(1) + ',' + (cy + Math.sin(a) * rr).toFixed(1));
    }
    return p.join(' ');
  }
  function starSVG(cx, cy, R, fill, cls, glow) {
    return (glow ? '<circle cx="' + cx + '" cy="' + cy + '" r="' + (R + 9) + '" fill="' + fill + '" opacity=".22"' + (cls ? ' class="' + cls + ' g"' : '') + '/>' : '') +
      '<polygon points="' + starPts(cx, cy, R, R * 0.46) + '" fill="' + fill + '" stroke="#fff8dc" stroke-width="' + (R > 13 ? 2 : 1.3) + '" stroke-linejoin="round"' + (cls ? ' class="' + cls + '"' : '') + '/>';
  }

  /* ---------- 배경 파노라마 (하늘·달·언덕·소나무·눈길·벽돌길·광장·분수·가로등·전구줄) ---------- */
  function backdropSVG() {
    var st = '', sd = 11;
    function rnd() { sd = (sd * 9301 + 49297) % 233280; return sd / 233280; }
    for (var i = 0; i < 120; i++) {
      var x = (rnd() * 1350).toFixed(0), y = (rnd() * 330).toFixed(0);
      var r = (0.6 + rnd() * 1.7).toFixed(1), o = (0.28 + rnd() * 0.62).toFixed(2);
      st += '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="#fff8e6" opacity="' + o + '"/>';
    }
    // 전구줄 (현수막) — 왼쪽 반 / 오른쪽 반
    var bulbs = '', cols = ['#ffd479', '#ff9ac9', '#8ff0c0', '#a9c7ff', '#ffe6a8'];
    for (var k = 1; k <= 9; k++) {
      var t = k / 10, qx = (1 - t) * (1 - t) * 0 + 2 * (1 - t) * t * 337.5 + t * t * 675;
      var qy = (1 - t) * (1 - t) * 248 + 2 * (1 - t) * t * 322 + t * t * 250;
      var c1 = cols[k % 5];
      bulbs += '<circle cx="' + qx.toFixed(0) + '" cy="' + (qy + 6).toFixed(0) + '" r="4.4" fill="' + c1 + '" class="tb-bulb" style="animation-delay:-' + (k * 0.3).toFixed(1) + 's"/>' +
               '<circle cx="' + (675 + qx).toFixed(0) + '" cy="' + (qy + 6).toFixed(0) + '" r="4.4" fill="' + cols[(k + 2) % 5] + '" class="tb-bulb" style="animation-delay:-' + (k * 0.4).toFixed(1) + 's"/>';
    }
    // 먼 마을 불빛 창문
    var far = '';
    var fx = [40, 96, 152, 282, 336, 392, 592, 640, 700, 782, 838, 892, 1000, 1052, 1112, 1218, 1276, 1322];
    fx.forEach(function (px, idx) {
      var hy = 428 + (idx % 3) * 3, hh = 20 + (idx % 2) * 6;
      far += '<rect x="' + px + '" y="' + (hy - hh) + '" width="22" height="' + hh + '" rx="3" fill="#1a2a4e"/>' +
             '<path d="M' + (px - 4) + ' ' + (hy - hh) + ' l15 -11 l15 11 z" fill="#e8f0ff" opacity=".85"/>' +
             '<rect x="' + (px + 5) + '" y="' + (hy - hh + 8) + '" width="5" height="6" rx="1" fill="#ffd479" class="tb-bulb" style="animation-delay:-' + (idx * 0.37).toFixed(1) + 's"/>' +
             '<rect x="' + (px + 13) + '" y="' + (hy - hh + 8) + '" width="5" height="6" rx="1" fill="#ffcf6a" opacity=".9"/>';
    });
    // 소나무
    var pines = '';
    var px = [[60, 436, .62], [142, 432, .46], [236, 442, .38], [332, 438, .44], [402, 445, .33], [580, 440, .4], [634, 447, .3], [716, 442, .4], [800, 445, .32], [918, 442, .4], [986, 448, .3], [1120, 445, .34], [1210, 442, .4], [1300, 442, .5], [1336, 448, .36]];
    px.forEach(function (p) { pines += '<use href="#tbPine" transform="translate(' + p[0] + ' ' + p[1] + ') scale(' + p[2] + ')"/>'; });
    // 가로등
    var lamps = '';
    [420, 552, 748, 944, 1142, 216].forEach(function (lx) { lamps += '<use href="#tbLampG" transform="translate(' + lx + ' 574) scale(.92)"/>'; });
    // 벽돌길 위 눈 뭉이
    var snowBits = '';
    for (var s2 = 0; s2 < 26; s2++) {
      var sx = (rnd() * 1340).toFixed(0), sy = (525 + rnd() * 62).toFixed(0);
      snowBits += '<ellipse cx="' + sx + '" cy="' + sy + '" rx="' + (8 + rnd() * 22).toFixed(0) + '" ry="' + (2.6 + rnd() * 4).toFixed(1) + '" fill="#f4f8ff" opacity="' + (0.25 + rnd() * 0.45).toFixed(2) + '"/>';
    }
    return `
<svg class="town-backdrop" viewBox="0 0 1350 640" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
 <defs>
  <linearGradient id="tbSky" x1="0" y1="0" x2="0" y2="1">
   <stop offset="0" stop-color="#060d20"/><stop offset="30%" stop-color="#101c42"/>
   <stop offset="56%" stop-color="#272757"/><stop offset="76%" stop-color="#4c3a61"/>
   <stop offset="100%" stop-color="#6d4e63"/>
  </linearGradient>
  <radialGradient id="tbMoonG" cx="50%" cy="50%" r="50%">
   <stop offset="0" stop-color="#fff3c8" stop-opacity=".6"/><stop offset="42%" stop-color="#ffe2a0" stop-opacity=".16"/><stop offset="100%" stop-color="#ffe2a0" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="tbLampG2" cx="50%" cy="50%" r="50%">
   <stop offset="0" stop-color="#ffe6a8" stop-opacity=".7"/><stop offset="38%" stop-color="#ffc76b" stop-opacity=".26"/><stop offset="100%" stop-color="#ffb347" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="tbSnow" x1="0" y1="0" x2="0" y2="1">
   <stop offset="0" stop-color="#eaf2ff"/><stop offset="55%" stop-color="#c7d6ef"/><stop offset="100%" stop-color="#9db2d4"/>
  </linearGradient>
  <linearGradient id="tbRoad" x1="0" y1="0" x2="0" y2="1">
   <stop offset="0" stop-color="#9a5240"/><stop offset="100%" stop-color="#6f3832"/>
  </linearGradient>
  <pattern id="tbBrick" width="54" height="26" patternUnits="userSpaceOnUse">
   <rect x="1" y="1" width="24" height="10" rx="3" fill="#d0836a" opacity=".5"/>
   <rect x="28" y="1" width="24" height="10" rx="3" fill="#bd6e56" opacity=".45"/>
   <rect x="-12" y="14" width="24" height="10" rx="3" fill="#bd6e56" opacity=".45"/>
   <rect x="15" y="14" width="24" height="10" rx="3" fill="#d0836a" opacity=".5"/>
   <rect x="42" y="14" width="24" height="10" rx="3" fill="#aa5a46" opacity=".45"/>
  </pattern>
  <radialGradient id="tbFountG" cx="50%" cy="50%" r="50%">
   <stop offset="0" stop-color="#fff1c4" stop-opacity=".75"/><stop offset="45%" stop-color="#ffd98a" stop-opacity=".22"/><stop offset="100%" stop-color="#ffd98a" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="tbPlazaG" cx="50%" cy="50%" r="50%">
   <stop offset="0" stop-color="#ffdca0" stop-opacity=".34"/><stop offset="100%" stop-color="#ffdca0" stop-opacity="0"/>
  </radialGradient>
  <g id="tbPine">
   <path d="M0 -72 L-22 -36 H-12 L-32 0 H-18 L-40 38 H40 L18 0 H32 L12 -36 H22 Z" fill="#132745"/>
   <path d="M0 -72 L-12 -48 Q-4 -42 2 -48 Q6 -42 12 -48 Z" fill="#eef4ff" opacity=".92"/>
   <path d="M-14 -24 Q-4 -16 4 -24 Q8 -16 16 -22 L12 -36 H-12 Z" fill="#e6eefc" opacity=".55"/>
   <path d="M-24 8 Q-10 16 2 8 Q10 16 22 8 L18 0 H-18 Z" fill="#e6eefc" opacity=".5"/>
  </g>
  <g id="tbLampG">
   <circle cx="0" cy="-116" r="66" fill="url(#tbLampG2)"/>
   <ellipse cx="0" cy="4" rx="22" ry="7" fill="#081226" opacity=".4"/>
   <rect x="-2.6" y="-102" width="5.2" height="106" rx="2.6" fill="#2b2233"/>
   <rect x="-11" y="-106" width="22" height="6" rx="3" fill="#3d3044"/>
   <path d="M-13 -126 L0 -141 L13 -126 Z" fill="#3d3044"/>
   <rect x="-8.5" y="-127" width="17" height="23" rx="4.5" fill="#ffe3a0"/>
   <rect x="-8.5" y="-127" width="17" height="23" rx="4.5" fill="none" stroke="#4a3320" stroke-width="2.4"/>
   <circle cx="0" cy="-115" r="8.5" fill="#fff6d2" opacity=".95"/>
  </g>
 </defs>
 <rect width="1350" height="640" fill="url(#tbSky)"/>
 <ellipse cx="420" cy="150" rx="580" ry="130" fill="#8f7cff" opacity=".075"/>
 <ellipse cx="1000" cy="190" rx="480" ry="110" fill="#6fc3ff" opacity=".05"/>
 <ellipse cx="260" cy="300" rx="360" ry="70" fill="#ff9fd0" opacity=".05"/>
 <circle cx="1128" cy="92" r="128" fill="url(#tbMoonG)"/>
 <circle cx="1128" cy="92" r="40" fill="#fff3d0"/>
 <circle cx="1114" cy="84" r="7" fill="#e9d8ae" opacity=".6"/>
 <circle cx="1140" cy="104" r="5" fill="#e9d8ae" opacity=".5"/>
 <circle cx="1136" cy="76" r="3.6" fill="#e9d8ae" opacity=".5"/>
 ${st}
 <!-- 먼 언덕 -->
 <path d="M0 404 C 110 366 240 376 350 398 C 490 424 600 362 748 382 C 870 398 980 366 1098 386 C 1200 402 1280 376 1350 384 L1350 640 L0 640 Z" fill="#152344"/>
 <path d="M0 428 C 180 406 340 436 540 428 C 740 420 920 444 1100 432 C 1210 426 1300 434 1350 428 L1350 640 L0 640 Z" fill="#1a2c51"/>
 ${pines}
 ${far}
 <!-- 눈 덮인 땅 -->
 <path d="M0 438 C 200 420 380 446 560 438 C 760 428 940 452 1120 440 C 1220 434 1300 442 1350 436 L1350 640 L0 640 Z" fill="url(#tbSnow)"/>
 <ellipse cx="300" cy="486" rx="220" ry="26" fill="#ffffff" opacity=".4"/>
 <ellipse cx="1010" cy="488" rx="250" ry="26" fill="#ffffff" opacity=".35"/>
 <!-- 눈 덮인 벽돌길 -->
 <path d="M-10 520 C 220 502 450 530 675 516 C 900 502 1130 532 1360 514 L1360 602 C 1130 618 900 592 675 606 C 450 620 220 594 -10 608 Z" fill="url(#tbRoad)"/>
 <path d="M-10 520 C 220 502 450 530 675 516 C 900 502 1130 532 1360 514 L1360 602 C 1130 618 900 592 675 606 C 450 620 220 594 -10 608 Z" fill="url(#tbBrick)" opacity=".9"/>
 <path d="M-10 520 C 220 502 450 530 675 516 C 900 502 1130 532 1360 514" fill="none" stroke="#f3f8ff" stroke-width="9" stroke-linecap="round" opacity=".92"/>
 <path d="M-10 608 C 220 594 450 620 675 606 C 900 592 1130 618 1360 602" fill="none" stroke="#eef5ff" stroke-width="10" stroke-linecap="round" opacity=".88"/>
 ${snowBits}
 <!-- 중앙 광장 · 크리스마스 분수 -->
 <ellipse cx="482" cy="512" rx="170" ry="112" fill="url(#tbPlazaG)"/>
 <ellipse cx="482" cy="530" rx="120" ry="50" fill="#7b4038"/>
 <ellipse cx="482" cy="530" rx="120" ry="50" fill="url(#tbBrick)" opacity=".85"/>
 <ellipse cx="482" cy="528" rx="118" ry="48" fill="none" stroke="#f3f8ff" stroke-width="7" stroke-dasharray="44 22" stroke-linecap="round" opacity=".9"/>
 <ellipse cx="482" cy="500" rx="128" ry="96" fill="url(#tbFountG)"/>
 <ellipse cx="482" cy="514" rx="64" ry="18" fill="#c9d5e9" stroke="#8c9bb6" stroke-width="2.4"/>
 <ellipse cx="482" cy="510" rx="63" ry="16" fill="none" stroke="#ffffff" stroke-width="5" stroke-dasharray="28 16" stroke-linecap="round"/>
 <rect x="470" y="470" width="24" height="42" rx="8" fill="#dbe5f5" stroke="#8c9bb6" stroke-width="2.2"/>
 <path d="M442 470 Q482 492 522 470 Q516 456 482 456 Q448 456 442 470 Z" fill="#e7eefb" stroke="#8c9bb6" stroke-width="2.2"/>
 <path d="M452 468 Q482 484 512 468" fill="none" stroke="#ffffff" stroke-width="5" stroke-linecap="round" opacity=".95"/>
 <path d="M462 472 Q454 492 464 510 M502 472 Q510 492 500 510 M482 474 V506" fill="none" stroke="#b7e4ff" stroke-width="3" stroke-linecap="round" opacity=".85"/>
 <rect x="476" y="428" width="12" height="30" rx="5" fill="#dbe5f5" stroke="#8c9bb6" stroke-width="2"/>
 <path d="M466 428 Q482 440 498 428 Q494 420 482 420 Q470 420 466 428 Z" fill="#e7eefb" stroke="#8c9bb6" stroke-width="2"/>
 <path d="M482 388 L466 424 H498 Z" fill="#2f7a5a" stroke="#1c4c38" stroke-width="2"/>
 <path d="M482 398 L472 418 H492 Z" fill="#e9f3ff" opacity=".6"/>
 <circle cx="482" cy="386" r="18" fill="#ffe28a" opacity=".35" class="tb-bulb"/>
 ${starSVG(482, 384, 12, '#ffd45c', 'tb-bulb', true)}
 <!-- 광장 표지판 -->
 <rect x="416" y="330" width="132" height="36" rx="9" fill="#34203f" stroke="#e7b96c" stroke-width="2.6"/>
 <circle cx="428" cy="348" r="2.4" fill="#e7b96c"/><circle cx="536" cy="348" r="2.4" fill="#e7b96c"/>
 <text x="482" y="354" text-anchor="middle" font-size="16.5" font-weight="900" fill="#ffe9bd" font-family="'Apple SD Gothic Neo','Noto Sans KR','Malgun Gothic',sans-serif">메이 쇼핑 거리</text>
 <!-- 전구줄 -->
 <path d="M0 248 Q337.5 322 675 250 Q1012.5 322 1350 248" fill="none" stroke="#5d4a6e" stroke-width="2.2"/>
 ${bulbs}
 ${lamps}
</svg>`;
  }

  /* ---------- 상점 건물 일러스트 (SVG) ---------- */
  function artVoice() {
    var sc = '';
    [41, 61, 81, 101, 121, 141, 161].forEach(function (cx, i) { sc += '<circle cx="' + cx + '" cy="152" r="8.4" fill="' + (i % 2 ? '#9b6ee0' : '#ff93cb') + '"/>'; });
    return `
<svg viewBox="0 0 200 250" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
 <defs>
  <linearGradient id="voWall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff1f9"/><stop offset="1" stop-color="#efc4de"/></linearGradient>
  <linearGradient id="voRoof" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a5ad6"/><stop offset="1" stop-color="#5a2fa8"/></linearGradient>
  <linearGradient id="voTv" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b77bf0"/><stop offset="1" stop-color="#ff7fc2"/></linearGradient>
  <radialGradient id="voGlow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ffd9f1" stop-opacity=".85"/><stop offset="1" stop-color="#ff7fc2" stop-opacity="0"/></radialGradient>
  <linearGradient id="voWin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd9f3"/><stop offset="1" stop-color="#a45ad0"/></linearGradient>
  <pattern id="voAwn" width="22" height="18" patternUnits="userSpaceOnUse"><rect width="22" height="18" fill="#ff93cb"/><rect width="11" height="18" fill="#9b6ee0"/></pattern>
 </defs>
 <ellipse cx="100" cy="243" rx="86" ry="9" fill="#070b1c" opacity=".5"/>
 <ellipse cx="100" cy="58" rx="70" ry="52" fill="url(#voGlow)"/>
 <path d="M74 40 L88 20 M126 40 L112 20" stroke="#ffe3f6" stroke-width="3.4" stroke-linecap="round"/>
 <circle cx="88" cy="19" r="3.4" fill="#ffe3f6"/><circle cx="112" cy="19" r="3.4" fill="#ffe3f6"/>
 <rect x="60" y="38" width="80" height="52" rx="11" fill="url(#voTv)" stroke="#ffe6fb" stroke-width="3"/>
 <rect x="67" y="45" width="48" height="38" rx="7" fill="#24113f"/>
 <rect x="86" y="51" width="10" height="17" rx="5" fill="#ff8fd0"/>
 <path d="M80 61 a11 11 0 0 0 22 0" fill="none" stroke="#ffe1f5" stroke-width="2.4" stroke-linecap="round"/>
 <path d="M91 72 v5 M85 78 h12" stroke="#ffe1f5" stroke-width="2.4" stroke-linecap="round"/>
 <rect x="119" y="50" width="17" height="9" rx="4.5" fill="#ffd1ec"/>
 <circle cx="127.5" cy="70" r="5.4" fill="#ffe1f5"/><circle cx="127.5" cy="70" r="2.6" fill="#ff7fc2"/>
 <rect x="69" y="90" width="10" height="7" rx="3" fill="#3a1e66"/><rect x="121" y="90" width="10" height="7" rx="3" fill="#3a1e66"/>
 <path d="M14 104 Q100 40 186 104 L180 118 H20 Z" fill="url(#voRoof)"/>
 <path d="M14 104 Q100 40 186 104" fill="none" stroke="#3a1e66" stroke-width="4" stroke-linecap="round"/>
 <path d="M20 99 Q100 44 180 99 Q168 105 158 96 Q144 107 130 95 Q112 109 100 95 Q84 109 70 95 Q54 107 40 96 Q30 105 20 99 Z" fill="#ffffff"/>
 <rect x="26" y="106" width="148" height="134" rx="14" fill="url(#voWall)" stroke="#5b2f8a" stroke-width="3.5"/>
 <rect x="26" y="222" width="148" height="18" rx="8" fill="#dba7d0" opacity=".5"/>
 <rect x="30" y="134" width="140" height="18" rx="3" fill="url(#voAwn)" stroke="#4a2a6a" stroke-width="2"/>
 ${sc}
 <rect x="38" y="164" width="52" height="52" rx="10" fill="#3a1e66"/>
 <rect x="42" y="168" width="44" height="44" rx="7" fill="url(#voWin)"/>
 <path d="M64 180 q0 -8 7 -10" fill="none" stroke="#ffe6f8" stroke-width="2.2" stroke-linecap="round"/>
 <rect x="54" y="180" width="22" height="17" rx="4" fill="#6b3bb5" stroke="#ffe1f5" stroke-width="1.5"/>
 <rect x="57" y="183" width="11" height="11" rx="2.5" fill="#2a1245"/>
 <circle cx="73" cy="186" r="1.6" fill="#ffb3e0"/>
 <rect x="110" y="164" width="52" height="52" rx="10" fill="#3a1e66"/>
 <rect x="114" y="168" width="44" height="44" rx="7" fill="url(#voWin)"/>
 <path d="M136 201 c-12 -8 -16 -16 -10 -21 c5 -4 10 0 10 4 c0 -4 5 -8 10 -4 c6 5 2 13 -10 21 z" fill="#ff5fa8" stroke="#fff0fa" stroke-width="1.6"/>
 <rect x="86" y="172" width="28" height="68" rx="6" fill="#6a3aa8" stroke="#3a1e66" stroke-width="2.5"/>
 <rect x="90" y="176" width="20" height="22" rx="4" fill="#ffd9f3"/>
 <circle cx="109" cy="209" r="2.6" fill="#ffe08a"/>
 <circle cx="80" cy="160" r="4.4" fill="#ffe0f4"/><circle cx="120" cy="160" r="4.4" fill="#ffe0f4"/>
 <circle cx="80" cy="160" r="9" fill="#ff9fd4" opacity=".35"/><circle cx="120" cy="160" r="9" fill="#ff9fd4" opacity=".35"/>
 <path d="M22 238 q20 -12 44 0 q26 8 52 -2 q24 -8 60 2 v8 H22 Z" fill="#ffffff"/>
</svg>`;
  }

  function artStick() {
    var sc = '';
    [41, 61, 81, 101, 121, 141, 161].forEach(function (cx, i) { sc += '<circle cx="' + cx + '" cy="152" r="8.4" fill="' + (i % 2 ? '#8fe3c6' : '#f6fff9') + '"/>'; });
    return `
<svg viewBox="0 0 200 250" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
 <defs>
  <linearGradient id="stWall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4fff9"/><stop offset="1" stop-color="#c3e8da"/></linearGradient>
  <linearGradient id="stRoof" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3fa98a"/><stop offset="1" stop-color="#1d6554"/></linearGradient>
  <linearGradient id="stWin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eafff4"/><stop offset="1" stop-color="#78d9b6"/></linearGradient>
  <pattern id="stAwn" width="22" height="18" patternUnits="userSpaceOnUse"><rect width="22" height="18" fill="#53c7a2"/><rect width="11" height="18" fill="#f2fff9"/></pattern>
 </defs>
 <ellipse cx="100" cy="243" rx="86" ry="9" fill="#070b1c" opacity=".5"/>
 <circle cx="100" cy="30" r="54" fill="#fff6b0" opacity=".2"/>
 <circle cx="56" cy="44" r="28" fill="#6EC574" opacity=".22"/>
 <circle cx="144" cy="44" r="28" fill="#FA9A85" opacity=".22"/>
 ${starSVG(56, 46, 15, '#6EC574')}
 ${starSVG(144, 46, 15, '#FA9A85')}
 ${starSVG(100, 28, 22, '#F9E547', 'tb-bulb')}
 <path d="M100 6 v-4 M112 12 l4 -3 M88 12 l-4 -3" stroke="#fff6c0" stroke-width="2.4" stroke-linecap="round"/>
 <path d="M14 104 Q100 46 186 104 L180 118 H20 Z" fill="url(#stRoof)"/>
 <path d="M14 104 Q100 46 186 104" fill="none" stroke="#134a3d" stroke-width="4" stroke-linecap="round"/>
 <path d="M20 99 Q100 50 180 99 Q168 105 158 96 Q144 107 130 95 Q112 109 100 95 Q84 109 70 95 Q54 107 40 96 Q30 105 20 99 Z" fill="#ffffff"/>
 <rect x="26" y="106" width="148" height="134" rx="16" fill="url(#stWall)" stroke="#1f5a4a" stroke-width="3.5"/>
 <rect x="26" y="222" width="148" height="18" rx="9" fill="#9fd9c5" opacity=".5"/>
 <rect x="30" y="134" width="140" height="18" rx="3" fill="url(#stAwn)" stroke="#134a3d" stroke-width="2"/>
 ${sc}
 <rect x="36" y="164" width="44" height="52" rx="10" fill="#13483c"/>
 <rect x="40" y="168" width="36" height="44" rx="7" fill="url(#stWin)"/>
 <circle cx="58" cy="190" r="10" fill="#6EC574" opacity=".35"/>
 <circle cx="58" cy="188" r="8" fill="#6EC574" stroke="#fffbe6" stroke-width="1.6"/>
 <circle cx="58" cy="188" r="3.4" fill="#fff7a8"/>
 <rect x="55.4" y="196" width="5.2" height="12" rx="2.6" fill="#ffffff" stroke="#1f5a4a" stroke-width="1.2"/>
 <rect x="120" y="164" width="44" height="52" rx="10" fill="#13483c"/>
 <rect x="124" y="168" width="36" height="44" rx="7" fill="url(#stWin)"/>
 ${starSVG(142, 186, 9, '#FA9A85')}
 <rect x="86" y="176" width="28" height="64" rx="6" fill="#1f6a58" stroke="#134437" stroke-width="2.5"/>
 <rect x="90" y="180" width="20" height="22" rx="4" fill="#e6fff4"/>
 <circle cx="109" cy="210" r="2.6" fill="#ffe08a"/>
 <circle cx="80" cy="160" r="4.4" fill="#d8fff0"/><circle cx="120" cy="160" r="4.4" fill="#d8fff0"/>
 <path d="M22 238 q20 -12 44 0 q26 8 52 -2 q24 -8 60 2 v8 H22 Z" fill="#ffffff"/>
</svg>`;
  }

  function artMag() {
    var sc = '';
    [41, 61, 81, 101, 121, 141, 161].forEach(function (cx, i) { sc += '<circle cx="' + cx + '" cy="152" r="8.4" fill="' + (i % 2 ? '#2f5b46' : '#fff3dc') + '"/>'; });
    var books = '';
    var bc = ['#e56b6f', '#f2c14e', '#6fb98f', '#7d9be0', '#c98ad0', '#e58f5a', '#5fb3c9'];
    for (var i = 0; i < 8; i++) {
      var bx = 40 + i * 10.4;
      books += '<rect x="' + bx.toFixed(1) + '" y="' + (176 - (i % 3 ? 16 : 20)) + '" width="8" height="' + (i % 3 ? 16 : 20) + '" rx="1.6" fill="' + bc[i % bc.length] + '"/>';
      books += '<rect x="' + (bx + 1.5).toFixed(1) + '" y="' + (200 - (i % 2 ? 15 : 18)) + '" width="8" height="' + (i % 2 ? 15 : 18) + '" rx="1.6" fill="' + bc[(i + 3) % bc.length] + '"/>';
    }
    return `
<svg viewBox="0 0 200 250" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
 <defs>
  <linearGradient id="mgWall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b67a4c"/><stop offset="1" stop-color="#7c4a2a"/></linearGradient>
  <linearGradient id="mgRoof" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#376b53"/><stop offset="1" stop-color="#1c3a2d"/></linearGradient>
  <linearGradient id="mgWin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3c9"/><stop offset="1" stop-color="#ffb95a"/></linearGradient>
  <radialGradient id="mgWinG" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ffe7a8" stop-opacity=".7"/><stop offset="100%" stop-color="#ffb347" stop-opacity="0"/></radialGradient>
  <pattern id="mgAwn" width="22" height="16" patternUnits="userSpaceOnUse"><rect width="22" height="16" fill="#2f5b46"/><rect width="11" height="16" fill="#fff3dc"/></pattern>
 </defs>
 <ellipse cx="100" cy="243" rx="86" ry="9" fill="#070b1c" opacity=".5"/>
 <ellipse cx="80" cy="186" rx="92" ry="74" fill="url(#mgWinG)"/>
 <!-- 지붕 -->
 <path d="M14 106 L100 54 L186 106 L180 118 H20 Z" fill="url(#mgRoof)"/>
 <path d="M14 106 L100 54 L186 106" fill="none" stroke="#122a20" stroke-width="4" stroke-linecap="round"/>
 <path d="M20 101 L100 56 L180 101 Q170 106 160 97 Q146 107 132 97 Q116 109 100 97 Q84 109 68 97 Q52 107 40 97 Q30 105 20 101 Z" fill="#ffffff"/>
 <!-- 지붕 위 펼친 책 간판 -->
 <ellipse cx="100" cy="46" rx="46" ry="24" fill="#ffe7a8" opacity=".35"/>
 <path d="M100 44 C 90 34 74 32 64 38 V62 C 74 56 90 58 100 48 Z" fill="#fffaf0" stroke="#3a2414" stroke-width="2.2" stroke-linejoin="round"/>
 <path d="M100 44 C 110 34 126 32 136 38 V62 C 126 56 110 58 100 48 Z" fill="#fffaf0" stroke="#3a2414" stroke-width="2.2" stroke-linejoin="round"/>
 <path d="M70 44 h20 M70 50 h20 M110 44 h20 M110 50 h20" stroke="#c9a172" stroke-width="2" stroke-linecap="round"/>
 <path d="M100 44 V52" stroke="#3a2414" stroke-width="2"/>
 <!-- 본체 -->
 <rect x="24" y="106" width="152" height="134" rx="10" fill="url(#mgWall)" stroke="#4a2a16" stroke-width="3.5"/>
 <path d="M24 128 H176 M24 154 H176 M24 186 H176 M24 218 H176" stroke="#3a1e0c" stroke-width="1.4" opacity=".22"/>
 <rect x="28" y="132" width="144" height="18" rx="3" fill="url(#mgAwn)" stroke="#122a20" stroke-width="2"/>
 ${sc}
 <!-- 큰 쇼윈도 -->
 <rect x="32" y="160" width="88" height="72" rx="9" fill="#e6bd72"/>
 <rect x="36" y="164" width="80" height="64" rx="6" fill="url(#mgWin)"/>
 ${books}
 <path d="M36 164 L70 228 H36 Z" fill="#ffffff" opacity=".18"/>
 <path d="M56 164 L90 228 H70 L36 180 Z" fill="#ffffff" opacity=".12"/>
 <line x1="36" y1="196" x2="116" y2="196" stroke="#b9803c" stroke-width="2.4"/>
 <line x1="36" y1="220" x2="116" y2="220" stroke="#5a3818" stroke-width="2.4"/>
 <!-- 문 -->
 <rect x="131" y="160" width="36" height="84" rx="7" fill="#3f2413" stroke="#241208" stroke-width="2.6"/>
 <rect x="136" y="166" width="26" height="26" rx="4" fill="#ffe3a0"/>
 <path d="M149 166 v26 M136 179 h26" stroke="#3f2413" stroke-width="2"/>
 <circle cx="160" cy="206" r="2.8" fill="#ffe08a"/>
 <rect x="136" y="214" width="26" height="12" rx="4" fill="#2f5b46"/>
 <text x="149" y="223" text-anchor="middle" font-size="7.5" font-weight="900" fill="#ffe9bd" font-family="Arial,sans-serif">OPEN</text>
 <!-- 진열된 책 더미 -->
 <rect x="8" y="230" width="32" height="9" rx="2.4" fill="#e56b6f"/><rect x="11" y="222" width="28" height="9" rx="2.4" fill="#f2c14e"/><rect x="14" y="214" width="22" height="9" rx="2.4" fill="#6fb98f"/>
 <!-- 작은 벽 램프 -->
 <circle cx="149" cy="150" r="4.4" fill="#fff0bf"/><circle cx="149" cy="150" r="10" fill="#ffcf6a" opacity=".4"/>
 <path d="M22 238 q20 -12 44 0 q26 8 52 -2 q24 -8 60 2 v8 H22 Z" fill="#ffffff"/>
</svg>`;
  }

  function artMagic() {
    var bubbles = [[86, 244, 4.2], [104, 240, 3.2], [96, 234, 2.6], [112, 236, 2.2], [78, 238, 2.4]];
    var bub = '';
    bubbles.forEach(function (b, i) { bub += '<circle class="mg-bub b' + (i + 1) + '" cx="' + b[0] + '" cy="' + b[1] + '" r="' + b[2] + '" fill="#a9ffd4" opacity=".9"/>'; });
    return `
<svg viewBox="0 0 200 300" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
 <defs>
  <linearGradient id="mcWall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6c4cae"/><stop offset="1" stop-color="#3a2568"/></linearGradient>
  <linearGradient id="mcRoof" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6b45b5"/><stop offset="1" stop-color="#2b1855"/></linearGradient>
  <linearGradient id="mcWin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3c9"/><stop offset="1" stop-color="#ffb347"/></linearGradient>
  <radialGradient id="mcAura" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#b78cff" stop-opacity=".4"/><stop offset="60%" stop-color="#7a4fd0" stop-opacity=".14"/><stop offset="100%" stop-color="#7a4fd0" stop-opacity="0"/></radialGradient>
  <radialGradient id="mcBrew" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#eafff4"/><stop offset="45%" stop-color="#7dffc0"/><stop offset="100%" stop-color="#2a9c6a"/></radialGradient>
  <radialGradient id="mcPot" cx="50%" cy="30%" r="70%"><stop offset="0" stop-color="#3a2a5c"/><stop offset="1" stop-color="#150d28"/></radialGradient>
  <radialGradient id="mcFire" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ffd27a" stop-opacity=".9"/><stop offset="100%" stop-color="#ff7b2e" stop-opacity="0"/></radialGradient>
 </defs>
 <ellipse cx="100" cy="292" rx="84" ry="9" fill="#070b1c" opacity=".55"/>
 <ellipse cx="100" cy="190" rx="98" ry="118" fill="url(#mcAura)"/>
 <!-- 삐뚤빼뚤 마법사 지붕 -->
 <path d="M20 168 C 42 150 58 118 74 76 C 82 54 92 40 104 36 C 110 50 116 58 122 72 C 136 108 158 142 180 168 Z" fill="url(#mcRoof)" stroke="#1d0f3d" stroke-width="3.5" stroke-linejoin="round"/>
 <path d="M104 36 C 120 26 142 30 154 48 C 140 48 128 48 120 58 C 114 50 108 44 104 36 Z" fill="url(#mcRoof)" stroke="#1d0f3d" stroke-width="3.2"/>
 <path d="M154 48 v14" stroke="#e8c07a" stroke-width="2.4" stroke-linecap="round"/>
 ${starSVG(154, 70, 10, '#ffd45c', 'mc-hangstar', true)}
 <path d="M24 164 C 44 144 60 116 76 76 C 82 60 90 46 100 40 C 92 52 88 66 82 84 C 68 122 54 148 38 170 Z" fill="#ffffff" opacity=".95"/>
 <path d="M30 168 q10 -8 6 -18 q12 8 10 -6 q10 10 18 -2 q4 12 16 4" fill="#ffffff"/>
 <path d="M100 60 C 110 88 124 112 140 140 M84 92 C 92 120 100 140 112 160 M112 100 C 124 122 138 142 152 158" stroke="#ffffff" stroke-width="2" opacity=".12" fill="none"/>
 <!-- 오두막 몸체 -->
 <rect x="52" y="168" width="96" height="122" rx="16" fill="url(#mcWall)" stroke="#1c1036" stroke-width="3.5"/>
 <path d="M66 170 V288 M134 170 V288 M52 232 H148" stroke="#1c1036" stroke-width="2" opacity=".3"/>
 <!-- 둥근 창 -->
 <circle cx="84" cy="208" r="21" fill="#1c1036"/>
 <circle cx="84" cy="208" r="16" fill="url(#mcWin)"/>
 <path d="M84 192 V224 M68 208 H100" stroke="#3a2568" stroke-width="3"/>
 <circle cx="78" cy="202" r="4" fill="#fff8dc" opacity=".8"/>
 <!-- 문 -->
 <path d="M114 288 V226 a15 15 0 0 1 30 0 V288 Z" fill="#231440" stroke="#0f0824" stroke-width="2.6"/>
 <circle cx="129" cy="238" r="5.4" fill="#ffd27a"/>
 <circle cx="138" cy="258" r="2.4" fill="#ffe08a"/>
 <!-- 창가 호박등 -->
 <circle cx="106" cy="222" r="5" fill="#ffe3a0"/><circle cx="106" cy="222" r="13" fill="#ffcf6a" opacity=".35"/>
 <!-- 연기 -->
 <g class="mc-smoke">
  <circle class="s1" cx="112" cy="34" r="9" fill="#d9c8ff" opacity=".5"/>
  <circle class="s2" cx="120" cy="22" r="11" fill="#d9c8ff" opacity=".38"/>
  <circle class="s3" cx="108" cy="12" r="8" fill="#d9c8ff" opacity=".3"/>
 </g>
 <!-- 앞마당 마법 솥 -->
 <ellipse class="mc-fireglow" cx="100" cy="282" rx="42" ry="16" fill="url(#mcFire)"/>
 <rect x="76" y="280" width="48" height="7" rx="3.5" fill="#4a2a1a"/>
 <rect x="82" y="286" width="36" height="6" rx="3" fill="#3a2014"/>
 <path class="mc-flame f1" d="M100 286 C 91 280 92 270 100 260 C 108 270 109 280 100 286 Z" fill="#ffb347"/>
 <path class="mc-flame f2" d="M90 284 C 85 279 86 273 90 267 C 95 273 95 279 90 284 Z" fill="#ff9a3c"/>
 <path class="mc-flame f3" d="M110 284 C 105 279 106 273 110 267 C 115 273 115 279 110 284 Z" fill="#ff9a3c"/>
 <path class="mc-flame f4" d="M100 283 C 96 279 96 273 100 267 C 104 273 104 279 100 283 Z" fill="#ffe27a"/>
 <path d="M70 252 Q70 280 100 280 Q130 280 130 252 Z" fill="url(#mcPot)" stroke="#7a62b8" stroke-width="2.6"/>
 <ellipse cx="100" cy="252" rx="31" ry="8" fill="#2c1f48" stroke="#7a62b8" stroke-width="2.6"/>
 <ellipse class="mc-brew" cx="100" cy="252" rx="24" ry="5.4" fill="url(#mcBrew)"/>
 ${bub}
 <path class="mc-steam st1" d="M88 242 q-5 -10 1 -18 q5 -7 0 -14" fill="none" stroke="#c9ffe4" stroke-width="2.6" stroke-linecap="round" opacity=".55"/>
 <path class="mc-steam st2" d="M110 240 q5 -10 -1 -18 q-4 -6 1 -12" fill="none" stroke="#c9ffe4" stroke-width="2.2" stroke-linecap="round" opacity=".45"/>
 <circle cx="100" cy="240" r="34" fill="#8dffc0" opacity=".12"/>
 <text x="100" y="270" text-anchor="middle" font-size="11" font-weight="900" fill="#f3d9ff" opacity=".9" font-family="Georgia,serif">✦</text>
 <!-- 반짝이 -->
 <g fill="#ffe9a8">
  <path class="mc-tw t1" d="M44 200 l2.4 6 6 2.4 -6 2.4 -2.4 6 -2.4 -6 -6 -2.4 6 -2.4 z"/>
  <path class="mc-tw t2" d="M160 182 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2 z"/>
  <path class="mc-tw t3" d="M36 130 l1.8 4.4 4.4 1.8 -4.4 1.8 -1.8 4.4 -1.8 -4.4 -4.4 -1.8 4.4 -1.8 z"/>
 </g>
 <path d="M46 288 q20 -10 44 0 q26 8 52 -2 q14 -5 30 2 v6 H46 Z" fill="#ffffff" opacity=".9"/>
</svg>`;
  }

  function artMarket() {
    var sc = '';
    for (var i = 0; i < 8; i++) {
      sc += '<circle cx="' + (30 + i * 20) + '" cy="130" r="9.4" fill="' + (i % 2 ? '#fff5e8' : '#f08fb8') + '"/>';
    }
    var bulbs = '';
    [[54, 140, '#ffd479'], [82, 146, '#ff9ac9'], [110, 148, '#8ff0c0'], [138, 146, '#ffd479'], [160, 140, '#a9c7ff']].forEach(function (b, i) {
      bulbs += '<circle cx="' + b[0] + '" cy="' + b[1] + '" r="4.2" fill="' + b[2] + '" class="tb-bulb" style="animation-delay:-' + (i * 0.4).toFixed(1) + 's"/>';
    });
    return `
<svg viewBox="0 0 200 256" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
 <defs>
  <linearGradient id="mkWood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bd8350"/><stop offset="1" stop-color="#7a4d2a"/></linearGradient>
  <pattern id="mkStripe" width="24" height="40" patternUnits="userSpaceOnUse"><rect width="24" height="40" fill="#f08fb8"/><rect width="12" height="40" fill="#fff5e8"/></pattern>
  <radialGradient id="mkGlow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ffd79a" stop-opacity=".55"/><stop offset="100%" stop-color="#ffd79a" stop-opacity="0"/></radialGradient>
 </defs>
 <ellipse cx="100" cy="249" rx="86" ry="9" fill="#070b1c" opacity=".5"/>
 <ellipse cx="100" cy="184" rx="92" ry="62" fill="url(#mkGlow)"/>
 <!-- 기둥 -->
 <rect x="24" y="118" width="9" height="112" rx="3" fill="url(#mkWood)" stroke="#4a2a16" stroke-width="2"/>
 <rect x="167" y="118" width="9" height="112" rx="3" fill="url(#mkWood)" stroke="#4a2a16" stroke-width="2"/>
 <!-- 천막 지붕 -->
 <path d="M14 92 H186 L170 132 H30 Z" fill="url(#mkStripe)" stroke="#8a3a5c" stroke-width="3" stroke-linejoin="round"/>
 ${sc}
 <path d="M14 92 H186 Q100 76 14 92 Z" fill="#ffffff"/>
 <path d="M14 92 Q100 78 186 92" fill="none" stroke="#ffffff" stroke-width="5" stroke-linecap="round"/>
 ${starSVG(100, 82, 9, '#ffd45c', 'tb-bulb', true)}
 <path d="M100 72 V62" stroke="#e8c07a" stroke-width="3" stroke-linecap="round"/>
 <!-- 전구줄 -->
 <path d="M30 132 Q100 154 170 132" fill="none" stroke="#6b4a2a" stroke-width="1.8"/>
 ${bulbs}
 <!-- 판매대 -->
 <rect x="20" y="186" width="160" height="38" rx="6" fill="url(#mkWood)" stroke="#4a2a16" stroke-width="2.6"/>
 <path d="M20 198 H180 M20 212 H180" stroke="#4a2a16" stroke-width="1.4" opacity=".3"/>
 <!-- 굿즈들 -->
 <rect x="34" y="164" width="28" height="24" rx="4" fill="#f08fb8" stroke="#8a3a5c" stroke-width="1.8"/>
 <rect x="45" y="164" width="6" height="24" fill="#ffe08a"/><rect x="34" y="173" width="28" height="6" fill="#ffe08a"/>
 <path d="M45 164 q-7 -10 0 -10 q5 0 3 10 q-2 -10 3 -10 q7 0 0 10" fill="#ffe08a" stroke="#c99a3a" stroke-width="1"/>
 <!-- 곰돌이 -->
 <circle cx="88" cy="166" r="12" fill="#c98a5a" stroke="#7a4a26" stroke-width="1.8"/>
 <circle cx="77" cy="156" r="5" fill="#c98a5a" stroke="#7a4a26" stroke-width="1.6"/><circle cx="99" cy="156" r="5" fill="#c98a5a" stroke="#7a4a26" stroke-width="1.6"/>
 <circle cx="83.5" cy="164" r="1.6" fill="#2a1a10"/><circle cx="92.5" cy="164" r="1.6" fill="#2a1a10"/>
 <ellipse cx="88" cy="170" rx="4.2" ry="3" fill="#f3d3b0"/>
 <path d="M88 176 q-10 6 -12 14 h24 q-2 -8 -12 -14z" fill="#c98a5a" stroke="#7a4a26" stroke-width="1.6"/>
 <!-- 별 인형 -->
 ${starSVG(118, 176, 9.5, '#F9E547')}
 <!-- 바구니 -->
 <path d="M136 186 l4 -20 h24 l4 20 z" fill="#d9a05e" stroke="#7a4a26" stroke-width="1.8"/>
 <path d="M140 172 h24 M138 179 h28" stroke="#7a4a26" stroke-width="1.4"/>
 <path d="M142 166 q12 -12 24 0" fill="none" stroke="#7a4a26" stroke-width="2"/>
 <circle cx="142" cy="164" r="4" fill="#e56b6f"/><circle cx="152" cy="161" r="4" fill="#f2c14e"/><circle cx="162" cy="164" r="4" fill="#8fbf7a"/>
 <!-- 가격표 -->
 <rect x="150" y="144" width="22" height="13" rx="2.4" fill="#fff7e6" stroke="#c9a172" stroke-width="1.4" transform="rotate(4 160 150)"/>
 <path d="M155 150 h11" stroke="#b98a52" stroke-width="1.6"/>
 <!-- 옆 상자 -->
 <rect x="6" y="218" width="30" height="24" rx="3" fill="url(#mkWood)" stroke="#4a2a16" stroke-width="2"/>
 <path d="M6 226 H36 M21 218 V242" stroke="#4a2a16" stroke-width="1.4" opacity=".5"/>
 <path d="M8 240 q18 -8 36 0 q18 6 40 -2 q20 -6 56 2 q20 4 44 0 v8 H8 Z" fill="#ffffff"/>
</svg>`;
  }

  function artDeco() {
    var sc = '';
    [41, 61, 81, 101, 121, 141, 161].forEach(function (cx, i) { sc += '<circle cx="' + cx + '" cy="152" r="8.4" fill="' + (i % 2 ? '#ffd7e2' : '#fff7f4') + '"/>'; });
    return `
<svg viewBox="0 0 200 250" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
 <defs>
  <linearGradient id="dcWall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff4f2"/><stop offset="1" stop-color="#f6c6d3"/></linearGradient>
  <linearGradient id="dcRoof" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f293b0"/><stop offset="1" stop-color="#c9567c"/></linearGradient>
  <linearGradient id="dcWin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff8dc"/><stop offset="1" stop-color="#ffd27a"/></linearGradient>
  <radialGradient id="dcGlow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ffd9e6" stop-opacity=".7"/><stop offset="100%" stop-color="#ff9ac0" stop-opacity="0"/></radialGradient>
  <pattern id="dcAwn" width="22" height="18" patternUnits="userSpaceOnUse"><rect width="22" height="18" fill="#f08fb0"/><rect width="11" height="18" fill="#fff7f4"/></pattern>
 </defs>
 <ellipse cx="100" cy="243" rx="86" ry="9" fill="#070b1c" opacity=".5"/>
 <ellipse cx="100" cy="56" rx="70" ry="50" fill="url(#dcGlow)"/>
 <!-- 리본 -->
 <ellipse cx="82" cy="48" rx="19" ry="14" fill="#ff8fb0" stroke="#fff4f8" stroke-width="2.6" transform="rotate(-22 82 48)"/>
 <ellipse cx="118" cy="48" rx="19" ry="14" fill="#ff8fb0" stroke="#fff4f8" stroke-width="2.6" transform="rotate(22 118 48)"/>
 <path d="M92 56 q-10 16 -18 24 M108 56 q10 16 18 24" stroke="#ff8fb0" stroke-width="7" stroke-linecap="round" fill="none"/>
 <circle cx="100" cy="52" r="10" fill="#ff6f98" stroke="#fff4f8" stroke-width="2.6"/>
 <!-- 지붕 -->
 <path d="M14 104 Q100 48 186 104 L180 118 H20 Z" fill="url(#dcRoof)"/>
 <path d="M14 104 Q100 48 186 104" fill="none" stroke="#8a3150" stroke-width="4" stroke-linecap="round"/>
 <path d="M20 99 Q100 52 180 99 Q168 105 158 96 Q144 107 130 95 Q112 109 100 95 Q84 109 70 95 Q54 107 40 96 Q30 105 20 99 Z" fill="#ffffff"/>
 <rect x="28" y="106" width="144" height="134" rx="18" fill="url(#dcWall)" stroke="#a84764" stroke-width="3.5"/>
 <rect x="28" y="222" width="144" height="18" rx="9" fill="#f2a3bc" opacity=".5"/>
 <rect x="30" y="134" width="140" height="18" rx="3" fill="url(#dcAwn)" stroke="#8a3150" stroke-width="2"/>
 ${sc}
 <!-- 쇼윈도 -->
 <rect x="36" y="162" width="72" height="58" rx="11" fill="#fff7f4" stroke="#c9567c" stroke-width="2.6"/>
 <rect x="40" y="166" width="64" height="50" rx="8" fill="url(#dcWin)"/>
 <!-- 창 안 소품: 리스 · 램프 · 스노우볼 -->
 <circle cx="56" cy="191" r="10" fill="none" stroke="#4f9d72" stroke-width="5"/>
 <circle cx="56" cy="181" r="2.4" fill="#e56b6f"/><circle cx="66" cy="191" r="2.4" fill="#f2c14e"/><circle cx="56" cy="201" r="2.4" fill="#e56b6f"/><circle cx="46" cy="191" r="2.4" fill="#f2c14e"/>
 <path d="M80 198 h10 l4 -16 h-18 z" fill="#ffe08a" stroke="#c99a3a" stroke-width="1.4"/>
 <circle cx="88" cy="196" r="8" fill="#b7e4ff" stroke="#7aa6c9" stroke-width="1.6"/>
 <circle cx="88" cy="192" r="3" fill="#ffffff"/>
 <rect x="84" y="203" width="8" height="4" rx="1.4" fill="#c99a3a"/>
 <!-- 문 -->
 <rect x="122" y="160" width="34" height="80" rx="8" fill="#e86a8e" stroke="#8a3150" stroke-width="2.6"/>
 <circle cx="139" cy="178" r="8" fill="#fff7dc" stroke="#8a3150" stroke-width="2"/>
 <circle cx="150" cy="204" r="2.8" fill="#ffe08a"/>
 <!-- 소심이 얼굴 (문 위 둥근 창) -->
 <circle cx="139" cy="148" r="10" fill="#fff7f4" stroke="#c9567c" stroke-width="2"/>
 <circle cx="135" cy="147" r="1.5" fill="#3a2520"/><circle cx="143" cy="147" r="1.5" fill="#3a2520"/>
 <circle cx="132.4" cy="142" r="2.6" fill="#f7e9d8"/><circle cx="145.6" cy="142" r="2.6" fill="#f7e9d8"/>
 <path d="M137 151 q2 2 4 0" stroke="#c97a8a" stroke-width="1.2" fill="none"/>
 <circle cx="132" cy="150.4" r="1.6" fill="#ffb3c6"/><circle cx="146" cy="150.4" r="1.6" fill="#ffb3c6"/>
 <!-- 처마 장식 -->
 <circle cx="80" cy="160" r="4.4" fill="#ffe0ea"/><circle cx="120" cy="160" r="4.4" fill="#ffe0ea"/>
 <path d="M22 238 q20 -12 44 0 q26 8 52 -2 q24 -8 60 2 v8 H22 Z" fill="#ffffff"/>
</svg>`;
  }

  /* 📸 포카 상점 — 얼음빛 포토카드 숍 (v13) */
  function artPoca() {
    var sc = '';
    [41, 61, 81, 101, 121, 141, 161].forEach(function (cx, i) { sc += '<circle cx="' + cx + '" cy="152" r="8.4" fill="' + (i % 2 ? '#dff4ff' : '#ffffff') + '"/>'; });
    var flakes = '';
    [[26, 62, 2.6], [168, 40, 2.2], [160, 88, 1.8], [22, 96, 1.8], [176, 122, 2]].forEach(function (f, i) {
      flakes += '<circle cx="' + f[0] + '" cy="' + f[1] + '" r="' + f[2] + '" fill="#eaf7ff" class="tb-bulb" style="animation-delay:-' + (i * 0.5).toFixed(1) + 's"/>';
    });
    return `
<svg viewBox="0 0 200 250" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
 <defs>
  <linearGradient id="pkWall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eaf7ff"/><stop offset="1" stop-color="#9cc9e8"/></linearGradient>
  <linearGradient id="pkRoof" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5d8fd0"/><stop offset="1" stop-color="#2c4f8a"/></linearGradient>
  <linearGradient id="pkWins" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffdf2"/><stop offset="1" stop-color="#cfe9ff"/></linearGradient>
  <radialGradient id="pkGlow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#cfeaff" stop-opacity=".75"/><stop offset="100%" stop-color="#7fb8ff" stop-opacity="0"/></radialGradient>
  <pattern id="pkAwn" width="22" height="18" patternUnits="userSpaceOnUse"><rect width="22" height="18" fill="#6fb0e6"/><rect width="11" height="18" fill="#f4fbff"/></pattern>
 </defs>
 <ellipse cx="100" cy="243" rx="86" ry="9" fill="#070b1c" opacity=".5"/>
 <ellipse cx="100" cy="56" rx="70" ry="50" fill="url(#pkGlow)"/>
 <!-- 카메라 간판 -->
 <rect x="70" y="26" width="60" height="38" rx="9" fill="#2d4b7d" stroke="#eaf7ff" stroke-width="2.6"/>
 <rect x="92" y="20" width="16" height="9" rx="2.4" fill="#eaf7ff"/>
 <circle cx="100" cy="46" r="13" fill="#dff3ff" stroke="#2d4b7d" stroke-width="3"/>
 <circle cx="100" cy="46" r="6.4" fill="#6fb0e6"/><circle cx="97" cy="43" r="2" fill="#ffffff"/>
 <circle cx="123" cy="36" r="2.6" fill="#ffd479" class="tb-bulb"/>
 <!-- 지붕 -->
 <path d="M14 104 Q100 46 186 104 L180 118 H20 Z" fill="url(#pkRoof)"/>
 <path d="M14 104 Q100 46 186 104" fill="none" stroke="#1d3762" stroke-width="4" stroke-linecap="round"/>
 <path d="M20 99 Q100 50 180 99 Q168 106 158 96 Q144 108 130 95 Q112 110 100 95 Q84 110 70 95 Q54 108 40 96 Q30 106 20 99 Z" fill="#ffffff"/>
 <rect x="28" y="106" width="144" height="134" rx="18" fill="url(#pkWall)" stroke="#2c5a8f" stroke-width="3.5"/>
 <rect x="28" y="222" width="144" height="18" rx="9" fill="#bfe0f5" opacity=".55"/>
 <rect x="30" y="134" width="140" height="18" rx="3" fill="url(#pkAwn)" stroke="#1d3762" stroke-width="2"/>
 ${sc}
 <!-- 쇼윈도 -->
 <rect x="36" y="162" width="78" height="58" rx="11" fill="#f4fbff" stroke="#3b74ad" stroke-width="2.6"/>
 <rect x="40" y="166" width="70" height="50" rx="8" fill="url(#pkWins)"/>
 <!-- 진열된 포카 3장 -->
 <rect x="45" y="175" width="18" height="25" rx="2.6" fill="#ffd6e6" stroke="#b64f7a" stroke-width="1.4" transform="rotate(-6 54 187)"/>
 <rect x="65" y="172" width="19" height="26" rx="2.6" fill="#fff3c9" stroke="#b88a2a" stroke-width="1.4"/>
 <rect x="86" y="176" width="18" height="25" rx="2.6" fill="#d7f0e0" stroke="#3b7a5c" stroke-width="1.4" transform="rotate(6 95 188)"/>
 <circle cx="74.5" cy="182" r="3" fill="#6fb0e6"/><path d="M69 194 q6 -5 12 0" stroke="#6fb0e6" stroke-width="1.8" fill="none"/>
 <!-- 문 · P 표지 -->
 <rect x="122" y="160" width="34" height="80" rx="8" fill="#4f86c6" stroke="#1d3762" stroke-width="2.6"/>
 <path d="M126 166 q13 12 26 0" stroke="#ffffff" stroke-width="2" fill="none" opacity=".7"/>
 <circle cx="139" cy="148" r="10" fill="#f4fbff" stroke="#3b74ad" stroke-width="2"/>
 <text x="139" y="152.5" text-anchor="middle" font-size="11" font-weight="900" fill="#3b74ad" font-family="sans-serif">P</text>
 <circle cx="150" cy="204" r="2.8" fill="#ffe08a"/>
 <!-- 눈사람 장식 -->
 <circle cx="56" cy="234" r="7" fill="#ffffff"/><circle cx="56" cy="224" r="4.6" fill="#ffffff"/>
 <!-- 처마 장식 -->
 <circle cx="80" cy="160" r="4.4" fill="#e3f4ff"/><circle cx="120" cy="160" r="4.4" fill="#e3f4ff"/>
 ${flakes}
 <path d="M22 238 q20 -12 44 0 q26 8 52 -2 q24 -8 60 2 v8 H22 Z" fill="#ffffff"/>
</svg>`;
  }

  /* ---------- 건물 버튼 HTML ---------- */
  function bldHTML(id, opt) {
    var B = BLD[id];
    var art = opt.art || '';
    var cls = 'bld bld-' + id + (opt.cls ? ' ' + opt.cls : '');
    var attr = opt.attr || '';
    var sp = opt.sparks || [[6, 8, '✦'], [92, 4, '✧'], [88, 40, '✦']];
    var sparks = sp.map(function (s, i) {
      return '<span class="bld-spark" style="left:' + s[0] + '%;top:' + s[1] + '%;animation-delay:-' + (i * 0.9 + 0.4) + 's">' + s[2] + '</span>';
    }).join('');
    return '<button class="' + cls + '" ' + attr + ' type="button" style="left:' + B.left + 'px;width:' + B.w + 'px;height:' + B.h + 'px" aria-label="' + opt.label + '">' +
      '<span class="bld-glow" style="background:radial-gradient(closest-side,' + B.glow + ',transparent 72%)" aria-hidden="true"></span>' +
      sparks +
      '<span class="bld-sign"><b>' + opt.label + '</b><i>' + (opt.sub || B.sub) + ' →</i></span>' +
      '<span class="bld-art" aria-hidden="true">' + art + '</span>' +
    '</button>';
  }

  function renderStreet() {
    var box = U.$('#townStreet'); if (!box) return;
    var byId = {};
    shops().forEach(function (s) { byId[s.id] = s; });
    var html = '<div class="town-map" id="townMap" style="width:' + MAP_W + 'px">' + backdropSVG();
    var order = ['voice', 'stick', 'mag', 'magic'];
    order.forEach(function (id) {
      var s = byId[id]; if (!s) return;
      var art = shopPhoto(id);
      var label = (id === 'voice' ? '🎤 ' : id === 'stick' ? '🪄 ' : id === 'mag' ? '📖 ' : '🔮 ') + s.n;
      var sp = id === 'voice' ? [[4, 10, '✦'], [93, 6, '✧'], [90, 34, '♪']]
        : id === 'stick' ? [[4, 8, '✦'], [93, 5, '⭐'], [90, 30, '✧']]
        : id === 'mag' ? [[3, 12, '✦'], [92, 8, '✧'], [88, 32, '📖']]
        : [[5, 26, '✦'], [92, 12, '✧'], [88, 44, '🪄']];
      html += bldHTML(id, { art: art, cls: 'shopfront', attr: 'data-shop="' + id + '"', label: label, sub: id === 'magic' ? '마법 솥 열기' : '구경하기', sparks: sp });
    });
    html += bldHTML('market', {
      art: shopPhoto('market'), cls: 'bld-market', attr: 'data-market="1"', label: '🧺 메이 플리마켓',
      sub: '판매 · 정산', sparks: [[4, 10, '✦'], [93, 8, '✧'], [90, 36, '🧺']]
    });
    html += bldHTML('deco', {
      art: shopPhoto('deco'), cls: 'bld-deco', attr: 'data-shop="deco"', label: '🎀 소심이 & 방 데코 숍',
      sub: '꾸미기', sparks: [[4, 12, '🎀'], [93, 8, '✦'], [90, 34, '✧']]
    });
    if (byId['poca']) html += bldHTML('poca', {
      art: shopPhoto('poca'), cls: 'bld-poca', attr: 'data-shop="poca"', label: '📸 포카 상점',
      sub: '뽑기 · 도감', sparks: [[4, 10, '❄️'], [93, 6, '✦'], [90, 32, '📸']]
    });
    html += '</div>';
    box.innerHTML = html;

    // 눈송이 — 한 번만 생성
    var snow = U.$('#townSnow');
    if (snow && !snow.dataset.built) {
      snow.dataset.built = '1';
      var sf = '';
      for (var i = 0; i < 34; i++) {
        var sz = (2 + Math.random() * 4.4).toFixed(1);
        sf += '<i style="left:' + (Math.random() * 100).toFixed(1) + '%;width:' + sz + 'px;height:' + sz + 'px;' +
          'animation-duration:' + (5.5 + Math.random() * 6.5).toFixed(2) + 's;animation-delay:-' + (Math.random() * 10).toFixed(2) + 's;' +
          'opacity:' + (0.45 + Math.random() * 0.5).toFixed(2) + '"></i>';
      }
      snow.innerHTML = sf;
    }

    // 빠른 이동 미니맵 도트
    var dots = U.$('#townDots');
    if (dots) {
      dots.innerHTML = BLD_ORDER.map(function (id) {
        var s = byId[id];
        var em = id === 'voice' ? '📺' : id === 'stick' ? '🪄' : id === 'mag' ? '📖' : id === 'magic' ? '🔮' : id === 'market' ? '🧺' : id === 'poca' ? '📸' : '🎀';
        var nm = id === 'market' ? '플리마켓' : id === 'deco' ? '데코 숍' : id === 'poca' ? '포카 상점' : (s ? s.n : id);
        return '<button type="button" class="tDot" data-jump="' + id + '" aria-label="' + nm + '로 이동">' + em + '</button>';
      }).join('');
      dots.onclick = function (e) {
        var b = e.target.closest('[data-jump]');
        if (!b) return;
        U.sfx.tap();
        jumpTo(b.dataset.jump);
      };
    }
    box.onscroll = function () { syncDots(); };
    box.onclick = function (e) {
      if (e.target.closest('[data-market]')) {
        U.sfx.tap();
        if (MV.market) MV.market.openPanel();
        return;
      }
      var b = e.target.closest('[data-shop]');
      if (!b) return;
      U.sfx.tap();
      enter(b.dataset.shop);
    };
    // 데스크톱: 마우스로 끌어서 좌우 둘러보기 (터치는 네이티브 스크롤)
    if (!box.dataset.dragBound) {
      box.dataset.dragBound = '1';
      var down = false, sx = 0, sl = 0, moved = false;
      box.addEventListener('pointerdown', function (e) {
        if (e.pointerType !== 'mouse') return;
        down = true; moved = false; sx = e.clientX; sl = box.scrollLeft;
      });
      box.addEventListener('pointermove', function (e) {
        if (!down) return;
        var dx = e.clientX - sx;
        if (Math.abs(dx) > 4) moved = true;
        box.scrollLeft = sl - dx;
      });
      var endDrag = function () { down = false; setTimeout(function () { moved = false; }, 30); };
      box.addEventListener('pointerup', endDrag); box.addEventListener('pointerleave', endDrag);
      box.addEventListener('click', function (e) { if (moved) { e.stopPropagation(); e.preventDefault(); } }, true);
    }
    syncDots();
  }

  function syncDots() {
    var box = U.$('#townStreet'), dots = U.$('#townDots');
    if (!box || !dots) return;
    var mid = box.scrollLeft + box.clientWidth / 2, best = null, bd = 1e9;
    BLD_ORDER.forEach(function (id) {
      var el = box.querySelector(id === 'market' ? '[data-market]' : '[data-shop="' + id + '"]');
      if (!el) return;
      var c = el.offsetLeft + el.offsetWidth / 2, dd = Math.abs(c - mid);
      if (dd < bd) { bd = dd; best = id; }
    });
    U.$$('.tDot', dots).forEach(function (d) { d.classList.toggle('on', d.dataset.jump === best); });
  }

  function jumpTo(id) {
    var box = U.$('#townStreet'); if (!box) return;
    var el = box.querySelector(id === 'market' ? '[data-market]' : '[data-shop="' + id + '"]');
    if (!el) return;
    var target = el.offsetLeft + el.offsetWidth / 2 - box.clientWidth / 2;
    target = Math.max(0, Math.min(box.scrollWidth - box.clientWidth, target));
    if (box.scrollTo) box.scrollTo({ left: target, behavior: 'smooth' }); else box.scrollLeft = target;
  }

  function open() {
    U.sfx.open();
    renderStreet();
    var f = U.$('#townPanel'); if (f) { f.hidden = true; f.innerHTML = ''; }
    syncCoins();
    var box = U.$('#townStreet');
    if (box) box.scrollLeft = 0;
    // 건물이 차례로 살짝 떠오르는 연출
    var bs = U.$$('#townStreet .bld');
    bs.forEach(function (c, i) {
      c.style.animationDelay = (i * 80) + 'ms';
      c.classList.add('in');
    });
    syncDots();
  }

  function renderStreetAgain() { syncCoins(); }

  /* ================================================================
     상점 패널 (v15) — 내부 이미지 히어로 + 크림 바텀시트
     ================================================================ */
  function closePanel() {
    stopMagicVideo();
    var panel = U.$('#townPanel');
    if (!panel) return;
    panel.hidden = true;
    panel.innerHTML = '';
    panel.classList.remove('shop-full');
  }

  function openShop(s) {
    if (!s) return;
    if (s.poca) { if (MV.poca && MV.poca.openShop) MV.poca.openShop(); return; }
    if (s.magic || s.id === 'magic') { openMagic(s); return; }
    if (s.id === 'stick') { openStickShop(s); return; }
    var panel = U.$('#townPanel'); if (!panel) return;
    var me = S.me();
    var ui = MV.shopui;
    var magTab = 1;                       // 1 = 화보 굿즈 · 2 = ✂️ 잡지 분철

    function goodsRows() {
      return (s.items || []).map(function (it) {
        if (s.id === 'voice') return ui.card(it, { big: true, play: true });
        if (s.id === 'mag') return ui.card(it, { thumb: 'cover' });
        return ui.card(it, {});
      }).join('');
    }

    function cutTabHTML() {
      var uses = S.dryerUses ? S.dryerUses() : 0;
      var cut = (S.cutPages && S.cutPages()) || [];
      return '<div class="mg-cut">' +
        '<div class="mcut-hero">' +
          '<span class="mcut-art">✂️</span>' +
          '<div><b>잡지 분철 미니게임</b><span>지훈 화보 페이지를 찾아 네 단계로 뜯어내요</span></div>' +
        '</div>' +
        '<ol class="mcut-steps">' +
          '<li><i>1</i>잡지 넘기기</li><li><i>2</i>쭉쭉 벌리기</li>' +
          '<li><i>3</i>💨 드라이기</li><li><i>4</i>점선 따라 뜯기</li>' +
        '</ol>' +
        '<div class="mcut-dryer' + (uses ? ' has' : '') + '">' +
          '<span class="md-art">💨</span>' +
          '<div class="md-meta"><b>분철용 드라이기</b><span>' +
            (uses ? '<em>' + uses + '회 남음</em> · 쓸수록 줄어들어요' : '없음 · 방 데코 숍에서 3회권 구매') +
          '</span></div>' +
        '</div>' +
        '<button class="cbtn gold mcut-go" id="mcutGo">✂️ 잡지 분철하기' + (uses ? ' · 💨 ' + uses + '회' : '') + '</button>' +
        '<p class="tp-note">성공하면 <b>❄️ 눈송이 +' + ((MV.data.MAG_CUT || {}).REWARD || 20) + '</b> 와 <b>뜯어낸 지훈 화보</b>를 내 방 벽 포스터에 걸 수 있어요' +
          (cut.length ? '<br>뜯어낸 화보 보관함 · <b>' + cut.length + '장</b>' : '') + '</p>' +
      '</div>';
    }

    function tabsHTML() {
      if (s.id !== 'mag') return '';
      return '<div class="tp-tabs">' +
        '<button type="button" data-tab="1" class="' + (magTab === 1 ? 'on' : '') + '">📖 화보 굿즈</button>' +
        '<button type="button" data-tab="2" class="' + (magTab === 2 ? 'on' : '') + '">✂️ 잡지 분철하기</button>' +
      '</div>';
    }

    function paint(scrollTop) {
      ui.mount(
        ui.hero(s.id, { cls: s.id === 'poca' ? 'thin' : '' }) +
        ui.sheet({
          title: s.e + ' ' + U.esc(s.n),
          sub: U.esc(s.note),
          tabs: tabsHTML(),
          body: (s.id === 'mag' && magTab === 2) ? cutTabHTML() : '<div class="tp-list">' + goodsRows() + '</div>',
          note: me ? '산 굿즈는 내 방 진열대에 놓을 수 있어요' : '입주하면 눈송이로 살 수 있어요'
        })
      );
      var panel2 = U.$('#townPanel');
      ui.bindCommon(panel2, function (id) { doBuy(s, id); }, function (id) { shelfToggle(s, id); });
      if (s.id === 'mag') {
        U.$$('[data-tab]', panel2).forEach(function (b) {
          b.onclick = function () {
            U.sfx.tap(); magTab = +b.dataset.tab; paint();
          };
        });
        var go = U.$('#mcutGo');
        if (go) go.onclick = function () {
          U.sfx.open(); closePanel();
          if (MV.cut) MV.cut.open();
        };
      }
      if (s.id === 'voice') bindVoicePreview(panel2);
      if (scrollTop) { var sc = U.$('#shopScroll'); if (sc) sc.scrollTop = scrollTop; }
    }

    paint(0);
    U.sfx.pop();
  }

  /* 보이스 키링 ▶ 미리듣기 — 3초 */
  function bindVoicePreview(panel) {
    if (!panel) return;
    U.$$('[data-voice]', panel).forEach(function (b) {
      b.onclick = function (e) {
        e.stopPropagation();
        var it = item(b.dataset.voice);
        if (!it) return;
        previewVoice(it, b);
      };
    });
  }

  function previewVoice(it, btnEl) {
    var lines = MV.data.VOICE_LINES || [{ t: '메리 크리스마스!', notes: [784, 988, 1175, 1568] }];
    var line = lines[Math.floor(Math.random() * lines.length)];
    melody(line.notes);
    U.toast('🎤 미리듣기 · “' + line.t + '” (3초)', 2400);
    if (btnEl) {
      btnEl.classList.add('on');
      btnEl.textContent = '♪ 재생 중';
      setTimeout(function () { btnEl.classList.remove('on'); btnEl.textContent = '▶ 미리듣기'; }, 3000);
    }
    var heroEl = U.$('#shopHero');
    if (heroEl) heroEl.classList.add('voice-play');
    setTimeout(function () { if (heroEl) heroEl.classList.remove('voice-play'); }, 3000);
  }

  /* ---------- 🪄 응원봉 숍 — 체험형 화면 ---------- */
  function openStickShop(s) {
    var ui = MV.shopui;
    var panel = U.$('#townPanel'); if (!panel) return;
    var me = S.me();
    var it = (s.items && s.items[0]) || { id: 'lightstick', n: '메이 공식 응원봉', p: 3 };
    var cols = MV.data.STICK_COLORS || [];

    function st() {
      var cur = (me && S.stickOf) ? S.stickOf(me.no) : null;
      return cur || { on: true, blink: false, color: 'green' };
    }
    function owned() { return !!me && S.owns(it.id); }
    function onShelf() { return !!me && (S.shelf() || []).indexOf(it.id) >= 0; }

    function bodyHTML() {
      var cur = st();
      return '<div class="stick-panel">' +
        '<div class="stick-colors" id="xpColors">' + cols.map(function (c) {
          return '<button class="sc' + ((cur.color || 'green') === c.id ? ' on' : '') + '" type="button" data-color="' + c.id + '" style="--c:' + c.c + '">' +
            '<i></i><span>' + U.esc(c.n) + '</span></button>';
        }).join('') + '</div>' +
        '<div class="stick-row">' +
          '<button class="cbtn ' + (cur.on !== false ? 'gold' : 'light') + '" id="xpOn" type="button">' + (cur.on !== false ? '💡 켜짐' : '🌙 꺼짐') + '</button>' +
          '<button class="cbtn ' + (cur.blink ? 'gold' : 'light') + '" id="xpBlink" type="button">✨ 깜빡이</button>' +
        '</div>' +
        '<div class="stick-row">' +
          '<button class="cbtn" id="xpShake" type="button" style="width:100%">🫨 흔들어 보기</button>' +
        '</div>' +
        '<p class="stick-help">' + (owned()
          ? '색·켜짐·깜빡임은 내 방에 저장돼 이웃에게도 그대로 보여요.'
          : '사기 전에 직접 켜 보고 흔들어 볼 수 있어요. 진열하면 내 방에 나타나요.') + '</p>' +
      '</div>';
    }

    function bigBtnHTML() {
      if (!me) return '<button class="sb buy wide" type="button" data-shop-buy="' + it.id + '" data-buy="' + it.id + '">❄️ ' + it.p + ' 구매 (입주 필요)</button>';
      if (owned()) return '<button class="sb owned wide" type="button" data-shelf-toggle="' + it.id + '">' + (onShelf() ? '진열중 ✓ · 눌러서 빼기' : '🪄 진열하기') + '</button>';
      if (S.coins() < it.p) return '<button class="sb short wide" type="button" data-short="' + it.p + '">❄️ ' + it.p + ' 부족</button>';
      return '<button class="sb buy wide" type="button" data-shop-buy="' + it.id + '" data-buy="' + it.id + '">❄️ ' + it.p + ' · 응원봉 구매하고 진열하기</button>';
    }

    function paint() {
      var cur = st();
      ui.mount(
        ui.hero('stick', {
          cls: 'tall stick-hero',
          inner: '<div class="stick-xp" id="xpStage">' + stickHTML(cur, ' big') + '</div>'
        }) +
        ui.sheet({
          title: '🪄 ' + U.esc(s.n),
          sub: U.esc(s.note),
          body: bodyHTML(),
          bar: '<div class="tp-bar" style="flex-direction:column;align-items:stretch;gap:7px">' +
                 bigBtnHTML() +
                 '<div style="display:flex;justify-content:space-between;font-size:10.5px">' +
                   '<span>❄️ <b id="shopCoinN">' + S.coins() + '</b></span>' +
                   '<span class="bar-note">' + (owned() ? '진열대에서 눌러도 켜고 흔들 수 있어요' : '3색 · 켜기/끄기/깜빡이 · 흔들기') + '</span>' +
                 '</div>' +
               '</div>'
        })
      );
      var p2 = U.$('#townPanel');
      ui.bindCommon(p2, function (id) { doBuy(s, id); }, function (id) { shelfToggle(s, id); });
      bindXp(p2);
      ui.syncCoins();
    }

    function repaintStage() {
      var stage = U.$('#xpStage');
      if (stage) stage.innerHTML = stickHTML(st(), ' big');
    }

    function bindXp(p2) {
      if (!p2) return;
      var onB = U.$('#xpOn');
      if (onB) onB.onclick = function () {
        if (!owned()) { U.sfx.error(); U.toast('먼저 응원봉을 구매하면 내 방에 저장돼요 🪄', 2200); return; }
        var s2 = S.setStick({ on: !(st().on !== false) });
        U.sfx.sparkle();
        this.textContent = s2.on ? '💡 켜짐' : '🌙 꺼짐';
        this.className = 'cbtn ' + (s2.on ? 'gold' : 'light');
        repaintStage();
      };
      var blB = U.$('#xpBlink');
      if (blB) blB.onclick = function () {
        if (!owned()) { U.sfx.error(); U.toast('먼저 응원봉을 구매해 주세요 🪄', 2200); return; }
        var s3 = S.setStick({ blink: !st().blink, on: true });
        U.sfx.pop();
        this.className = 'cbtn ' + (s3.blink ? 'gold' : 'light');
        repaintStage();
      };
      var cb = U.$('#xpColors');
      if (cb) cb.onclick = function (e) {
        var b = e.target.closest('[data-color]');
        if (!b) return;
        if (!owned()) { U.sfx.error(); U.toast('먼저 응원봉을 구매해 주세요 🪄', 2200); return; }
        S.setStick({ color: b.dataset.color, on: true });
        U.sfx.coin();
        U.$$('.sc', cb).forEach(function (x) { x.classList.toggle('on', x === b); });
        repaintStage();
      };
      var sh = U.$('#xpShake');
      if (sh) sh.onclick = function () { shakeXp(); };
      // 응원봉을 잡고 좌우로 흔들기
      var stickEl = U.$('#xpStage .si-stick');
      if (stickEl) {
        var lastX = null, rot = 0;
        stickEl.addEventListener('pointerdown', function (e) {
          e.preventDefault();
          lastX = e.clientX; stickEl.classList.add('drag');
          if (stickEl.setPointerCapture) { try { stickEl.setPointerCapture(e.pointerId); } catch (er) {} }
        });
        stickEl.addEventListener('pointermove', function (e) {
          if (lastX == null) return;
          rot += (e.clientX - lastX); lastX = e.clientX;
          stickEl.style.transform = 'rotate(' + Math.max(-26, Math.min(26, rot)) + 'deg)';
        });
        var up = function () {
          if (lastX == null) return;
          lastX = null; rot = 0;
          stickEl.classList.remove('drag');
          stickEl.style.transform = '';
          shakeXp();
        };
        stickEl.addEventListener('pointerup', up);
        stickEl.addEventListener('pointercancel', up);
      }
    }

    function shakeXp() {
      U.sfx.sparkle();
      setTimeout(function () { U.sfx.bell(); }, 90);
      var el = U.$('#xpStage .si-stick');
      if (el) {
        el.classList.add('shake');
        setTimeout(function () { el.classList.remove('shake'); }, 720);
        var r = el.getBoundingClientRect();
        U.hearts(r.left + r.width / 2, r.top + r.height * 0.18, 6);
      }
      for (var i = 0; i < 8; i++) {
        var s2 = U.el('span', 'stick-fx', ['✨', '⭐', '❄️'][i % 3]);
        s2.style.left = (Math.random() * 90 + 5) + '%';
        s2.style.top = (45 + Math.random() * 30) + '%';
        s2.style.animationDelay = (Math.random() * 0.2) + 's';
        var host = U.$('#shopHero') || d.body;
        host.appendChild(s2);
        (function (n) { setTimeout(function () { n.remove(); }, 1400); })(s2);
      }
    }

    paint();
    U.sfx.pop();
  }

  /* 상품 진열 ↔ 해제 토글 */
  function shelfToggle(s, id) {
    var me = S.me();
    if (!me) { U.sfx.error(); U.toast('입주하면 진열할 수 있어요 🏡', 2200); return; }
    var sh = S.shelf() || [];
    var at = sh.indexOf(id);
    if (at >= 0) {
      S.setShelf(at, null);
      U.sfx.pop(); U.toast('진열대에서 뺐어요', 1800);
    } else {
      var cell = shelfAuto(id);
      U.sfx.pop(); U.toast('🪄 진열대 ' + (cell + 1) + '번 칸에 놓았어요', 2200);
    }
    if (MV.cabin && MV.cabin.renderShelf) { try { MV.cabin.renderShelf(); } catch (e) {} }
    if (s && s.id === 'stick') openStickShop(s);
    else if (s) openShop(s);
  }

  function doBuy(s, id) {
    var me = S.me();
    var it = item(id);
    if (!it) return;
    if (!me) {
      U.sfx.error();
      U.toast('먼저 마을에 입주하면 눈송이로 살 수 있어요 🏡', 2600);
      return;
    }
    if (S.owns(id)) { U.toast('이미 가지고 있어요'); return; }
    if (S.coins() < it.p) {
      U.sfx.error();
      U.toast('눈송이가 모자라요 (❄️ ' + S.coins() + '/' + it.p + ')', 2400);
      return;
    }
    if (!S.buy(it)) { U.sfx.error(); return; }
    U.sfx.coin(); setTimeout(function () { U.sfx.good(); }, 120);
    syncCoins();
    if (MV.ui && MV.ui.syncCoins) MV.ui.syncCoins();
    var cell = shelfAuto(id);
    U.toast('🎁 ' + it.n + ' 구매 완료 · 지훈존 ' + (cell + 1) + '번 칸에 진열했어요', 3200);
    if (s && s.id === 'stick') openStickShop(s);
    else openShop(s);
  }

  function shelfAuto(id) {
    var cell = S.shelfAuto ? S.shelfAuto(id) : 0;
    if (MV.cabin && MV.cabin.renderShelf) { try { MV.cabin.renderShelf(); } catch (e) {} }
    return cell;
  }

  /* ================================================================
     진열대 칸 조작
     ================================================================ */
  function cellTap(cell, id, ctx) {
    ctx = ctx || {};
    var mine = !!ctx.mine;
    var it = id ? item(id, mine ? S.customItems() : S.customOf(ctx.host)) : null;
    if (!it) {
      if (!mine) { U.toast('이 집 주인만 진열할 수 있어요 🪄'); return; }
      openPicker(cell, ctx);
      return;
    }
    // 보이스 키링 — 누구나 톡 누르면 한마디
    if (it.kind === 'keyring') { playVoice(it, cell); return; }
    if (it.kind === 'stick') { stickPanel(ctx.host, mine, cell, it); return; }
    if (it.kind === 'mag') { magView(it, ctx, cell); return; }
    if (it.kind === 'custom') { customView(it, ctx, cell); return; }
    if (it.kind === 'poca') { pocaView(it, ctx, cell); return; }
    U.sfx.pop();
  }

  /* 📸 진열대에 놓은 포카 상점 포카 — 크게 보기 (+ 내 칸이면 빼기) */
  function pocaView(it, ctx, cell) {
    var mine = !!ctx.mine;
    var body =
      '<div class="pk-big"><img src="' + U.esc(it.img) + '" alt="' + U.esc(it.n) + '"></div>' +
      '<p class="note" style="text-align:center">' + U.esc(it.n) + '<br>' + U.esc(it.album || '') + ' · ' + U.esc(it.category || '') + '</p>' +
      (mine ? '<div class="mrow"><button class="cbtn light" id="pocaShelfOff" type="button" style="width:100%">이 칸 비우기</button></div>' : '');
    MV.ui.modal({
      title: '📸 ' + U.esc(it.n), sub: '지훈존 진열대 ' + (cell + 1) + '번 칸', body: body,
      onOpen: function () {
        var off = U.$('#pocaShelfOff');
        if (off) off.onclick = function () {
          S.setShelf(cell, null); MV.ui.close(); refreshRoom(ctx.host); U.sfx.pop();
        };
      }
    });
  }

  /* 진열할 아이템 고르기 */
  function openPicker(cell, ctx) {
    var owned = [];
    allShopItems().forEach(function (it) { if (S.owns(it.id)) owned.push(it); });
    S.customItems().forEach(function (c) { owned.push(customAsItem(c)); });
    // 📸 포카 상점에서 뽑은 보유 포카 (진열대에는 'poca:<id>' 로)
    if (MV.poca && MV.poca.ownedItems) {
      MV.poca.ownedItems().forEach(function (p) {
        owned.push({ id: 'poca:' + p.id, n: p.name, kind: 'poca', img: p.img, e: '📸' });
      });
    }
    var shelf = S.shelf() || [];
    var body = owned.length
      ? '<div class="pick-grid">' + owned.map(function (it) {
          var at = shelf.indexOf(it.id);
          return '<button class="pick-item' + (at >= 0 ? ' on' : '') + '" data-pick="' + it.id + '">' +
            '<span class="pi-art">' + itemHTML(it, { stick: S.me() && S.me().stick, compact: true }) + '</span>' +
            '<span class="pi-n">' + U.esc(it.n) + '</span>' +
            (at >= 0 ? '<span class="pi-at">' + (at + 1) + '번 칸</span>' : '') +
          '</button>';
        }).join('') + '</div>'
      : '<p class="note" style="margin:4px 0 12px">아직 가진 굿즈가 없어요.<br>🛍️ 쇼핑타운에서 굿즈를 사거나 🪄 마법사집에서 사진을 연성해 보세요!</p>';

    MV.ui.modal({
      title: '🪄 지훈존 진열대 ' + (cell + 1) + '번 칸',
      sub: '진열할 굿즈를 골라 주세요',
      body: body +
        (shelf[cell] ? '<div class="mrow"><button class="cbtn light" id="pickClear" style="width:100%">이 칸 비우기</button></div>' : '') +
        '<div class="mrow"><button class="cbtn gold" id="pickTown" style="width:100%">🛍️ 쇼핑타운 가기</button></div>',
      onOpen: function () {
        var box = U.$('.mbody');
        if (box) box.onclick = function (e) {
          var b = e.target.closest('[data-pick]');
          if (!b) return;
          U.sfx.pop();
          S.setShelf(cell, b.dataset.pick);
          MV.ui.close();
          if (ctx.rerender) ctx.rerender();
          U.toast('🪄 ' + ((item(b.dataset.pick) || {}).n || '굿즈') + ' → ' + (cell + 1) + '번 칸에 진열했어요', 2600);
        };
        var clr = U.$('#pickClear');
        if (clr) clr.onclick = function () {
          U.sfx.pop(); S.setShelf(cell, null); MV.ui.close();
          if (ctx.rerender) ctx.rerender();
        };
        var town = U.$('#pickTown');
        if (town) town.onclick = function () { MV.ui.close(); goTown(); };
      }
    });
  }

  /* ================================================================
     보이스 키링 — 지훈의 크리스마스 한마디
     ================================================================ */
  var actx = null;
  function ac() {
    if (!actx) {
      var C = w.AudioContext || w.webkitAudioContext;
      if (!C) return null;
      try { actx = new C(); } catch (e) { return null; }
    }
    if (actx.state === 'suspended') { try { actx.resume(); } catch (e2) {} }
    return actx;
  }
  function tone(freq, dur, delay, vol) {
    if (!U.getSound()) return;
    var c = ac(); if (!c) return;
    var t0 = c.currentTime + (delay || 0);
    var o = c.createOscillator(), g = c.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol == null ? 0.06 : vol, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(c.destination);
    o.start(t0); o.stop(t0 + dur + 0.03);
  }
  function melody(notes) {
    (notes || []).forEach(function (f, i) {
      tone(f, 0.42, i * 0.22, 0.055);
      tone(f * 2, 0.3, i * 0.22 + 0.02, 0.02);
    });
  }

  function playVoice(it, cell) {
    var lines = MV.data.VOICE_LINES || [{ t: '메리 크리스마스!', notes: [784, 988, 1175, 1568] }];
    var idx = (it._vi = ((it._vi == null ? Math.floor(Math.random() * lines.length) : it._vi + 1) % lines.length));
    var line = lines[idx];
    U.sfx.pop();
    melody(line.notes);
    var el = d.querySelector('.zone-cell[data-cell="' + cell + '"] .si-keyring');
    if (el) {
      el.classList.add('speaking');
      setTimeout(function () { el.classList.remove('speaking'); }, 1800);
      var r = el.getBoundingClientRect();
      U.bubble('🎤 ' + line.t, r.left + r.width / 2, r.top - 6, 3000);
    } else {
      U.bubble('🎤 ' + line.t, w.innerWidth / 2, w.innerHeight * 0.45, 3000);
    }
  }

  /* ================================================================
     응원봉 — 켜기 / 끄기 / 깜빡이 / 3색 / 흔들기
     ================================================================ */
  function stickPanel(host, mine, cell, it) {
    var st = (S.stickOf ? S.stickOf(host) : null) || { on: true, blink: false, color: 'green' };
    var cols = MV.data.STICK_COLORS || [];
    var body =
      '<div class="stick-stage" id="stickStage">' + stickHTML(st, ' big') + '</div>' +
      '<div class="stick-row">' +
        '<button class="cbtn ' + (st.on !== false ? 'gold' : 'light') + '" id="stOn" style="flex:1">' + (st.on !== false ? '💡 켜짐' : '🌙 꺼짐') + '</button>' +
        '<button class="cbtn ' + (st.blink ? 'gold' : 'light') + '" id="stBlink" style="flex:1">✨ 깜빡이</button>' +
      '</div>' +
      '<div class="stick-colors">' + cols.map(function (c) {
        return '<button class="sc' + ((st.color || 'green') === c.id ? ' on' : '') + '" data-color="' + c.id + '" ' +
          'style="--c:' + c.c + '" aria-label="' + c.n + '"><i></i><span>' + c.n + '</span></button>';
      }).join('') + '</div>' +
      '<div class="mrow"><button class="cbtn" id="stShake" style="width:100%">🫨 잡아서 흔들기</button></div>' +
      (mine ? '<p class="note">색과 켜짐 상태는 내 방에 저장돼 이웃에게도 보여요.</p>'
            : '<p class="note">이웃집 응원봉은 흔들어볼 수만 있어요. 색은 주인만 바꿀 수 있어요.</p>');

    MV.ui.modal({
      title: '🪄 메이 공식 응원봉', sub: '켜고, 끄고, 깜빡이고, 3색으로 바꿔요', body: body,
      onOpen: function () {
        function repaint() {
          var stage = U.$('#stickStage');
          if (stage) stage.innerHTML = stickHTML(S.stickOf(host), ' big');
        }
        var on = U.$('#stOn');
        if (on) on.onclick = function () {
          if (!mine) { U.sfx.error(); U.toast('이웃집 응원봉 색은 주인만 바꿀 수 있어요 🪄', 2200); return; }
          var s2 = S.setStick({ on: !(S.stickOf(host) || {}).on });
          U.sfx.sparkle();
          this.textContent = s2.on ? '💡 켜짐' : '🌙 꺼짐';
          this.className = 'cbtn ' + (s2.on ? 'gold' : 'light');
          repaint(); refreshRoom(host);
        };
        var bl = U.$('#stBlink');
        if (bl) bl.onclick = function () {
          if (!mine) { U.sfx.error(); U.toast('이웃집 응원봉은 흔들어볼 수만 있어요 🪄', 2200); return; }
          var s3 = S.setStick({ blink: !(S.stickOf(host) || {}).blink, on: true });
          U.sfx.pop();
          this.className = 'cbtn ' + (s3.blink ? 'gold' : 'light');
          repaint(); refreshRoom(host);
        };
        var colsBox = U.$('.stick-colors');
        if (colsBox) colsBox.onclick = function (e) {
          var b = e.target.closest('[data-color]');
          if (!b) return;
          if (!mine) { U.sfx.error(); U.toast('이웃집 응원봉 색은 주인만 바꿀 수 있어요 🪄', 2200); return; }
          S.setStick({ color: b.dataset.color, on: true });
          U.sfx.coin();
          U.$$('.sc', colsBox).forEach(function (x) { x.classList.toggle('on', x === b); });
          repaint(); refreshRoom(host);
        };
        var sh = U.$('#stShake');
        if (sh) sh.onclick = function () { shakeStick(host); repaint(); };
        // 진열대의 응원봉을 잡고 흔들기 (드래그)
        var stage = U.$('#stickStage .si-stick');
        if (stage) {
          var sway = 0, lastX = null;
          stage.addEventListener('pointerdown', function (e) { lastX = e.clientX; stage.setPointerCapture && stage.setPointerCapture(e.pointerId); });
          stage.addEventListener('pointermove', function (e) {
            if (lastX == null) return;
            var dx = e.clientX - lastX; lastX = e.clientX;
            sway += dx;
            stage.style.transform = 'rotate(' + Math.max(-26, Math.min(26, sway)) + 'deg)';
          });
          stage.addEventListener('pointerup', function () { lastX = null; stage.style.transform = ''; shakeStick(host); repaint(); });
        }
        if (mine) {
          // 패널 오른쪽 아래 — 진열대에서 빼기
          var mbody = U.$('.mbody');
          if (mbody && cell >= 0) {
            var b2 = U.el('button', 'cbtn light', '이 칸에서 빼기');
            b2.style.width = '100%'; b2.style.marginTop = '8px';
            b2.onclick = function () { S.setShelf(cell, null); MV.ui.close(); refreshRoom(host); U.sfx.pop(); };
            mbody.appendChild(b2);
          }
        }
      }
    });
  }

  function shakeStick(host) {
    U.sfx.sparkle();
    setTimeout(function () { U.sfx.bell(); }, 90);
    var cells = U.$$('#zoneCells .si-stick');
    cells.forEach(function (el) {
      el.classList.add('shake');
      setTimeout(function () { el.classList.remove('shake'); }, 720);
      var r = el.getBoundingClientRect();
      U.hearts(r.left + r.width / 2, r.top + 10, 5);
    });
    // 흔들면 반짝이 — 화면 위 작은 별
    for (var i = 0; i < 8; i++) {
      var s = U.el('span', 'stick-fx', ['✨', '⭐', '❄️'][i % 3]);
      s.style.left = (w.innerWidth * (0.25 + Math.random() * 0.5)) + 'px';
      s.style.top = (w.innerHeight * (0.3 + Math.random() * 0.35)) + 'px';
      s.style.animationDelay = (Math.random() * 0.2) + 's';
      d.body.appendChild(s);
      (function (n) { setTimeout(function () { n.remove(); }, 1400); })(s);
    }
  }

  /* 진열대(방 안) 응원봉 드래그 흔들기 */
  function bindShelf(box, ctx) {
    var sticks = U.$$('.si-stick', box);
    sticks.forEach(function (el) {
      if (el.dataset.shakeBound) return;
      el.dataset.shakeBound = '1';
      var lastX = null, rot = 0;
      el.addEventListener('pointerdown', function (e) { e.stopPropagation(); lastX = e.clientX; el.setPointerCapture && el.setPointerCapture(e.pointerId); });
      el.addEventListener('pointermove', function (e) {
        if (lastX == null) return;
        rot += (e.clientX - lastX); lastX = e.clientX;
        el.style.setProperty('--rot', Math.max(-26, Math.min(26, rot)) + 'deg');
      });
      el.addEventListener('pointerup', function (e) {
        if (lastX == null) return;
        lastX = null;
        el.style.setProperty('--rot', '0deg');
        e.stopPropagation();
        if (Math.abs(rot) > 6) shakeStick(ctx.host);
        rot = 0;
      });
    });
  }

  function refreshRoom(host) {
    if (MV.cabin && MV.cabin.renderShelf) { try { MV.cabin.renderShelf(); } catch (e) {} }
  }

  /* ================================================================
     잡지 · 연성 아이템 보기
     ================================================================ */
  function magView(it, ctx, cell) {
    U.sfx.book();
    var cv = it.cover || {};
    MV.ui.modal({
      title: '📖 ' + it.n, sub: '박지훈 매거진 화보 굿즈',
      body: '<div class="mag-big">' + itemHTML(it, {}) + '</div>' +
        '<p class="note">' + U.esc(it.d || '') + '</p>' +
        (ctx && ctx.mine ? '<div class="mrow"><button class="cbtn light" id="magOff" style="width:100%">이 칸에서 빼기</button></div>' : ''),
      onOpen: function () {
        var off = U.$('#magOff');
        if (off) off.onclick = function () { S.setShelf(cell, null); MV.ui.close(); refreshRoom(); U.sfx.pop(); };
      }
    });
  }

  function customView(it, ctx, cell) {
    U.sfx.sparkle();
    MV.ui.modal({
      title: '✨ ' + it.n, sub: '내가 마법사집에서 연성한 굿즈',
      body: '<div class="custom-big">' + itemHTML(it, {}) + '</div>' +
        '<p class="note">종류 · ' + U.esc(it.mk || '기타') + '</p>',
      onOpen: function () {
        if (ctx && ctx.mine) {
          var mbody = U.$('.mbody');
          if (!mbody) return;
          var row = U.el('div', 'mrow');
          var off = U.el('button', 'cbtn light', '이 칸에서 빼기');
          off.style.flex = '1';
          off.onclick = function () { S.setShelf(cell, null); MV.ui.close(); refreshRoom(); U.sfx.pop(); };
          var del = U.el('button', 'cbtn', '🗑 마법 해제');
          del.style.flex = '1';
          del.onclick = function () {
            S.removeCustomItem(it.id);
            MV.ui.close(); refreshRoom(); U.sfx.error();
            U.toast('연성한 굿즈를 지웠어요');
          };
          row.appendChild(off); row.appendChild(del);
          mbody.appendChild(row);
        }
      }
    });
  }

  /* ================================================================
     🪄 지훈 마법사집 — 사진 → 굿즈 연성
     ================================================================ */
  var magicState = null;

  function openMagic(s) {
    magicState = { src: null, name: '', kind: 'poca', frame: 'clean', result: null };
    var panel = U.$('#townPanel'); if (!panel) return;
    var ui = MV.shopui;
    var body =
      '<div class="mg-steps" id="mgSteps">' +
        '<span data-step="1" class="on"><b>①</b>사진 고르기</span>' +
        '<span data-step="2"><b>②</b>이름</span>' +
        '<span data-step="3"><b>③</b>종류</span>' +
        '<span data-step="4"><b>④</b>프레임</span>' +
        '<span data-step="5"><b>⑤</b>만들기</span>' +
      '</div>' +
      '<div class="mg-preview-box" id="mgPreview">' +
        '<span class="mg-cauldron-mini" aria-hidden="true"></span>' +
        '<span class="mg-empty">사진을 넣어 주세요</span>' +
        '<span class="mg-shot" id="mgShot"></span>' +
      '</div>' +
      '<input type="file" id="mgFile" accept="image/*" style="display:none">' +
      '<button class="cbtn gold" id="mgPick" style="width:100%;min-height:46px">📷 사진 고르기</button>' +
      '<div class="field" style="margin-top:10px"><label>② 굿즈 이름</label><input type="text" id="mgName" maxlength="14" placeholder="예) 지훈 겨울 포카" autocomplete="off"></div>' +
      '<div class="field"><label>③ 종류</label><div class="mg-kinds" id="mgKinds">' +
        (MV.data.MAGIC_KINDS || []).map(function (k) {
          return '<button type="button" class="mk' + (k.id === 'poca' ? ' on' : '') + '" data-kind="' + k.id + '">' + k.e + ' ' + k.n + '</button>';
        }).join('') + '</div></div>' +
      '<div class="field"><label>④ 프레임</label><div class="mg-frames" id="mgFrames">' +
        (MV.data.MAGIC_FRAMES || []).map(function (f) {
          return '<button type="button" class="mf' + (f.id === 'clean' ? ' on' : '') + '" data-frame="' + f.id + '">' + f.e + ' ' + f.n + '</button>';
        }).join('') + '</div></div>' +
      '<button class="cbtn" id="mgGo" style="width:100%;min-height:48px" disabled>⑤ 🪄 연성하기</button>' +
      '<p class="mg-help" id="mgHelp">흰색·단색 배경이면 자동으로 투명하게 지워져요. 사진은 128×128로 가볍게 압축돼요.</p>';

    ui.mount(
      ui.hero('magic', { cls: 'tall', inner: '<div class="mg-video" id="mgVideo" hidden></div>' }) +
      ui.sheet({
        title: '🪄 지훈 마법사집',
        sub: '사진 한 장이 나만의 굿즈가 되는 마법',
        body: body,
        note: '사진은 128×128 WebP로 가볍게 저장돼요'
      })
    );
    bindMagic();
    panel.onclick = function (e) {
      if (e.target.closest('[data-shop-close]')) { closePanel(); }
    };
    U.sfx.open();
  }

  /* 단계 표시 — 지금 어디까지 했는지 */
  function paintSteps() {
    var box = U.$('#mgSteps');
    if (!box || !magicState) return;
    var step = 1;
    if (magicState.src) step = 2;
    if (magicState.src && (magicState.name || '').trim()) step = 3;
    if (magicState.src && (magicState.name || '').trim() && magicState.kind) step = 4;
    if (magicState.src && (magicState.name || '').trim() && magicState.frame) step = 5;
    U.$$('span', box).forEach(function (elm) {
      var n = +elm.dataset.step;
      elm.classList.toggle('done', n < step);
      elm.classList.toggle('on', n === step);
    });
  }

  function bindMagic() {
    var fi = U.$('#mgFile'), pick = U.$('#mgPick'), go = U.$('#mgGo');
    var nameI = U.$('#mgName');
    pick.onclick = function () { fi.click(); };
    fi.onchange = function () {
      var f = fi.files && fi.files[0];
      if (!f) return;
      if (!/^image\//.test(f.type)) { U.toast('사진 파일만 넣을 수 있어요'); return; }
      var fr = new FileReader();
      fr.onload = function () {
        magicState.src = fr.result;
        var img = new Image();
        img.onload = function () {
          magicState.img = img;
          var prev = U.$('#mgPreview'), shot = U.$('#mgShot');
          if (prev) prev.classList.add('has');
          if (shot) shot.innerHTML = '<img src="' + fr.result + '" alt="올린 사진">';
          U.sfx.pop();
          check(); previewProcess(); paintSteps();
          var sc = U.$('#shopScroll');
          if (sc) sc.scrollTop = 0;
        };
        img.src = fr.result;
      };
      fr.readAsDataURL(f);
    };
    nameI.oninput = function () { magicState.name = nameI.value; check(); paintSteps(); };
    U.$('#mgKinds').onclick = function (e) {
      var b = e.target.closest('[data-kind]'); if (!b) return;
      magicState.kind = b.dataset.kind;
      U.$$('.mk', this).forEach(function (x) { x.classList.toggle('on', x === b); });
      U.sfx.tap(); paintSteps();
    };
    U.$('#mgFrames').onclick = function (e) {
      var b = e.target.closest('[data-frame]'); if (!b) return;
      magicState.frame = b.dataset.frame;
      U.$$('.mf', this).forEach(function (x) { x.classList.toggle('on', x === b); });
      U.sfx.tap(); previewProcess(); paintSteps();   // 프레임 선택 즉시 미리보기 반영
    };
    function check() { go.disabled = !(magicState.src && (magicState.name || '').trim().length >= 1); }
    go.onclick = function () { craft(); };
    paintSteps();
  }

  /* 배경 제거 + 프레임 미리보기 */
  function previewProcess() {
    if (!magicState || !magicState.img) return;
    var prev = U.$('#mgPreview'), shot = U.$('#mgShot');
    if (!prev) return;
    var out = processImage(magicState.img, magicState.frame, 256);
    magicState.preview = out;
    if (prev) prev.classList.add('has');
    if (shot) shot.innerHTML = '<img src="' + out.url + '" alt="연성 미리보기">';
    var help = U.$('#mgHelp');
    if (help) help.textContent = '약 ' + Math.max(1, Math.round(U.dataURLSize(out.url) / 1024)) + 'KB · 128×128 WebP 로 저장돼요';
  }

  /* 캔버스: 단색 배경 지우기 → 트림 → 프레임 */
  function processImage(img, frame, size) {
    size = size || 128;
    var S0 = 220;                 // 처리용 작업 크기
    var cv = d.createElement('canvas');
    cv.width = S0; cv.height = S0;
    var cx = cv.getContext('2d');
    // 원본을 정사각형 안에 맞춰 그리기
    var iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    var sc = Math.min(S0 / iw, S0 / ih);
    var dw = Math.round(iw * sc), dh = Math.round(ih * sc);
    var ox = Math.round((S0 - dw) / 2), oy = Math.round((S0 - dh) / 2);
    cx.clearRect(0, 0, S0, S0);
    cx.drawImage(img, ox, oy, dw, dh);
    var data = cx.getImageData(0, 0, S0, S0);
    // 모서리 4곳 평균을 배경색으로
    function px(x, y) { var i = (y * S0 + x) * 4; return [data.data[i], data.data[i + 1], data.data[i + 2]]; }
    var corners = [px(1, 1), px(S0 - 2, 1), px(1, S0 - 2), px(S0 - 2, S0 - 2)];
    var bg = [0, 0, 0];
    corners.forEach(function (c) { bg[0] += c[0] / 4; bg[1] += c[1] / 4; bg[2] += c[2] / 4; });
    var tol = 46, soft = 26;
    var minX = S0, minY = S0, maxX = 0, maxY = 0, kept = 0;
    for (var y = 0; y < S0; y++) {
      for (var x = 0; x < S0; x++) {
        var i = (y * S0 + x) * 4;
        var dr = data.data[i] - bg[0], dg = data.data[i + 1] - bg[1], db = data.data[i + 2] - bg[2];
        var dist = Math.sqrt(dr * dr + dg * dg + db * db);
        if (dist < tol) {
          data.data[i + 3] = 0;
        } else if (dist < tol + soft) {
          data.data[i + 3] = Math.round(255 * (dist - tol) / soft);
        }
        if (data.data[i + 3] > 12) {
          kept++;
          if (x < minX) minX = x; if (x > maxX) maxX = x;
          if (y < minY) minY = y; if (y > maxY) maxY = y;
        }
      }
    }
    cx.putImageData(data, 0, 0);
    if (kept < 12) { minX = ox; minY = oy; maxX = ox + dw; maxY = oy + dh; }
    var bw = Math.max(8, maxX - minX), bh = Math.max(8, maxY - minY);
    // 결과 캔버스
    var R = size, out = d.createElement('canvas');
    out.width = R; out.height = R;
    var oc = out.getContext('2d');
    var pad = 6;
    var inner = R - pad * 2;
    var fit = Math.min(inner / bw, inner / bh);
    var tw = Math.round(bw * fit), th = Math.round(bh * fit);
    if (frame === 'sticker' || frame === 'polaroid') {
      // 흰 테두리(스티커) / 흰 프레임 + 아래 여백(폴라로이드)
      var brd = frame === 'polaroid' ? 8 : Math.max(6, Math.round(R * 0.06));
      var bottom = frame === 'polaroid' ? Math.round(R * 0.22) : brd;
      var maxW = R - brd * 2, maxH = R - brd - bottom;
      var f2 = Math.min(maxW / bw, maxH / bh);
      tw = Math.round(bw * f2); th = Math.round(bh * f2);
      var fx = Math.round((R - tw) / 2), fy = Math.round(brd + (maxH - th) / 2);
      oc.save();
      oc.shadowColor = 'rgba(60,30,10,.28)'; oc.shadowBlur = frame === 'polaroid' ? 5 : 6;
      oc.shadowOffsetY = 2;
      oc.fillStyle = '#fffdf8';
      roundRect(oc, brd * 0.45, brd * 0.45, R - brd * 0.9, R - brd * 0.9, frame === 'polaroid' ? 7 : R * 0.16);
      oc.fill();
      oc.restore();
      oc.save();
      if (frame === 'sticker') {
        roundRect(oc, fx, fy, tw, th, 12); oc.clip();
      } else {
        oc.beginPath(); oc.rect(fx, fy, tw, th); oc.clip();
      }
      oc.drawImage(cv, minX, minY, bw, bh, fx, fy, tw, th);
      oc.restore();
      if (frame === 'polaroid') {
        oc.fillStyle = '#c9a172';
        oc.fillRect(fx + tw * 0.2, R - bottom * 0.55, tw * 0.6, 2);
      }
    } else {
      oc.drawImage(cv, minX, minY, bw, bh, Math.round((R - tw) / 2), Math.round((R - th) / 2), tw, th);
    }
    var url;
    try { url = out.toDataURL('image/webp', 0.82); } catch (e) { url = ''; }
    if (!url || url.indexOf('data:image/webp') !== 0) {
      try { url = out.toDataURL('image/png'); } catch (e2) { url = out.toDataURL('image/jpeg', 0.85); }
    }
    return { url: url, w: R, h: R };
  }

  function roundRect(c, x, y, ww, hh, r) {
    r = Math.min(r, ww / 2, hh / 2);
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + ww, y, x + ww, y + hh, r);
    c.arcTo(x + ww, y + hh, x, y + hh, r);
    c.arcTo(x, y + hh, x, y, r);
    c.arcTo(x, y, x + ww, y, r);
    c.closePath();
  }

  /* 연성 실행 — 약 3초 마법 연출 + 지훈 영상 */
  function craft() {
    if (!magicState || !magicState.img) { U.toast('사진을 먼저 넣어 주세요'); return; }
    var name = (U.$('#mgName').value || '').trim();
    if (!name) { U.toast('굿즈 이름을 적어 주세요'); U.sfx.error(); return; }
    if (!S.me()) {
      U.sfx.error();
      U.toast('마법사집은 마을에 입주한 메이만 쓸 수 있어요 🏡', 2600);
      return;
    }
    var pot = U.$('#mgCauldron');
    if (pot) pot.classList.add('brewing');
    var go = U.$('#mgGo');
    if (go) { go.disabled = true; go.textContent = '🪄 연성 중…'; }
    playMagicVideo();
    U.sfx.sparkle();
    if (U.sfx.magic) U.sfx.magic();
    melody([392, 523, 659, 784]);
    setTimeout(function () {
      var fin = processImage(magicState.img, magicState.frame, 128);
      var it = {
        id: 'c-' + Date.now().toString(36),
        n: name, kind: magicState.kind, frame: magicState.frame,
        mak: (MV.data.MAGIC_KINDS.filter(function (k) { return k.id === magicState.kind; })[0] || {}).n || '기타',
        img: fin.url, at: Date.now()
      };
      S.addCustomItem(it);
      if (pot) { pot.classList.remove('brewing'); pot.classList.add('done'); }
      if (U.sfx.magicDone) U.sfx.magicDone();
      U.sfx.good(); U.sfx.sparkle();
      stopMagicVideo();
      U.hearts(w.innerWidth / 2, w.innerHeight * 0.42, 10);
      var cell = S.shelfAuto ? S.shelfAuto(it.id) : 0;
      refreshRoom();
      MV.ui.modal({
        title: '✨ 연성 성공!', sub: '사진 한 장이 굿즈가 되었어요',
        body:
          '<div class="craft-result"><span class="si si-custom si-cf-' + it.frame + '"><img src="' + it.img + '" alt=""></span></div>' +
          '<div class="craft-name">' + U.esc(it.n) + ' <small>· ' + U.esc(it.mak) + '</small></div>' +
          '<p class="note">' + Math.max(1, Math.round(U.dataURLSize(it.img) / 1024)) + 'KB · 내 방 지훈존 ' + (cell + 1) + '번 칸에 진열했어요.<br>진열대에서 눌러 크게 볼 수 있어요.</p>' +
          '<div class="mrow"><button class="cbtn gold" id="craftGo" style="width:100%">🏡 내 방에서 보기</button></div>' +
          '<div class="mrow"><button class="cbtn" id="craftMarket" style="width:100%">🏪 플리마켓에 등록 (❄️ ' + ((MV.data.MARKET || {}).PRICES || [4, 6, 9]).join('·') + ')</button></div>' +
          '<div class="mrow"><button class="cbtn light" id="craftMore" style="width:100%">🪄 하나 더 연성하기</button></div>',
        onOpen: function () {
          U.$('#craftGo').onclick = function () {
            MV.ui.close();
            if (MV.app && MV.app.openCabin) MV.app.openCabin(S.me().no);
            closePanel();
            setTimeout(function () {
              if (MV.cabin && MV.cabin.panTo) MV.cabin.panTo(0.82);
            }, 700);
          };
          U.$('#craftMarket').onclick = function () {
            if (!MV.market) return;
            MV.ui.close();
            MV.market.registerFlow(it, { onDone: function () { closePanel(); MV.app.goTown(); } });
          };
          U.$('#craftMore').onclick = function () { MV.ui.close(); openMagic(shop('magic')); };
        }
      });
      if (go) { go.disabled = false; go.textContent = '🪄 연성하기'; }
      if (pot) setTimeout(function () { pot.classList.remove('done'); }, 1600);
    }, 3000);
  }

  /* 연성 중 지훈 영상 — MAGIC_VIDEO_ID 한 줄만 바꾸면 교체된다 */
  var ytP = null, mgPlayer = null;
  var MAGIC_FALLBACK = 'assets/santa_photo.webp';

  function loadYt() {
    if (ytP) return ytP;
    ytP = new Promise(function (resolve) {
      if (w.YT && w.YT.Player) { resolve(w.YT); return; }
      var prev = w.onYouTubeIframeAPIReady;
      w.onYouTubeIframeAPIReady = function () {
        if (typeof prev === 'function') { try { prev(); } catch (e) {} }
        resolve(w.YT);
      };
      var sc = d.createElement('script');
      sc.src = 'https://www.youtube.com/iframe_api';
      d.head.appendChild(sc);
      setTimeout(function () { if (w.YT && w.YT.Player) resolve(w.YT); }, 7000);
    });
    return ytP;
  }

  /* 연성 중 지훈 마법 클립 — 실제 마법 영상(무음) + 마법 효과음
     · iOS 자동재생을 위해 muted playsinline autoplay
     · 재생이 안 되면 포스터가 그대로 보이고, 로드 자체가 실패하면 유튜브로 폴백 */
  var MAGIC_CLIP = 'assets/magic_jihoon.mp4';
  var MAGIC_POSTER = 'assets/magic_jihoon_poster.webp';

  function playMagicVideo() {
    var box = U.$('#mgVideo');
    if (!box) return;
    box.hidden = false;
    box.innerHTML = '<div class="mg-video-card mg-clip-card">' +
      '<div class="mg-video-head">🎬 연성 중 · 지훈 마법</div>' +
      '<div class="mg-video-slot" id="mgVideoSlot">' +
        '<video class="mg-clip" id="mgClip" src="' + MAGIC_CLIP + '" poster="' + MAGIC_POSTER + '" ' +
          'playsinline autoplay muted preload="auto" webkit-playsinline></video>' +
      '</div>' +
      '<div class="mg-video-bar"><i></i></div>' +
      '</div>';
    var v = U.$('#mgClip');
    if (!v) return;
    var started = false;
    v.addEventListener('playing', function () { started = true; });
    v.addEventListener('error', function () { if (!started) youtubeFallback(); });
    try { var p = v.play(); if (p && p.catch) p.catch(function () {}); } catch (e) {}
    // 0.9초 안에 재생이 시작되지 않으면 포스터를 유지하고 "" 연출은 CSS 로만 이어간다
    setTimeout(function () {
      if (!started) { var s2 = U.$('#mgVideoSlot'); if (s2) s2.classList.add('slow'); }
    }, 900);
  }

  /* 클립을 못 읽는 환경(코덱 없음 등)에서는 기존 유튜브 영상으로 폴백 */
  function youtubeFallback() {
    var slot = U.$('#mgVideoSlot');
    if (!slot) return;
    var vid = MV.data.MAGIC_VIDEO_ID;
    slot.innerHTML = '<div class="mg-poster" style="background-image:url(https://i.ytimg.com/vi/' + vid + '/hqdefault.jpg)"></div>' +
      '<div class="mg-eq"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>';
    loadYt().then(function (YT) {
      var s2 = U.$('#mgVideoSlot');
      if (!s2 || !YT || !YT.Player) return;
      var host = U.el('div', 'mg-yt');
      host.id = 'mgYtHost';
      s2.appendChild(host);
      try {
        mgPlayer = new YT.Player('mgYtHost', {
          videoId: vid,
          playerVars: { autoplay: 1, mute: 1, playsinline: 1, controls: 0, rel: 0, fs: 0, modestbranding: 1, loop: 1, playlist: vid },
          events: { onReady: function (ev) { try { ev.target.mute(); ev.target.playVideo(); } catch (e) {} } }
        });
      } catch (e) {}
    });
  }

  function stopMagicVideo() {
    var v = U.$('#mgClip');
    if (v) { try { v.pause(); } catch (e) {} }
    if (mgPlayer && mgPlayer.destroy) { try { mgPlayer.destroy(); } catch (e2) {} }
    mgPlayer = null;
    // 성공·닫기 후 히어로에 잔상이 남지 않게 오버레이를 숨기고 비운다
    var box = U.$('#mgVideo');
    if (box) { box.hidden = true; box.innerHTML = ''; }
  }

  /* ================================================================
     이동
     ================================================================ */
  function goTown() {
    if (MV.app && MV.app.goTown) MV.app.goTown();
  }

  function bindNav() {
    var b1 = U.$('#townBack'), b2 = U.$('#townRoom'), b3 = U.$('#btnTown');
    if (b1) b1.onclick = function () { U.sfx.tap(); MV.app.goVillage(false); };
    if (b2) b2.onclick = function () {
      U.sfx.tap();
      var me = S.me();
      if (me) MV.app.openCabin(me.no);
      else { MV.app.goVillage(false); U.toast('먼저 입주하면 내 방이 생겨요 🏡'); }
    };
    if (b3) b3.onclick = function () { U.sfx.open(); goTown(); };
  }

  /* v17 — 상점 id 로 바로 입장 (메인 광장 상점 7곳 · 쇼핑마을 건물 공용) */
  function enter(id) {
    if (id === 'deco') { if (MV.flow && MV.flow.openShop) MV.flow.openShop(); return; }
    if (id === 'market') { if (MV.market && MV.market.openPanel) MV.market.openPanel(); return; }
    var s = shop(id); if (!s) return;
    if (s.poca) { if (MV.poca && MV.poca.openShop) MV.poca.openShop(); return; }
    if (s.magic || id === 'magic') { openMagic(s); return; }
    if (id === 'stick') { openStickShop(s); return; }
    openShop(s);
  }

  MV.town = {
    init: bindNav, open: open, closePanel: closePanel, openShop: openShop, openStickShop: openStickShop, enter: enter,
    shelfToggle: shelfToggle, previewVoice: previewVoice,
    item: item, allShopItems: allShopItems, itemHTML: itemHTML, stickHTML: stickHTML,
    cellTap: cellTap, bindShelf: bindShelf, shelfAuto: shelfAuto,
    playVoice: playVoice, shakeStick: shakeStick, stickPanel: stickPanel,
    openMagic: openMagic, syncCoins: syncCoins, processImage: processImage
  };
})(window, document);
