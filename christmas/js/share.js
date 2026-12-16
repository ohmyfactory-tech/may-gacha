/* ============================================================
   메이마을 v2.1 — 추억 카드 (900x1200 PNG)
   업로드 원본이 아니라 '이 마을에서 만든 결과물'을 카드로:
   3D 유리구슬 오너먼트 + 내 집 번호 배지 + 획득 아이템 칩
   ============================================================ */
(function (w) {
  'use strict';
  var MV = w.MV = w.MV || {};
  var U = MV.util;
  var cache = {};
  var F = '"Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif';

  function loadImg(src) {
    if (cache[src]) return cache[src];
    cache[src] = new Promise(function (res, rej) {
      var i = new Image();
      i.onload = function () { res(i); };
      i.onerror = function () { rej(new Error('img fail')); };
      i.src = src;
    });
    return cache[src];
  }
  function rr(c, x, y, ww, hh, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + ww, y, x + ww, y + hh, r);
    c.arcTo(x + ww, y + hh, x, y + hh, r);
    c.arcTo(x, y + hh, x, y, r);
    c.arcTo(x, y, x + ww, y, r);
    c.closePath();
  }
  function wrap(c, text, maxW, maxLines) {
    var lines = [], cur = '';
    String(text).split('\n').forEach(function (para) {
      if (para === '') { if (lines.length < maxLines) lines.push(''); return; }
      para.split(' ').forEach(function (wd) {
        var test = cur ? cur + ' ' + wd : wd;
        if (c.measureText(test).width > maxW && cur) {
          if (lines.length < maxLines) lines.push(cur);
          cur = wd;
        } else cur = test;
      });
      if (cur) { if (lines.length < maxLines) lines.push(cur); cur = ''; }
    });
    if (cur && lines.length < maxLines) lines.push(cur);
    return lines;
  }

  /* ---------- 카드 정보 만들기 ---------- */
  function infoFor(no, ornId) {
    var S = MV.store;
    var h = S.house(no);
    var o = ornId ? S.ornament(ornId) : (S.ornaments().filter(function (x) { return x.no === no && !x.gold; })[0] ||
      S.ornaments().filter(function (x) { return x.no === no; })[0]);
    var me = S.me();
    var mine = !!(me && me.no === no);
    var items = [];
    if (o) items.push({ k: 'orn', t: '유리구슬 장식' });
    if (o && o.gold) items.push({ k: 'gold', t: '황금 소심이' });
    if (mine && me.book) items.push({ k: 'book', t: '입체 팝업북' });
    if (mine && me.posters && me.posters.filter(Boolean).length) items.push({ k: 'frame', t: '벽 포스터' });
    if (mine && me.flags && typeof me.flags.fortune === 'number') {
      var f = MV.data.FORTUNES[me.flags.fortune];
      if (f) items.push({ k: 'fortune', t: f.t });
    }
    if (mine && me.flags && me.flags.snowman) items.push({ k: 'snow', t: '눈사람' });
    return {
      no: no,
      nick: (h && h.nick) || (o && o.nick) || '메이',
      msg: (o && o.msg) || '',
      img: (o && o.img) || null,
      emoji: (o && o.emoji) || null,
      gold: !!(o && o.gold),
      items: items,
      bookTitle: (mine && me.book) ? me.book.title : ''
    };
  }

  /* ---------- 유리구슬 그리기 ----------
     CSS(.gb .ball)와 같은 결: 따뜻한 금빛 유리 + 작은 반사광 2개.
     · 바탕을 어둡게 깔지 않고(예전 '#2c5544' → 카드가 새까맣게 보이던 원인)
       금빛 그라데이션 위에 사진/이모지를 올린 뒤 테두리만 살짝 어둡힌다.
     · 반사광은 구슬 반지름의 22~30% 크기로 작게(예전 0.5r → 거대한 흰 얼룩). */
  function glassBall(c, cx, cy, r, img, emoji, gold) {
    // 바깥 은은한 빛
    var gl = c.createRadialGradient(cx, cy, r * 0.62, cx, cy, r * 1.42);
    gl.addColorStop(0, gold ? 'rgba(255,206,110,.34)' : 'rgba(255,232,186,.24)');
    gl.addColorStop(1, 'rgba(255,232,186,0)');
    c.fillStyle = gl;
    c.beginPath(); c.arc(cx, cy, r * 1.42, 0, 6.2832); c.fill();

    // 안쪽 — 따뜻한 금빛 유리 (CSS .gb .ball 과 동일한 톤)
    c.save();
    c.beginPath(); c.arc(cx, cy, r, 0, 6.2832); c.clip();
    var base = c.createLinearGradient(cx - r * 0.5, cy - r, cx + r * 0.7, cy + r);
    if (gold) {
      base.addColorStop(0, '#fff8d8'); base.addColorStop(0.42, '#ffd977'); base.addColorStop(1, '#d69b1f');
    } else {
      base.addColorStop(0, '#fef6da'); base.addColorStop(0.46, '#e7c471'); base.addColorStop(1, '#a9772a');
    }
    c.fillStyle = base;
    c.fillRect(cx - r, cy - r, r * 2, r * 2);
    if (img) {
      var s = Math.max((r * 2) / img.width, (r * 2) / img.height);
      var dw = img.width * s, dh = img.height * s;
      c.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);
    } else {
      // 이모지 — 유리 안에서 또렷하게 보이도록 살짝 그림자만 준다
      c.save();
      c.shadowColor = 'rgba(90,56,12,.28)';
      c.shadowBlur = r * 0.06;
      c.shadowOffsetY = r * 0.02;
      c.font = '700 ' + Math.round(r * 1.02) + 'px ' + F;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillStyle = '#fff8e8';
      c.fillText(emoji || '🎄', cx, cy + r * 0.04);
      c.restore();
      c.textBaseline = 'alphabetic';
    }

    // 가장자리만 살짝 어둡게 (입체감 · 예전 .55 → .24)
    var sh = c.createRadialGradient(cx, cy, r * 0.72, cx, cy, r * 1.02);
    sh.addColorStop(0, 'rgba(12,30,50,0)');
    sh.addColorStop(1, 'rgba(12,30,50,.24)');
    c.fillStyle = sh; c.fillRect(cx - r, cy - r, r * 2, r * 2);
    // 위쪽 가장자리 음영
    var sh2 = c.createRadialGradient(cx, cy - r * 0.92, r * 0.02, cx, cy - r * 0.5, r * 0.6);
    sh2.addColorStop(0, 'rgba(12,30,50,.16)');
    sh2.addColorStop(1, 'rgba(12,30,50,0)');
    c.fillStyle = sh2; c.fillRect(cx - r, cy - r, r * 2, r * 2);

    // 곡면 반사광 — 작은 타원 2개 (흰 얼룩이 화면을 덮지 않게)
    c.save();
    c.translate(cx - r * 0.34, cy - r * 0.4);
    c.scale(1, 0.72);
    var h1 = c.createRadialGradient(0, 0, r * 0.01, 0, 0, r * 0.28);
    h1.addColorStop(0, 'rgba(255,255,255,.92)');
    h1.addColorStop(0.55, 'rgba(255,255,255,.30)');
    h1.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = h1;
    c.beginPath(); c.arc(0, 0, r * 0.28, 0, 6.2832); c.fill();
    c.restore();

    c.save();
    c.translate(cx + r * 0.36, cy + r * 0.42);
    c.scale(1, 0.68);
    var h2 = c.createRadialGradient(0, 0, r * 0.01, 0, 0, r * 0.2);
    h2.addColorStop(0, 'rgba(255,255,255,.42)');
    h2.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = h2;
    c.beginPath(); c.arc(0, 0, r * 0.2, 0, 6.2832); c.fill();
    c.restore();

    // 가장자리 링
    c.lineWidth = r * 0.028;
    c.strokeStyle = 'rgba(255,255,255,.55)';
    c.beginPath(); c.arc(cx, cy, r - r * 0.024, 0, 6.2832); c.stroke();
    c.restore();

    // 캡 + 고리
    var capW = r * 0.3, capH = r * 0.2;
    var cg = c.createLinearGradient(0, cy - r - capH, 0, cy - r + capH * 0.6);
    cg.addColorStop(0, '#fff4c9'); cg.addColorStop(.45, '#f2c65e'); cg.addColorStop(1, '#a97f24');
    c.fillStyle = cg;
    rr(c, cx - capW / 2, cy - r - capH * 0.55, capW, capH, capW * 0.28); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = r * 0.012;
    c.beginPath(); c.arc(cx, cy - r - capH * 0.62, r * 0.06, 0, 6.2832); c.stroke();

    // 리본 줄
    var rg = c.createLinearGradient(cx - 2, cy - r - capH, cx + 3, 120);
    rg.addColorStop(0, 'rgba(240,205,130,.9)'); rg.addColorStop(1, 'rgba(240,205,130,.25)');
    c.strokeStyle = rg; c.lineWidth = r * 0.018;
    c.beginPath();
    c.moveTo(cx, cy - r - capH * 0.75);
    c.lineTo(cx, 96);
    c.stroke();
  }

  /* ---------- 카드 ---------- */
  function drawCard(info) {
    var cv = document.createElement('canvas');
    cv.width = 900; cv.height = 1200;
    var c = cv.getContext('2d');

    // 밤하늘 → 눈밭
    var g = c.createLinearGradient(0, 0, 0, 1200);
    g.addColorStop(0, '#0b1729');
    g.addColorStop(.30, '#152c49');
    g.addColorStop(.56, '#2b506e');
    g.addColorStop(.74, '#7ea6c0');
    g.addColorStop(.88, '#d7e9f6');
    g.addColorStop(1, '#f7fcff');
    c.fillStyle = g; c.fillRect(0, 0, 900, 1200);

    // 별
    for (var i = 0; i < 80; i++) {
      c.globalAlpha = 0.12 + Math.random() * 0.55;
      c.fillStyle = '#fff';
      var r = Math.random() * 1.9 + 0.6;
      c.beginPath(); c.arc(Math.random() * 900, Math.random() * 520, r, 0, 6.2832); c.fill();
    }
    c.globalAlpha = 1;

    // 달
    var mg = c.createRadialGradient(786, 92, 12, 786, 92, 66);
    mg.addColorStop(0, '#fffdf1'); mg.addColorStop(.6, '#ffedbf'); mg.addColorStop(1, 'rgba(255,214,140,.18)');
    c.fillStyle = mg;
    c.beginPath(); c.arc(786, 92, 66, 0, 6.2832); c.fill();

    // 눈 언덕
    c.fillStyle = '#eef8ff';
    c.beginPath(); c.moveTo(0, 1010);
    c.bezierCurveTo(220, 942, 560, 1030, 900, 950);
    c.lineTo(900, 1200); c.lineTo(0, 1200); c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,255,255,.75)';
    c.beginPath(); c.moveTo(0, 1090);
    c.bezierCurveTo(260, 1030, 620, 1110, 900, 1040);
    c.lineTo(900, 1200); c.lineTo(0, 1200); c.closePath(); c.fill();

    // 헤더
    c.textAlign = 'center';
    c.fillStyle = 'rgba(255,232,178,.72)';
    c.font = '800 17px ' + F;
    c.fillText('FANMADE CHRISTMAS VILLAGE · 2026.12', 450, 66);
    c.fillStyle = '#ffe7b0';
    c.font = '900 38px ' + F;
    c.fillText('메이마을 크리스마스 대작전', 450, 112);

    // 유리구슬
    glassBall(c, 450, 468, 204, info.img, info.emoji, info.gold);

    // 번호 배지
    var badge = U.fmtNo(info.no) + '  ·  비엘 ' + info.nick;
    badge = U.fmtNo(info.no) + '  ·  ' + info.nick;
    c.font = '900 26px ' + F;
    var bw = c.measureText(badge).width + 66;
    var bx = 450 - bw / 2, by = 706;
    var bgg = c.createLinearGradient(bx, by, bx, by + 56);
    bgg.addColorStop(0, 'rgba(255,250,238,.98)');
    bgg.addColorStop(1, 'rgba(246,234,210,.98)');
    c.save();
    c.shadowColor = 'rgba(10,26,44,.35)'; c.shadowBlur = 16; c.shadowOffsetY = 6;
    c.fillStyle = bgg;
    rr(c, bx, by, bw, 56, 28); c.fill();
    c.restore();
    c.strokeStyle = 'rgba(226,186,110,.9)'; c.lineWidth = 2.5;
    rr(c, bx, by, bw, 56, 28); c.stroke();
    c.fillStyle = '#5a3c10';
    c.font = '900 26px ' + F;
    c.fillText(badge, 450, by + 37);

    // 한 마디
    if (info.msg) {
      c.fillStyle = 'rgba(255,255,255,.92)';
      c.font = '700 25px ' + F;
      var lines = wrap(c, info.msg, 660, 2);
      lines.forEach(function (ln, k) { c.fillText(ln, 450, 810 + k * 38); });
    }

    // 획득 아이템 칩
    var chips = (info.items || []).slice(0, 4);
    var emo = { orn: '🎄', gold: '🏅', book: '📖', frame: '🖼️', fortune: '💌', snow: '⛄' };
    if (chips.length) {
      c.font = '800 19px ' + F;
      var widths = chips.map(function (it) { return c.measureText(it.t).width + 58; });
      var total = widths.reduce(function (a, b) { return a + b; }, 0) + (chips.length - 1) * 12;
      var x = 450 - total / 2, y = 878;
      chips.forEach(function (it, k) {
        c.fillStyle = 'rgba(24,44,66,.55)';
        rr(c, x, y, widths[k], 44, 22); c.fill();
        c.strokeStyle = 'rgba(255,226,170,.5)'; c.lineWidth = 1.6;
        rr(c, x, y, widths[k], 44, 22); c.stroke();
        c.fillStyle = '#ffe9bd';
        c.textAlign = 'center';
        c.fillText((emo[it.k] || '✨') + ' ' + it.t, x + widths[k] / 2, y + 30);
        x += widths[k] + 12;
      });
      c.textAlign = 'center';
    }

    // 푸터
    c.fillStyle = 'rgba(47,91,70,.85)';
    c.font = '900 21px ' + F;
    c.fillText('12월에만 열리는 비밀 마을 · 선착순 529채', 450, 1126);
    c.fillStyle = 'rgba(47,91,70,.55)';
    c.font = '700 17px ' + F;
    c.fillText('#메이마을 #크리스마스대작전  ohmyfactory-tech.github.io/may-gacha/christmas/', 450, 1156);

    return cv;
  }

  function makeCard(info) {
    var jobs = [];
    jobs.push(info.img ? loadImg(info.img).catch(function () { return null; }) : Promise.resolve(null));
    return Promise.all(jobs).then(function (res) {
      var copy = {};
      Object.keys(info).forEach(function (k) { copy[k] = info[k]; });
      copy.photo = res[0] || null;
      return drawCard(copyWithPhoto(copy));
    });
  }
  function copyWithPhoto(info) {
    // glassBall은 img 객체를 받는다
    var o = {};
    Object.keys(info).forEach(function (k) { o[k] = info[k]; });
    o.img = info.photo || null;
    return o;
  }

  function toBlob(cv) {
    return new Promise(function (res) {
      if (cv.toBlob) cv.toBlob(function (b) { res(b); }, 'image/png');
      else res(null);
    });
  }

  function threadsText(info) {
    var line = '🎄 메이마을 크리스마스 대작전\n' + U.fmtNo(info.no) + ' ' + info.nick + '의 유리구슬 오너먼트';
    if (info.bookTitle) line += '\n📖 입체 팝업북 『' + info.bookTitle + '』';
    if (info.gold) line += '\n🏅 황금 소심이 획득!';
    if (info.msg) line += '\n"' + String(info.msg).replace(/\n/g, ' ') + '"';
    line += '\n12월에만 열리는 비밀 마을 (선착순 529채) 🦌✨';
    return line;
  }

  /* 미리보기 모달 */
  function openCard(info) {
    makeCard(info).then(function (cv) {
      var dataURL = cv.toDataURL('image/png');
      var fname = 'mayvillage-' + U.pad3(info.no) + '.png';
      var body =
        '<div class="card-photo" style="aspect-ratio:900/1200;border-radius:18px">' +
        '<img src="' + dataURL + '" alt="추억 카드" style="object-fit:contain;background:#0f1a2c">' +
        '</div>' +
        '<p class="note">📱 이미지를 길게 눌러 <b>‘사진에 저장’</b>을 선택해도 저장돼요.<br>(인스타·스레드 앱 안에서 열었을 때)</p>' +
        '<div class="mrow"><button class="cbtn gold" id="cardShare">📤 사진첩 저장 / 공유</button></div>' +
        '<div class="mrow"><a class="cbtn blush" id="cardThreads" target="_blank" rel="noopener" ' +
        'href="https://www.threads.net/intent/post?text=' + encodeURIComponent(threadsText(info)) + '" ' +
        'style="display:flex;align-items:center;justify-content:center;text-decoration:none">🧵 스레드에 올리기</a></div>' +
        '<div class="mrow"><button class="cbtn light" id="cardOpen">⬇️ 이미지 새 창에서 열기</button></div>';

      MV.ui.modal({ title: '📸 추억 카드', sub: '이 마을에서 만든 결과물을 한 장에 담았어요.', body: body, wide: true });

      U.$('#cardOpen').onclick = function () {
        var a = document.createElement('a');
        a.href = dataURL; a.download = fname; a.target = '_blank';
        document.body.appendChild(a); a.click(); a.remove();
        U.toast('이미지를 새 창에서 열었어요. 길게 눌러 저장하세요.');
      };
      U.$('#cardShare').onclick = function () {
        toBlob(cv).then(function (blob) {
          var file = null;
          try { file = new File([blob], fname, { type: 'image/png' }); } catch (e) {}
          if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
            navigator.share({ files: [file], title: '메이마을 크리스마스 대작전' }).catch(function () {});
          } else if (blob && navigator.share && w.File) {
            navigator.share({ title: '메이마을', text: threadsText(info) }).catch(function () {});
          } else {
            var a = document.createElement('a');
            a.href = dataURL; a.download = fname;
            document.body.appendChild(a); a.click(); a.remove();
            U.toast('저장했어요! (안 되면 이미지를 길게 눌러 저장)');
          }
        });
      };
      U.sfx.sparkle();
    }).catch(function (e) {
      console.error(e);
      U.toast('카드를 만들지 못했어요. 다시 시도해 주세요.');
    });
  }

  MV.share = { makeCard: makeCard, openCard: openCard, threadsText: threadsText, infoFor: infoFor };
})(window);
