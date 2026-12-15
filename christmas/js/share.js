/* 메이마을 v2 — 추억 카드(900x1200 PNG) 렌더 & 공유 */
(function (w) {
  'use strict';
  var MV = w.MV = w.MV || {};
  var U = MV.util;
  var cache = {};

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
  function rr(ctx, x, y, ww, hh, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + ww, y, x + ww, y + hh, r);
    ctx.arcTo(x + ww, y + hh, x, y + hh, r);
    ctx.arcTo(x, y + hh, x, y, r);
    ctx.arcTo(x, y, x + ww, y, r);
    ctx.closePath();
  }
  function wrap(ctx, text, maxW, maxLines) {
    var lines = [], cur = '';
    String(text).split('\n').forEach(function (para) {
      if (para === '') { if (lines.length < maxLines) lines.push(''); return; }
      var words = para.split(' ');
      words.forEach(function (wd) {
        var test = cur ? cur + ' ' + wd : wd;
        if (ctx.measureText(test).width > maxW && cur) {
          if (lines.length < maxLines) lines.push(cur);
          cur = wd;
        } else cur = test;
      });
      if (cur) { if (lines.length < maxLines) lines.push(cur); cur = ''; }
    });
    if (cur && lines.length < maxLines) lines.push(cur);
    return lines;
  }

  /* 카드 그리기 */
  function drawCard(info) {
    var cv = document.createElement('canvas');
    cv.width = 900; cv.height = 1200;
    var c = cv.getContext('2d');

    // 하늘 → 눈밭 배경
    var g = c.createLinearGradient(0, 0, 0, 1200);
    g.addColorStop(0, '#16294a');
    g.addColorStop(.42, '#2d4c6c');
    g.addColorStop(.62, '#9fc6dd');
    g.addColorStop(1, '#f6fbff');
    c.fillStyle = g; c.fillRect(0, 0, 900, 1200);

    // 별
    for (var i = 0; i < 70; i++) {
      c.globalAlpha = 0.15 + Math.random() * 0.6;
      c.fillStyle = '#fff';
      var r = Math.random() * 2 + 0.6;
      c.beginPath(); c.arc(Math.random() * 900, Math.random() * 420, r, 0, 6.2832); c.fill();
    }
    c.globalAlpha = 1;

    // 달
    c.fillStyle = '#fff6d8';
    c.beginPath(); c.arc(800, 78, 38, 0, 6.2832); c.fill();
    c.globalAlpha = .18;
    c.beginPath(); c.arc(800, 78, 66, 0, 6.2832); c.fill();
    c.globalAlpha = 1;

    // 눈 언덕
    c.fillStyle = '#eef7ff';
    c.beginPath(); c.moveTo(0, 980);
    c.bezierCurveTo(220, 900, 560, 1000, 900, 915);
    c.lineTo(900, 1200); c.lineTo(0, 1200); c.closePath(); c.fill();

    // 트리 실루엣(장식)
    if (info.tree) {
      c.globalAlpha = .3;
      c.drawImage(info.tree, 40, 940, 190, 305);
      c.globalAlpha = .22;
      c.drawImage(info.tree, 700, 980, 150, 240);
      c.globalAlpha = 1;
    }

    // 상단 타이틀
    c.textAlign = 'center';
    c.fillStyle = '#ffe7b0';
    c.font = '800 38px "Apple SD Gothic Neo","Noto Sans KR",sans-serif';
    c.fillText('메이마을 크리스마스 대작전', 450, 92);
    c.fillStyle = 'rgba(255,255,255,.72)';
    c.font = '700 21px "Apple SD Gothic Neo","Noto Sans KR",sans-serif';
    c.fillText('12월에만 열리는 비밀 마을 · 선착순 529채', 450, 130);

    // 폴라로이드
    var px = 150, py = 168, pw = 600, ph = 600, pad = 18;
    c.save();
    c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 34; c.shadowOffsetY = 14;
    c.fillStyle = '#fffdf8';
    rr(c, px - pad, py - pad, pw + pad * 2, ph + pad * 2 + 26, 26); c.fill();
    c.restore();

    c.save();
    rr(c, px, py, pw, ph, 16); c.clip();
    c.fillStyle = '#e9dfcd'; c.fillRect(px, py, pw, ph);
    if (info.photo) {
      var im = info.photo, s = Math.max(pw / im.width, ph / im.height);
      var dw = im.width * s, dh = im.height * s;
      c.drawImage(im, px + (pw - dw) / 2, py + (ph - dh) / 2, dw, dh);
    } else {
      c.fillStyle = '#fff3d6';
      c.font = '150px serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(info.emoji || '🎄', px + pw / 2, py + ph / 2);
      c.textBaseline = 'alphabetic';
    }
    c.restore();

    // 넘버/닉네임
    c.textAlign = 'center';
    c.fillStyle = '#2f5b46';
    c.font = '900 34px "Apple SD Gothic Neo","Noto Sans KR",sans-serif';
    c.fillText(U.fmtNo(info.no) + ' · ' + info.nick, 450, 843);

    // 메시지
    c.fillStyle = '#4a3a2e';
    c.font = '700 28px "Apple SD Gothic Neo","Noto Sans KR",sans-serif';
    var lines = wrap(c, info.msg || '', 660, 4);
    lines.forEach(function (ln, i) { c.fillText(ln, 450, 894 + i * 40); });

    // 푸터
    c.fillStyle = 'rgba(47,91,70,.75)';
    c.font = '800 20px "Apple SD Gothic Neo","Noto Sans KR",sans-serif';
    c.fillText('2026.12 · 메이마을', 450, 1132);
    c.fillStyle = 'rgba(47,91,70,.5)';
    c.font = '700 16px "Apple SD Gothic Neo","Noto Sans KR",sans-serif';
    c.fillText('#메이마을 #크리스마스대작전', 450, 1162);

    return cv;
  }

  function makeCard(info) {
    var jobs = [loadImg('assets/tree_cut.webp').catch(function () { return null; })];
    if (info.img) jobs.push(loadImg(info.img).catch(function () { return null; }));
    return Promise.all(jobs).then(function (res) {
      return drawCard({
        no: info.no, nick: info.nick, msg: info.msg,
        photo: res[1] || null, tree: res[0], emoji: info.emoji
      });
    });
  }

  function toBlob(cv) {
    return new Promise(function (res) {
      if (cv.toBlob) cv.toBlob(function (b) { res(b); }, 'image/png');
      else res(null);
    });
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
        '<p class="note">📱 이미지를 길게 눌러 <b>‘사진에 저장’</b>을 선택해도 저장할 수 있어요.<br>(인스타·스레드 앱 안에서 열었을 때)</p>' +
        '<div class="mrow"><button class="cbtn gold" id="cardShare">📤 사진첩 저장 / 공유</button></div>' +
        '<div class="mrow"><a class="cbtn blush" id="cardThreads" target="_blank" rel="noopener" ' +
        'href="https://www.threads.net/intent/post?text=' + encodeURIComponent(threadsText(info)) + '" ' +
        'style="display:flex;align-items:center;justify-content:center;text-decoration:none">🧵 스레드에 올리기</a></div>' +
        '<div class="mrow"><button class="cbtn light" id="cardOpen">⬇️ 이미지 새 창에서 열기</button></div>';

      MV.ui.modal({ title: '📸 추억 카드', sub: '마을에 남긴 기록을 사진으로 간직해요.', body: body, wide: true });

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
            navigator.share({ files: [file], title: '메이마을 크리스마스 대작전' })
              .catch(function () {});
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
    }).catch(function () {
      U.toast('카드를 만들지 못했어요. 다시 시도해 주세요.');
    });
  }

  function threadsText(info) {
    return '🎄 메이마을 크리스마스 대작전\n' + U.fmtNo(info.no) + ' ' + info.nick +
      (info.msg ? '\n"' + String(info.msg).replace(/\n/g, ' ') + '"' : '') +
      '\n12월에만 열리는 비밀 마을 (선착순 529채) 🎅✨';
  }

  MV.share = { makeCard: makeCard, openCard: openCard, threadsText: threadsText };
})(window);
